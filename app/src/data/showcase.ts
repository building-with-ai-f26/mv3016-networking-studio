// "Showcase week" for the 2-minute video (Build 5): a realistic but FICTIONAL student week (Dec 7–13, 2026) with
// real public companies and invented people, plus contacts with a full history and real AI briefs for 3 events.
// Turned on in demo mode with /calendar?showcase=1 (Settings → Reset demo data turns it off). No real calendar data.
import type { AiBriefRun, Contact, GoogleAttendee, GoogleCalendarEvent } from '../types';
import showcaseBriefs from './showcaseBriefs.json';

export const SHOWCASE_WEEK_START = '2026-12-07';
export const SHOWCASE_KEY = 'networking-studio:showcase';

const me: GoogleAttendee = { domain: 'stern.nyu.edu', name: 'Alex', self: true, organizer: false, responseStatus: 'accepted' };
const guest = (domain: string, name: string, organizer = true): GoogleAttendee => ({ domain, name, self: false, organizer, responseStatus: 'accepted' });

function ev(id: string, title: string, day: string, start: string, end: string, extra: Partial<GoogleCalendarEvent> = {}): GoogleCalendarEvent {
  return {
    id: `showcase-${id}`,
    title,
    start: `${day}T${start}:00-05:00`,
    end: `${day}T${end}:00-05:00`,
    allDay: false,
    location: '',
    description: '',
    eventType: 'default',
    recurringEventId: null,
    selfResponse: 'accepted',
    status: 'confirmed',
    attendees: [me, guest('stern.nyu.edu', 'Club host')],
    ...extra,
  };
}

export const SHOWCASE_EVENTS: GoogleCalendarEvent[] = [
  // ---- networking (the app should show these) ----
  ev('mastercard', 'Mastercard Product Info Session', '2026-12-07', '12:30', '13:30', {
    location: 'KMC 2-60',
    description: 'Meet the Mastercard product team and learn about product management roles for MBAs.',
    attendees: [me, guest('mastercard.com', 'Mastercard Campus Recruiting')],
    organizerName: 'Mastercard Campus Recruiting',
    organizerDomain: 'mastercard.com',
  }),
  ev('amazon', 'Coffee chat: Alex <> Jordan', '2026-12-08', '09:00', '09:30', { location: 'Zoom', attendees: [me, guest('amazon.com', 'Jordan Rivera')] }),
  ev('netflix', 'Netflix Ads: Lunch & Learn', '2026-12-09', '12:00', '13:00', {
    location: 'Paulson Auditorium',
    description: 'Taylor Brooks, Director of Ads Partnerships at Netflix, on how the ad-supported plan is built and sold.',
  }),
  ev('lunch-bbva', 'Lunch', '2026-12-10', '12:00', '13:00', { location: 'Union Square', attendees: [me, guest('bbva.com', 'Carlos Ruiz')] }),
  ev('panel', 'Panel: Women in Fintech', '2026-12-10', '18:00', '19:30', { location: 'Tisch LC19', description: 'Speakers from JPMorgan Chase and Stripe share their career paths.' }),
  ev('mock', 'Mock interview with Priya (McKinsey)', '2026-12-11', '10:00', '11:00', { attendees: [me, guest('gmail.com', 'Priya Nair')] }),
  // ---- not networking (the app should hide these) ----
  ev('class', 'TECH-GB 2160 Building with AI', '2026-12-07', '09:00', '12:00', { recurringEventId: 'showcase-class', attendees: [me, guest('stern.nyu.edu', 'Prof. Lee')] }),
  ev('club', 'Product Club Weekly Sync', '2026-12-08', '13:00', '14:00', { recurringEventId: 'showcase-club' }),
  ev('gym', 'Gym', '2026-12-09', '07:00', '08:00', { attendees: [me] }),
  ev('recitation', 'Recitation – Corporate Finance', '2026-12-11', '15:00', '16:00', { recurringEventId: 'showcase-recitation', attendees: [me, guest('stern.nyu.edu', 'Finance TA')] }),
  ev('trip', 'Weekend in Boston', '2026-12-12', '00:00', '23:59', { allDay: true, start: '2026-12-12', end: '2026-12-13', attendees: [me] }),
];

const at = (day: string, time = '10:00') => `${day}T${time}:00-05:00`;
const base = { referral: 'not-asked' as const, notes: '', isSample: false };

/** Fictional contacts at every step of the follow-up flow, each with its history. */
export const SHOWCASE_CONTACTS: Contact[] = [
  {
    ...base, id: 'sc-daniel', name: 'Daniel Ortiz', role: 'VP Product', company: 'Stripe', email: 'daniel.ortiz@example.com', referral: 'yes',
    notes: 'Advised to focus on payments infrastructure. Offered to intro me to the hiring manager after the coffee chat.',
    addedAt: at('2026-11-17', '19:00'), events: [{ eventId: 'sc-ev-fintech-panel', title: 'Fintech Leaders Panel', date: at('2026-11-17', '18:00') }],
    linkedinAt: at('2026-11-18'), coffeeAt: at('2026-12-03', '16:00'), lastContact: '2026-12-03',
    emails: [{ threadId: 'sc-t1', sentAt: at('2026-11-19'), kind: 'thanks', subject: 'Great meeting you at the Fintech Leaders Panel', repliedAt: at('2026-11-21', '09:30'), replySnippet: 'Happy to grab a coffee in early December…' }],
    history: [
      { at: at('2026-11-17', '19:00'), type: 'met', text: 'Met at Fintech Leaders Panel' },
      { at: at('2026-11-18'), type: 'linkedin', text: 'LinkedIn invitation sent' },
      { at: at('2026-11-19'), type: 'email', text: 'Thank-you email: “Great meeting you at the Fintech Leaders Panel”' },
      { at: at('2026-11-21', '09:30'), type: 'reply', text: 'Replied: “Happy to grab a coffee in early December…”' },
      { at: at('2026-12-03', '16:00'), type: 'coffee', text: 'Coffee chat done' },
    ],
  },
  {
    ...base, id: 'sc-sofia', name: 'Sofia Martinez', role: 'Senior Product Manager', company: 'Mastercard', email: 'sofia.martinez@example.com',
    notes: 'Works on Click to Pay. Suggested I read about agentic commerce before the info session.',
    addedAt: at('2026-11-23', '20:00'), events: [{ eventId: 'sc-ev-mixer', title: 'Payments Product Mixer', date: at('2026-11-23', '18:30') }],
    lastContact: '2026-11-27',
    emails: [{ threadId: 'sc-t2', sentAt: at('2026-11-27'), kind: 'followup', subject: 'Following up from the Payments Product Mixer' }],
    history: [
      { at: at('2026-11-23', '20:00'), type: 'met', text: 'Met at Payments Product Mixer' },
      { at: at('2026-11-27'), type: 'email', text: 'Email: “Following up from the Payments Product Mixer”' },
    ],
  },
  {
    ...base, id: 'sc-ethan', name: 'Ethan Kim', role: 'Strategy Manager', company: 'Netflix', email: 'ethan.kim@example.com', referral: 'yes',
    notes: 'Moved from consulting to Netflix strategy two years ago. Asked me to send my resume.',
    addedAt: at('2026-11-20', '20:00'), events: [{ eventId: 'sc-ev-media', title: 'Media & Entertainment Alumni Night', date: at('2026-11-20', '18:00') }],
    linkedinAt: at('2026-11-21'), lastContact: '2026-12-05',
    emails: [{ threadId: 'sc-t3', sentAt: at('2026-11-24'), kind: 'thanks', subject: 'Thank you for the conversation at Alumni Night', repliedAt: at('2026-12-05', '17:20'), replySnippet: 'Thanks Alex! Could you send me your resume?' }],
    history: [
      { at: at('2026-11-20', '20:00'), type: 'met', text: 'Met at Media & Entertainment Alumni Night' },
      { at: at('2026-11-21'), type: 'linkedin', text: 'LinkedIn invitation sent' },
      { at: at('2026-11-24'), type: 'email', text: 'Thank-you email: “Thank you for the conversation at Alumni Night”' },
      { at: at('2026-12-05', '17:20'), type: 'reply', text: 'Replied: “Thanks Alex! Could you send me your resume?”' },
    ],
  },
  {
    ...base, id: 'sc-ana', name: 'Ana López', role: 'Digital Banking Analyst', company: 'Santander', email: 'ana.lopez@example.com', referral: 'yes',
    notes: 'Fellow Peruvian. Referred me to the Santander digital team.',
    addedAt: at('2026-11-10', '19:00'), events: [{ eventId: 'sc-ev-latam', title: 'Latam Business Club Mixer', date: at('2026-11-10', '18:00') }],
    coffeeAt: at('2026-11-25', '15:00'), lastContact: '2026-11-27',
    emails: [
      { threadId: 'sc-t4', sentAt: at('2026-11-12'), kind: 'intro', subject: 'Coffee chat?', repliedAt: at('2026-11-13', '11:00'), replySnippet: '¡Claro! How about next week?' },
      { threadId: 'sc-t5', sentAt: at('2026-11-26'), kind: 'thanks', subject: 'Thank you for the coffee chat', repliedAt: at('2026-11-27', '08:45'), replySnippet: 'It was great! I already sent your profile to the team.' },
    ],
    history: [
      { at: at('2026-11-10', '19:00'), type: 'met', text: 'Met at Latam Business Club Mixer' },
      { at: at('2026-11-12'), type: 'email', text: 'Email: “Coffee chat?”' },
      { at: at('2026-11-13', '11:00'), type: 'reply', text: 'Replied: “¡Claro! How about next week?”' },
      { at: at('2026-11-25', '15:00'), type: 'coffee', text: 'Coffee chat done' },
      { at: at('2026-11-26'), type: 'email', text: 'Thank-you email: “Thank you for the coffee chat”' },
      { at: at('2026-11-27', '08:45'), type: 'reply', text: 'Replied: “It was great! I already sent your profile to the team.”' },
    ],
  },
  {
    ...base, id: 'sc-priya', name: 'Priya Nair', role: 'Engagement Manager', company: 'McKinsey & Company',
    notes: 'Offered a mock case interview on Dec 11.',
    addedAt: at('2026-11-14', '19:00'), events: [{ eventId: 'sc-ev-consulting', title: 'Consulting Club Coffee Hour', date: at('2026-11-14', '17:00') }],
    linkedinAt: at('2026-11-15'), lastContact: '2026-11-15',
    history: [
      { at: at('2026-11-14', '19:00'), type: 'met', text: 'Met at Consulting Club Coffee Hour' },
      { at: at('2026-11-15'), type: 'linkedin', text: 'LinkedIn invitation sent' },
    ],
  },
  // People met at last week's event, waiting in To do (Connect or Dismiss).
  {
    ...base, id: 'sc-jamie', name: 'Jamie Chen', role: 'Product Manager', company: 'Amazon', sourceKey: 'sc-ev-night|Jamie Chen',
    addedAt: at('2026-12-04', '20:30'), events: [{ eventId: 'sc-ev-night', title: 'Fintech Product Night', date: at('2026-12-04', '18:30') }], lastContact: '',
    history: [{ at: at('2026-12-04', '20:30'), type: 'met', text: 'Met at Fintech Product Night' }],
  },
  {
    ...base, id: 'sc-robin', name: 'Robin Hale', role: 'VP, Strategy', company: 'JPMorgan Chase', sourceKey: 'sc-ev-night|Robin Hale',
    addedAt: at('2026-12-04', '20:30'), events: [{ eventId: 'sc-ev-night', title: 'Fintech Product Night', date: at('2026-12-04', '18:30') }], lastContact: '',
    history: [{ at: at('2026-12-04', '20:30'), type: 'met', text: 'Met at Fintech Product Night' }],
  },
];

/** Real AI briefs (Gemini 3.8 Flash research + Gemini 4 Hydrogen writer) for three showcase events, by event id. */
export const SHOWCASE_BRIEFS = showcaseBriefs as unknown as Record<string, AiBriefRun>;
