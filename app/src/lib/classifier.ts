// Networking classifier for Google Calendar events (Build 4, from the Track A eval).
// Step 1: safe filters only (free, instant): recurring series, all-day, declined, out-of-office, focus time, course codes, spam.
// Step 2: every other event goes to the AI (server/classify.mjs), because event names vary a lot from person to person.
// The keyword rules below are only a first guess shown while the AI answers, or if the AI is unavailable.
import type { UserEvent } from '../types';

export type NetworkingType = 'coffee_chat' | 'networking_event' | 'company_presentation' | 'career_panel' | 'mock_interview' | 'interview' | 'not_networking';

export const TYPE_LABELS: Record<NetworkingType, string> = {
  coffee_chat: 'Coffee chat',
  networking_event: 'Networking event',
  company_presentation: 'Company presentation',
  career_panel: 'Career panel',
  mock_interview: 'Mock interview',
  interview: 'Interview',
  not_networking: 'Not networking',
};

/** Types you can pick for an event (everything except not_networking; removing an event is its own button). */
export const NETWORKING_TYPES = (Object.keys(TYPE_LABELS) as NetworkingType[]).filter((t) => t !== 'not_networking');

export interface Classification {
  type: NetworkingType;
  confidence: number; // 0..1
  reason: string;
  company: string;
  person: string;
  role: string;
  source: 'rules' | 'ai' | 'you';
}

/** Email domains that are a school or a personal mailbox, so they don't tell us the company. */
const NON_COMPANY_DOMAINS = [
  'nyu.edu', 'stern.nyu.edu', 'gmail.com', 'googlemail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com',
  'group.calendar.google.com', 'resource.calendar.google.com', 'calendar.google.com',
];
const isSchoolOrPersonal = (domain: string) => domain.endsWith('.edu') || NON_COMPANY_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));

/** Proper casing for companies often written as acronyms (same list as server/extract.mjs). */
const KNOWN_CASING: Record<string, string> = { gs: 'Goldman Sachs', goldmansachs: 'Goldman Sachs', ms: 'Morgan Stanley', morganstanley: 'Morgan Stanley', jpm: 'JPMorgan', bofa: 'Bank of America', bbva: 'BBVA', jpmorgan: 'JPMorgan', jpmorganchase: 'JPMorgan Chase', ibm: 'IBM', ey: 'EY', kpmg: 'KPMG', pwc: 'PwC', bcg: 'BCG', mckinsey: 'McKinsey', paypal: 'PayPal', linkedin: 'LinkedIn', youtube: 'YouTube', tiktok: 'TikTok', openai: 'OpenAI', hsbc: 'HSBC', ubs: 'UBS', amex: 'American Express', hbo: 'HBO', ebay: 'eBay' };

/** "meta.com" -> "Meta", "jpmorgan.com" -> "JPMorgan", "mail.goldmansachs.com" -> "Goldmansachs". */
export function companyFromDomain(domain: string): string {
  const parts = domain.toLowerCase().split('.').filter(Boolean);
  if (parts.length < 2) return '';
  const name = parts.length >= 3 && ['co', 'com', 'org'].includes(parts[parts.length - 2]) ? parts[parts.length - 3] : parts[parts.length - 2];
  return KNOWN_CASING[name] ?? name.charAt(0).toUpperCase() + name.slice(1);
}

/** Companies suggested by attendees' email domains (school and personal domains ignored). */
export function companiesFromAttendees(ev: UserEvent): string[] {
  const out = new Set<string>();
  for (const a of ev.google?.attendees ?? []) {
    if (a.self) continue;
    const domain = (a.domain ?? '').toLowerCase();
    if (domain && !isSchoolOrPersonal(domain)) out.add(companyFromDomain(domain));
  }
  return [...out].filter(Boolean);
}

const COURSE_CODE = /\b[A-Z]{2,5}-[A-Z]{2}\s?\d{3,4}\b/; // e.g. TECH-GB 2160
const CLASS_WORDS = /\b(class|lecture|recitation|section|exam|midterm|final exam|quiz|office hours|problem set|study group)\b/i;
// Spam / scam invitations (from the eval: "🎉 You won! Claim your networking prize").
const SPAM = /\b(you(?:'ve| have)? won|winner|claim (?:your|a|the)?\s*(?:prize|reward|gift)|giveaway|free money|crypto signals|limited time offer|click here to claim)\b/i;
const PERSONAL = /\b(gym|workout|lunch with mom|dinner with|birthday|doctor|dentist|haircut|flight|commute)\b/i;
// Student rules (from user feedback): fellowship programs and regular team/club syncs are not networking.
const FELLOWS = /\b(fellows?|fellowship|EFL)\b/i;
const REGULAR_SYNC = /\b(weekly|bi-?weekly|daily|stand-?up|sync|check-?in|team meeting|board meeting|planning)\b/i;
// Club coordination: STA / TechCon / corporate-relations items with no named guest in the title.
const CLUB_COORDINATION = /\b(STA|Stern Technology Association|TechCon|DevSummit|Corp Rel|corporate relations)\b/i;

const SIGNALS: Array<{ re: RegExp; type: NetworkingType; reason: string }> = [
  { re: /\bmock interview/i, type: 'mock_interview', reason: 'Title says “mock interview”' },
  { re: /\b(superday|interview)\b/i, type: 'interview', reason: 'Title says “interview”' },
  { re: /\bcoffee( chat)?\b/i, type: 'coffee_chat', reason: 'Title says “coffee chat”' },
  { re: /\S\s*<>\s*\S/, type: 'coffee_chat', reason: 'Title looks like “Name <> Name” (a 1:1 intro)' },
  { re: /\bpanel\b/i, type: 'career_panel', reason: 'Title says “panel”' },
  { re: /\b(info(rmation)? session|lunch (and|&) learn|fireside|company presentation|corporate presentation|tech talk|speaker series)\b/i, type: 'company_presentation', reason: 'Company talk or info session in the title' },
  { re: /\b(networking|mixer|happy hour|meet (and|&) greet|reception)\b/i, type: 'networking_event', reason: 'Networking event in the title' },
  { re: /\b(alumni|career|recruiting|recruitment|trek|employer)\b/i, type: 'networking_event', reason: 'Alumni / career / recruiting event' },
];

/** Person from titles like "Coffee chat with Jordan Lee" or "Ana <> Jordan". */
// Words that look like names in titles but are not people ("A Day in the Life", "Info Session"...).
const NOT_A_NAME = new Set(
  'superday final round onsite screen a an the day life info information session sessions panel insights career careers alumni night lunch learn coffee chat mock interview interviews company presentation networking mixer program programs overview strategy product products tech technology ai data finance marketing sales recruiting event events workshop club association stern nyu school mba fellows fellow board meeting team weekly series speaker speakers guest talk fireside q&a qa breakfast dinner happy hour trek conference summit inside roles role go-to-market how why what intro introduction meet new open house welcome kickoff recap update demo office hours industrial global digital corp rel relations sponsors sponsor flagship'.split(' '),
);
const NAME = "[A-Z][\\p{L}'’.-]*";
const looksLikeName = (s: string) => {
  const t = s.trim();
  const words = t.split(/\s+/);
  return (
    words.length >= 2 &&
    words.length <= 3 &&
    new RegExp(`^${NAME}(?:\\s+${NAME}){1,2}$`, 'u').test(t) &&
    !words.some((w) => NOT_A_NAME.has(w.toLowerCase().replace(/[.:,]/g, '')))
  );
};

/**
 * Person from titles (or text) like "Coffee chat with Jordan Lee", "Ana <> Jordan",
 * "Alumni Insights: Jordan Lee, Product Strategy at Spotify", "Fireside chat – Jordan Lee (Spotify)".
 */
export function personFromTitle(title: string, companies: string[] = []): string {
  const found = personCandidate(title);
  // Never a company as a person ("Alumni Breakfast with Goldman Sachs").
  const low = found.toLowerCase();
  return found && !companies.some((c) => c && (low === c.toLowerCase() || low.includes(c.toLowerCase()))) ? found : '';
}

function personCandidate(title: string): string {
  const withName = title.match(/\bwith\s+([A-Z][\p{L}'’-]+(?:\s+[A-Z][\p{L}'’-]+){0,2})/u);
  if (withName && looksLikeName(withName[1])) return withName[1];
  const arrows = title.split(/\s*<>\s*/);
  if (arrows.length === 2) return arrows[1].trim();
  // "Name, Role at Company" or "Name (Company)" anywhere; or the part after ":" / "–" / "|" when it is a name.
  const nameRole = title.match(new RegExp(`(${NAME}(?:\\s+${NAME}){1,2})\\s*(?:,|\\(|\\s[-–|]\\s)`, 'u'));
  if (nameRole && looksLikeName(nameRole[1])) return nameRole[1];
  for (const part of title.split(/\s*[:–|]\s*|\s+-\s+/)) {
    const candidate = part.split(/,|\(/)[0].trim();
    if (looksLikeName(candidate)) return candidate;
  }
  return '';
}

const NOT_A_COMPANY = /^(the\s+)?(stern|nyu|kmc|school|university|campus|room|hall|zoom|virtual|online|home|office|club|association)\b/i;

/** Company from titles (or text) like "… at Netflix", "… @ Stripe", "speaker from Meta", "Jordan Lee (Spotify)", "Siemens Info Session". */
export function companyFromText(text: string): string {
  const CO = "((?:The\\s+)?[A-Z][\\w&.'’-]*(?:\\s+(?:[A-Z][\\w&.'’-]*|&|of)){0,3})";
  const pick = (m: RegExpMatchArray | null) => (m && !NOT_A_COMPANY.test(m[1]) ? m[1].replace(/\s+(of|&)$/, '').trim() : '');
  return (
    pick(text.match(new RegExp(`(?:\\bat|@|\\bfrom)\\s+${CO}`))) ||
    pick(text.match(new RegExp(`${NAME}\\s+${NAME}\\s*\\(${CO}\\)`, 'u'))) ||
    pick(text.match(new RegExp(`^${CO}\\s+(?:Info(?:rmation)?\\s+Session|Presentation|Recruiting|Coffee\\s+Chat|Office\\s+Hours|Networking)\\b`, 'i'))) ||
    ''
  );
}

export interface RuleContext {
  targetCompanies: string[];
}

/**
 * Rules first. Returns a Classification when the rules are confident, or null when the event is ambiguous
 * (then the AI decides). Manual events are always treated as networking (the user added them on purpose).
 */
function baseOf(ev: UserEvent) {
  const companies = companiesFromAttendees(ev);
  const company = companies[0] ?? companyFromText(ev.title);
  return { company, person: personFromTitle(ev.title, [...companies, company]), role: '' };
}

/**
 * Safe filters only (Build 4). Returns not_networking for events that are safe to hide without AI, or null:
 * then the AI decides. Manual events return null (the user added them on purpose).
 */
export function classifyByRules(ev: UserEvent, _ctx?: RuleContext): Classification | null {
  const g = ev.google;
  if (!g) return null;
  const no = (reason: string): Classification => ({ type: 'not_networking', confidence: 0.95, reason, ...baseOf(ev), source: 'rules' });
  if (g.eventType === 'outOfOffice') return no('Out of office');
  if (g.eventType === 'focusTime') return no('Focus time');
  if (g.eventType === 'workingLocation') return no('Working location');
  if (g.allDay) return no('All-day event');
  if (g.selfResponse === 'declined') return no('You declined this event');
  if (COURSE_CODE.test(ev.title)) return no('Course code in the title (a class)');
  if (g.recurringEventId) return no('Recurring meeting (regular series, not networking)');
  if (SPAM.test(`${ev.title}\n${g.description}`)) return no('Looks like spam or a promotion');
  return null;
}

/** Keyword rules (Build 3): a first guess shown while the AI answers, or when the AI is unavailable. */
export function keywordGuess(ev: UserEvent, ctx: RuleContext): Classification | null {
  const g = ev.google;
  const base = baseOf(ev);
  const no = (reason: string): Classification => ({ type: 'not_networking', confidence: 0.6, reason, ...base, source: 'rules' });
  if (!g) return null;
  const safe = classifyByRules(ev, ctx);
  if (safe) return safe;
  if (CLASS_WORDS.test(ev.title)) return no('Class, lecture, section or exam');
  if (PERSONAL.test(ev.title)) return no('Personal event');
  if (FELLOWS.test(ev.title)) return no('Fellows program meeting');
  if (REGULAR_SYNC.test(ev.title)) return no('Regular team or club meeting');
  if (CLUB_COORDINATION.test(ev.title) && !base.person) return no('Club coordination (no guest named in the title)');

  // 2) Networking signals in the title, then in the description.
  const text = `${ev.title}\n${g.description}`;
  const target = ctx.targetCompanies.find((c) => c && new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text));
  for (const s of SIGNALS) {
    if (s.re.test(ev.title)) return { type: s.type, confidence: 0.7, reason: s.reason, ...base, company: base.company || target || '', source: 'rules' };
  }

  const others = g.attendees.filter((a) => !a.self);
  if (others.length === 0 && !target) {
    const inDescription = SIGNALS.find((s) => s.re.test(g.description));
    if (!inDescription) return no('No other attendees and no networking signals');
  }
  // Company attendee or target company, but no clear type: let the AI decide (with these hints).
  return null;
}

/** Fallback when the AI is unavailable for an ambiguous event. */
export function fallbackForAmbiguous(ev: UserEvent, ctx: RuleContext): Classification {
  const guess = keywordGuess(ev, ctx);
  if (guess) return guess;
  const companies = companiesFromAttendees(ev);
  const target = ctx.targetCompanies.find((c) => c && ev.title.toLowerCase().includes(c.toLowerCase()));
  if (companies.length || target)
    return {
      type: 'networking_event',
      confidence: 0.5,
      reason: companies.length ? `Attendee from ${companies[0]} (not a school email)` : `Mentions your target company ${target}`,
      company: companies[0] ?? target ?? '',
      person: personFromTitle(ev.title, companies),
      role: '',
      source: 'rules',
    };
  return { type: 'not_networking', confidence: 0.5, reason: 'No clear networking signals', company: '', person: '', role: '', source: 'rules' };
}

/** Hints we send to the AI for ambiguous events: no emails, only company names guessed from domains. */
export function aiClassifyInput(ev: UserEvent, ctx: RuleContext) {
  return {
    title: ev.title,
    description: ev.google?.description ?? '',
    attendeeCompanies: companiesFromAttendees(ev),
    attendeeCount: (ev.google?.attendees ?? []).filter((a) => !a.self).length,
    // True when every other attendee has a school email (classmates), a strong sign it is not networking.
    schoolOnly: (() => {
      const others = (ev.google?.attendees ?? []).filter((a) => !a.self);
      return others.length > 0 && others.every((a) => (a.domain ?? '').endsWith('.edu'));
    })(),
    targetCompanies: ctx.targetCompanies,
  };
}
