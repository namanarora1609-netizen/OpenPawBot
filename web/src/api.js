async function req(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

export const api = {
  state: () => req('/api/state'),
  messages: (threadId) => req(`/api/threads/${threadId}/messages`),
  send: (threadId, text) => req(`/api/threads/${threadId}/send`, { method: 'POST', body: { text } }),
  clearThread: (threadId) => req(`/api/threads/${threadId}/messages`, { method: 'DELETE' }),
  createBot: (bot) => req('/api/bots', { method: 'POST', body: bot }),
  updateBot: (id, patch) => req(`/api/bots/${id}`, { method: 'PATCH', body: patch }),
  deleteBot: (id) => req(`/api/bots/${id}`, { method: 'DELETE' }),
  createChannel: (ch) => req('/api/channels', { method: 'POST', body: ch }),
  updateChannel: (id, patch) => req(`/api/channels/${id}`, { method: 'PATCH', body: patch }),
  deleteChannel: (id) => req(`/api/channels/${id}`, { method: 'DELETE' }),
  resolveCard: (threadId, msgId, decision, answer) =>
    req(`/api/cards/${threadId}/${msgId}`, { method: 'POST', body: { decision, answer } }),
  saveSettings: (patch) => req('/api/settings', { method: 'POST', body: patch }),
};
