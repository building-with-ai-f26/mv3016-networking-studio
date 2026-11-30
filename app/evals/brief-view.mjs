// What the student reads in a brief BEFORE clicking anything.
// before = the Build 3 page showed every section open.
// after  = the Build 4 short format ("At a glance" in AiBriefV3.tsx): headline, when/where, angle, 3 key ideas, top 5 questions.
const flat = (v) => (v == null ? '' : typeof v === 'string' ? v : Array.isArray(v) ? v.map(flat).join(' ') : typeof v === 'object' ? Object.values(v).map(flat).join(' ') : '');

function topQuestions(b, max = 5) {
  const out = [];
  for (let round = 0; out.length < max && b.questionThemes.some((t) => t.questions[round]); round++)
    for (const t of b.questionThemes) if (t.questions[round] && out.length < max) out.push(t.questions[round]);
  return out;
}

export function visibleText(brief, label = 'before') {
  const { web, webSearchNote, language, ...b } = brief;
  if (label === 'before') return flat(b);
  const keyIdeas = b.keyIdeas?.length ? b.keyIdeas : [b.bigPicture?.company?.[0], b.bigPicture?.industry?.[0], b.bigPicture?.challenges?.[0]].filter(Boolean);
  return flat([b.headline, b.event?.title, b.event?.when, b.event?.where, b.angle, b.angleBullets, keyIdeas, topQuestions(b)]);
}
