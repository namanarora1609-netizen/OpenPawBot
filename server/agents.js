// The turn engine: message -> model -> streamed reply -> tools -> approvals.
// Mirrors the harness of OpenMausBot in one small, readable file.
import crypto from 'node:crypto';
import { streamGemini, completeOnce, MODELS } from './gemini.js';
import { emitEvent } from './eventBus.js';

const genId = () => crypto.randomUUID();

export const TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'ask_user',
        description:
          'Ask the user a question when you need a decision, a missing detail, or approval before acting. The question shows as a card in the chat and the user replies in chat.',
        parameters: {
          type: 'object',
          properties: {
            question: { type: 'string', description: 'The question to ask, short and specific' },
          },
          required: ['question'],
        },
      },
      {
        name: 'run_command',
        description:
          'Request permission to run a shell command on the host. Shows an Allow/Deny card. Only runs if the operator enabled shell tools AND approves the card. Use sparingly and read-only where possible.',
        parameters: {
          type: 'object',
          properties: {
            command: { type: 'string', description: 'The shell command to run' },
            reason: { type: 'string', description: 'Why you need to run it' },
          },
          required: ['command'],
        },
      },
    ],
  },
];

const DEFAULT_MODEL = 'gemini-2.5-flash';
const ROUTER_MODEL = 'gemini-2.5-flash-lite';
const MAX_TOOL_LOOPS = 4;

export function modelCatalog() {
  return MODELS;
}

// ---------- responder picking for channels ----------

export async function pickResponder(state, channel, latestUserText) {
  const members = channel.memberIds
    .map((id) => state.bots.find((b) => b.id === id))
    .filter(Boolean);
  if (!members.length) return null;

  // Explicit @mention wins.
  const mention = members.find((m) =>
    latestUserText.toLowerCase().includes('@' + m.name.toLowerCase())
  );
  if (mention) return mention;
  if (channel.responderMode !== 'auto') {
    return members.find((m) => m.id === channel.responderMode) || members[0];
  }

  const apiKey = state.settings.geminiApiKey;
  if (!apiKey) return members.find((m) => m.id === channel.leadId) || members[0];

  try {
    const roster = members
      .map((m) => `- id: ${m.id} | name: ${m.name} | role: ${m.emoji} ${(m.persona || '').slice(0, 120)}`)
      .join('\n');
    const answer = await completeOnce({
      apiKey,
      model: ROUTER_MODEL,
      systemInstruction:
        'You are a message router for a team chat. Given the roster and the latest user message, decide which ONE team member should reply. Answer with ONLY the member id, nothing else. If unsure, answer LEAD.',
      contents: [
        {
          role: 'user',
          parts: [{ text: `Roster:\n${roster}\n\nLead id: ${channel.leadId}\n\nLatest message:\n${latestUserText}\n\nReply with only the id or LEAD.` }],
        },
      ],
    });
    const hit = members.find((m) => answer.trim().toLowerCase().startsWith(m.id.toLowerCase()));
    if (hit) return hit;
    return members.find((m) => m.id === channel.leadId) || members[0];
  } catch {
    return members.find((m) => m.id === channel.leadId) || members[0];
  }
}

// ---------- contents building ----------

function buildContents(messages, kind) {
  const contents = [];
  for (const m of messages) {
    if (m.role === 'user') {
      contents.push({ role: 'user', parts: [{ text: m.text }] });
    } else if (m.role === 'toolresult') {
      contents.push({
        role: 'user',
        parts: [{ functionResponse: { name: m.name, response: { output: String(m.output).slice(0, 4000) } } }],
      });
    } else if (m.role === 'bot') {
      const parts = [];
      const text = kind === 'channel' && m.botName ? `${m.botName}: ${m.text}` : m.text;
      if (text) parts.push({ text });
      for (const tc of m.toolCalls || []) {
        parts.push({ functionCall: { name: tc.name, args: tc.args || {} } });
      }
      if (parts.length) contents.push({ role: 'model', parts });
    }
  }
  // Gemini requires the conversation to end on the user side before generating;
  // toolresult contents already are user-role, and normal turns end with user.
  return contents;
}

function systemFor(state, thread, responder) {
  const bits = [];
  if (thread.kind === 'bot') {
    bits.push(responder.persona || `You are ${responder.name}, a helpful AI bot in a team chat app.`);
    bits.push('You can call ask_user to ask the user a question; the user answers in chat. Prefer answering directly when you can.');
  } else {
    const ch = thread.channel;
    const roster = ch.memberIds
      .map((id) => state.bots.find((b) => b.id === id))
      .filter(Boolean)
      .map((b) => `${b.name} (${b.id}): ${(b.persona || '').slice(0, 200)}`)
      .join('\n');
    bits.push(
      `You are ${responder.name}, one member of a team chat called "${ch.name}". Other members may have replied earlier; their messages are prefixed with their name.\nTeam roster:\n${roster}`
    );
    if (ch.instructions) bits.push(`Channel instructions: ${ch.instructions}`);
    bits.push('Reply as yourself, in plain text. Do not prefix your reply with your name.');
  }
  return bits.join('\n\n');
}

// ---------- the turn ----------

export async function runTurn({ state, saveAll, threadId, responder }) {
  const apiKey = state.settings.geminiApiKey;
  if (!apiKey) {
    emitEvent('error', {
      threadId,
      message: 'No GEMINI_API_KEY set. Add one in Settings or the .env file (free key: aistudio.google.com/apikey).',
    });
    return;
  }

  const thread = state.getThread(threadId);
  const model = responder.model || DEFAULT_MODEL;
  const systemInstruction = systemFor(state, thread, responder);
  let loop = 0;

  while (loop < MAX_TOOL_LOOPS) {
    loop++;
    const messages = state.getMessages(threadId);
    const contents = buildContents(messages, thread.kind);
    if (!contents.length) return;

    const msgId = genId();
    let text = '';
    const toolCalls = [];

    try {
      for await (const ev of streamGemini({ apiKey, model, contents, systemInstruction, tools: TOOLS })) {
        if (ev.text) {
          text += ev.text;
          emitEvent('delta', { threadId, msgId, text: ev.text });
        }
        if (ev.functionCall) toolCalls.push({ id: genId(), name: ev.functionCall.name, args: ev.functionCall.args || {} });
      }
    } catch (err) {
      const t = text ? text + '\n\n' : '';
      state.appendMessage(threadId, {
        id: msgId,
        role: 'bot',
        botId: responder.id,
        botName: responder.name,
        text: t + `⚠️ ${err.message}`,
        ts: Date.now(),
      });
      saveAll();
      emitEvent('message', { threadId });
      return;
    }

    const clean = text.trim();
    if (toolCalls.length) {
      // Save the model message that contains the calls, then surface cards.
      state.appendMessage(threadId, {
        id: msgId,
        role: 'bot',
        botId: responder.id,
        botName: responder.name,
        text: clean,
        toolCalls,
        ts: Date.now(),
      });
      for (const tc of toolCalls) {
        if (tc.name === 'ask_user') {
          state.appendMessage(threadId, {
            id: genId(),
            role: 'card',
            card: { kind: 'ask_user', question: tc.args.question || '(no question given)', callId: tc.id, botId: responder.id, status: 'pending' },
            ts: Date.now(),
          });
        } else if (tc.name === 'run_command') {
          state.appendMessage(threadId, {
            id: genId(),
            role: 'card',
            card: {
              kind: 'run_command',
              command: tc.args.command || '',
              reason: tc.args.reason || '',
              callId: tc.id,
              botId: responder.id,
              status: 'pending',
            },
            ts: Date.now(),
          });
        }
      }
      saveAll();
      emitEvent('message', { threadId });
      // Turn pauses here: ask_user waits for the user's next chat message;
      // run_command waits for Allow/Deny on the card, then resumes.
      return;
    }

    // Plain reply - save and finish.
    state.appendMessage(threadId, {
      id: msgId,
      role: 'bot',
      botId: responder.id,
      botName: responder.name,
      text: clean || '(empty reply)',
      ts: Date.now(),
    });
    saveAll();
    emitEvent('message', { threadId });
    return;
  }
}

// ---------- tool execution (the permission broker) ----------

export async function resolveCard({ state, saveAll, threadId, cardMsg, decision, answer }) {
  const card = cardMsg.card;
  if (card.kind === 'ask_user') {
    card.status = 'answered';
    card.answer = answer || '';
    state.appendMessage(threadId, {
      id: genId(),
      role: 'user',
      text: answer || '',
      isCardAnswer: true,
      ts: Date.now(),
    });
  } else if (card.kind === 'run_command') {
    if (decision === 'deny') {
      card.status = 'denied';
      state.appendMessage(threadId, {
        id: genId(),
        role: 'toolresult',
        name: 'run_command',
        output: 'The user denied this command.',
        ts: Date.now(),
      });
      saveAll();
      emitEvent('message', { threadId });
      return { resumed: false };
    }
    if (!state.settings.allowShell) {
      card.status = 'blocked';
      state.appendMessage(threadId, {
        id: genId(),
        role: 'toolresult',
        name: 'run_command',
        output: 'Shell tools are disabled by the operator (Settings -> Security). Nothing was executed.',
        ts: Date.now(),
      });
      saveAll();
      emitEvent('message', { threadId });
      return { resumed: false };
    }
    card.status = 'allowed';
    const { execCommand } = await import('./tools.js');
    const out = await execCommand(card.command);
    state.appendMessage(threadId, {
      id: genId(),
      role: 'toolresult',
      name: 'run_command',
      output: out,
      ts: Date.now(),
    });
    saveAll();
    emitEvent('message', { threadId });
    return { resumed: true }; // caller re-runs the turn so the bot can react to the output
  }
  saveAll();
  emitEvent('message', { threadId });
  return { resumed: false };
}

export { genId };
