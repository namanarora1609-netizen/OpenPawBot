import React, { useState } from 'react';
import { CloseIcon } from './Icons.jsx';

function Modal({ title, onClose, children }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><CloseIcon /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function BotEditor({ bot, models, onClose, onSave, onDelete }) {
  const [name, setName] = useState(bot?.name || '');
  const [emoji, setEmoji] = useState(bot?.emoji || '🤖');
  const [persona, setPersona] = useState(bot?.persona || '');
  const [model, setModel] = useState(bot?.model || 'gemini-2.5-flash');
  return (
    <Modal title={bot ? `Edit ${bot.name}` : 'New bot'} onClose={onClose}>
      <label>Name</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Analyst" />
      <label>Avatar (any emoji)</label>
      <input value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={4} />
      <label>Personality / instructions</label>
      <textarea rows={4} value={persona} onChange={(e) => setPersona(e.target.value)} placeholder="You are Analyst, you break down data and answer with numbers…" />
      <label>Model</label>
      <select value={model} onChange={(e) => setModel(e.target.value)}>
        {models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
      <div className="modal-actions">
        {bot && <button className="danger" onClick={onDelete}>Delete</button>}
        <span />
        <button disabled={!name.trim()} onClick={() => onSave({ name: name.trim(), emoji, persona, model })}>Save</button>
      </div>
    </Modal>
  );
}

export function ChannelEditor({ channel, bots, onClose, onSave, onDelete }) {
  const [name, setName] = useState(channel?.name || '');
  const [emoji, setEmoji] = useState(channel?.emoji || '#️⃣');
  const [members, setMembers] = useState(channel?.memberIds || []);
  const [responderMode, setResponderMode] = useState(channel?.responderMode || 'auto');
  const [leadId, setLeadId] = useState(channel?.leadId || members[0] || '');
  const [instructions, setInstructions] = useState(channel?.instructions || '');

  const toggle = (id) =>
    setMembers((ms) => (ms.includes(id) ? ms.filter((m) => m !== id) : [...ms, id]));

  return (
    <Modal title={channel ? `Edit ${channel.name}` : 'New channel'} onClose={onClose}>
      <label>Name</label>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Work" />
      <label>Avatar</label>
      <input value={emoji} onChange={(e) => setEmoji(e.target.value)} maxLength={4} />
      <label>Members</label>
      <div className="member-grid">
        {bots.map((b) => (
          <button key={b.id} className={`chip${members.includes(b.id) ? ' on' : ''}`} onClick={() => toggle(b.id)}>
            {b.emoji} {b.name}
          </button>
        ))}
      </div>
      <label>Responder</label>
      <select value={responderMode} onChange={(e) => setResponderMode(e.target.value)}>
        <option value="auto">Auto - a small model picks the best bot per message</option>
        {members.map((id) => {
          const b = bots.find((x) => x.id === id);
          return b ? <option key={id} value={id}>Always {b.name}</option> : null;
        })}
      </select>
      {responderMode === 'auto' && (
        <>
          <label>Lead (fallback when unsure)</label>
          <select value={leadId} onChange={(e) => setLeadId(e.target.value)}>
            {members.map((id) => {
              const b = bots.find((x) => x.id === id);
              return b ? <option key={id} value={id}>{b.name}</option> : null;
            })}
          </select>
        </>
      )}
      <label>Channel instructions</label>
      <textarea rows={2} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Shared context for everyone in this channel" />
      <div className="modal-actions">
        {channel && <button className="danger" onClick={onDelete}>Delete</button>}
        <span />
        <button disabled={!name.trim() || !members.length} onClick={() => onSave({ name: name.trim(), emoji, memberIds: members, responderMode, leadId, instructions })}>Save</button>
      </div>
    </Modal>
  );
}

export function SettingsModal({ settings, onClose, onSave }) {
  const [key, setKey] = useState('');
  const [allowShell, setAllowShell] = useState(settings.allowShell);
  return (
    <Modal title="Settings" onClose={onClose}>
      <label>Google Gemini API key</label>
      <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder={settings.geminiConfigured ? '•••• configured - paste a new key to replace' : 'Paste your free key from aistudio.google.com/apikey'} />
      <p className="hint">Free tier keys from Google AI Studio work. Keys are stored only in this machine's data folder ({settings.dataDir}) and never leave it except to call Gemini directly.</p>
      <label className="check">
        <input type="checkbox" checked={allowShell} onChange={(e) => setAllowShell(e.target.checked)} />
        Enable shell tools (bots can request commands; every one still needs your Allow)
      </label>
      <div className="modal-actions">
        <span />
        <button onClick={() => onSave({ geminiApiKey: key.trim() || undefined, allowShell })}>Save</button>
      </div>
    </Modal>
  );
}
