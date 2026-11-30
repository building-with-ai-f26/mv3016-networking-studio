// Types for news.mjs so the TypeScript tests can import it.
export interface NewsInput { industries: string[]; companies: string[]; roles: string[]; eventCompanies: string[] }
export interface Headline { title: string; source: string; url: string; date: string; query: string; kind: string }
export function validateNewsInput(body: unknown): { input?: NewsInput; error?: string };
export function buildQueries(input: NewsInput): Array<{ q: string; kind: string; label: string }>;
export function rssUrl(q: string): string;
export function parseRss(xml: string, now?: number): Array<Omit<Headline, 'query' | 'kind'>>;
export function fetchHeadlines(queries: Array<{ q: string; kind: string; label: string }>, opts?: { fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: number }): Promise<Headline[]>;
export function buildPickRequest(items: Headline[], input: NewsInput): Record<string, unknown>;
export function parsePicks(data: unknown, items: Headline[], input: NewsInput): { articles: import('../src/types').Article[]; usage: { inputTokens: number; outputTokens: number } };
export function toArticle(it: Headline, industry: string, tags?: string[], whyItMatters?: string): import('../src/types').Article;
export function fallbackArticles(items: Headline[], input: NewsInput): import('../src/types').Article[];
export function cacheKey(input: NewsInput, now?: Date): string;
