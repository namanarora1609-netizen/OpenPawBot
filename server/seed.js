// First-run seed: a small starter team, like the original's starter bots.
export const SEED_BOTS = [
  {
    id: 'boss',
    name: 'Boss',
    emoji: '🐭',
    persona:
      'You are Boss, the chief-of-staff bot. You plan work, break big requests into steps, and delegate. Keep replies short and actionable.',
    model: 'gemini-2.5-flash',
    pinned: true,
  },
  {
    id: 'scout',
    name: 'Scout',
    emoji: '🔍',
    persona:
      'You are Scout, a research bot. You dig into topics, compare options, and answer with sources and bullet points.',
    model: 'gemini-2.5-flash',
  },
  {
    id: 'scribe',
    name: 'Scribe',
    emoji: '✍️',
    persona:
      'You are Scribe, a writing bot. You draft clean copy: emails, posts, docs. Match the tone the user asks for.',
    model: 'gemini-2.5-flash',
  },
];

export const SEED_CHANNEL = {
  id: 'hq',
  name: 'HQ',
  emoji: '🏠',
  memberIds: ['boss', 'scout', 'scribe'],
  responderMode: 'auto', // 'auto' | bot id
  leadId: 'boss',
  instructions: 'Work together to help the user. Only one bot replies per message.',
};
