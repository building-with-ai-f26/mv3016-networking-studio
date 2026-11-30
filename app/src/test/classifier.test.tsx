import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildClassifyRequest, parseClassifyResponse, validateClassifyInput } from '../../server/classify.mjs';
import { aiClassifyInput, classifyByRules, companiesFromAttendees, companyFromDomain, companyFromText, fallbackForAmbiguous, keywordGuess, personFromTitle } from '../lib/classifier';
import type { GoogleAttendee, UserEvent } from '../types';
import { onboardedAccountState, renderApp, sameWeekBase } from './renderApp';

const me: GoogleAttendee = { domain: 'stern.nyu.edu', name: '', self: true, organizer: false, responseStatus: 'accepted' };
const guest = (email: string): GoogleAttendee => ({ domain: email.split('@')[1], name: '', self: false, organizer: true, responseStatus: 'accepted' });

function gev(title: string, opts: Partial<NonNullable<UserEvent['google']>> = {}): UserEvent {
  return {
    id: `g-${title}`,
    title,
    start: '2026-11-18T16:00:00-05:00',
    end: '2026-11-18T17:00:00-05:00',
    location: '',
    type: 'Other',
    company: '',
    person: '',
    role: '',
    notes: '',
    source: 'google',
    google: { description: '', allDay: false, eventType: 'default', recurringEventId: null, selfResponse: 'accepted', attendees: [me, guest('host@stern.nyu.edu')], ...opts },
  };
}
const ctx = { targetCompanies: ['Spotify', 'Siemens'] };
// The keyword rules are now only the first guess shown while the AI answers (Build 4).
const typeOf = (ev: UserEvent) => keywordGuess(ev, ctx)?.type ?? 'ambiguous';

describe('Networking classifier: safe filters first, then the AI (Build 4 eval)', () => {
  it.each(['Coffee chat with Jordan Lee', 'Info sess – JPM AM', 'chat w/ priya - amzn', 'Café con Ana', 'Corporate Finance Recitation', 'Dentist'])('“%s” is not decided by rules: the AI reads it', (title) => {
    expect(classifyByRules(gev(title), ctx)).toBeNull();
  });
  it('hides without AI: recurring series, all-day, declined, out-of-office, focus time, course codes and spam', () => {
    expect(classifyByRules(gev('Coffee chat with Sam', { recurringEventId: 's1' }), ctx)?.type).toBe('not_networking');
    expect(classifyByRules(gev('TECH-GB 2160 Building with AI'), ctx)?.type).toBe('not_networking');
    expect(classifyByRules(gev('🎉 You won! Claim your networking prize'), ctx)?.reason).toMatch(/spam/);
    expect(classifyByRules(gev('Coffee chat', { allDay: true }), ctx)?.type).toBe('not_networking');
  });
  it('tells the AI when every other guest is a classmate', () => {
    expect(aiClassifyInput(gev('Coffee chat w/ Sam re: Product Club', { attendees: [me, guest('sam@stern.nyu.edu')] }), ctx).schoolOnly).toBe(true);
    expect(aiClassifyInput(gev('Lunch', { attendees: [me, guest('carlos@bbva.com')] }), ctx).schoolOnly).toBe(false);
  });
  it('never takes a company or an interview stage as a person; reads short domains as company names', () => {
    expect(personFromTitle('Alumni Breakfast with Goldman Sachs', ['Goldman Sachs'])).toBe('');
    expect(personFromTitle('Netflix Superday – Final Round', ['Netflix'])).toBe('');
    expect(companyFromDomain('gs.com')).toBe('Goldman Sachs');
  });
});

describe('Networking classifier: keyword first guess', () => {
  it.each([
    ['TECH-GB 2160 Lecture', 'not_networking'],
    ['Corporate Finance Recitation', 'not_networking'],
    ['Section 3 midterm exam', 'not_networking'],
    ['Office hours with professor', 'not_networking'],
    ['Coffee chat with Jordan Lee', 'coffee_chat'],
    ['Ana <> Jordan', 'coffee_chat'],
    ['Mock interview with career coach', 'mock_interview'],
    ['Spotify interview - round 2', 'interview'],
    ['Career Panel: Inside Go-to-Market Roles', 'career_panel'],
    ['STA: Lunch and Learn with Taylor Brooks', 'company_presentation'],
    ['DevSummit [Corp Rel - Sponsors]', 'not_networking'],
    ['STA Board Meeting', 'not_networking'],
    ['Civic Board Fellows Interview', 'not_networking'],
    ['EFL Fellow orientation', 'not_networking'],
    ['Sam / Maya - Weekly Connect', 'not_networking'],
    ['Siemens Info Session', 'company_presentation'],
    ['Media & Sports Alumni Mixer', 'networking_event'],
    ['Recruiting happy hour', 'networking_event'],
    ['Stern Tech Trek: Bay Area', 'networking_event'],
  ])('“%s” → %s', (title, expected) => {
    expect(typeOf(gev(title))).toBe(expected);
  });

  it('excludes all-day, declined, out-of-office and focus time events', () => {
    expect(typeOf(gev('Coffee chat', { allDay: true }))).toBe('not_networking');
    expect(typeOf(gev('Coffee chat', { selfResponse: 'declined' }))).toBe('not_networking');
    expect(typeOf(gev('OOO', { eventType: 'outOfOffice' }))).toBe('not_networking');
    expect(typeOf(gev('Deep work', { eventType: 'focusTime' }))).toBe('not_networking');
  });

  it('treats recurring meetings as not networking (safe filter)', () => {
    expect(typeOf(gev('Coffee chat with Sam', { recurringEventId: 'series1' }))).toBe('not_networking');
  });

  it('excludes events with no other attendees, unless the title has a networking signal', () => {
    expect(typeOf(gev('Read case for Thursday', { attendees: [me] }))).toBe('not_networking');
    expect(typeOf(gev('Coffee chat with Sam', { attendees: [me] }))).toBe('coffee_chat');
  });

  it('sends ambiguous events (company attendee, no clear type) to the AI, with a sensible fallback', () => {
    const ev = gev('Catch up', { attendees: [me, guest('jordan@meta.com')] });
    expect(classifyByRules(ev, ctx)).toBeNull();
    expect(fallbackForAmbiguous(ev, ctx)).toMatchObject({ type: 'networking_event', company: 'Meta' });
  });

  it.each([
    ['Alumni Insights: Jordan Lee, Product Strategy at Spotify', 'Jordan Lee', 'Spotify'],
    ['Fireside chat - Priya Nair (Stripe)', 'Priya Nair', 'Stripe'],
    ['TJ Park, VP Growth @ Duolingo', 'TJ Park', 'Duolingo'],
    ['Lunch with a speaker from Meta', '', 'Meta'],
    ['Siemens Info Session: Careers in Industrial Tech', '', 'Siemens'],
    ['A Day in the Life: AI', '', ''],
    ['Career Panel: Inside Go-to-Market Roles', '', ''],
  ])('reads name and company from “%s”', (title, person, company) => {
    expect(personFromTitle(title)).toBe(person);
    expect(companyFromText(title)).toBe(company);
  });

  it('asks only when the person or their company is unknown after the AI read the event', async () => {
    const { missingDetails, knownDetails } = await import('../lib/eventDetails');
    const ex = (people: Array<{ name: string; role: string; company: string; source: string }>, companies: Array<{ name: string; source: string }>) => ({ people, companies, topic: '', fingerprint: 'f', at: '' });
    const ev = gev('STA Conference [Hassan - Alex]', { description: 'A long description with logistics only, no names and no companies at all, just rooms and RSVP details.' });
    // A long description is not enough: what matters is whether a person and a company were found.
    expect(missingDetails(ev, undefined, undefined, ex([], []))).toEqual(['person', 'company']);
    expect(missingDetails(ev, undefined, undefined, ex([{ name: 'Hassan Khan', role: '', company: '', source: 'attendees' }], []))).toEqual(['company']);
    expect(missingDetails(gev('Presentation: Siemens: Company Overview'), undefined, undefined, ex([], [{ name: 'Siemens', source: 'title' }]))).toEqual(['person']);
    const both = ex([{ name: 'Jordan Lee', role: 'Advertising Strategy', company: 'Spotify', source: 'title' }], [{ name: 'Spotify', source: 'title' }]);
    expect(missingDetails(gev('Alumni Insights: Jordan Lee, Advertising Strategy at Spotify'), undefined, undefined, both)).toEqual([]);
    expect(knownDetails(gev('x'), undefined, undefined, both)).toMatchObject({ person: 'Jordan Lee', personSource: 'title', company: 'Spotify', companySource: 'title' });
    // What you confirm always wins.
    expect(missingDetails(ev, undefined, { company: 'Acme', person: 'Hassan Khan', role: '', topic: '', extra: '', confirmedAt: 'x' }, ex([], []))).toEqual([]);
  });

  it('extracts the company from non-school email domains and the person from the title', () => {
    expect(companyFromDomain('meta.com')).toBe('Meta');
    expect(companyFromDomain('mail.spotify.co.uk')).toBe('Spotify');
    expect(companiesFromAttendees(gev('x', { attendees: [me, guest('a@gmail.com'), guest('b@nyu.edu'), guest('c@siemens.com')] }))).toEqual(['Siemens']);
    expect(personFromTitle('Coffee chat with Jordan Lee')).toBe('Jordan Lee');
    expect(personFromTitle('Ana <> Jordan')).toBe('Jordan');
  });
});

describe('Networking classifier: AI step (server helpers)', () => {
  it('never sends emails and asks for strict JSON', () => {
    const { input } = validateClassifyInput({ title: 'Catch up', description: 'x', attendeeCompanies: ['Meta'], attendeeCount: 2, targetCompanies: [] });
    const req = buildClassifyRequest(input!, { model: 'gemini-3.5-flash-lite' });
    expect(req.contents[0].parts[0].text).not.toMatch(/@/);
    expect(req.generationConfig).toMatchObject({ responseMimeType: 'application/json', temperature: 0 });
    const out = parseClassifyResponse({ candidates: [{ content: { parts: [{ text: '{"type":"coffee_chat","confidence":0.8,"reason":"1:1 with a PM","company":"Meta","person":"","role":""}' }] } }] });
    expect(out.result).toMatchObject({ type: 'coffee_chat', company: 'Meta' });
    expect(() => parseClassifyResponse({ candidates: [{ content: { parts: [{ text: '{"type":"party"}' }] } }] })).toThrow();
  });
});

describe('Calendar: classification badges and overrides', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('hides classes, shows networking events with a reason, and remembers overrides', async () => {
    const at = (h: number) => new Date(sameWeekBase() + h * 3600_000).toISOString();
    const mk = (id: string, title: string, extra: Record<string, unknown> = {}) => ({
      id, title, start: at(2), end: at(3), allDay: false, location: '', description: '', eventType: 'default', recurringEventId: null, selfResponse: 'accepted', status: 'confirmed',
      attendees: [{ domain: 'nyu.edu', name: '', self: true, organizer: false, responseStatus: 'accepted' }, { domain: 'nyu.edu', name: '', self: false, organizer: true, responseStatus: 'accepted' }],
      ...extra,
    });
    let saved: { classOverrides?: Record<string, string> } = {};
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === '/api/state' && init?.method === 'PUT') {
          saved = JSON.parse(String(init.body));
          return new Response('{"ok":true}');
        }
        if (url === '/api/state') return new Response(JSON.stringify({ state: onboardedAccountState() }));
        if (url === '/api/me') return new Response(JSON.stringify({ configured: true, signedIn: true, email: 'student@example.com', calendarConnected: true }));
        if (url === '/api/calendar/events') return new Response(JSON.stringify({ events: [mk('a', 'TECH-GB 2160 Lecture'), mk('b', 'Coffee chat with Sam'), mk('c', 'Weekly club sync', { recurringEventId: 'series1' })] }));
        return new Response('{}', { status: 404 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/calendar');
    const card = (await screen.findByRole('link', { name: 'Coffee chat with Sam' })).closest('article')!;
    const badge = within(card as HTMLElement).getByLabelText('Change type for Coffee chat with Sam');
    expect(badge).toHaveValue('coffee_chat');
    expect(badge).toHaveAttribute('title', 'Why: Title says “coffee chat”');
    expect(screen.queryByText('TECH-GB 2160 Lecture')).not.toBeInTheDocument();
    expect(screen.queryByText('Weekly club sync')).not.toBeInTheDocument(); // recurring
    expect(screen.queryByRole('button', { name: /Show hidden events/ })).not.toBeInTheDocument();

    // No brief yet: only the white Generate button, no Open brief.
    expect(within(card as HTMLElement).getByRole('button', { name: /Generate brief with AI/ })).toHaveClass('secondary');
    expect(within(card as HTMLElement).queryByRole('link', { name: /Open brief/ })).not.toBeInTheDocument();

    // The type menu only corrects the type (no "not networking" option).
    expect(within(badge).queryByRole('option', { name: 'Not networking' })).not.toBeInTheDocument();
    await user.selectOptions(badge, 'career_panel');
    await waitFor(() => expect(saved.classOverrides).toEqual({ 'g-b': 'career_panel' }));

    // Remove hides it; Undo brings it back.
    await user.click(screen.getByRole('button', { name: 'Remove Coffee chat with Sam' }));
    expect(screen.queryByRole('link', { name: 'Coffee chat with Sam' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('link', { name: 'Coffee chat with Sam' })).toBeInTheDocument();

    // Remove again; it is saved on the server and listed in Settings → Removed events, where Restore brings it back with its type.
    await user.click(screen.getByRole('button', { name: 'Remove Coffee chat with Sam' }));
    await waitFor(() => expect(saved.classOverrides).toEqual({ 'g-b': 'not_networking' }));
    await user.click(screen.getByRole('link', { name: 'Settings' }));
    await user.click(await screen.findByRole('button', { name: 'Restore Coffee chat with Sam' }));
    await waitFor(() => expect(saved.classOverrides).toEqual({ 'g-b': 'career_panel' }));
  });

  it('a repeating event asks "only this" or "the whole series"; Add event → From my calendar brings a hidden event back', async () => {
    const at = (h: number) => new Date(sameWeekBase() + h * 3600_000).toISOString();
    const att = [{ domain: 'nyu.edu', name: '', self: true, organizer: false, responseStatus: 'accepted' }, { domain: 'nyu.edu', name: '', self: false, organizer: true, responseStatus: 'accepted' }];
    const mk = (id: string, title: string, h: number, extra: Record<string, unknown> = {}) => ({
      id, title, start: at(h), end: at(h + 1), allDay: false, location: '', description: '', eventType: 'default', recurringEventId: null, selfResponse: 'accepted', status: 'confirmed', attendees: att, ...extra,
    });
    // Two dates of a series the user overrode to "networking", plus a class the rules hide.
    const state = { ...onboardedAccountState(), classOverrides: { 'g-s1': 'networking_event', 'g-s2': 'networking_event' } };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url === '/api/state') return new Response(JSON.stringify({ state }));
        if (url === '/api/me') return new Response(JSON.stringify({ configured: true, signedIn: true, email: 'student@example.com', calendarConnected: true }));
        if (url === '/api/calendar/events')
          return new Response(
            JSON.stringify({
              events: [
                mk('s1', 'Alumni Breakfast', 2, { recurringEventId: 'ser' }),
                mk('s2', 'Alumni Breakfast', 26, { recurringEventId: 'ser' }),
                mk('c', 'TECH-GB 2160 Lecture', 3),
                mk('old', 'Finance Recitation (last week)', -150), // hidden and in the past: not offered
              ],
            }),
          );
        return new Response('{}', { status: 404 });
      }),
    );
    const user = userEvent.setup();
    renderApp('/calendar');
    await screen.findAllByRole('link', { name: 'Alumni Breakfast' });
    await user.click(screen.getAllByRole('button', { name: 'Remove Alumni Breakfast' })[0]);
    expect(screen.getByRole('dialog', { name: 'Remove a repeating event' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'All events in this series' }));
    expect(screen.queryByRole('link', { name: 'Alumni Breakfast' })).not.toBeInTheDocument();

    // Add event → From my calendar lists hidden events (with why) and adds the chosen one back.
    await user.click(screen.getByRole('button', { name: 'Add event' }));
    expect(screen.getByRole('tab', { name: 'From my calendar' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('TECH-GB 2160 Lecture')).toBeInTheDocument();
    expect(screen.queryByText('Finance Recitation (last week)')).not.toBeInTheDocument(); // only today onwards
    await user.type(screen.getByRole('searchbox', { name: 'Search your calendar' }), 'lecture');
    expect(screen.queryByText('Alumni Breakfast')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Type for TECH-GB 2160 Lecture'), 'company_presentation');
    await user.click(screen.getByRole('button', { name: 'Add TECH-GB 2160 Lecture' }));
    expect(await screen.findByRole('link', { name: 'TECH-GB 2160 Lecture' })).toBeInTheDocument();
    expect(screen.getByLabelText('Change type for TECH-GB 2160 Lecture')).toHaveValue('company_presentation');
  });
});

describe('Briefs written with missing details', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('a ready brief whose event still lacks the company shows the hint and an "Add details and regenerate" banner', async () => {
    const start = new Date(Date.now() + 26 * 3600_000).toISOString();
    const end = new Date(Date.now() + 27 * 3600_000).toISOString();
    const event = {
      id: 'conf', title: 'Club Conference [Hassan - Alex]', start, end, allDay: false, location: '', description: '', eventType: 'default', recurringEventId: null, selfResponse: 'accepted', status: 'confirmed',
      attendees: [{ domain: 'school.edu', name: 'Alex', self: true, organizer: false, responseStatus: 'accepted' }, { domain: 'school.edu', name: 'Hassan Khan', self: false, organizer: true, responseStatus: 'accepted' }],
    };
    const fingerprint = ['Club Conference [Hassan - Alex]', '', '', '', 'Alex|school.edu,Hassan Khan|school.edu'].join('§');
    const brief = { version: 2, essentials: { summary: 'A conference meeting.', goal: '', prepareFor: [] }, people: [], companies: [], financialsToCheck: [], companyNewsToCheck: [], industryThemes: [], questionThemes: [{ theme: 'General', questions: ['Q1'] }], verifyBeforeEvent: [] };
    const state = {
      ...onboardedAccountState(),
      classOverrides: { 'g-conf': 'coffee_chat' },
      aiBriefs: { 'g-conf': { id: 'r', event: { title: 'x', datetime: '', company: '', person: '', role: '', notes: '' }, brief, usage: { inputTokens: 1, outputTokens: 1 }, costUsd: 0, model: 'm', generatedAt: start } },
      aiExtractions: { 'g-conf': { people: [{ name: 'Hassan Khan', role: '', company: '', source: 'attendees' }], companies: [], topic: '', fingerprint, at: start } },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url === '/api/state') return new Response(JSON.stringify({ state }));
        if (url === '/api/me') return new Response(JSON.stringify({ configured: true, signedIn: true, email: 'student@example.com', calendarConnected: true }));
        if (url === '/api/calendar/events') return new Response(JSON.stringify({ events: [event] }));
        return new Response('{}', { status: 404 });
      }),
    );
    const user = userEvent.setup();
    renderApp(`/calendar?week=${start.slice(0, 10)}`);
    const card = (await screen.findByRole('link', { name: 'Open brief: Club Conference [Hassan - Alex]' })).closest('article')!;
    expect(card).toHaveTextContent('Brief ready');
    expect(card).toHaveTextContent('Missing: company');
    await user.click(within(card as HTMLElement).getByRole('link', { name: /Open brief/ }));
    expect(await screen.findByText(/This brief was written without the company/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Add details and regenerate/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm details' });
    expect(dialog).toHaveTextContent('Person — Hassan Khan (from the attendees)');
    expect(dialog).toHaveTextContent('Company — not found');
  });
});
