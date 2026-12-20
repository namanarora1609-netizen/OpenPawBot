// OpenPawBot harness server: HTTP commands + one SSE event stream.
// Local-first: bots, channels and transcripts live in ~/.openpawbot.
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DATA_DIR, loadJSON, saveJSON } from './store.js';
import { emitEvent, subscribe } from './eventBus.js';
import { runTurn, pickResponder, resolveCard, genId, modelCatalog } from './agents.js';
import { SEED_BOTS, SEED_CHANNEL } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8799);

// ---------- state ----------
const state = {
  bots: loadJSON('bots.json', null) || structuredClone(SEED_BOTS),
  channels: loadJSON('channels.json', null) || [structuredClone(SEED_CHANNEL)],
  settings: loadJSON('settings.json', null) || { geminiApiKey: process.env.GEMINI_API_KEY || '', allowShell: false },
  threads: {}, // threadId -> messages (per-thread file on disk)
};

const threadFile = (id) => `threads/${id.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;

function saveAll() {
  saveJSON('bots.json', state.bots);
  saveJSON('channels.json', state.channels);
  const { geminiApiKey, ...safe } = state.settings;
  saveJSON('settings.json', { ...safe, geminiConfigured: Boolean(geminiApiKey), geminiApiKey }); // keys stay local
}

function getThread(threadId) {
  if (threadId.startsWith('ch_')) {
    const channel = state.channels.find((c) => c.id === threadId.slice(3));
    return channel ? { kind: 'channel', channel } : null;
  }
  const bot = state.bots.find((b) => b.id === threadId);
  return bot ? { kind: 'bot', bot } : null;
}

state.getThread = getThread;

function getMessages(threadId) {
  if (!state.threads[threadId]) state.threads[threadId] = loadJSON(threadFile(threadId), []);
  return state.threads[threadId];
}

function appendMessage(threadId, msg) {
  const msgs = getMessages(threadId);
  msgs.push(msg);
  saveJSON(threadFile(threadId), msgs);
  return msg;
}

state.getMessages = getMessages;
state.appendMessage = appendMessage;

if (!loadJSON('bots.json', null)) saveAll(); // first run: seed
saveAll();

// ---------- app ----------
const app = express();
app.use(express.json({ limit: '1mb' }));

// public state (never leaks the key itself to the client)
function publicState() {
  return {
    bots: state.bots.map(({ id, name, emoji, persona, model, pinned, unread }) => ({ id, name, emoji, persona, model, pinned, unread })),
    channels: state.channels,
    settings: {
      geminiConfigured: Boolean(state.settings.geminiApiKey),
      allowShell: Boolean(state.settings.allowShell),
      dataDir: DATA_DIR,
    },
    models: modelCatalog(),
  };
}

app.get('/api/state', (_req, res) => res.json(publicState()));

// one SSE stream for everything
app.get('/api/events', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  res.write('data: {"type":"hello"}\n\n');
  const unsub = subscribe((event) => res.write(`data: ${JSON.stringify(event)}\n\n`));
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(ping);
    unsub();
  });
});

// ----- bots -----
app.post('/api/bots', (req, res) => {
  const { name, emoji, persona, model } = req.body || {};
  if (!name) return res.status(400).json({ error: 'name required' });
  const bot = { id: genId().slice(0, 8), name: String(name).slice(0, 60), emoji: emoji || '🤖', persona: String(persona || ''), model: model || 'gemini-2.5-flash', pinned: false, unread: false };
  state.bots.push(bot);
  saveAll();
  emitEvent('state');
  res.json(bot);
});

app.patch('/api/bots/:id', (req, res) => {
  const bot = state.bots.find((b) => b.id === req.params.id);
  if (!bot) return res.status(404).json({ error: 'not found' });
  const { name, emoji, persona, model, pinned, unread } = req.body || {};
  if (name !== undefined) bot.name = String(name).slice(0, 60);
  if (emoji !== undefined) bot.emoji = emoji;
  if (persona !== undefined) bot.persona = String(persona).slice(0, 4000);
  if (model !== undefined) bot.model = model;
  if (pinned !== undefined) bot.pinned = Boolean(pinned);
  if (unread !== undefined) bot.unread = Boolean(unread);
  saveAll();
  emitEvent('state');
  res.json({ ok: true });
});

app.delete('/api/bots/:id', (req, res) => {
  state.bots = state.bots.filter((b) => b.id !== req.params.id);
  for (const ch of state.channels) ch.memberIds = ch.memberIds.filter((m) => m !== req.params.id);
  saveAll();
  emitEvent('state');
  res.json({ ok: true });
});

// ----- channels -----
app.post('/api/channels', (req, res) => {
  const { name, emoji, memberIds, responderMode, leadId, instructions } = req.body || {};
  if (!name || !memberIds?.length) return res.status(400).json({ error: 'name and at least one member required' });
  const ch = {
    id: genId().slice(0, 8),
    name: String(name).slice(0, 60),
    emoji: emoji || '#️⃣',
    memberIds,
    responderMode: responderMode || 'auto',
    leadId: leadId || memberIds[0],
    instructions: String(instructions || ''),
  };
  state.channels.push(ch);
  saveAll();
  emitEvent('state');
  res.json(ch);
});

app.patch('/api/channels/:id', (req, res) => {
  const ch = state.channels.find((c) => c.id === req.params.id);
  if (!ch) return res.status(404).json({ error: 'not found' });
  const fields = ['name', 'emoji', 'memberIds', 'responderMode', 'leadId', 'instructions'];
  for (const f of fields) if (req.body?.[f] !== undefined) ch[f] = req.body[f];
  saveAll();
  emitEvent('state');
  res.json({ ok: true });
});

app.delete('/api/channels/:id', (req, res) => {
  state.channels = state.channels.filter((c) => c.id !== req.params.id);
  saveAll();
  emitEvent('state');
  res.json({ ok: true });
});

// ----- chat -----
app.get('/api/threads/:id/messages', (req, res) => {
  if (!getThread(req.params.id)) return res.status(404).json({ error: 'thread not found' });
  res.json(getMessages(req.params.id));
});

app.delete('/api/threads/:id/messages', (req, res) => {
  state.threads[req.params.id] = [];
  saveJSON(threadFile(req.params.id), []);
  emitEvent('message', { threadId: req.params.id });
  res.json({ ok: true });
});

app.post('/api/threads/:id/send', async (req, res) => {
  const threadId = req.params.id;
  const thread = getThread(threadId);
  if (!thread) return res.status(404).json({ error: 'thread not found' });
  const text = String(req.body?.text || '').slice(0, 8000);
  if (!text.trim()) return res.status(400).json({ error: 'empty message' });

  appendMessage(threadId, { id: genId(), role: 'user', text, ts: Date.now() });

  let responder;
  if (thread.kind === 'bot') {
    responder = thread.bot;
  } else {
    responder = await pickResponder(state, thread.channel, text);
    if (!responder) return res.status(400).json({ error: 'channel has no members' });
  }

  emitEvent('message', { threadId });
  res.json({ ok: true, responder: responder?.name });
  runTurn({ state, saveAll, threadId, responder }).catch((e) =>
    emitEvent('error', { threadId, message: e.message })
  );
});

// ----- approvals (the permission broker's decision endpoint) -----
app.post('/api/cards/:threadId/:msgId', async (req, res) => {
  const { threadId, msgId } = req.params;
  const { decision, answer } = req.body || {};
  const msgs = getMessages(threadId);
  const cardMsg = msgs.find((m) => m.id === msgId && m.role === 'card');
  if (!cardMsg) return res.status(404).json({ error: 'card not found' });
  if (cardMsg.card.status !== 'pending') return res.status(409).json({ error: 'already resolved' });

  const result = await resolveCard({ state, saveAll, threadId, cardMsg, decision, answer });
  if (result.resumed) {
    const bot = state.bots.find((b) => b.id === cardMsg.card.botId);
    if (bot) runTurn({ state, saveAll, threadId, responder: bot }).catch((e) => emitEvent('error', { threadId, message: e.message }));
  }
  res.json({ ok: true });
});

// ----- settings (write-only secrets: the UI only sees "configured") -----
app.post('/api/settings', (req, res) => {
  const { geminiApiKey, allowShell } = req.body || {};
  if (geminiApiKey !== undefined) state.settings.geminiApiKey = String(geminiApiKey).trim();
  if (allowShell !== undefined) state.settings.allowShell = Boolean(allowShell);
  saveAll();
  emitEvent('state');
  res.json({ ok: true });
});

// ----- export a transcript as markdown -----
app.get('/api/threads/:id/export', (req, res) => {
  const thread = getThread(req.params.id);
  if (!thread) return res.status(404).json({ error: 'thread not found' });
  const title = thread.kind === 'bot' ? thread.bot.name : thread.channel.name;
  const lines = [`# ${title} - OpenPawBot transcript\n`];
  for (const m of getMessages(req.params.id)) {
    const who = m.role === 'user' ? 'You' : m.role === 'bot' ? (m.botName || 'Bot') : m.role === 'card' ? 'Card' : 'Tool';
    const body = m.role === 'card' ? `${m.card.kind}: ${m.card.question || m.card.command} [${m.card.status}]` : m.text || m.output || '';
    lines.push(`**${who}** (${new Date(m.ts).toLocaleString()}):\n\n${body}\n`);
  }
  res.set({ 'Content-Type': 'text/markdown', 'Content-Disposition': `attachment; filename="${req.params.id}-transcript.md"` });
  res.send(lines.join('\n'));
});

app.get('/api/health', (_req, res) => res.json({ ok: true, dataDir: DATA_DIR }));

// ----- static: serve the built web app in production -----
const dist = path.join(__dirname, '..', 'web', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`\n  🐾 OpenPawBot harness ready on http://localhost:${PORT}`);
  console.log(`     data dir: ${DATA_DIR}`);
  console.log(`     gemini key: ${state.settings.geminiApiKey ? 'configured' : 'MISSING - set GEMINI_API_KEY or add it in Settings'}\n`);
});
