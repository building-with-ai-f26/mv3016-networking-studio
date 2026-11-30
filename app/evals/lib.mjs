// Shared helpers for the Track A evals (Build 4). Run from app/: node evals/<script>.mjs
// Reads ONLY GEMINI_API_KEY from app/.env (never prints it). Never touches the database.
import { readFileSync, writeFileSync } from 'node:fs';

export function geminiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  const line = readFileSync(new URL('../.env', import.meta.url), 'utf8').split('\n').find((l) => l.startsWith('GEMINI_API_KEY='));
  const key = line?.slice('GEMINI_API_KEY='.length).trim().replace(/^['"]|['"]$/g, '');
  if (!key) throw new Error('GEMINI_API_KEY missing in app/.env');
  process.env.GEMINI_API_KEY = key;
  return key;
}

/** One Gemini call; retries on 429/5xx. Returns { ok, status, data }. */
export async function gemini(model, body, timeoutMs = 180_000) {
  for (let i = 0; i < 4; i++) {
    let r;
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey() },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      // A timeout means the model was still thinking: retrying would pay for the same work again.
      if (e?.name === 'TimeoutError') return { ok: false, status: 408, data: { error: { message: 'timeout' } } };
      await new Promise((res) => setTimeout(res, 3000 * (i + 1)));
      continue;
    }
    const data = await r.json().catch(() => null);
    if (r.ok) return { ok: true, status: r.status, data };
    if (![429, 500, 503].includes(r.status)) return { ok: false, status: r.status, data };
    await new Promise((res) => setTimeout(res, 3000 * (i + 1)));
  }
  return { ok: false, status: 503, data: null };
}

export const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

export function save(path, text) {
  writeFileSync(new URL(`./results/${path}`, import.meta.url), text);
  console.log(`saved evals/results/${path}`);
}

/** Paid-tier prices per 1M tokens (aistudio.google.com/docs/pricing, read 2026-11-29). Thinking tokens bill as output. */
export const PRICES = {
  'gemini-3.5-flash-lite': { in: 0.3, out: 2.5 },
  'gemini-3.8-flash': { in: 0.75, out: 3.75 },
  'gemini-4-hydrogen': { in: 1.5, out: 7.5 },
  'gemini-4-argon': { in: 2, out: 10, inFromDec: 4, outFromDec: 20 },
  'gemini-4-carbon': { in: 2, out: 10, inFromDec: 4, outFromDec: 20 },
};
export function priceOf(model, now = new Date()) {
  const p = PRICES[model] ?? { in: 0.75, out: 3.75 };
  const dec = now >= new Date('2026-12-01T00:00:00-08:00');
  return { in: dec && p.inFromDec ? p.inFromDec : p.in, out: dec && p.outFromDec ? p.outFromDec : p.out };
}
export const costOf = (model, inTok, outTok) => (inTok * priceOf(model).in + outTok * priceOf(model).out) / 1e6;
export const usageOf = (data) => {
  const u = data?.usageMetadata ?? {};
  return { inTok: u.promptTokenCount ?? 0, outTok: Math.max(0, (u.totalTokenCount ?? 0) - (u.promptTokenCount ?? 0)) };
};

/** Versions compared (approved 2026-11-29). Baseline = Build 3 as submitted (commit 2df6ac1, checked out at BUILD3_ROOT). */
export const BUILD3_ROOT = process.env.BUILD3_ROOT ? process.env.BUILD3_ROOT.replace(/\/?$/, '/') : '';
export const CURRENT_ROOT = new URL('../../', import.meta.url).pathname;
