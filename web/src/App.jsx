import React, { useEffect, useRef, useState, useCallback } from 'react';
import { api } from './api.js';
import Sidebar from './components/Sidebar.jsx';
import Chat from './components/Chat.jsx';
import { BotEditor, ChannelEditor, SettingsModal } from './components/Modals.jsx';

export default function App() {
  const [state, setState] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [streaming, setStreaming] = useState({}); // msgId -> text
  const [editing, setEditing] = useState(null); // {type:'bot'|'channel', item?}
  const [showSettings, setShowSettings] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const activeRef = useRef(null);
  activeRef.current = activeId;

  const refreshState = useCallback(async () => {
    try {
      const s = await api.state();
      setState(s);
      if (!activeRef.current && s.bots.length) {
        const pinned = s.bots.find((b) => b.pinned) || s.bots[0];
        setActiveId(pinned.id);
      }
    } catch (e) {
      setToast(e.message);
    }
  }, []);

  const refreshMessages = useCallback(async (threadId) => {
    try {
      const msgs = await api.messages(threadId);
      if (activeRef.current === threadId) setMessages(msgs);
    } catch {
      /* thread deleted */
    }
  }, []);

  useEffect(() => {
    refreshState();
    const es = new EventSource('/api/events');
    es.onmessage = (e) => {
      try {
        const ev = JSON.parse(e.data);
        if (ev.type === 'delta') {
          if (activeRef.current === ev.threadId) {
            setStreaming((s) => ({ ...s, [ev.msgId]: (s[ev.msgId] || '') + ev.text }));
          }
        } else if (ev.type === 'message') {
          setStreaming((s) => {
            const next = { ...s };
            for (const k of Object.keys(next)) if (activeRef.current === ev.threadId) delete next[k];
            return next;
          });
          refreshMessages(ev.threadId);
        } else if (ev.type === 'state') {
          refreshState();
        } else if (ev.type === 'error') {
          setToast(ev.message);
        }
      } catch { /* ignore malformed */ }
    };
    return () => es.close();
  }, [refreshState, refreshMessages]);

  useEffect(() => {
    if (!activeId) return;
    setStreaming({});
    refreshMessages(activeId);
    api.updateBot(activeId, { unread: false }).catch(() => {});
  }, [activeId, refreshMessages]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!state) return <div className="loading">Loading your bots…</div>;

  const thread = activeId?.startsWith('ch_')
    ? { kind: 'channel', channel: state.channels.find((c) => c.id === activeId.slice(3)) }
    : { kind: 'bot', bot: state.bots.find((b) => b.id === activeId) };

  return (
    <div className={`app${navOpen ? ' nav-open' : ''}`}>
      <div className="backdrop" onClick={() => setNavOpen(false)} />
      <Sidebar
        state={state}
        activeId={activeId}
        onSelect={(id) => { setActiveId(id); setNavOpen(false); }}
        onNewBot={() => setEditing({ type: 'bot' })}
        onNewChannel={() => setEditing({ type: 'channel' })}
        onEdit={async (type, item) => {
          // Sidebar quick actions first; only real editors fall through to modals.
          if (type === 'bot-pin') {
            await api.updateBot(item.id, { pinned: !item.pinned });
            refreshState();
            return;
          }
          if (type === 'bot-unread') {
            await api.updateBot(item.id, { unread: true });
            refreshState();
            return;
          }
          if (type === 'bot-delete') {
            await api.deleteBot(item.id);
            if (activeRef.current === item.id) setActiveId(null);
            refreshState();
            return;
          }
          if (type === 'channel-delete') {
            await api.deleteChannel(item.id);
            if (activeRef.current === 'ch_' + item.id) setActiveId(null);
            refreshState();
            return;
          }
          setEditing({ type, item });
        }}
        onOpenSettings={() => setShowSettings(true)}
      />
      <Chat
        state={state}
        thread={thread}
        messages={messages}
        streaming={streaming}
        onNewBot={() => setEditing({ type: 'bot' })}
        onToggleNav={() => setNavOpen((o) => !o)}
        onSend={(text) => api.send(activeId, text).catch((e) => setToast(e.message))}
        onClear={async () => {
          await api.clearThread(activeId);
          refreshMessages(activeId);
        }}
        onModelChange={async (botId, model) => {
          await api.updateBot(botId, { model });
          refreshState();
        }}
        onResolveCard={async (msgId, decision, answer) => {
          await api.resolveCard(activeId, msgId, decision, answer);
          refreshMessages(activeId);
        }}
      />
      {editing?.type === 'bot' && (
        <BotEditor
          bot={editing.item}
          models={state.models}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            if (editing.item) await api.updateBot(editing.item.id, data);
            else await api.createBot(data);
            setEditing(null);
            refreshState();
          }}
          onDelete={async () => {
            await api.deleteBot(editing.item.id);
            setEditing(null);
            setActiveId(null);
            refreshState();
          }}
        />
      )}
      {editing?.type === 'channel' && (
        <ChannelEditor
          channel={editing.item}
          bots={state.bots}
          onClose={() => setEditing(null)}
          onSave={async (data) => {
            if (editing.item) await api.updateChannel(editing.item.id, data);
            else await api.createChannel(data);
            setEditing(null);
            refreshState();
          }}
          onDelete={async () => {
            await api.deleteChannel(editing.item.id);
            setEditing(null);
            setActiveId(null);
            refreshState();
          }}
        />
      )}
      {showSettings && (
        <SettingsModal
          settings={state.settings}
          onClose={() => setShowSettings(false)}
          onSave={async (patch) => {
            await api.saveSettings(patch);
            setShowSettings(false);
            refreshState();
          }}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
