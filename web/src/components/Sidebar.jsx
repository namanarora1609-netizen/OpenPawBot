import React, { useState } from 'react';
import { PawLogo, SearchIcon, PlusIcon, DotsIcon, GearIcon, PinIcon, PencilIcon } from './Icons.jsx';

export default function Sidebar({ state, activeId, onSelect, onNewBot, onNewChannel, onEdit, onOpenSettings }) {
  const [menu, setMenu] = useState(null); // {type, id}
  const [search, setSearch] = useState('');

  const match = (s) => s?.toLowerCase().includes(search.toLowerCase());
  const bots = state.bots.filter((b) => match(b.name));
  const channels = state.channels.filter((c) => match(c.name));

  const MenuItem = ({ label, onClick, danger }) => (
    <button className={`menu-item${danger ? ' danger' : ''}`} onClick={() => { onClick(); setMenu(null); }}>
      {label}
    </button>
  );

  return (
    <aside className="sidebar">
      <div className="brand"><span className="logo"><PawLogo size={15} /></span>OpenPawBot</div>
      <button className="new-chat" onClick={onNewBot}><PencilIcon size={15} />New chat</button>
      <div style={{ position: 'relative' }}>
        <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--dim2)', display: 'grid' }}><SearchIcon size={14} /></span>
        <input className="search" style={{ paddingLeft: 32 }} placeholder="Search bots & channels" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="side-actions">
        <button onClick={onNewChannel}><PlusIcon size={13} />New channel</button>
      </div>

      {channels.length > 0 && <div className="section-label">Channels</div>}
      {channels.map((c) => (
        <div
          key={c.id}
          className={`row${activeId === 'ch_' + c.id ? ' active' : ''}`}
          onClick={() => onSelect('ch_' + c.id)}
        >
          <span className="avatar">{c.emoji}</span>
          <span className="row-name">{c.name}</span>
          <span className="row-sub">{c.memberIds.length} bots · {c.responderMode === 'auto' ? 'auto' : 'fixed'}</span>
          <button className="dots" aria-label={`Channel options for ${c.name}`} onClick={(e) => { e.stopPropagation(); setMenu(menu?.id === c.id ? null : { type: 'channel', id: c.id }); }}><DotsIcon size={15} /></button>
          {menu?.type === 'channel' && menu.id === c.id && (
            <div className="menu" onClick={(e) => e.stopPropagation()}>
              <MenuItem label="Edit channel" onClick={() => onEdit('channel', c)} />
              <MenuItem label="Copy chat ID" onClick={() => navigator.clipboard?.writeText('ch_' + c.id)} />
              <MenuItem label="Delete channel" danger onClick={() => { if (confirm(`Delete ${c.name}?`)) onEdit('channel-delete', c); }} />
            </div>
          )}
        </div>
      ))}

      <div className="section-label">Bots</div>
      {[...bots].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)).map((b) => (
        <div
          key={b.id}
          className={`row${activeId === b.id ? ' active' : ''}`}
          onClick={() => onSelect(b.id)}
        >
          <span className="avatar">{b.emoji}</span>
          <span className="row-name">{b.name}</span>
          <span className="row-sub">{b.model.replace('gemini-', '')}</span>
          {b.pinned && <span className="pin" title="Pinned"><PinIcon /></span>}
          {b.unread && <span className="badge" aria-label="unread" />}
          <button className="dots" aria-label={`Bot options for ${b.name}`} onClick={(e) => { e.stopPropagation(); setMenu(menu?.id === b.id ? null : { type: 'bot', id: b.id }); }}><DotsIcon size={15} /></button>
          {menu?.type === 'bot' && menu.id === b.id && (
            <div className="menu" onClick={(e) => e.stopPropagation()}>
              <MenuItem label={b.pinned ? 'Unpin' : 'Pin'} onClick={() => onEdit('bot-pin', b)} />
              <MenuItem label="Mark unread" onClick={() => onEdit('bot-unread', b)} />
              <MenuItem label="Edit profile" onClick={() => onEdit('bot', b)} />
              <MenuItem label="Copy chat ID" onClick={() => navigator.clipboard?.writeText(b.id)} />
              <MenuItem label="Delete bot" danger onClick={() => { if (confirm(`Delete ${b.name}? Its chat history stays on disk.`)) onEdit('bot-delete', b); }} />
            </div>
          )}
        </div>
      ))}

      <div className="sidebar-footer">
        <button className="gear" onClick={onOpenSettings}><GearIcon size={15} />Settings</button>
        <div className="privacy">
          <span className={`status-dot ${state.settings.geminiConfigured ? 'ok' : 'warn'}`} />
          {state.settings.geminiConfigured ? 'API key configured' : 'No API key yet'}
          {' · '}local-first
        </div>
      </div>
    </aside>
  );
}
