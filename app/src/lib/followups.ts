// Follow-up flow for contacts: stage of each contact, the tasks that are due (shown in Contacts and on the calendar),
// and people suggested from events that already happened.
import type { Contact, ContactStage, EventExtraction, UserEvent } from '../types';
import { nyDateKey } from './time';

export const FOLLOW_UP_DAYS = 7;
const DAY = 24 * 3600_000;

export const STAGE_LABEL: Record<ContactStage, string> = {
  new: 'New',
  linkedin: 'Added on LinkedIn',
  emailed: 'Emailed',
  followup: 'Follow-up due',
  replied: 'Replied',
  coffee: 'Coffee chat done',
};

/** Where a contact is in the flow: New → Added on LinkedIn / Emailed → Follow-up due → Replied → Coffee chat done. */
export function stageOf(c: Contact, now = Date.now()): ContactStage {
  if (c.coffeeAt) return 'coffee';
  const emails = c.emails ?? [];
  if (emails.some((e) => e.repliedAt)) return 'replied';
  const last = emails.at(-1);
  if (last) return now - Date.parse(last.sentAt) >= FOLLOW_UP_DAYS * DAY ? 'followup' : 'emailed';
  if (c.linkedinAt) return 'linkedin';
  return 'new';
}

export interface FollowUpTask {
  id: string;
  contactId: string;
  name: string;
  type: 'connect' | 'thanks' | 'reply' | 'followup';
  /** Day it is due (New York date, YYYY-MM-DD). */
  due: string;
  label: string;
}

const dayAfter = (iso: string, days: number) => nyDateKey(new Date(Date.parse(iso) + days * DAY).toISOString());

/**
 * The flow after meeting someone you kept (not dismissed):
 * - connect: ONE task "connect on LinkedIn or by email" (you choose), within 3 days. A LinkedIn invitation needs nothing more.
 * - thanks: only after a coffee chat, by the next day.
 * - reply: they wrote and you haven't answered, within 1 day.
 * - followup: you wrote and they haven't answered, after 7 days.
 */
export const DEADLINES = { connect: 3, thanks: 1, reply: 1, followup: FOLLOW_UP_DAYS };

/** What to do next for each contact, with the day it is due. */
export function followUpTasks(contacts: Contact[], now = Date.now()): FollowUpTask[] {
  void now;
  const tasks: FollowUpTask[] = [];
  for (const c of contacts) {
    if (c.isSample) continue;
    const met = c.events?.at(-1)?.date ?? c.addedAt;
    if (!met) continue;
    const emails = [...(c.emails ?? [])].sort((x, y) => x.sentAt.localeCompare(y.sentAt));
    const sentAfter = (iso: string) => emails.some((e) => e.sentAt > iso);
    // Not connected yet (no LinkedIn invitation, no email, no coffee chat): one task, LinkedIn or email, your choice.
    if (isPending(c)) tasks.push({ id: `${c.id}-connect`, contactId: c.id, name: c.name, type: 'connect', due: dayAfter(met, DEADLINES.connect), label: `Connect with ${c.name} (LinkedIn or email)` });
    // Thank-you notes only after a coffee chat.
    const thanksDue = Boolean(c.coffeeAt && !sentAfter(c.coffeeAt));
    if (thanksDue) tasks.push({ id: `${c.id}-thx-${c.coffeeAt}`, contactId: c.id, name: c.name, type: 'thanks', due: dayAfter(c.coffeeAt!, DEADLINES.thanks), label: `Thank ${c.name} for the coffee chat` });
    const lastReply = emails.map((e) => e.repliedAt ?? '').filter(Boolean).sort().at(-1);
    const last = emails.at(-1);
    if (lastReply && !sentAfter(lastReply) && !(c.coffeeAt && c.coffeeAt > lastReply)) {
      // They wrote last: answer them.
      tasks.push({ id: `${c.id}-reply-${lastReply}`, contactId: c.id, name: c.name, type: 'reply', due: dayAfter(lastReply, DEADLINES.reply), label: `Reply to ${c.name}` });
    } else if (last && !last.repliedAt && !thanksDue) {
      // You wrote last and they haven't answered: follow up after 7 days.
      tasks.push({ id: `${c.id}-fu-${last.threadId}`, contactId: c.id, name: c.name, type: 'followup', due: dayAfter(last.sentAt, DEADLINES.followup), label: `Follow up with ${c.name} (no reply yet)` });
    }
  }
  // Tasks you marked Done yourself (sent on LinkedIn, by phone…) stay closed; a new event creates a new task id.
  const done = new Map(contacts.map((c) => [c.id, new Set(c.doneTasks ?? [])]));
  return tasks.filter((t) => !done.get(t.contactId)?.has(t.id)).sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
}

const DONE_TEXT: Record<FollowUpTask['type'], string> = {
  connect: 'Connected (marked done)',
  thanks: 'Thank-you sent outside the app (marked done)',
  reply: 'Replied outside the app (marked done)',
  followup: 'Followed up outside the app (marked done)',
};

/** "Done" on a follow-up task: closes it, adds it to the history and sets the last contact to today. */
export function markTaskDone(c: Contact, t: FollowUpTask, at = nowIso()): Contact {
  return withHistory({ ...c, doneTasks: [...new Set([...(c.doneTasks ?? []), t.id])].slice(-100), lastContact: at.slice(0, 10) }, t.type === 'connect' ? 'note' : 'email', DONE_TEXT[t.type], at);
}

export interface ContactSuggestion {
  key: string;
  name: string;
  role: string;
  company: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * People from events that already ended (last 30 days), not yet in Contacts and not dismissed.
 * Uses the AI reading of the event (name, role, company) or the person typed on the event.
 */
export function contactSuggestions(opts: {
  events: UserEvent[];
  extractions: Record<string, EventExtraction>;
  contacts: Contact[];
  dismissed: string[];
  studentNames: string[];
  isHidden: (eventId: string) => boolean;
  now?: number;
}): ContactSuggestion[] {
  const now = opts.now ?? Date.now();
  const known = new Set(opts.contacts.map((c) => norm(c.name)));
  const me = opts.studentNames.map(norm).filter(Boolean);
  const dismissed = new Set(opts.dismissed);
  const out: ContactSuggestion[] = [];
  const seen = new Set<string>();
  const events = opts.events.filter((ev) => Date.parse(ev.end) < now && now - Date.parse(ev.end) < 30 * DAY && !opts.isHidden(ev.id)).sort((a, b) => b.start.localeCompare(a.start));
  for (const ev of events) {
    const ex = opts.extractions[ev.id];
    const people =
      ex?.people?.length
        ? ex.people.map((p) => ({ name: p.name, role: p.role, company: p.company }))
        : ev.person
            .split(/\s*(?:,|;| and | y )\s*/)
            .filter((n) => n.trim().split(/\s+/).length >= 2)
            .map((name) => ({ name, role: ev.role, company: ev.company }));
    for (const p of people) {
      const n = norm(p.name);
      const key = `${ev.id}|${n}`;
      if (!n || known.has(n) || seen.has(n) || dismissed.has(key) || me.some((m) => m === n || (m && n.startsWith(m.split(' ')[0]) && n.endsWith(m.split(' ').at(-1) ?? '')))) continue;
      seen.add(n);
      out.push({ key, name: p.name.trim(), role: p.role ?? '', company: p.company || ev.company || '', eventId: ev.id, eventTitle: ev.title, eventDate: ev.start });
    }
  }
  return out;
}

/** Contacts added automatically from events that you haven't acted on yet (no LinkedIn, email or coffee chat). */
export const isUndecided = (c: Contact) => isPending(c);

/** LinkedIn people search for a name (+ company). The app never sends invitations itself. */
export function linkedinSearchUrl(name: string, company = ''): string {
  return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent([name, company].filter(Boolean).join(' '))}`;
}

// ---------- updating a contact (pure functions; the store saves the result) ----------

const nowIso = () => new Date().toISOString();
type History = NonNullable<Contact['history']>;
const withHistory = (c: Contact, type: History[number]['type'], text: string, at = nowIso(), link?: string): Contact => ({ ...c, history: [...(c.history ?? []), { at, type, text, ...(link ? { link } : {}) }].slice(-200) });
/** Opens a Gmail message or thread (in the user's own Gmail). */
export const gmailLink = (id: string) => (/^[A-Za-z0-9_-]{6,40}$/.test(id) ? `https://mail.google.com/mail/u/0/#all/${id}` : '');

/**
 * People from your events waiting for your decision. They are NOT in your contacts yet: Connect (LinkedIn or email)
 * moves them in; Dismiss removes them for good.
 */
export const isPending = (c: Contact) => Boolean(c.sourceKey) && !c.linkedinAt && !(c.emails ?? []).length && !(c.mail ?? []).length && !c.coffeeAt;

/** Emails exchanged with the person (sent + received), counting app-sent emails Gmail hasn't synced yet once. */
export function emailCount(c: Contact): number {
  const mail = c.mail ?? [];
  const unsynced = (c.emails ?? []).filter((e) => !mail.some((m) => m.direction === 'sent' && (m.threadId === e.threadId || Math.abs(Date.parse(m.date) - Date.parse(e.sentAt)) < 10 * 60_000)));
  const unsyncedReplies = (c.emails ?? []).filter((e) => e.repliedAt && !mail.some((m) => m.direction === 'received' && Math.abs(Date.parse(m.date) - Date.parse(e.repliedAt!)) < 10 * 60_000));
  return mail.length + unsynced.length + unsyncedReplies.length;
}

/** The latest interaction: the event where you met, an email (sent or received), a LinkedIn invitation, a coffee chat, or the date you typed. */
export function lastTouch(c: Contact): { date: string; label: string } {
  const all: Array<{ at: string; label: string }> = [
    ...(c.events ?? []).map((e) => ({ at: e.date, label: e.title })),
    ...(c.mail ?? []).map((m) => ({ at: m.date, label: m.direction === 'sent' ? 'Email sent' : 'Email received' })),
    ...(c.emails ?? []).map((e) => ({ at: e.sentAt, label: 'Email sent' })),
    ...(c.emails ?? []).filter((e) => e.repliedAt).map((e) => ({ at: e.repliedAt!, label: 'Email received' })),
    ...(c.linkedinAt ? [{ at: c.linkedinAt, label: 'LinkedIn invitation' }] : []),
    ...(c.coffeeAt ? [{ at: c.coffeeAt, label: 'Coffee chat' }] : []),
    ...(c.lastContact ? [{ at: `${c.lastContact}T12:00:00Z`, label: '' }] : []),
  ].filter((x) => x.at && !Number.isNaN(Date.parse(x.at)));
  const latest = all.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
  return latest ? { date: nyDateKey(latest.at), label: latest.label } : { date: '', label: '' };
}

/** A new contact from a person suggested by a past event. */
export function contactFromSuggestion(s: ContactSuggestion): Contact {
  const at = nowIso();
  return withHistory(
    { id: `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, name: s.name, role: s.role, company: s.company, lastContact: '', referral: 'not-asked', notes: '', isSample: false, addedAt: at, sourceKey: s.key || undefined, events: [{ eventId: s.eventId, title: s.eventTitle, date: s.eventDate }] },
    'met',
    `Met at ${s.eventTitle}`,
    s.eventDate,
  );
}

export function recordLinkedin(c: Contact): Contact {
  return withHistory({ ...c, linkedinAt: nowIso() }, 'linkedin', 'LinkedIn invitation sent');
}

export function recordEmail(c: Contact, e: { threadId: string; sentAt: string; kind: string; subject: string; to: string }): Contact {
  const next = { ...c, email: c.email || e.to.split(',')[0].trim(), lastContact: e.sentAt.slice(0, 10), emails: [...(c.emails ?? []), { threadId: e.threadId, sentAt: e.sentAt, kind: e.kind, subject: e.subject }].slice(-50) };
  return withHistory(next, 'email', `Email sent: “${e.subject}”`, e.sentAt, gmailLink(e.threadId));
}

export function recordReply(c: Contact, r: { threadId: string; repliedAt: string; snippet: string }): Contact {
  const emails = (c.emails ?? []).map((e) => (e.threadId === r.threadId && !e.repliedAt ? { ...e, repliedAt: r.repliedAt, replySnippet: r.snippet } : e));
  return withHistory({ ...c, emails, lastContact: r.repliedAt.slice(0, 10) }, 'reply', `Replied: ${r.snippet}`.slice(0, 300), r.repliedAt, gmailLink(r.threadId));
}

export function recordCoffee(c: Contact): Contact {
  return withHistory({ ...c, coffeeAt: nowIso(), lastContact: nowIso().slice(0, 10) }, 'coffee', 'Coffee chat done');
}

/** Sent emails still waiting for a reply (for the Gmail check). */
export function pendingThreads(contacts: Contact[]): Array<{ contactId: string; threadId: string; sentAt: string }> {
  return contacts.flatMap((c) => (c.emails ?? []).filter((e) => !e.repliedAt && e.threadId).map((e) => ({ contactId: c.id, threadId: e.threadId, sentAt: e.sentAt })));
}

/** One message exchanged with a contact (from Gmail, metadata only). */
export interface GmailActivity {
  id: string;
  threadId: string;
  date: string;
  direction: 'sent' | 'received';
  subject: string;
}

/**
 * Adds Gmail messages exchanged with a contact (sent from the app or from Gmail) to their emails and history.
 * Messages already seen are skipped. A received message after a sent one marks that email as replied.
 * Returns the same object when nothing changed.
 */
export function mergeActivity(c: Contact, items: GmailActivity[]): Contact {
  // Full log of exchanged emails (also fills in messages synced before this log existed).
  const inLog = new Set((c.mail ?? []).map((m) => m.id));
  const newToLog = items.filter((m) => m.id && !inLog.has(m.id));
  const seen = new Set(c.gmailSeen ?? []);
  const fresh = items.filter((m) => m.id && !seen.has(m.id)).sort((a, b) => a.date.localeCompare(b.date));
  if (!fresh.length && !newToLog.length) return c;
  let next: Contact = {
    ...c,
    emails: [...(c.emails ?? [])],
    gmailSeen: [...seen, ...fresh.map((m) => m.id)].slice(-300),
    mail: [...(c.mail ?? []), ...newToLog.map((m) => ({ id: m.id, threadId: m.threadId, date: m.date, direction: m.direction, subject: m.subject.slice(0, 200) }))].sort((a, b) => a.date.localeCompare(b.date)).slice(-100),
  };
  for (const m of fresh) {
    if (m.direction === 'sent') {
      const known = next.emails!.find((e) => e.threadId === m.threadId && Math.abs(Date.parse(e.sentAt) - Date.parse(m.date)) < 10 * 60_000);
      if (!known) {
        next.emails!.push({ threadId: m.threadId, sentAt: m.date, kind: 'gmail', subject: m.subject });
        next = withHistory(next, 'email', `Email sent: “${m.subject || '(no subject)'}”`, m.date, gmailLink(m.id));
      }
    } else {
      // The latest email you sent before this message and still waiting for an answer counts as replied.
      const pending = [...next.emails!].reverse().find((e) => !e.repliedAt && e.sentAt < m.date);
      if (pending) next.emails = next.emails!.map((e) => (e === pending ? { ...e, repliedAt: m.date } : e));
      next = withHistory(next, 'reply', `Email from ${c.name}: “${m.subject || '(no subject)'}”`, m.date, gmailLink(m.id));
    }
    if (m.date.slice(0, 10) > (next.lastContact || '')) next = { ...next, lastContact: m.date.slice(0, 10) };
  }
  next.emails = next.emails!.sort((a, b) => a.sentAt.localeCompare(b.sentAt)).slice(-50);
  next.history = [...(next.history ?? [])].sort((a, b) => a.at.localeCompare(b.at)).slice(-200);
  return next;
}

/**
 * Email addresses found in Gmail next to a contact's name. One clear match is saved (and noted in the history);
 * several are kept as candidates for the user to pick. Returns the same object when nothing changed.
 */
export function applyFoundAddress(c: Contact, exact: string[]): Contact {
  if (c.email || !exact.length) return c;
  if (exact.length === 1) return withHistory({ ...c, email: exact[0], emailCandidates: undefined }, 'note', `Email found in Gmail: ${exact[0]}`);
  const same = (c.emailCandidates ?? []).join(',') === exact.join(',');
  return same ? c : { ...c, emailCandidates: exact.slice(0, 3) };
}
