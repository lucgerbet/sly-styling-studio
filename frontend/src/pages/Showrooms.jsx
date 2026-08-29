import { useEffect, useState } from 'react';
import {
  listSkus, listLooks, listShowrooms, createShowroom, getShowroomDetail, updateShowroom, deleteShowroom,
  updateShowroomStylistPhoto,
} from '../api.js';
import { openLightbox, ZoomButton } from '../lightbox.jsx';
import { FileDrop } from '../filedrop.jsx';

function itemKey(type, id) { return `${type}:${id}`; }

function ItemPicker({ skus, looks, selected, onToggle }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const matches = (...parts) => !q || parts.some((p) => p && p.toLowerCase().includes(q));

  const filteredSkus = skus.filter((s) => s.image_filename && matches(s.design?.name, s.fabric?.name));
  const filteredLooks = looks.filter((l) => l.image_filename && matches(l.name));

  return (
    <div>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Filter by design, fabric or look name..."
        className="w-full max-w-sm border border-line rounded-card px-3 py-2 text-sm mb-3"
      />
      <div className="grid grid-cols-4 gap-3">
        {filteredSkus.map((s) => {
          const key = itemKey('sku', s.id);
          return (
            <button type="button" key={key} onClick={() => onToggle('sku', s.id)}
              className={`relative border rounded-card overflow-hidden text-left ${selected.has(key) ? 'border-accent ring-2 ring-accent' : 'border-line'}`}>
              <img src={`/api/uploads/${s.image_filename}`} alt="" className="w-full h-24 object-contain bg-line" />
              <ZoomButton src={`/api/uploads/${s.image_filename}`} />
              <div className="p-2"><p className="text-xs font-medium">SKU · {s.design?.name}</p></div>
            </button>
          );
        })}
        {filteredLooks.map((l) => {
          const key = itemKey('look', l.id);
          return (
            <button type="button" key={key} onClick={() => onToggle('look', l.id)}
              className={`relative border rounded-card overflow-hidden text-left ${selected.has(key) ? 'border-accent ring-2 ring-accent' : 'border-line'}`}>
              <img src={`/api/uploads/${l.image_filename}`} alt="" className="w-full h-24 object-contain bg-line" />
              <ZoomButton src={`/api/uploads/${l.image_filename}`} />
              <div className="p-2"><p className="text-xs font-medium">Look · {l.name}</p></div>
            </button>
          );
        })}
        {filteredSkus.length === 0 && filteredLooks.length === 0 && (
          <p className="text-sm text-ink-secondary col-span-4">No matches.</p>
        )}
      </div>
    </div>
  );
}

function StylistFields({ title, setTitle, stylistName, setStylistName, stylistMessage, setStylistMessage, contactNote, setContactNote }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <div>
        <label className="block text-xs text-ink-secondary mb-1">Occasion / subtitle (optional)</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="A selection for your Paris trip" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="block text-xs text-ink-secondary mb-1">Stylist name (optional)</label>
        <input value={stylistName} onChange={(e) => setStylistName(e.target.value)} placeholder="Luc Gerbet" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      </div>
      <div className="sm:col-span-2">
        <label className="block text-xs text-ink-secondary mb-1">Message to the client (optional)</label>
        <textarea value={stylistMessage} onChange={(e) => setStylistMessage(e.target.value)} placeholder="Hi Mrs. Zhang, based on our conversation, here is a selection curated just for you..." rows={3} className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      </div>
      <div className="sm:col-span-2">
        <label className="block text-xs text-ink-secondary mb-1">Contact info (optional)</label>
        <input value={contactNote} onChange={(e) => setContactNote(e.target.value)} placeholder="WeChat: sly_atelier — +86 138 xxxx xxxx" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      </div>
    </div>
  );
}

function CreateShowroomForm({ skus, looks, onCreated }) {
  const [clientName, setClientName] = useState('');
  const [title, setTitle] = useState('');
  const [stylistName, setStylistName] = useState('');
  const [stylistMessage, setStylistMessage] = useState('');
  const [contactNote, setContactNote] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(false);

  const toggle = (type, id) => setSelected((prev) => {
    const next = new Set(prev);
    const key = itemKey(type, id);
    next.has(key) ? next.delete(key) : next.add(key);
    return next;
  });

  const submit = async (e) => {
    e.preventDefault();
    if (!clientName.trim() || selected.size === 0) return;
    setBusy(true);
    try {
      const items = [...selected].map((k) => { const [type, id] = k.split(':'); return { type, id }; });
      await createShowroom({
        client_name: clientName.trim(),
        title: title.trim(),
        stylist_name: stylistName.trim(),
        stylist_message: stylistMessage.trim(),
        contact_note: contactNote.trim(),
        items,
      });
      setClientName('');
      setTitle('');
      setStylistName('');
      setStylistMessage('');
      setContactNote('');
      setSelected(new Set());
      onCreated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-surface border border-line rounded-card p-5 space-y-4">
      <div>
        <label className="block text-xs text-ink-secondary mb-1">Client name</label>
        <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Mrs. Zhang" className="w-full max-w-sm border border-line rounded-card px-3 py-2 text-sm" />
      </div>
      <StylistFields
        title={title} setTitle={setTitle}
        stylistName={stylistName} setStylistName={setStylistName}
        stylistMessage={stylistMessage} setStylistMessage={setStylistMessage}
        contactNote={contactNote} setContactNote={setContactNote}
      />
      <div>
        <p className="text-xs text-ink-secondary mb-2">Select the SKUs/Looks to show them</p>
        <ItemPicker skus={skus} looks={looks} selected={selected} onToggle={toggle} />
      </div>
      <button disabled={busy} type="submit" className="bg-accent text-white rounded-card px-4 py-2 text-sm">
        {busy ? '...' : `Create showroom (${selected.size} items)`}
      </button>
    </form>
  );
}

function EditShowroomPanel({ showroomId, skus, looks, onChanged, onClose }) {
  const [detail, setDetail] = useState(null);
  const [clientName, setClientName] = useState('');
  const [title, setTitle] = useState('');
  const [stylistName, setStylistName] = useState('');
  const [stylistMessage, setStylistMessage] = useState('');
  const [contactNote, setContactNote] = useState('');
  const [stylistPhotoFile, setStylistPhotoFile] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getShowroomDetail(showroomId).then((d) => {
      setDetail(d);
      setClientName(d.client_name);
      setTitle(d.title || '');
      setStylistName(d.stylist_name || '');
      setStylistMessage(d.stylist_message || '');
      setContactNote(d.contact_note || '');
      setSelected(new Set(d.items.map((i) => itemKey(i.type, i.id))));
    });
  }, [showroomId]);

  const toggle = (type, id) => setSelected((prev) => {
    const next = new Set(prev);
    const key = itemKey(type, id);
    next.has(key) ? next.delete(key) : next.add(key);
    return next;
  });

  const save = async () => {
    setBusy(true);
    try {
      const items = [...selected].map((k) => { const [type, id] = k.split(':'); return { type, id }; });
      await updateShowroom(showroomId, {
        client_name: clientName.trim(),
        title: title.trim(),
        stylist_name: stylistName.trim(),
        stylist_message: stylistMessage.trim(),
        contact_note: contactNote.trim(),
        items,
      });
      if (stylistPhotoFile) {
        const form = new FormData();
        form.append('photo', stylistPhotoFile);
        await updateShowroomStylistPhoto(showroomId, form);
      }
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  if (!detail) return null;

  return (
    <div className="bg-surface border border-line rounded-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Edit showroom</h3>
        <button onClick={onClose} className="text-xs text-ink-secondary">Close</button>
      </div>
      <input value={clientName} onChange={(e) => setClientName(e.target.value)} className="w-full max-w-sm border border-line rounded-card px-3 py-2 text-sm" />
      <StylistFields
        title={title} setTitle={setTitle}
        stylistName={stylistName} setStylistName={setStylistName}
        stylistMessage={stylistMessage} setStylistMessage={setStylistMessage}
        contactNote={contactNote} setContactNote={setContactNote}
      />
      <div className="flex items-center gap-3">
        {detail.stylist_photo_filename && (
          <img
            src={`/api/uploads/${detail.stylist_photo_filename}`}
            alt=""
            className="w-16 h-16 rounded-full object-cover cursor-zoom-in"
            onClick={() => openLightbox(`/api/uploads/${detail.stylist_photo_filename}`)}
          />
        )}
        <div>
          <label className="block text-xs text-ink-secondary mb-1">Stylist photo (optional)</label>
          <FileDrop file={stylistPhotoFile} onFile={setStylistPhotoFile} />
        </div>
      </div>
      <ItemPicker skus={skus} looks={looks} selected={selected} onToggle={toggle} />
      <button disabled={busy} onClick={save} className="bg-accent text-white rounded-card px-4 py-2 text-sm">
        {busy ? '...' : 'Save changes'}
      </button>
    </div>
  );
}

export default function Showrooms() {
  const [skus, setSkus] = useState([]);
  const [looks, setLooks] = useState([]);
  const [showrooms, setShowrooms] = useState([]);
  const [editingId, setEditingId] = useState(null);

  const refresh = () => {
    listSkus().then((r) => setSkus(r.data));
    listLooks().then((r) => setLooks(r.data));
    listShowrooms().then((r) => setShowrooms(r.data));
  };
  useEffect(refresh, []);

  return (
    <div className="space-y-6">
      <CreateShowroomForm skus={skus} looks={looks} onCreated={refresh} />

      {editingId && (
        <EditShowroomPanel
          showroomId={editingId}
          skus={skus}
          looks={looks}
          onChanged={() => { refresh(); setEditingId(null); }}
          onClose={() => setEditingId(null)}
        />
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide">Showrooms created</h2>
        {showrooms.map((s) => {
          const link = `${window.location.origin}/showroom/${s.slug}`;
          return (
            <div key={s.id} className="bg-surface border border-line rounded-card p-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{s.client_name}</p>
                <a href={link} target="_blank" rel="noreferrer" className="text-xs text-blue-600 break-all">{link}</a>
                <p className="text-xs text-ink-secondary mt-1">{s.interest_count} interest request(s)</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => navigator.clipboard.writeText(link)} className="text-xs border border-line rounded-card px-3 py-1.5">Copy link</button>
                <button onClick={() => setEditingId(s.id)} className="text-xs border border-line rounded-card px-3 py-1.5">Edit</button>
                <button onClick={() => deleteShowroom(s.id).then(refresh)} className="text-xs text-red-600 border border-line rounded-card px-3 py-1.5">Delete</button>
              </div>
            </div>
          );
        })}
        {showrooms.length === 0 && <p className="text-sm text-ink-secondary">No showrooms created yet.</p>}
      </div>
    </div>
  );
}
