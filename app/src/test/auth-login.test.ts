// "Log in" must not create a session for a Google account that never used "Create account" (Build 5).
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

process.env.NS_TEST_NO_DOTENV = '1';
process.env.NS_DATA_DIR = mkdtempSync(join(tmpdir(), 'ns-auth-'));
process.env.GOOGLE_CLIENT_ID = 'test-client';
process.env.GOOGLE_CLIENT_SECRET = 'test-secret';

function fakeGoogle(email: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.startsWith('https://oauth2.googleapis.com/token')) return new Response(JSON.stringify({ access_token: 'at', refresh_token: 'rt', expires_in: 3600, scope: 'openid email profile' }));
      if (url.startsWith('https://openidconnect.googleapis.com/v1/userinfo')) return new Response(JSON.stringify({ email, email_verified: true, name: 'Test User' }));
      return new Response('{}', { status: 404 });
    }),
  );
}

async function callback(step: 'login' | 'signup') {
  const { handleCallback } = await import('../../server/google.mjs');
  const state = `${step}.abc123`;
  const req = { headers: { cookie: `ns_oauth_state=${state}~verifier` } };
  const out: { status?: number; headers?: Record<string, unknown> } = {};
  const res = { writeHead: (status: number, headers: Record<string, unknown>) => Object.assign(out, { status, headers }), end: () => {} };
  await handleCallback(req as never, res as never, new URL(`http://localhost:8787/auth/google/callback?state=${state}&code=c`));
  return out;
}

describe('Log in requires an account created first', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('Log in with a new Google account goes back to the login page with "no-account" and no session cookie', async () => {
    fakeGoogle('new.person@example.com');
    const out = await callback('login');
    expect(out.headers?.Location).toMatch(/\/login\?google=no-account$/);
    expect(JSON.stringify(out.headers?.['Set-Cookie'] ?? '')).not.toContain('ns_sid=');
  });

  it('Create account works, and after that Log in works too', async () => {
    fakeGoogle('signed.up@example.com');
    const created = await callback('signup');
    expect(created.headers?.Location).not.toMatch(/no-account/);
    expect(JSON.stringify(created.headers?.['Set-Cookie'])).toContain('ns_sid=');
    const login = await callback('login');
    expect(login.headers?.Location).not.toMatch(/no-account/);
    expect(JSON.stringify(login.headers?.['Set-Cookie'])).toContain('ns_sid=');
  });
});
