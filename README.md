# Networking Studio

> **One-line pitch:** for students who are recruiting. It reads your calendar, prepares you for every networking event with a researched brief, and helps you follow up with the people you meet.

- **Builder:** `mv3016` · NYU Stern "Building with AI" (Fall 2026) · **Lane:** Beginner
- **Live app (Build 5, launched):** https://networking-studio.onrender.com. Google sign-in is in testing mode, so only invited test users can log in. "Explore the demo" works for anyone.
- **Product Page & Living PRD:** https://building-with-ai-f26.github.io/mv3016-networking-studio/ (final PRD v5, the Track A evals, the build log and the 2-minute video)
- **Security audit:** [`SECURITY.md`](./SECURITY.md)

## Current status: Build 5 (due Dec 7): launched

- **Live and operated:** build and runtime logs on Render, a tested rollback (previous release live in ~15–20 s), the running release in Settings and `/api/health`, keys only in environment variables, the Supabase secret key rotated, prepaid AI credit with no auto-reload plus a $5 monthly app budget. Details in [`SECURITY.md`](./SECURITY.md).
- **Try it without an account:** https://networking-studio.onrender.com/calendar?showcase=1 (a fictional showcase week with real companies and invented people).
- **Product polish:** Done on follow-up tasks, a closed-by-default To do with an "N pending" badge, "Stop using Gmail", a cleaner calendar and Settings, a new app icon.

### Build 4 (Nov 30): Track A evals

Every AI output was measured with a rubric on 40 fixed test inputs (20 calendar events, 20 briefs; normal, messy and adversarial), before and after, with a blind AI judge for briefs. Results and method: PRD v4 on the Product Page and [`app/evals/`](./app/evals/).
- **Finding networking events:** 7.5 → **9.9/10** with the same cheap model (safe filters first, then the AI reads every other event).
- **Briefs:** 12.8 → **17.1/20** and 20 → **0** invented facts, by writing with Gemini 4 Hydrogen (research stays on Gemini 3.8 Flash + Google Search).
- Also new: a shorter brief (3 key ideas first, details behind a click) and real Industry News, updated daily.

### Build 3 (Nov 23)

The core workflow works end to end on a live app with real inputs:

1. **Sign in with Google.** The app reads your Google Calendar (read-only) from the last 4 weeks to 2 weeks ahead, and shows only networking events.
2. **Researched AI brief.** A research agent with Gemini and Google Search writes it. Every fact has a number that opens its source. It can include related Gmail emails.
3. **Follow-up.** People you met wait in Contacts → To do. Connect on LinkedIn or by email, or dismiss them. Email drafts are sent only after you confirm. Contacts track emails exchanged, the last interaction and follow-up tasks.
4. **Discover.** Real in-person NYC events that fit your goals, from Eventbrite, Luma, Meetup and your club newsletters.

Stack:
- React + TypeScript + Vite.
- A Node server on **Render** that holds every key.
- **Supabase** Postgres, server-only, with Row Level Security.
- Gemini, and PostHog with masked session replay.

There are 186 automated tests.

## Repository map

| File / folder | Purpose |
| --- | --- |
| [`docs/index.html`](./docs/index.html) | Public Product Page: pitch, living PRD (v3), weekly build log, screenshots (demo data only). |
| [`app/`](./app/) | The app: React frontend (`src/`) and Node server (`server/`). See [`app/README.md`](./app/README.md). |
| [`AGENTS.md`](./AGENTS.md) | Project structure, setup, commands, **Shipping (deploy to Render)**, "Ask me first" and rules from real mistakes. |
| [`app/evals/`](./app/evals/) | Build 4 Track A evals: test cases, rubrics, scripts and every result. |
| [`SECURITY.md`](./SECURITY.md) | Security audit (Build 3, reviewed in Build 4): access control, secrets, storage, backups, spending caps and rate limits, npm audit, attack review. |
| [`supabase/migrations/`](./supabase/migrations/) | Database schema (RLS on every table). |
| [`Intent.md`](./Intent.md), [`Plan.md`](./Plan.md), [`journal/`](./journal/) | Drafting aids. |
| [`SPONSOR_MEMO.md`](./SPONSOR_MEMO.md) | Sponsor memo (due Dec 14). |

## Run it locally

```bash
git clone https://github.com/building-with-ai-f26/mv3016-networking-studio.git
cd mv3016-networking-studio/app
npm install
npm run dev        # app at http://localhost:5173 + server on :8787
npm test           # 186 tests, no API cost
```

Keys go only in `app/.env` (git-ignored). The template is in `.env.example`. Full setup and deploy steps are in [`AGENTS.md`](./AGENTS.md).
