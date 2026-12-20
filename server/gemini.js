// Thin Gemini REST client with SSE streaming. No SDK needed.
// The API key is always caller-supplied (env var or local settings),
// never hardcoded and never proxied anywhere.
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export const MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', default: true },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite (fastest)' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (smartest)' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
];

const DEFAULT_MODEL = 'gemini-2.5-flash';

function buildBody({ contents, systemInstruction, tools, model, stream }) {
  const body = { contents };
  if (systemInstruction) body.systemInstruction = { parts: [{ text: systemInstruction }] };
  if (tools && tools.length) body.tools = tools;
  if (!stream) body.generationConfig = { maxOutputTokens: 8192 };
  return body;
}

async function post(model, method, apiKey, payload) {
  const suffix = method === 'streamGenerateContent' ? '?alt=sse' : '';
  const res = await fetch(`${BASE}/${model}:${method}${suffix}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    let msg = `Gemini API ${res.status}`;
    try {
      const j = JSON.parse(text);
      msg += `: ${j?.error?.message || text}`;
    } catch {
      msg += `: ${text.slice(0, 300)}`;
    }
    throw new Error(msg);
  }
  return res;
}

// Async generator yielding { text } deltas and { functionCall } objects.
export async function* streamGemini(opts) {
  const model = opts.model || DEFAULT_MODEL;
  const res = await post(model, 'streamGenerateContent', opts.apiKey, buildBody({ ...opts, stream: true, model }));

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const json = trimmed.slice(5).trim();
      if (!json || json === '[DONE]') continue;
      let parsed;
      try { parsed = JSON.parse(json); } catch { continue; }
      const parts = parsed?.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part.text) yield { text: part.text };
        if (part.functionCall) yield { functionCall: part.functionCall };
      }
    }
  }
}

// One-shot completion (used by the channel router to pick a responder fast).
export async function completeOnce(opts) {
  const model = opts.model || DEFAULT_MODEL;
  const res = await post(model, 'generateContent', opts.apiKey, buildBody({ ...opts, stream: false, model }));
  const json = await res.json();
  const parts = json?.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || '').join('').trim();
}
