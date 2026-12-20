import React, { useEffect, useRef, useState } from 'react';
import { PawLogo, ChevronDown, ClearIcon, DownloadIcon, ArrowUpIcon, MenuIcon, TerminalIcon, HelpIcon } from './Icons.jsx';

function ApprovalCard({ msg, onResolve }) {
  const [answer, setAnswer] = useState('');
  const [copied, setCopied] = useState(false);
  const card = msg.card;
  const done = card.status !== 'pending';
  const copyCommand = () => {
    navigator.clipboard?.writeText(card.command);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className={`msg card-msg ${card.kind}`}>
      <div className="card-title">
        <span className={`card-ico ${card.kind === 'ask_user' ? '' : 'cmd'}`}>
          {card.kind === 'ask_user' ? <HelpIcon /> : <TerminalIcon />}
        </span>
        {card.kind === 'ask_user' ? 'Question' : 'Command request'}
        <span className={`pill ${card.status}`}>{card.status}</span>
      </div>
      {card.kind === 'ask_user' ? (
        <>
          <div className="card-body">{card.question}</div>
          {done ? (
            <div className="card-answer">You: {card.answer}</div>
          ) : (
            <div className="card-actions">
              <input value={answer} placeholder="Type your answer…" onChange={(e) => setAnswer(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && answer.trim() && onResolve(msg.id, 'answer', answer.trim())} />
              <button disabled={!answer.trim()} onClick={() => onResolve(msg.id, 'answer', answer.trim())}>Send</button>
            </div>
          )}
        </>
      ) : (
        <>
          <code className="card-body">{card.command}</code>
          {card.reason && <div className="card-reason">{card.reason}</div>}
          <div className="card-actions" style={{ marginTop: card.reason ? 4 : 12 }}>
            {!done && (
              <>
                <button className="allow" onClick={() => onResolve(msg.id, 'allow')}>Allow</button>
                <button className="deny" onClick={() => onResolve(msg.id, 'deny')}>Deny</button>
              </>
            )}
            <button style={{ marginLeft: 'auto', fontWeight: 500 }} onClick={copyCommand}>{copied ? 'Copied ✓' : 'Copy'}</button>
          </div>
        </>
      )}
    </div>
  );
}

export default function Chat({ state, thread, messages, streaming, onSend, onClear, onModelChange, onResolveCard, onNewBot, onToggleNav }) {
  const [text, setText] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  if (!thread?.bot && !thread?.channel) {
    return (
      <main className="chat empty">
        <div className="empty-state">
          <span className="logo"><PawLogo size={28} /></span>
          <h2>Welcome to your bot team</h2>
          <p>Pick a bot or channel from the sidebar, or bring a new teammate on board.</p>
          <button onClick={onNewBot}>+ New bot</button>
        </div>
      </main>
    );
  }

  const isBot = thread.kind === 'bot';
  const title = isBot ? thread.bot.name : thread.channel.name;
  const emoji = isBot ? thread.bot.emoji : thread.channel.emoji;
  const empty = messages.length === 0 && Object.keys(streaming).length === 0;

  const send = () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    onSend(t);
  };

  return (
    <main className="chat">
      <header className="chat-header">
        <button className="menu-btn" aria-label="Open menu" onClick={onToggleNav}><MenuIcon size={19} /></button>
        <span className="avatar big">{emoji}</span>
        <div className="chat-title">
          <div className="chat-name">{title}</div>
          <div className="chat-sub">
            {isBot ? thread.bot.model : `${thread.channel.memberIds.length} bots · ${thread.channel.responderMode === 'auto' ? 'auto responder' : 'fixed responder'}`}
          </div>
        </div>
        <span className="spacer" />
        <button className="icon-btn" title="Clear this chat" aria-label="Clear this chat" onClick={() => confirm('Clear this chat history?') && onClear()}><ClearIcon /></button>
        <a className="icon-btn" title="Export transcript" aria-label="Export transcript" href={`/api/threads/${isBot ? thread.bot.id : 'ch_' + thread.channel.id}/export`} download><DownloadIcon /></a>
      </header>

      <div className="messages">
        <div className="messages-inner">
          {empty && (
            <div className="greeting"><h2>What can I do for you?</h2></div>
          )}
          {messages.map((m) => {
            if (m.role === 'card') return <ApprovalCard key={m.id} msg={m} onResolve={onResolveCard} />;
            if (m.role === 'toolresult') return <div key={m.id} className="msg toolresult"><span className="who">tool output</span><pre>{m.output}</pre></div>;
            const mine = m.role === 'user';
            const who = mine ? '' : m.botName || 'Bot';
            const streamed = streaming[m.id];
            const body = streamed !== undefined ? streamed : m.text;
            if (!body && streamed === undefined) return null;
            return (
              <div key={m.id} className={`msg ${mine ? 'user' : 'bot'}`}>
                {!mine && <span className="who">{who}</span>}
                <div className="bubble">{body}{streamed !== undefined && <span className="caret" />}</div>
              </div>
            );
          })}
          {Object.entries(streaming).map(([id, t]) => (
            <div key={'s-' + id} className="msg bot">
              <span className="who">{title}</span>
              <div className="bubble">{t}<span className="caret" /></div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </div>

      <footer className="composer">
        <div className="composer-box">
          <textarea
            rows={1}
            placeholder={`Message ${title}… (@botname in channels)`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <div className="composer-foot">
            {isBot && (
              <div className="model-picker">
                <button aria-expanded={showPicker} onClick={() => setShowPicker(!showPicker)}>
                  🧠 {thread.bot.model.replace('gemini-', '')} <ChevronDown />
                </button>
                {showPicker && (
                  <div className="picker-menu">
                    {state.models.map((m) => (
                      <button
                        key={m.id}
                        className={m.id === thread.bot.model ? 'sel' : ''}
                        onClick={() => { onModelChange(thread.bot.id, m.id); setShowPicker(false); }}
                      >
                        {m.label}{m.default ? ' · default' : ''}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <span className="composer-hint">Enter to send · Shift+Enter for a new line</span>
            <span className="spacer" />
            <button className="send-btn" aria-label="Send message" onClick={send} disabled={!text.trim()}><ArrowUpIcon size={16} /></button>
          </div>
        </div>
      </footer>
    </main>
  );
}
