// Real news for the News page (Build 4): asks the server (/api/news) once per day for the student's goals.
// The server caches per goals per New York day; the browser keeps the last answer for the day too.
import { useEffect, useMemo, useState } from 'react';
import { nyDateKey } from '../lib/time';
import type { Article, Profile, UserEvent } from '../types';
import type { ClassifiedEvent } from './classification';

export interface NewsState {
  articles: Article[];
  updatedAt: string | null;
  loading: boolean;
  error: string | null;
}

const KEY = 'networking-studio:news';
const DAY_MS = 24 * 3600_000;

/** Companies of networking events in the next 14 days (from the classifier), most urgent first. */
export function upcomingCompanies(events: UserEvent[], classified: Record<string, ClassifiedEvent>, now = Date.now()): string[] {
  const out: string[] = [];
  for (const ev of [...events].sort((a, b) => a.start.localeCompare(b.start))) {
    const t = Date.parse(ev.start);
    if (!(t >= now && t <= now + 14 * DAY_MS)) continue;
    const c = classified[ev.id];
    if (c?.hidden) continue;
    const company = (c?.classification.company || ev.company || '').trim();
    if (company && !out.includes(company)) out.push(company);
  }
  return out.slice(0, 6);
}

function readCache(key: string): { articles: Article[]; updatedAt: string } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return raw?.key === key && Array.isArray(raw.articles) ? raw : null;
  } catch {
    return null;
  }
}

export function useNews(profile: Profile, eventCompanies: string[]): NewsState {
  const body = useMemo(
    () => ({ industries: profile.industries, companies: profile.companies, roles: profile.roles, eventCompanies }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [profile.industries.join('|'), profile.companies.join('|'), profile.roles.join('|'), eventCompanies.join('|')],
  );
  const key = `${nyDateKey(new Date().toISOString())}:${JSON.stringify(body)}`;
  const [state, setState] = useState<NewsState>(() => {
    const c = readCache(key);
    return c ? { ...c, loading: false, error: null } : { articles: [], updatedAt: null, loading: true, error: null };
  });

  useEffect(() => {
    const c = readCache(key);
    if (c) {
      setState({ ...c, loading: false, error: null });
      return;
    }
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fetch('/api/news', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!alive) return;
        if (!r.ok || !Array.isArray(d?.articles)) throw new Error(d?.error ?? 'Could not load news right now.');
        setState({ articles: d.articles, updatedAt: d.updatedAt ?? new Date().toISOString(), loading: false, error: null });
        try {
          localStorage.setItem(KEY, JSON.stringify({ key, articles: d.articles, updatedAt: d.updatedAt }));
        } catch {
          /* ignore */
        }
      })
      .catch((e: unknown) => alive && setState((s) => ({ ...s, loading: false, error: e instanceof Error ? e.message : 'Could not load news right now.' })));
    return () => {
      alive = false;
    };
  }, [key, body]);
  return state;
}
