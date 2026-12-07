import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { onboardedAccountState, renderApp } from './renderApp';

const groupOrder = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent ?? '').filter((t) => t.startsWith('#'));

describe('Settings', () => {
  it('priority changes persist and reorder news groups', async () => {
    const user = userEvent.setup();
    const first = renderApp('/settings');
    await user.click(screen.getByRole('button', { name: 'Move Industrial Technology up' }));
    await user.click(screen.getByRole('button', { name: 'Move Industrial Technology up' }));
    await user.click(screen.getByRole('button', { name: 'Move Industrial Technology up' }));
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByText('Settings saved')).toBeInTheDocument();
    first.unmount();

    renderApp('/news?tab=saved'); // saved articles cover all 4 industries (New shows live news)
    expect(groupOrder()).toEqual(['#1Industrial Technology', '#2Fintech & Payments', '#3Technology & AI', '#4Media & Entertainment']);
  });

  it('Cancel discards unsaved changes', async () => {
    const user = userEvent.setup();
    renderApp('/settings');
    const name = screen.getByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Someone Else');
    await user.click(screen.getByRole('button', { name: 'Move Product Strategy up' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Alex');
    expect(screen.getByRole('button', { name: 'Move Product Management up' })).toBeDisabled();
  });

  it('prevents case-insensitive duplicate companies and validates required fields', async () => {
    const user = userEvent.setup();
    renderApp('/settings');
    await user.type(screen.getByLabelText('Add a target company'), 'siemens{enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('already on your list');
    await user.clear(screen.getByLabelText('Name'));
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByText('Name is required.')).toBeInTheDocument();
  });

  it('Google: shows sign-in when configured, then connect calendar, sign out and disconnect', async () => {
    let me = { configured: true, signedIn: false, email: null as string | null, calendarConnected: false };
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/state') return new Response(JSON.stringify({ state: onboardedAccountState() }));
      if (url === '/api/me') return new Response(JSON.stringify(me));
      if (url === '/auth/disconnect') return new Response('{"ok":true}');
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);
    renderApp('/settings');
    expect(await screen.findByRole('link', { name: 'Sign in with Google' })).toHaveAttribute('href', '/auth/google/start?step=signin');
    cleanup();

    me = { configured: true, signedIn: true, email: 'student@example.com', calendarConnected: false };
    const user = userEvent.setup();
    renderApp('/settings');
    expect(await screen.findByRole('link', { name: 'Connect Google Calendar' })).toHaveAttribute('href', '/auth/google/start?step=calendar');
    await user.click(screen.getByRole('button', { name: 'Disconnect' }));
    expect(fetchMock).toHaveBeenCalledWith('/auth/disconnect', expect.objectContaining({ method: 'POST' }));
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument(); // back to the login screen
    vi.unstubAllGlobals();
  });

  it('Gmail: "Stop using Gmail" turns it off in the app and offers Connect Gmail again; no simulated reminder settings', async () => {
    const me = { configured: true, signedIn: true, email: 'student@example.com', calendarConnected: true, gmailConnected: true };
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/state') return new Response(JSON.stringify({ state: onboardedAccountState() }));
      if (url === '/api/me') return new Response(JSON.stringify(me));
      if (url === '/api/gmail/stop') return new Response('{"ok":true}');
      if (url === '/api/calendar/events') return new Response(JSON.stringify({ events: [] }));
      return new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderApp('/settings');
    await user.click(await screen.findByRole('button', { name: 'Stop using Gmail' }));
    expect(fetchMock).toHaveBeenCalledWith('/api/gmail/stop', expect.objectContaining({ method: 'POST' }));
    expect(await screen.findByRole('link', { name: 'Connect Gmail' })).toHaveAttribute('href', '/auth/google/start?step=gmail');
    expect(screen.queryByText(/Preview reminder email/)).not.toBeInTheDocument();
    expect(screen.queryByText(/48 hours before each event/)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Removed events' })).not.toBeInTheDocument();
    expect(screen.queryByText(/CampusGroups calendar/)).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('reset demo data requires confirmation and restores samples', async () => {
    const user = userEvent.setup();
    renderApp('/settings');
    await user.click(screen.getByRole('button', { name: 'Remove Siemens' }));
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await user.click(screen.getByRole('button', { name: /Reset demo data/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('button', { name: 'Remove Siemens' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Reset demo data/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reset demo data' }));
    expect(screen.getByRole('button', { name: 'Remove Siemens' })).toBeInTheDocument();
  });
});

describe('Storage fallback', () => {
  it('recovers from corrupt saved data', () => {
    localStorage.setItem('networking-studio:v1', '{not json');
    renderApp('/calendar');
    expect(screen.getByText(/could not be read, so the sample data was restored/)).toBeInTheDocument();
    expect(screen.getAllByTestId(/^event-/)).toHaveLength(4);
  });
});

describe('Industries and roles: type to search, similar suggestions, add your own (Build 5)', () => {
  it('“Finte” suggests Fintech & Payments plus similar industries; “consultant” finds Management Consulting; anything else can be added', async () => {
    const { searchCatalog, similarTo, INDUSTRY_CATALOG, ROLE_CATALOG } = await import('../data/taxonomy');
    const fin = searchCatalog(INDUSTRY_CATALOG, 'Finte');
    expect(fin[0].name).toBe('Fintech & Payments');
    expect(similarTo(INDUSTRY_CATALOG, fin)).toContain('Banking & Financial Services');
    expect(searchCatalog(ROLE_CATALOG, 'consultant')[0].name).toBe('Management Consulting');
    expect(searchCatalog(ROLE_CATALOG, 'investment banker')[0].name).toBe('Investment Banking');
    expect(searchCatalog(ROLE_CATALOG, 'partner')[0].name).toBe('Partnerships');

    const user = userEvent.setup();
    renderApp('/settings');
    const box = screen.getByLabelText(/Add roles: type to search/);
    await user.type(box, 'Space robotics');
    await user.click(screen.getByRole('button', { name: 'Add “Space robotics”' }));
    expect(screen.getByRole('button', { name: 'Remove Space robotics' })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Add industries: type to search/), 'Finte');
    await user.click(screen.getByRole('button', { name: 'Add Banking & Financial Services' }));
    expect(screen.getByRole('button', { name: 'Remove Banking & Financial Services' })).toBeInTheDocument();
  });
});
