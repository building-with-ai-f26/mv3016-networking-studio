// Local API server for Networking Studio (port 8787). Started by `npm run dev` together with Vite.
// The AI key lives ONLY here (read from app/.env). The browser calls /api/... and never sees the key.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GMAIL_COMPOSE_SCOPE, GMAIL_READ_SCOPE, googleAccess, handleCalendarEvents, handleCallback, handleDisconnect, handleMe, handleSignOut, handleStart, handleStopGmail, sessionEmail } from './google.mjs';
import { MAX_STATE_BYTES, readUserState, writeUserState } from './userState.mjs';
import { buildClassifyRequest, parseClassifyResponse, validateClassifyInput } from './classify.mjs';
import { buildExtractRequest, parseExtractResponse, validateExtractInput } from './extract.mjs';
import { agentCostUsd, runAgent } from './agent.mjs';
import { icalEvents, newsletterEvents, webEvents } from './discover.mjs';
import { buildPickRequest, buildQueries, cacheKey, fallbackArticles, fetchHeadlines, parsePicks, validateNewsInput } from './news.mjs';
import { composeRequest, contactActivity, createDraft, findAddresses, findRelated, findReplies, linkedinNoteRequest, parseCompose, parseLinkedinNote, sendDraft } from './gmail.mjs';
import { checkRate, isAllowedOrigin, overBudget, paidSearchesOf, recordSpend, usageSummary, visitorId } from './guard.mjs';
import { buildChatRequest, buildMoreQuestionsRequest, estimateCostUsd, parseChat, parseMoreQuestions, validateEventInput, validateFollowUp } from './brief.mjs';

const envPath = fileURLToPath(new URL('../.env', import.meta.url));
// NS_TEST_NO_DOTENV=1 (automated tests only): don't read app/.env, so tests never touch the real database or keys.
const loadEnv = () => process.env.NS_TEST_NO_DOTENV !== '1' && existsSync(envPath) && process.loadEnvFile(envPath);
loadEnv();

// Render gives PORT and needs HOST=0.0.0.0. Locally: 127.0.0.1:8787 (nothing else on your network can reach it).
const PORT = Number(process.env.API_PORT || process.env.PORT || 8787); // npm run dev sets API_PORT=8787
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_HTTPS = (process.env.PUBLIC_URL ?? '').startsWith('https://');
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
// Which release is running (Render sets RENDER_GIT_COMMIT on each deploy): used to check rollbacks.
const VERSION = (process.env.RENDER_GIT_COMMIT || process.env.APP_VERSION || 'local').slice(0, 7);
const STARTED_AT = new Date().toISOString();
const MAX_OUTPUT_TOKENS = Number(process.env.GEMINI_MAX_OUTPUT_TOKENS || 4000);
// Paid-tier prices per 1M tokens, used to show "cost per run". Update them if you change the model.
const PRICES = {
  inputPerMillion: Number(process.env.GEMINI_PRICE_INPUT_PER_M || 0.3),
  outputPerMillion: Number(process.env.GEMINI_PRICE_OUTPUT_PER_M || 2.5),
};
const MAX_BODY_BYTES = 20_000;

// Pages may only load code from this site (plus PostHog analytics), can't be framed, and forms only go to Google sign-in.
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://*.posthog.com",
  "connect-src 'self' https://*.posthog.com",
  "img-src 'self' data: blob: https:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'none'",
].join('; ');

// Requests that change something must come from this app's own pages (blocks other websites from
// triggering AI calls or account actions with the visitor's cookie: CSRF).
const ALLOWED_ORIGINS = new Set(
  [process.env.PUBLIC_URL, 'http://localhost:5173', 'http://127.0.0.1:5173', `http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`]
    .filter(Boolean)
    .map((u) => u.replace(/\/$/, '')),
);


// Browser security headers on every response.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  ...(PUBLIC_HTTPS ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}),
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY_HEADERS, ...headers });
  res.end(JSON.stringify(body));
}

async function readJson(req, maxBytes = MAX_BODY_BYTES) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new Error('Request is too large.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

/** The student's goals, sent by the browser to personalize the brief ("Your angle", priorities). Text only, capped. */
function validStudent(v) {
  if (!v || typeof v !== 'object') return null;
  const str = (x, n) => (typeof x === 'string' ? x.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '').trim().slice(0, n) : '');
  const list = (x) => (Array.isArray(x) ? x.map((y) => str(y, 80)).filter(Boolean).slice(0, 8) : []);
  return { name: str(v.name, 80), program: str(v.program, 120), careerGoal: str(v.careerGoal, 300), background: str(v.background, 600), roles: list(v.roles), industries: list(v.industries), companies: list(v.companies) };
}

/**
 * AI brief (version 3): the research agent in server/agent.mjs plans, searches the web in parallel (Google Search)
 * and writes the brief with numbered sources. Cost is added to the monthly AI budget, also when it fails halfway.
 */
async function handleBrief(req, res) {
  if (!process.env.GEMINI_API_KEY) loadEnv(); // picks up a key added while the server is running
  const key = process.env.GEMINI_API_KEY;
  if (!key) return send(res, 503, { error: 'GEMINI_API_KEY is missing in app/.env. Add it, then try again.' });
  let body;
  try {
    body = await readJson(req, 3_200_000); // room for an optional ~2 MB PDF
  } catch {
    return send(res, 400, { error: 'Invalid request (the file may be too large: max 2 MB).' });
  }
  const { event, error, attachment } = validateEventInput(body);
  if (error) return send(res, 400, { error });
  const student = validStudent(body.student);
  const language = body.language === 'es' ? 'es' : 'en';
  const started = Date.now();
  const call = (request, model, timeoutMs) => geminiModel(model, request, timeoutMs);
  try {
    const out = await runAgent(event, { student, language, call, attachment, log: (m) => console.log(`[agent] ${m}`) });
    const costUsd = agentCostUsd(out.usage, await paidSearchesOf(out.usage.searches));
    await recordSpend(costUsd, out.usage.searches);
    console.log(`[api] brief ok · ${out.model} · ${out.usage.inputTokens} in / ${out.usage.outputTokens} out · ${out.usage.searches} searches · $${costUsd.toFixed(4)} · ${Date.now() - started} ms`);
    return send(res, 200, { brief: out.brief, usage: out.usage, costUsd, model: out.model, generatedAt: new Date().toISOString() });
  } catch (e) {
    if (e?.usage) await recordSpend(agentCostUsd(e.usage, await paidSearchesOf(e.usage.searches)), e.usage.searches);
    console.error(`[api] brief failed: ${e instanceof Error ? e.message : 'unknown'}`.slice(0, 300));
    return send(res, 502, { error: e instanceof Error ? e.message : 'Could not write the brief.' });
  }
}

/** One Gemini call to a given model, with up to 3 tries when Gemini is overloaded (503). Returns { ok, status, data }. */
async function geminiModel(model, body, timeoutMs = 60_000) {
  let r;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((ok) => setTimeout(ok, 2000 * attempt));
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (r.status !== 503) break;
  }
  const data = await r.json().catch(() => null);
  if (!r.ok) console.error(`[api] Gemini ${model} error ${r.status}: ${data?.error?.status ?? ''}`);
  return { ok: r.ok, status: r.status, data };
}

/** Gmail routes (signed-in users who connected Gmail). Nothing is ever sent without the user's Send click. */
async function handleGmail(req, res, action) {
  const access = await googleAccess(req, ['related', 'replies', 'activity', 'addresses'].includes(action) ? [GMAIL_READ_SCOPE] : [GMAIL_COMPOSE_SCOPE]);
  if (!access.token) return send(res, access.status, { error: access.error });
  let body;
  try {
    body = await readJson(req, 60_000);
  } catch {
    return send(res, 400, { error: 'Invalid request.' });
  }
  try {
    if (action === 'related') {
      const str = (v) => (typeof v === 'string' ? v.slice(0, 200) : '');
      return send(res, 200, await findRelated(access.token, { person: str(body.person), company: str(body.company), title: str(body.title) }));
    }
    if (action === 'draft') return send(res, 200, await createDraft(access.token, access.email, { to: body.to, subject: body.subject, body: body.body }));
    if (action === 'send') return send(res, 200, await sendDraft(access.token, access.email, String(body.draftId ?? '').slice(0, 200)));
    if (action === 'replies') return send(res, 200, await findReplies(access.token, access.email, body.threads));
    if (action === 'activity') return send(res, 200, await contactActivity(access.token, access.email, body.contacts));
    if (action === 'addresses') return send(res, 200, await findAddresses(access.token, access.email, body.contacts));
  } catch (e) {
    return send(res, e?.status ?? 400, { error: e instanceof Error ? e.message : 'Gmail error.' });
  }
  return send(res, 404, { error: 'Not found' });
}

/** AI writes an email (thank-you, follow-up, coffee chat request) from the event and the brief; the user edits it. */
async function handleCompose(req, res) {
  if (!process.env.GEMINI_API_KEY) return send(res, 503, { error: 'GEMINI_API_KEY is missing.' });
  let body;
  try {
    body = await readJson(req, 60_000);
  } catch {
    return send(res, 400, { error: 'Invalid request.' });
  }
  const str = (v, n) => (typeof v === 'string' ? v.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '').slice(0, n) : '');
  const ev = body.event ?? {};
  const input = {
    kind: str(body.kind, 20),
    language: body.language === 'es' ? 'es' : 'en',
    studentName: str(body.studentName, 80),
    studentProgram: str(body.studentProgram, 120),
    recipientName: str(body.recipientName, 120),
    event: { title: str(ev.title, 200), company: str(ev.company, 120), datetime: str(ev.datetime, 200) },
    briefSummary: str(body.briefSummary, 3000),
    notes: str(body.notes, 2000),
  };
  // No event (a contact added by hand, or an event without a title): write about "our recent conversation" instead of failing.
  if (!input.event.title) input.event.title = input.recipientName ? `Recent conversation with ${input.recipientName}` : 'Recent networking conversation';
  try {
    const { ok, status, data } = await gemini(composeRequest(input), 30_000);
    if (!ok) return send(res, status === 429 ? 429 : 502, { error: status === 429 ? 'AI rate limit reached. Wait a minute.' : `The AI service returned an error (${status}).` });
    const out = parseCompose(data);
    const costUsd = estimateCostUsd(out.usage, PRICES);
    await recordSpend(costUsd);
    return send(res, 200, { subject: out.subject, body: out.body, costUsd });
  } catch (e) {
    return send(res, 502, { error: e instanceof Error ? e.message : 'Could not write the email.' });
  }
}

/** AI note for a LinkedIn invitation (the user copies it; the app never sends LinkedIn invitations). */
async function handleLinkedinNote(req, res) {
  if (!process.env.GEMINI_API_KEY) return send(res, 503, { error: 'GEMINI_API_KEY is missing.' });
  let body;
  try {
    body = await readJson(req, 20_000);
  } catch {
    return send(res, 400, { error: 'Invalid request.' });
  }
  const str = (v, n) => (typeof v === 'string' ? v.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '').slice(0, n) : '');
  const input = { language: body.language === 'es' ? 'es' : 'en', studentName: str(body.studentName, 80), studentProgram: str(body.studentProgram, 120), name: str(body.name, 120), role: str(body.role, 120), company: str(body.company, 120), eventTitle: str(body.eventTitle, 200), comments: str(body.comments, 1000) };
  if (!input.name) return send(res, 400, { error: 'Name is required.' });
  try {
    const { ok, status, data } = await gemini(linkedinNoteRequest(input), 20_000);
    if (!ok) return send(res, status === 429 ? 429 : 502, { error: status === 429 ? 'AI rate limit reached. Wait a minute.' : `The AI service returned an error (${status}).` });
    const out = parseLinkedinNote(data);
    await recordSpend(estimateCostUsd(out.usage, PRICES));
    return send(res, 200, { note: out.note });
  } catch (e) {
    return send(res, 502, { error: e instanceof Error ? e.message : 'Could not write the note.' });
  }
}

/** Discover: events in NYC from the web, from newsletters/club emails, and from the CampusGroups calendar. Signed-in only. */
async function handleDiscover(req, res, source) {
  const email = await sessionEmail(req).catch(() => null);
  if (!email) return send(res, 401, { error: 'Sign in to use Discover.' });
  let body;
  try {
    body = await readJson(req, 80_000);
  } catch {
    return send(res, 400, { error: 'Invalid request.' });
  }
  const student = validStudent(body.student);
  const call = (request, model, timeoutMs) => geminiModel(model, request, timeoutMs);
  try {
    if (source === 'ical') return send(res, 200, await icalEvents(body.url));
    if (await overBudget()) return send(res, 429, { error: 'The monthly AI budget for this app has been reached.' });
    let out;
    if (source === 'web') out = await webEvents(student, call);
    else {
      const access = await googleAccess(req, [GMAIL_READ_SCOPE]);
      if (!access.token) return send(res, access.status, { error: access.error });
      out = await newsletterEvents(access.token, student, body.processed, call);
    }
    const costUsd = agentCostUsd(out.usage, await paidSearchesOf(out.usage.searches));
    await recordSpend(costUsd, out.usage.searches);
    console.log(`[discover] ${source}: ${out.events.length} events · ${out.usage.searches} searches · $${costUsd.toFixed(4)}`);
    return send(res, 200, { events: out.events, processed: out.processed, stats: out.stats, costUsd });
  } catch (e) {
    return send(res, e?.status ?? 502, { error: e instanceof Error ? e.message : 'Could not load events.' });
  }
}

/** AI step of the networking classifier (only for events the rules could not decide). */
async function handleClassify(req, res) {
  if (!process.env.GEMINI_API_KEY) return send(res, 503, { error: 'GEMINI_API_KEY is missing in app/.env.' });
  let body;
  try {
    body = await readJson(req);
  } catch {
    return send(res, 400, { error: 'Invalid request.' });
  }
  const { input, error } = validateClassifyInput(body);
  if (error) return send(res, 400, { error });
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify(buildClassifyRequest(input, { model: MODEL })),
      signal: AbortSignal.timeout(30_000),
    });
    const data = await r.json().catch(() => null);
    if (!r.ok) {
      console.error(`[api] Gemini classify error ${r.status}: ${data?.error?.status ?? ''}`);
      // Pass 429 through so the browser knows to slow down.
      return send(res, r.status === 429 ? 429 : 502, { error: r.status === 429 ? 'AI rate limit reached.' : `AI error (${r.status}).` });
    }
    const { result, usage } = parseClassifyResponse(data, input);
    const costUsd = estimateCostUsd(usage, PRICES);
    await recordSpend(costUsd);
    console.log(`[api] classify ok · ${usage.inputTokens} in / ${usage.outputTokens} out · $${costUsd.toFixed(6)}`);
    return send(res, 200, { ...result, costUsd });
  } catch {
    return send(res, 502, { error: 'Could not classify this event.' });
  }
}

/**
 * Real news (Build 4): Google News headlines for the student's goals, picked and explained by the small model.
 * Cached per goals per New York day, so it refreshes itself once a day and repeat visits cost nothing.
 */
const newsCache = new Map(); // cacheKey -> { articles, updatedAt, ai }
async function handleNews(req, res) {
  let body;
  try {
    body = await readJson(req);
  } catch {
    return send(res, 400, { error: 'Invalid request.' });
  }
  const { input, error } = validateNewsInput(body);
  if (error) return send(res, 400, { error });
  const k = cacheKey(input);
  const hit = newsCache.get(k);
  if (hit) return send(res, 200, { ...hit, cached: true });
  const items = (await fetchHeadlines(buildQueries(input))).slice(0, 80);
  if (!items.length) return send(res, 502, { error: 'Could not load news right now. Try again later.' });
  let articles = fallbackArticles(items, input);
  let ai = false;
  if (process.env.GEMINI_API_KEY && !(await overBudget())) {
    const r = await geminiModel(MODEL, buildPickRequest(items, input), 45_000).catch(() => ({ ok: false }));
    if (r.ok) {
      const out = parsePicks(r.data, items, input);
      const costUsd = estimateCostUsd(out.usage, PRICES);
      await recordSpend(costUsd);
      console.log(`[api] news ok · ${items.length} headlines → ${out.articles.length} picks · $${costUsd.toFixed(5)}`);
      if (out.articles.length) [articles, ai] = [out.articles, true];
    }
  }
  const entry = { articles, updatedAt: new Date().toISOString(), ai };
  if (newsCache.size > 300) newsCache.clear();
  // Only keep a good answer for the day: if the AI failed (no credit, error), the next visit tries again.
  if (ai) newsCache.set(k, entry);
  return send(res, 200, entry);
}

/** One Gemini call with up to 3 tries when Gemini is overloaded (503). Returns { ok, status, data }. */
async function gemini(body, timeoutMs = 60_000) {
  let r;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((ok) => setTimeout(ok, 2000 * attempt));
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (r.status !== 503) break;
  }
  const data = await r.json().catch(() => null);
  if (!r.ok) console.error(`[api] Gemini error ${r.status}: ${data?.error?.status ?? ''}`);
  return { ok: r.ok, status: r.status, data };
}

/** Reads a whole event with AI: people (name, role, company), companies and topic, with the source of each. */
async function handleExtract(req, res) {
  if (!process.env.GEMINI_API_KEY) return send(res, 503, { error: 'GEMINI_API_KEY is missing in app/.env.' });
  let body;
  try {
    body = await readJson(req);
  } catch {
    return send(res, 400, { error: 'Invalid request.' });
  }
  const { input, error } = validateExtractInput(body);
  if (error) return send(res, 400, { error });
  try {
    const { ok, status, data } = await gemini(buildExtractRequest(input, { model: MODEL }), 30_000);
    if (!ok) return send(res, status === 429 ? 429 : 502, { error: status === 429 ? 'AI rate limit reached.' : `AI error (${status}).` });
    const { result, usage } = parseExtractResponse(data, input);
    const costUsd = estimateCostUsd(usage, PRICES);
    await recordSpend(costUsd);
    console.log(`[api] extract ok · ${result.people.length} people · ${usage.inputTokens} in / ${usage.outputTokens} out · $${costUsd.toFixed(6)}`);
    return send(res, 200, { ...result, costUsd });
  } catch {
    return send(res, 502, { error: 'Could not read this event.' });
  }
}

/** Follow-ups on a brief: "Generate more questions" and the "Ask about this brief" chat. */
async function handleFollowUp(req, res, kind) {
  if (!process.env.GEMINI_API_KEY) return send(res, 503, { error: 'GEMINI_API_KEY is missing in app/.env.' });
  let body;
  try {
    body = await readJson(req, 300_000); // the brief travels with the question (with its web sources)
  } catch {
    return send(res, 400, { error: 'Invalid request.' });
  }
  const { input, error } = validateFollowUp(body);
  if (error) return send(res, 400, { error });
  try {
    const request = kind === 'questions' ? buildMoreQuestionsRequest(input, { model: MODEL }) : buildChatRequest(input, { model: MODEL });
    const { ok, status, data } = await gemini(request, 45_000);
    if (!ok) return send(res, status === 429 ? 429 : 502, { error: status === 429 ? 'AI rate limit reached. Wait a minute and try again.' : `The AI service returned an error (${status}).` });
    const out = kind === 'questions' ? parseMoreQuestions(data, input.existing) : parseChat(data);
    const costUsd = estimateCostUsd(out.usage, PRICES);
    await recordSpend(costUsd);
    console.log(`[api] ${kind} ok · ${out.usage.inputTokens} in / ${out.usage.outputTokens} out · $${costUsd.toFixed(5)}`);
    return send(res, 200, { ...out, costUsd, model: MODEL });
  } catch (e) {
    return send(res, 502, { error: e instanceof Error ? e.message : 'Could not read the AI answer.' });
  }
}

/**
 * Abuse protection before any paid AI call or data write: per-visitor rate limit (429) and the monthly AI budget.
 * Returns true when the request may go on; otherwise it has already answered 429.
 */
async function allowed(req, res, bucket, { ai = false } = {}) {
  let email = null;
  try {
    email = await sessionEmail(req);
  } catch {
    email = null;
  }
  // Demo visitors (no sign-in) get the stricter AI limits; every AI call also counts toward the app-wide ceiling.
  const own = email || !bucket.startsWith('ai') ? bucket : `${bucket}Anon`;
  const limited = checkRate(own, visitorId(req, email)) ?? (bucket.startsWith('ai') ? checkRate(`${bucket}Global`, 'all') : null);
  if (limited) {
    send(res, 429, { error: `Too many requests. Please wait ${Math.ceil(limited.retryAfterSec / 60)} min and try again.` }, { 'Retry-After': String(limited.retryAfterSec) });
    return false;
  }
  if (ai && (await overBudget())) {
    send(res, 429, { error: 'The monthly AI budget for this app has been reached. AI features are paused until next month.' });
    return false;
  }
  return true;
}

// ---- The built app (app/dist), served by this same server when it is deployed (one URL for everything) ----
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain' };

function serveApp(req, res, pathname) {
  if (!existsSync(DIST + 'index.html')) return false;
  // Only files inside dist/ (no "../" tricks). Unknown paths get index.html so the app's own routes work.
  let file = normalize(join(DIST, decodeURIComponent(pathname)));
  const found = file.startsWith(DIST) && existsSync(file) && !statSync(file).isDirectory();
  if (!found && pathname.startsWith('/assets/')) return send(res, 404, { error: 'Not found' }), true;
  if (!found) file = DIST + 'index.html';
  const isAsset = file.includes('/assets/');
  res.writeHead(200, {
    ...(file.endsWith('.html') ? { 'Content-Security-Policy': CSP } : {}),
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    ...SECURITY_HEADERS,
  });
  if (req.method === 'HEAD') res.end();
  else createReadStream(file).pipe(res);
  return true;
}

const server = createServer(async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GEMINI_API_KEY) loadEnv(); // picks up keys added while running
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  if (req.method === 'GET' && url.pathname === '/api/health') {
    return send(res, 200, { ok: true, version: VERSION, startedAt: STARTED_AT, aiConfigured: Boolean(process.env.GEMINI_API_KEY), model: MODEL });
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method ?? 'GET') && !isAllowedOrigin(req.headers, ALLOWED_ORIGINS)) {
    return send(res, 403, { error: 'Request from another website blocked.' });
  }
  if (req.method === 'GET' && url.pathname === '/api/usage') {
    // Only signed-in users see the app's AI spend.
    return (await sessionEmail(req).catch(() => null)) ? send(res, 200, await usageSummary()) : send(res, 401, { error: 'Not signed in.' });
  }
  if (req.method === 'POST' && url.pathname === '/api/brief') return (await allowed(req, res, 'ai', { ai: true })) && handleBrief(req, res);
  if (req.method === 'POST' && url.pathname === '/api/brief/questions') return (await allowed(req, res, 'ai', { ai: true })) && handleFollowUp(req, res, 'questions');
  if (req.method === 'POST' && url.pathname === '/api/brief/chat') return (await allowed(req, res, 'ai', { ai: true })) && handleFollowUp(req, res, 'chat');
  if (req.method === 'POST' && url.pathname === '/api/classify') return (await allowed(req, res, 'aiSmall', { ai: true })) && handleClassify(req, res);
  if (req.method === 'POST' && url.pathname === '/api/news') return (await allowed(req, res, 'news')) && handleNews(req, res);
  if (req.method === 'POST' && url.pathname === '/api/extract') return (await allowed(req, res, 'aiSmall', { ai: true })) && handleExtract(req, res);
  try {
    if (req.method === 'GET' && url.pathname === '/auth/google/start') return (await allowed(req, res, 'auth')) && (await handleStart(req, res, url));
    if (req.method === 'GET' && url.pathname === '/auth/google/callback') return await handleCallback(req, res, url);
    if (req.method === 'GET' && url.pathname === '/api/me') return send(res, 200, await handleMe(req));
    // Per-account app data: only for the signed-in user, never for anyone else.
    if (url.pathname === '/api/state') {
      const email = await sessionEmail(req);
      if (!email) return send(res, 401, { error: 'Not signed in.' });
      if (req.method === 'GET') return send(res, 200, { state: await readUserState(email) });
      if (req.method === 'PUT') {
        if (!(await allowed(req, res, 'write'))) return;
        try {
          await writeUserState(email, await readJson(req, MAX_STATE_BYTES));
          return send(res, 200, { ok: true });
        } catch (e) {
          return send(res, 400, { error: e instanceof Error ? e.message : 'Invalid state.' });
        }
      }
    }
    if (req.method === 'POST' && url.pathname === '/api/gmail/related') return (await allowed(req, res, 'gmailRead')) && (await handleGmail(req, res, 'related'));
    if (req.method === 'POST' && url.pathname === '/api/gmail/compose') return (await allowed(req, res, 'ai', { ai: true })) && (await handleCompose(req, res));
    if (req.method === 'POST' && url.pathname === '/api/gmail/drafts') return (await allowed(req, res, 'gmailDraft')) && (await handleGmail(req, res, 'draft'));
    if (req.method === 'POST' && ['/api/discover/web', '/api/discover/mail', '/api/discover/ical'].includes(url.pathname)) return (await allowed(req, res, 'discover')) && (await handleDiscover(req, res, url.pathname.split('/').pop()));
    if (req.method === 'POST' && url.pathname === '/api/gmail/addresses') return (await allowed(req, res, 'gmailRead')) && (await handleGmail(req, res, 'addresses'));
    if (req.method === 'POST' && url.pathname === '/api/gmail/activity') return (await allowed(req, res, 'gmailRead')) && (await handleGmail(req, res, 'activity'));
    if (req.method === 'POST' && url.pathname === '/api/gmail/replies') return (await allowed(req, res, 'gmailRead')) && (await handleGmail(req, res, 'replies'));
    if (req.method === 'POST' && url.pathname === '/api/linkedin/note') return (await allowed(req, res, 'ai', { ai: true })) && (await handleLinkedinNote(req, res));
    if (req.method === 'POST' && url.pathname === '/api/gmail/send') return (await allowed(req, res, 'gmailSend')) && (await handleGmail(req, res, 'send'));
    if (req.method === 'GET' && url.pathname === '/api/calendar/events') {
      const [status, body] = await handleCalendarEvents(req);
      return send(res, status, body);
    }
    if (req.method === 'POST' && url.pathname === '/auth/signout') return send(res, 200, { ok: true }, { 'Set-Cookie': await handleSignOut(req) });
    if (req.method === 'POST' && url.pathname === '/api/gmail/stop') {
      if (!(await allowed(req, res, 'write'))) return;
      const [status, body] = await handleStopGmail(req);
      return send(res, status, body);
    }
    if (req.method === 'POST' && url.pathname === '/auth/disconnect') return send(res, 200, { ok: true }, { 'Set-Cookie': await handleDisconnect(req) });
  } catch (e) {
    console.error('[api] error:', e instanceof Error ? e.message : 'unknown');
    return send(res, 500, { error: 'Server error.' });
  }
  if ((req.method === 'GET' || req.method === 'HEAD') && !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/auth/')) {
    try {
      if (serveApp(req, res, url.pathname)) return;
    } catch {
      return send(res, 400, { error: 'Bad request' });
    }
  }
  return send(res, 404, { error: 'Not found' });
});

// Locally: listen on localhost only, so nothing on your network can use your AI key. On Render: HOST=0.0.0.0.
server.listen(PORT, HOST, () => {
  console.log(`[api] listening on http://localhost:${PORT} · model ${MODEL} · AI key ${process.env.GEMINI_API_KEY ? 'found' : 'MISSING'}`);
});
