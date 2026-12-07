import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ARTICLE_SIZE, findFreeSlot, layoutCluster } from '../lib/labLayout';
import { STORAGE_KEY } from '../services/storage';
import { renderApp } from './renderApp';

const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!);

describe('lab layout', () => {
  it('auto layout has no overlaps for a full cluster', () => {
    const ids = Array.from({ length: 14 }, (_, i) => `a${i}`);
    const pos = Object.values(layoutCluster(ids, {}));
    for (let i = 0; i < pos.length; i++)
      for (let j = i + 1; j < pos.length; j++) {
        const overlap = Math.abs(pos[i].x - pos[j].x) < ARTICLE_SIZE.w && Math.abs(pos[i].y - pos[j].y) < ARTICLE_SIZE.h;
        expect(overlap).toBe(false);
      }
  });
  it('a new position avoids user-moved nodes', () => {
    const taken = [{ x: -260, y: -150 }, { x: 250, y: -150 }];
    const slot = findFreeSlot(taken);
    expect(taken.some((t) => t.x === slot.x && t.y === slot.y)).toBe(false);
  });
});

// Fictional live-news answer from /api/news (real ones come from Google News).
const LIVE = {
  id: 'n-test1', title: 'Payments network launches agent checkout pilot', industry: 'Fintech & Payments', tags: ['Payments'], date: '2026-11-28',
  summary: 'Example Wire · found by searching “Mastercard”.', whyItMatters: 'A concrete product bet to ask a PM about.', illustrative: false,
  sourceUrl: 'https://news.google.com/rss/articles/abc', sourceLabel: 'Example Wire',
};
function mockNews(articles = [LIVE]) {
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => (url === '/api/news' ? new Response(JSON.stringify({ articles, updatedAt: '2026-11-29T12:00:00Z' })) : new Response('{}', { status: 404 })));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('Industry News', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('shows real headlines that link to the article, with the AI note label', async () => {
    const fetchMock = mockNews();
    renderApp('/news');
    const link = await screen.findByRole('link', { name: LIVE.title });
    expect(link).toHaveAttribute('href', LIVE.sourceUrl);
    expect(screen.getByText(LIVE.whyItMatters)).toBeInTheDocument();
    expect(screen.getByText(/Real headlines from Google News/)).toBeInTheDocument();
    expect(screen.queryByText(/^Example:/)).not.toBeInTheDocument(); // no illustrative articles in New
    const body = JSON.parse(fetchMock.mock.calls.find((c) => c[0] === '/api/news')![1]!.body as string);
    expect(body.industries.length).toBeGreaterThan(0);
  });

  it('saving a real article adds one Saved card; unsaving removes it', async () => {
    mockNews();
    const user = userEvent.setup();
    renderApp('/news');
    await user.click(await screen.findByRole('button', { name: `Save: ${LIVE.title}` }));
    expect(stored().savedArticleIds.filter((id: string) => id === LIVE.id)).toHaveLength(1);
    expect(stored().savedArticles.map((a: { id: string }) => a.id)).toEqual([LIVE.id]);

    await user.click(screen.getByRole('tab', { name: /Saved/ }));
    expect(screen.getAllByTestId('article-card')).toHaveLength(7);
    expect(screen.getAllByText(LIVE.title)).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: `Unsave: ${LIVE.title}` }));
    expect(screen.queryByText(LIVE.title)).not.toBeInTheDocument();
    expect(stored().savedArticles).toEqual([]);
  });

  it('shows an honest error when news cannot load (never fake articles)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'Could not load news right now. Try again later.' }), { status: 502 })));
    renderApp('/news');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load news right now');
    expect(screen.queryAllByTestId('article-card')).toHaveLength(0);
  });

  it('has only New and Saved tabs (no Lab), keeps the tab in the URL and shows the Saved empty state', async () => {
    mockNews();
    const user = userEvent.setup();
    renderApp('/news?tab=saved');
    expect(screen.getAllByRole('tab').map((t) => t.textContent?.replace(/\d+/g, '').trim())).toEqual(['New', 'Saved']);
    expect(screen.queryByText(/Lab lives/)).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Saved/ })).toHaveAttribute('aria-selected', 'true');
    for (const b of screen.getAllByRole('button', { name: /^Unsave:/ })) await user.click(b);
    expect(screen.getByText(/Nothing saved yet/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Explore news' }));
    expect(screen.getByRole('tab', { name: /New/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('a saved demo example opens a drawer with an honest no-source message', async () => {
    mockNews();
    const user = userEvent.setup();
    renderApp('/news?tab=saved');
    await user.click(screen.getAllByRole('button', { name: /^Open summary:/ })[0]);
    const d = screen.getByRole('dialog');
    expect(within(d).getByText('Illustrative article. Original source unavailable in this demo.')).toBeInTheDocument();
    expect(within(d).queryByText('Read full article')).not.toBeInTheDocument();
  });
});
