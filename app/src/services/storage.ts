// Versioned localStorage persistence with defensive parsing.
// If storage is unavailable or corrupt, the app keeps working in memory.
import {
  SEED_CONTACTS,
  SEED_EVENTS,
  SEED_PROFILE,
  SEED_SAVED_ARTICLE_IDS,
} from '../data/seed';
import type { Article, BriefStatus, ChatMessage, Contact, LabNodePosition, PersistedState, Profile, QuestionState, ReferralStatus, UserEvent, AiBriefRun, ClassCacheEntry, EventExtraction, EventType, DiscoverEvent, DiscoverState, GoogleCalendarEvent } from '../types';

export const STORAGE_KEY = 'networking-studio:v1';

export type StorageHealth = 'ok' | 'unavailable' | 'recovered';

export function createSeedState(): PersistedState {
  const briefStatus: Record<string, BriefStatus> = {};
  for (const ev of SEED_EVENTS) briefStatus[ev.id] = ev.seedBriefStatus;
  return {
    version: 1,
    profile: structuredClone(SEED_PROFILE),
    briefStatus,
    questionState: {},
    chats: {},
    priorityCompanies: {},
    contacts: structuredClone(SEED_CONTACTS),
    savedArticleIds: [...SEED_SAVED_ARTICLE_IDS],
    labPositions: {},
    calendarConnected: false,
    userEvents: [],
    aiBriefs: {},
    classOverrides: {},
    ignoredSeries: [],
    removed: {},
    eventDetails: {},
    aiExtractions: {},
    aiClassCache: {},
    onboarded: true,
  };
}

/** Starting state for a new Google account: empty profile (filled in "Almost set!"), no sample contacts. */
export function createAccountState(name: string): PersistedState {
  return {
    ...createSeedState(),
    profile: { name, program: '', city: '', timezone: 'America/New_York', careerGoal: '', industries: [], roles: [], companies: [], showEmailPreview: true },
    contacts: [],
    savedArticleIds: [],
    onboarded: false,
  };
}

/** Developer fixture: open the app with ?fixture=storage-unavailable to see the in-memory state. */
function fixtureForcesUnavailable(): boolean {
  try {
    return new URLSearchParams(window.location.search).get('fixture') === 'storage-unavailable';
  } catch {
    return false;
  }
}

function getStorage(): Storage | null {
  if (fixtureForcesUnavailable()) return null;
  try {
    const s = window.localStorage;
    const probe = '__ns_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const strArr = (v: unknown): string[] | null => (Array.isArray(v) && v.every(isStr) ? v : null);

function parseProfile(v: unknown, fallback: Profile): Profile {
  if (!isObj(v)) return fallback;
  return {
    name: isStr(v.name) ? v.name : fallback.name,
    program: isStr(v.program) ? v.program : fallback.program,
    city: isStr(v.city) ? v.city : fallback.city,
    timezone: isStr(v.timezone) ? v.timezone : fallback.timezone,
    careerGoal: isStr(v.careerGoal) ? v.careerGoal : fallback.careerGoal,
    industries: strArr(v.industries) ?? fallback.industries,
    roles: strArr(v.roles) ?? fallback.roles,
    companies: strArr(v.companies) ?? fallback.companies,
    showEmailPreview: typeof v.showEmailPreview === 'boolean' ? v.showEmailPreview : fallback.showEmailPreview,
    ...(v.briefLanguage === 'es' || v.briefLanguage === 'en' ? { briefLanguage: v.briefLanguage } : {}),
    ...(isStr(v.background) ? { background: v.background.slice(0, 600) } : {}),
  };
}

const STATUSES: BriefStatus[] = ['scheduled', 'generating', 'ready'];
const REFERRALS: ReferralStatus[] = ['not-asked', 'yes', 'no', 'unknown'];

const DISCOVER_TYPES = ['networking', 'panel', 'conference', 'workshop', 'info_session', 'other'];
function parseDiscover(v: unknown): DiscoverState {
  const empty: DiscoverState = { events: [], lastWebAt: '', lastMailAt: '', processed: [], dismissed: [], icalUrl: '' };
  if (!isObj(v)) return empty;
  const events = Array.isArray(v.events)
    ? (v.events as unknown[])
        .filter((e): e is Record<string, unknown> => isObj(e) && isStr(e.id) && isStr(e.title) && isStr(e.start))
        .map((e) => ({
          id: e.id as string,
          title: e.title as string,
          start: e.start as string,
          end: isStr(e.end) ? e.end : '',
          venue: isStr(e.venue) ? e.venue : '',
          organizer: isStr(e.organizer) ? e.organizer : '',
          price: isStr(e.price) ? e.price : 'Not listed',
          free: e.free === true,
          type: (DISCOVER_TYPES.includes(e.type as string) ? e.type : 'other') as DiscoverEvent['type'],
          why: isStr(e.why) ? e.why : '',
          link: isStr(e.link) && /^https:\/\//.test(e.link) ? e.link : '',
          source: (['web', 'email', 'campusgroups'].includes(e.source as string) ? e.source : 'web') as DiscoverEvent['source'],
          sourceLabel: isStr(e.sourceLabel) ? e.sourceLabel : '',
          ...(isStr(e.foundAt) ? { foundAt: e.foundAt } : {}),
          ...(isStr(e.emailId) && /^[A-Za-z0-9_-]{6,40}$/.test(e.emailId) ? { emailId: e.emailId } : {}),
        }))
        .slice(0, 300)
    : [];
  return {
    events,
    lastWebAt: isStr(v.lastWebAt) ? v.lastWebAt : '',
    lastMailAt: isStr(v.lastMailAt) ? v.lastMailAt : '',
    processed: Array.isArray(v.processed) ? (v.processed as unknown[]).filter(isStr).slice(-1000) : [],
    dismissed: Array.isArray(v.dismissed) ? (v.dismissed as unknown[]).filter(isStr).slice(-1000) : [],
    icalUrl: isStr(v.icalUrl) ? v.icalUrl.slice(0, 500) : '',
    ...(isObj(v.mailStats) && isStr(v.mailStats.at)
      ? {
          mailStats: {
            at: v.mailStats.at,
            newEmails: Number(v.mailStats.newEmails) || 0,
            newsletters: Number(v.mailStats.newsletters) || 0,
            withEvents: Number(v.mailStats.withEvents) || 0,
            ...(isStr(v.mailStats.error) ? { error: v.mailStats.error } : {}),
          },
        }
      : {}),
  };
}

function parseContacts(v: unknown): Contact[] | null {
  if (!Array.isArray(v)) return null;
  const out: Contact[] = [];
  for (const c of v) {
    if (!isObj(c) || !isStr(c.id) || !isStr(c.name)) continue;
    out.push({
      id: c.id,
      name: c.name,
      role: isStr(c.role) ? c.role : '',
      company: isStr(c.company) ? c.company : '',
      lastContact: isStr(c.lastContact) && /^(\d{4}-\d{2}-\d{2})?$/.test(c.lastContact) ? c.lastContact : '',
      referral: REFERRALS.includes(c.referral as ReferralStatus) ? (c.referral as ReferralStatus) : 'unknown',
      notes: isStr(c.notes) ? c.notes : '',
      isSample: c.isSample === true,
      ...(isStr(c.email) && c.email ? { email: c.email.slice(0, 254) } : {}),
      ...(isStr(c.sourceKey) ? { sourceKey: c.sourceKey.slice(0, 300) } : {}),
      ...(isStr(c.addedAt) ? { addedAt: c.addedAt } : {}),
      ...(isStr(c.linkedinAt) ? { linkedinAt: c.linkedinAt } : {}),
      ...(isStr(c.coffeeAt) ? { coffeeAt: c.coffeeAt } : {}),
      ...(Array.isArray(c.gmailSeen) ? { gmailSeen: (c.gmailSeen as unknown[]).filter(isStr).slice(-300) } : {}),
      ...(Array.isArray(c.emailCandidates) ? { emailCandidates: (c.emailCandidates as unknown[]).filter(isStr).slice(0, 3) } : {}),
      ...(Array.isArray(c.events) ? { events: (c.events as unknown[]).filter((e): e is { eventId: string; title: string; date: string } => isObj(e) && isStr(e.eventId) && isStr(e.title) && isStr(e.date)).slice(0, 50) } : {}),
      ...(Array.isArray(c.emails)
        ? {
            emails: (c.emails as unknown[])
              .filter((e): e is { threadId: string; sentAt: string; kind: string; subject: string; repliedAt?: string; replySnippet?: string } => isObj(e) && isStr(e.threadId) && isStr(e.sentAt))
              .map((e) => ({ threadId: e.threadId, sentAt: e.sentAt, kind: isStr(e.kind) ? e.kind : 'email', subject: isStr(e.subject) ? e.subject : '', ...(isStr(e.repliedAt) ? { repliedAt: e.repliedAt } : {}), ...(isStr(e.replySnippet) ? { replySnippet: e.replySnippet } : {}) }))
              .slice(0, 50),
          }
        : {}),
      ...(Array.isArray(c.mail)
        ? {
            mail: (c.mail as unknown[])
              .filter((m): m is { id: string; threadId: string; date: string; direction: string; subject: string } => isObj(m) && isStr(m.id) && isStr(m.date))
              .map((m) => ({ id: m.id.slice(0, 40), threadId: isStr(m.threadId) ? m.threadId.slice(0, 40) : '', date: m.date, direction: (m.direction === 'sent' ? 'sent' : 'received') as 'sent' | 'received', subject: isStr(m.subject) ? m.subject.slice(0, 200) : '' }))
              .slice(-100),
          }
        : {}),
      ...(Array.isArray(c.doneTasks) ? { doneTasks: (c.doneTasks as unknown[]).filter(isStr).map((x) => x.slice(0, 120)).slice(-100) } : {}),
      ...(Array.isArray(c.history)
        ? {
            history: (c.history as unknown[])
              .filter((h): h is { at: string; type: string; text: string; link?: unknown } => isObj(h) && isStr(h.at) && isStr(h.type) && isStr(h.text))
              .map((h) => ({
                at: h.at,
                type: (['met', 'added', 'linkedin', 'email', 'reply', 'coffee', 'note'].includes(h.type) ? h.type : 'note') as NonNullable<Contact['history']>[number]['type'],
                text: h.text.slice(0, 500),
                // Only links to the user's own Gmail.
                ...(isStr(h.link) && /^https:\/\/mail\.google\.com\/mail\/u\/0\/#all\/[A-Za-z0-9_-]{6,40}$/.test(h.link) ? { link: h.link } : {}),
              }))
              .slice(-200),
          }
        : {}),
    });
  }
  return out;
}

function parseRecord<T>(v: unknown, item: (x: unknown) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObj(v)) return out;
  for (const [k, x] of Object.entries(v)) {
    const parsed = item(x);
    if (parsed !== null) out[k] = parsed;
  }
  return out;
}

const parseQuestionState = (x: unknown): QuestionState | null => {
  if (!isObj(x)) return null;
  const shownIds = strArr(x.shownIds);
  const savedIds = strArr(x.savedIds);
  if (!shownIds || !savedIds) return null;
  const focus = ['all', 'strategy', 'role', 'career'].includes(x.focus as string) ? (x.focus as QuestionState['focus']) : 'all';
  return { shownIds, savedIds, focus };
};

const parseChat = (x: unknown): ChatMessage[] | null => {
  if (!Array.isArray(x)) return null;
  return x.filter(
    (m): m is ChatMessage =>
      isObj(m) && isStr(m.id) && isStr(m.eventId) && (m.role === 'user' || m.role === 'assistant') && isStr(m.text) && isStr(m.createdAt),
  );
};

const parsePosition = (x: unknown): LabNodePosition | null =>
  isObj(x) && isStr(x.articleId) && Number.isFinite(x.x) && Number.isFinite(x.y)
    ? { articleId: x.articleId, x: x.x as number, y: x.y as number }
    : null;

const EVENT_TYPES: EventType[] = ['Mock interview', 'Networking night', 'Career panel', 'Company presentation', 'Coffee chat', 'Interview', 'Other'];

/** Saved Google Calendar events (last month). Only the cleaned fields the server sends; attendee emails are never kept. */
function parseCalendarCache(v: unknown): GoogleCalendarEvent[] {
  if (!Array.isArray(v)) return [];
  const str = (x: unknown, max = 2000) => (isStr(x) ? x.slice(0, max) : '');
  return v
    .filter((e): e is Record<string, unknown> => isObj(e) && isStr(e.id) && isStr(e.start) && !Number.isNaN(Date.parse(e.start)))
    .slice(-600)
    .map((e) => ({
      id: str(e.id, 300),
      title: str(e.title, 300),
      start: str(e.start, 40),
      end: str(e.end, 40),
      location: str(e.location, 300),
      status: str(e.status, 20) || 'confirmed',
      description: str(e.description),
      allDay: e.allDay === true,
      eventType: str(e.eventType, 40) || 'default',
      recurringEventId: isStr(e.recurringEventId) ? e.recurringEventId.slice(0, 300) : null,
      selfResponse: isStr(e.selfResponse) ? e.selfResponse.slice(0, 20) : null,
      attendees: Array.isArray(e.attendees)
        ? (e.attendees as unknown[]).filter(isObj).slice(0, 100).map((a) => ({ name: str(a.name, 200), domain: str(a.domain, 200), self: a.self === true, organizer: a.organizer === true, responseStatus: str(a.responseStatus, 20) }))
        : [],
      organizerName: str(e.organizerName, 200),
      organizerDomain: str(e.organizerDomain, 200),
      online: e.online === true,
    }));
}

function parseUserEvents(v: unknown): UserEvent[] {
  if (!Array.isArray(v)) return [];
  const out: UserEvent[] = [];
  for (const e of v) {
    if (!isObj(e) || !isStr(e.id) || !isStr(e.title) || !isStr(e.start) || !isStr(e.end) || Number.isNaN(Date.parse(e.start))) continue;
    const s = (k: string) => (isStr(e[k]) ? (e[k] as string) : '');
    out.push({
      id: e.id,
      title: e.title,
      start: e.start,
      end: Number.isNaN(Date.parse(e.end)) ? e.start : e.end,
      location: s('location'),
      type: EVENT_TYPES.includes(e.type as EventType) ? (e.type as EventType) : 'Other',
      company: s('company'),
      person: s('person'),
      role: s('role'),
      notes: s('notes'),
      source: 'manual',
    });
  }
  return out;
}

/** AI briefs come from our own server; keep only the ones with the expected shape. */
const parseAiBriefRun = (x: unknown): AiBriefRun | null =>
  isObj(x) && isStr(x.id) && isObj(x.brief) && isObj(x.event) && isObj(x.usage) && isStr(x.model) && isStr(x.generatedAt) && [2, 3].includes((x.brief as Record<string, unknown>).version as number) && Array.isArray((x.brief as Record<string, unknown>).questionThemes)
    ? (x as unknown as AiBriefRun)
    : null;

/** Saved real news: only plain text fields and Google News links. */
export function parseSavedArticles(x: unknown): Article[] {
  if (!Array.isArray(x)) return [];
  const out: Article[] = [];
  for (const a of x.slice(0, 300)) {
    if (!isObj(a) || !isStr(a.id) || !isStr(a.title) || !isStr(a.sourceUrl) || !/^https:\/\/news\.google\.com\//.test(a.sourceUrl)) continue;
    out.push({
      id: a.id.slice(0, 40),
      title: a.title.slice(0, 240),
      industry: isStr(a.industry) ? a.industry.slice(0, 60) : 'Industry news',
      tags: (strArr(a.tags) ?? []).slice(0, 3).map((t) => t.slice(0, 30)),
      date: isStr(a.date) ? a.date.slice(0, 10) : '',
      summary: isStr(a.summary) ? a.summary.slice(0, 300) : '',
      whyItMatters: isStr(a.whyItMatters) ? a.whyItMatters.slice(0, 300) : '',
      illustrative: false,
      sourceUrl: a.sourceUrl.slice(0, 1000),
      sourceLabel: isStr(a.sourceLabel) ? a.sourceLabel.slice(0, 80) : 'Google News',
    });
  }
  return out;
}

/** Parse untrusted JSON into a valid state, falling back to seed values field by field. */
export function parseState(raw: unknown): PersistedState | null {
  if (!isObj(raw) || raw.version !== 1) return null;
  const seed = createSeedState();
  const briefStatus = { ...seed.briefStatus };
  if (isObj(raw.briefStatus)) {
    for (const [k, s] of Object.entries(raw.briefStatus)) {
      if (k in briefStatus && STATUSES.includes(s as BriefStatus)) briefStatus[k] = s as BriefStatus;
    }
  }
  return {
    version: 1,
    discover: parseDiscover(raw.discover),
    calendarCache: parseCalendarCache(raw.calendarCache),
    savedArticles: parseSavedArticles(raw.savedArticles),
    dismissedSuggestions: Array.isArray(raw.dismissedSuggestions) ? (raw.dismissedSuggestions as unknown[]).filter(isStr).slice(-2000) : [],
    profile: parseProfile(raw.profile, seed.profile),
    briefStatus,
    questionState: parseRecord(raw.questionState, parseQuestionState),
    chats: parseRecord(raw.chats, parseChat),
    priorityCompanies: parseRecord(raw.priorityCompanies, strArr),
    contacts: parseContacts(raw.contacts) ?? seed.contacts,
    savedArticleIds: Array.from(new Set(strArr(raw.savedArticleIds) ?? seed.savedArticleIds)),
    labPositions: parseRecord(raw.labPositions, parsePosition),
    calendarConnected: raw.calendarConnected === true,
    userEvents: parseUserEvents(raw.userEvents),
    aiBriefs: parseRecord(raw.aiBriefs, parseAiBriefRun),
    classOverrides: parseRecord(raw.classOverrides, (x) => (isStr(x) ? x : null)),
    ignoredSeries: strArr(raw.ignoredSeries) ?? [],
    removed: parseRecord(raw.removed, (x) =>
      isObj(x) && (x.kind === 'event' || x.kind === 'series') && isStr(x.title)
        ? { kind: x.kind, title: x.title, when: isStr(x.when) ? x.when : '', restoreType: isStr(x.restoreType) ? x.restoreType : null, removedAt: isStr(x.removedAt) ? x.removedAt : '' }
        : null,
    ),
    eventDetails: parseRecord(raw.eventDetails, (x) =>
      isObj(x)
        ? { company: isStr(x.company) ? x.company : '', person: isStr(x.person) ? x.person : '', role: isStr(x.role) ? x.role : '', topic: isStr(x.topic) ? x.topic : '', extra: isStr(x.extra) ? x.extra : '', confirmedAt: isStr(x.confirmedAt) ? x.confirmedAt : '' }
        : null,
    ),
    aiExtractions: parseRecord(raw.aiExtractions, (x) =>
      isObj(x) && Array.isArray(x.people) && Array.isArray(x.companies) && isStr(x.fingerprint) ? (x as unknown as EventExtraction) : null,
    ),
    aiClassCache: parseRecord(raw.aiClassCache, (x) => (isObj(x) && isStr(x.title) && isObj(x.c) && isStr((x.c as Record<string, unknown>).type) ? (x as unknown as ClassCacheEntry) : null)),
    onboarded: raw.onboarded === true,
  };
}

export function loadState(): { state: PersistedState; health: StorageHealth } {
  const storage = getStorage();
  if (!storage) return { state: createSeedState(), health: 'unavailable' };
  const text = storage.getItem(STORAGE_KEY);
  if (text === null) return { state: createSeedState(), health: 'ok' };
  try {
    const parsed = parseState(JSON.parse(text));
    if (parsed) return { state: parsed, health: 'ok' };
  } catch {
    /* fall through */
  }
  return { state: createSeedState(), health: 'recovered' };
}

/** Returns false if the write failed (e.g. quota or blocked storage). */
export function saveState(state: PersistedState): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearState(): void {
  const storage = getStorage();
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Joins the events Google just returned with the saved last month: past events Google no longer returns stay
 * (future ones that disappeared were cancelled). Returns the events to show and the new month to save.
 */
export function mergeCalendarCache(fetched: GoogleCalendarEvent[], cache: GoogleCalendarEvent[], now = Date.now()): { events: GoogleCalendarEvent[]; cache: GoogleCalendarEvent[] } {
  const ids = new Set(fetched.map((e) => e.id));
  const kept = cache.filter((e) => !ids.has(e.id) && Date.parse(e.start) < now);
  const events = [...fetched, ...kept].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const monthAgo = now - 31 * 24 * 3600_000;
  return { events, cache: events.filter((e) => Date.parse(e.start) >= monthAgo && Date.parse(e.start) <= now) };
}
