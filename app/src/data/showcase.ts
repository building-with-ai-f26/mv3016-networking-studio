// "Showcase week" for the 2-minute video (Build 5): a realistic but FICTIONAL student week (Dec 7–13, 2026) with
// real public companies and invented people, plus contacts with a full history and real AI briefs for 3 events.
// Turned on in demo mode with /calendar?showcase=1 (Settings → Reset demo data turns it off). No real calendar data.
import type { AiBriefRun, Article, Contact, DiscoverEvent, DiscoverState, GoogleAttendee, GoogleCalendarEvent, Profile } from '../types';
import showcaseBriefs from './showcaseBriefs.json';
import showcaseNews from './showcaseNews.json';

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

/** A profile like the builder's (product roles in fintech and commerce), with nothing that identifies her. */
export const SHOWCASE_PROFILE: Profile = {
  name: 'Alex',
  program: 'NYU Stern MBA',
  city: 'New York',
  timezone: 'America/New_York',
  careerGoal: 'Move into product management or product strategy in fintech or commerce.',
  industries: ['Fintech & Payments', 'Consumer & Retail', 'Technology & AI', 'Media & Entertainment'],
  roles: ['Product Management', 'Product Strategy', 'Innovation', 'Go-to-Market', 'Business Development'],
  companies: ['Amazon', 'Google', 'Klarna', 'Stripe', 'Mastercard', 'Visa', 'Shopify', 'PayPal'],
  showEmailPreview: false,
};

/** The four weeks before the showcase week: where Alex met the contacts below, plus the classes and syncs the app hides. */
const PAST_WEEKS = ['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'];
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const pastRoutine: GoogleCalendarEvent[] = PAST_WEEKS.flatMap((w) => [
  ev(`class-${w}`, 'TECH-GB 2160 Building with AI', w, '09:00', '12:00', { recurringEventId: 'showcase-class', attendees: [me, guest('stern.nyu.edu', 'Prof. Lee')] }),
  ev(`club-${w}`, 'Product Club Weekly Sync', addDays(w, 1), '13:00', '14:00', { recurringEventId: 'showcase-club' }),
  ev(`mktg-${w}`, 'MKTG-GB 2110 Digital Marketing', addDays(w, 2), '09:00', '10:30', { recurringEventId: 'showcase-mktg', attendees: [me, guest('stern.nyu.edu', 'Prof. Gomez')] }),
  ev(`gym-${w}`, 'Gym', addDays(w, 2), '07:00', '08:00', { attendees: [me] }),
  ev(`recitation-${w}`, 'Recitation – Corporate Finance', addDays(w, 4), '15:00', '16:00', { recurringEventId: 'showcase-recitation', attendees: [me, guest('stern.nyu.edu', 'Finance TA')] }),
]);
const pastNetworking: GoogleCalendarEvent[] = [
  ev('past-latam', 'Latam Business Club Mixer', '2026-11-10', '18:00', '20:00', { location: 'KMC Commons', description: 'Meet alumni working in banking, fintech and consumer companies across Latin America.' }),
  ev('past-consulting', 'Consulting Club Coffee Hour', '2026-11-13', '17:00', '18:00', { location: 'Tisch 2nd floor', description: 'Coffee with consultants from McKinsey and BCG.' }),
  ev('past-leaders', 'Fintech Leaders Panel', '2026-11-17', '18:00', '19:30', { location: 'Paulson Auditorium', description: 'Product leaders from Visa and Shopify on the future of payments and commerce.' }),
  ev('past-media', 'Media & Entertainment Alumni Night', '2026-11-20', '18:00', '20:00', { location: 'Gould Plaza', description: 'Alumni from streaming and music companies.' }),
  ev('past-mixer', 'Payments Product Mixer', '2026-11-24', '18:30', '20:30', { location: 'Union Square', description: 'Product managers from payments companies meet MBA students.' }),
  ev('past-leila', 'Coffee chat: Alex <> Leila', '2026-12-01', '12:00', '12:45', { location: 'Google NYC, 9th Ave', attendees: [me, guest('google.com', 'Leila Haddad')] }),
  ev('past-daniel', 'Coffee with Daniel (Stripe)', '2026-12-07', '16:00', '16:45', { location: 'Zoom', attendees: [me, guest('stripe.com', 'Daniel Ortiz')] }),
  ev('past-night', 'Fintech Product Night', '2026-12-06', '18:30', '21:00', { location: 'Brooklyn Navy Yard', description: 'Product teams from Amazon, JPMorgan Chase and local fintechs.' }),
];

export const SHOWCASE_EVENTS: GoogleCalendarEvent[] = [
  ...pastNetworking,
  ...pastRoutine,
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
    linkedinAt: at('2026-11-18'), coffeeAt: at('2026-12-07', '16:45'), lastContact: '2026-12-07',
    emails: [{ threadId: 'sc-t1', sentAt: at('2026-11-19'), kind: 'thanks', subject: 'Great meeting you at the Fintech Leaders Panel', repliedAt: at('2026-11-21', '09:30'), replySnippet: 'Happy to grab a coffee in early December…' }],
    history: [
      { at: at('2026-11-17', '19:00'), type: 'met', text: 'Met at Fintech Leaders Panel' },
      { at: at('2026-11-18'), type: 'linkedin', text: 'LinkedIn invitation sent' },
      { at: at('2026-11-19'), type: 'email', text: 'Thank-you email: “Great meeting you at the Fintech Leaders Panel”' },
      { at: at('2026-11-21', '09:30'), type: 'reply', text: 'Replied: “Happy to grab a coffee in early December…”' },
      { at: at('2026-12-07', '16:45'), type: 'coffee', text: 'Coffee chat done' },
    ],
  },
  {
    ...base, id: 'sc-sofia', name: 'Sofia Martinez', role: 'Senior Product Manager', company: 'Mastercard', email: 'sofia.martinez@example.com',
    notes: 'Works on Click to Pay. Suggested I read about agentic commerce before the info session.',
    addedAt: at('2026-11-23', '20:00'), events: [{ eventId: 'sc-ev-mixer', title: 'Payments Product Mixer', date: at('2026-11-23', '18:30') }],
    lastContact: '2026-11-27',
    emails: [{ threadId: 'sc-t2', sentAt: at('2026-11-27'), kind: 'followup', subject: 'Following up from the Payments Product Mixer' }],
    doneTasks: [`sc-sofia-fu-sc-t2`],
    history: [
      { at: at('2026-11-23', '20:00'), type: 'met', text: 'Met at Payments Product Mixer' },
      { at: at('2026-11-27'), type: 'email', text: 'Email: “Following up from the Payments Product Mixer”' },
      { at: at('2026-12-04', '10:00'), type: 'email', text: 'Followed up outside the app (marked done)' },
    ],
  },
  {
    ...base, id: 'sc-ethan', name: 'Ethan Kim', role: 'Strategy Manager', company: 'Netflix', email: 'ethan.kim@example.com', referral: 'yes',
    notes: 'Moved from consulting to Netflix strategy two years ago. Asked me to send my resume.',
    addedAt: at('2026-11-20', '20:00'), events: [{ eventId: 'sc-ev-media', title: 'Media & Entertainment Alumni Night', date: at('2026-11-20', '18:00') }],
    linkedinAt: at('2026-11-21'), lastContact: '2026-12-05',
    emails: [{ threadId: 'sc-t3', sentAt: at('2026-11-24'), kind: 'thanks', subject: 'Thank you for the conversation at Alumni Night', repliedAt: at('2026-12-05', '17:20'), replySnippet: 'Thanks Alex! Could you send me your resume?' }],
    doneTasks: [`sc-ethan-reply-${at('2026-12-05', '17:20')}`],
    history: [
      { at: at('2026-11-20', '20:00'), type: 'met', text: 'Met at Media & Entertainment Alumni Night' },
      { at: at('2026-11-21'), type: 'linkedin', text: 'LinkedIn invitation sent' },
      { at: at('2026-11-24'), type: 'email', text: 'Thank-you email: “Thank you for the conversation at Alumni Night”' },
      { at: at('2026-12-05', '17:20'), type: 'reply', text: 'Replied: “Thanks Alex! Could you send me your resume?”' },
      { at: at('2026-12-06', '10:00'), type: 'email', text: 'Replied outside the app (marked done)' },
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
    doneTasks: [`sc-ana-reply-${at('2026-11-27', '08:45')}`],
    history: [
      { at: at('2026-11-10', '19:00'), type: 'met', text: 'Met at Latam Business Club Mixer' },
      { at: at('2026-11-12'), type: 'email', text: 'Email: “Coffee chat?”' },
      { at: at('2026-11-13', '11:00'), type: 'reply', text: 'Replied: “¡Claro! How about next week?”' },
      { at: at('2026-11-25', '15:00'), type: 'coffee', text: 'Coffee chat done' },
      { at: at('2026-11-26'), type: 'email', text: 'Thank-you email: “Thank you for the coffee chat”' },
      { at: at('2026-11-27', '08:45'), type: 'reply', text: 'Replied: “It was great! I already sent your profile to the team.”' },
      { at: at('2026-11-27', '12:00'), type: 'email', text: 'Replied outside the app (marked done)' },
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
  {
    ...base, id: 'sc-leila', name: 'Leila Haddad', role: 'Business AI Specialist', company: 'Google', email: 'leila.haddad@example.com', referral: 'yes',
    notes: 'Works on AI for retail clients. Suggested I talk to the Google Pay team.',
    addedAt: at('2026-11-24', '21:00'), events: [{ eventId: 'sc-ev-mixer', title: 'Payments Product Mixer', date: at('2026-11-24', '18:30') }],
    linkedinAt: at('2026-11-25'), coffeeAt: at('2026-12-01', '12:45'), lastContact: '2026-12-02',
    emails: [{ threadId: 'sc-t6', sentAt: at('2026-12-02', '09:00'), kind: 'thanks', subject: 'Thank you for the coffee chat', repliedAt: at('2026-12-02', '18:10'), replySnippet: 'Great to meet you! I sent you the intro to the Google Pay team.' }],
    doneTasks: [`sc-leila-reply-${at('2026-12-02', '18:10')}`],
    history: [
      { at: at('2026-11-24', '21:00'), type: 'met', text: 'Met at Payments Product Mixer' },
      { at: at('2026-11-25'), type: 'linkedin', text: 'LinkedIn invitation sent' },
      { at: at('2026-12-01', '12:45'), type: 'coffee', text: 'Coffee chat done' },
      { at: at('2026-12-02', '09:00'), type: 'email', text: 'Thank-you email: “Thank you for the coffee chat”' },
      { at: at('2026-12-02', '18:10'), type: 'reply', text: 'Replied: “Great to meet you! I sent you the intro to the Google Pay team.”' },
      { at: at('2026-12-03', '09:00'), type: 'email', text: 'Replied outside the app (marked done)' },
    ],
  },
  {
    ...base, id: 'sc-marcus', name: 'Marcus Lee', role: 'Global Head of Payments Partnerships', company: 'Visa',
    notes: 'Spoke at the Fintech Leaders Panel about network tokenization.',
    addedAt: at('2026-11-17', '20:00'), events: [{ eventId: 'sc-ev-fintech-panel', title: 'Fintech Leaders Panel', date: at('2026-11-17', '18:00') }],
    linkedinAt: at('2026-11-18'), lastContact: '2026-11-18',
    history: [
      { at: at('2026-11-17', '20:00'), type: 'met', text: 'Met at Fintech Leaders Panel' },
      { at: at('2026-11-18'), type: 'linkedin', text: 'LinkedIn invitation sent' },
    ],
  },
  {
    ...base, id: 'sc-tom', name: 'Tom Becker', role: 'CTO', company: 'Ramp',
    notes: 'Friend of a classmate. Building spend management for small businesses.',
    addedAt: at('2026-12-05', '11:00'), lastContact: '',
    history: [{ at: at('2026-12-05', '11:00'), type: 'added', text: 'Added by hand' }],
  },
  // People met at last week's event, waiting in To do (Connect or Dismiss).
  {
    ...base, id: 'sc-jamie', name: 'Jamie Chen', role: 'Product Manager', company: 'Amazon', sourceKey: 'sc-ev-night|Jamie Chen',
    addedAt: at('2026-12-06', '20:30'), events: [{ eventId: 'sc-ev-night', title: 'Fintech Product Night', date: at('2026-12-06', '18:30') }], lastContact: '',
    history: [{ at: at('2026-12-06', '20:30'), type: 'met', text: 'Met at Fintech Product Night' }],
  },
  {
    ...base, id: 'sc-robin', name: 'Robin Hale', role: 'VP, Strategy', company: 'JPMorgan Chase', sourceKey: 'sc-ev-night|Robin Hale',
    addedAt: at('2026-12-06', '20:30'), events: [{ eventId: 'sc-ev-night', title: 'Fintech Product Night', date: at('2026-12-06', '18:30') }],
    linkedinAt: at('2026-12-06', '21:15'), lastContact: '2026-12-06',
    history: [
      { at: at('2026-12-06', '20:30'), type: 'met', text: 'Met at Fintech Product Night' },
      { at: at('2026-12-06', '21:15'), type: 'linkedin', text: 'LinkedIn invitation sent' },
    ],
  },
];

const dv = (id: string, title: string, day: string, h: number, organizer: string, type: DiscoverEvent['type'], why: string, platform: 'Eventbrite' | 'Meetup' | 'Luma', topic: string, extra: Partial<DiscoverEvent> = {}): DiscoverEvent => ({
  id: `sc-dv-${id}`,
  title,
  start: at(day, `${String(h).padStart(2, '0')}:00`),
  end: at(day, `${String(h + 2).padStart(2, '0')}:00`),
  venue: 'Manhattan, New York, NY',
  organizer,
  price: 'Free',
  free: true,
  type,
  why,
  // Fictional events: the link opens the platform's real NYC search for the topic (never a made-up event page).
  link: platform === 'Eventbrite' ? `https://www.eventbrite.com/d/ny--new-york/${topic}/` : platform === 'Meetup' ? `https://www.meetup.com/find/?keywords=${topic}&location=us--ny--New%20York` : `https://lu.ma/discover?q=${topic}`,
  source: 'web',
  sourceLabel: `✓ ${platform}`,
  foundAt: at('2026-12-07', '07:00'),
  ...extra,
});

/** Fictional Discover suggestions for the next weeks (real platforms, invented events and organizers). */
export const SHOWCASE_DISCOVER: DiscoverState = {
  lastWebAt: at('2026-12-07', '07:00'),
  lastMailAt: at('2026-12-07', '07:00'),
  processed: [],
  dismissed: [],
  icalUrl: '',
  events: [
    dv('pm-fintech', 'Fintech Product Managers Meetup', '2026-12-08', 18, 'NYC Fintech PM Circle', 'networking', 'PMs from payments and banking apps: matches your Product Management + Fintech goals.', 'Meetup', 'fintech'),
    dv('commerce-ai', 'AI in Commerce: Breakfast Panel', '2026-12-10', 8, 'Retail Innovation Forum', 'panel', 'How retailers and marketplaces use AI: fits Consumer & Retail and Technology & AI.', 'Eventbrite', 'retail-ai'),
    dv('gtm-workshop', 'Go-to-Market Strategy Workshop', '2026-12-12', 10, 'Product Leaders NYC', 'workshop', 'Hands-on GTM planning: one of your target roles.', 'Eventbrite', 'product-management', { price: 'Paid', free: false }),
    dv('payments-night', 'Payments & Stablecoins Night', '2026-12-15', 18, 'Open Payments Collective', 'networking', 'Payments teams from card networks and fintechs: close to Stripe, Visa and Mastercard.', 'Luma', 'payments'),
    dv('women-product', 'Women in Product NYC: Holiday Mixer', '2026-12-16', 18, 'Women in Product NYC', 'networking', 'Product managers across tech and retail.', 'Meetup', 'product-management'),
    dv('creator-economy', 'Creator Economy & Streaming Panel', '2026-12-17', 18, 'Media Futures Club', 'panel', 'Streaming and creator platforms: matches Media & Entertainment.', 'Eventbrite', 'media'),
    dv('product-strategy', 'Product Strategy Roundtable', '2027-01-07', 18, 'Strategy Forum NYC', 'networking', 'Small roundtable on product strategy, one of your target roles.', 'Luma', 'product-strategy'),
    dv('fintech-summit', 'NYC Fintech Week: Opening Summit', '2027-01-12', 9, 'NYC Fintech Week', 'conference', 'Large fintech conference: many of your target companies attend.', 'Eventbrite', 'fintech', { price: 'Paid', free: false }),
    dv('marketplace', 'Marketplaces & Checkout Meetup', '2027-01-14', 18, 'Commerce Builders', 'networking', 'Checkout and marketplace product teams: close to Shopify, Amazon and PayPal.', 'Meetup', 'ecommerce'),
    dv('ai-pm', 'Building with AI: PM Workshop', '2027-01-21', 18, 'AI Product Guild', 'workshop', 'Prototype AI features as a PM: fits Product Management + Technology & AI.', 'Luma', 'ai-product'),
    dv('bnpl', 'Buy Now, Pay Later: What Comes Next', '2027-01-26', 18, 'Consumer Finance Forum', 'panel', 'BNPL and consumer credit: close to Klarna and Affirm.', 'Eventbrite', 'fintech'),
    dv('retail-media', 'Retail Media & Ads Networking', '2027-01-28', 18, 'Ad Product Collective', 'networking', 'Retail media and ads products: Consumer & Retail + Media.', 'Meetup', 'advertising'),
  ],
};

/** Real headlines saved in the showcase (Google News, picked for this profile on Dec 7, 2026). */
export const SHOWCASE_SAVED_ARTICLES = showcaseNews as unknown as Article[];

/** Real AI briefs (Gemini 3.8 Flash research + Gemini 4 Hydrogen writer) for three showcase events, by event id. */
export const SHOWCASE_BRIEFS = showcaseBriefs as unknown as Record<string, AiBriefRun>;
