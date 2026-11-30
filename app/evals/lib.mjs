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

/** One Gemini call; retries on 429/503. Returns { ok, status, data }. */
export async function gemini(model, body, timeoutMs = 120_000) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey() },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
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
