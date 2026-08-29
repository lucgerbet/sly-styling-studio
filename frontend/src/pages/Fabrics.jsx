import { useEffect, useMemo, useState } from 'react';
import { listFabrics, createFabric, updateFabric, deleteFabric } from '../api.js';
import { openLightbox } from '../lightbox.jsx';
import { FileDrop } from '../filedrop.jsx';

const RANGES = [
  'Classic', 'Premium', 'Master', 'Signature', 'Prestige', 'Elite', 'Executive',
  '15.7', 'Croisette', 'Ambassador', 'President', 'Imperial Gold', 'Extreme Vicunia',
];

const NEW_BOOK = '__new__';

function BookField({ books, value, onChange }) {
  const [addingNew, setAddingNew] = useState(false);

  if (addingNew) {
    return (
      <div className="flex gap-1">
        <input
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="New fabric book name"
          className="w-full border border-line rounded-card px-3 py-2 text-sm"
        />
        <button type="button" onClick={() => { setAddingNew(false); onChange(''); }} className="text-xs text-ink-secondary px-2">
          Cancel
        </button>
      </div>
    );
  }

  return (
    <select
      value={books.includes(value) ? value : ''}
      onChange={(e) => (e.target.value === NEW_BOOK ? (setAddingNew(true), onChange('')) : onChange(e.target.value))}
      className="w-full border border-line rounded-card px-3 py-2 text-sm"
    >
      <option value="">Choose a book...</option>
      {books.map((b) => <option key={b} value={b}>{b}</option>)}
      <option value={NEW_BOOK}>+ New book…</option>
    </select>
  );
}

function RangeField({ value, onChange }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm">
      <option value="">Choose a range...</option>
      {RANGES.map((r) => <option key={r} value={r}>{r}</option>)}
    </select>
  );
}

function CreateFabricForm({ books, onCreated }) {
  const [name, setName] = useState('');
  const [book, setBook] = useState('');
  const [range, setRange] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const form = new FormData();
    form.append('name', name.trim());
    form.append('book', book.trim());
    form.append('fabric_range', range);
    if (file) form.append('photo', file);
    try {
      await createFabric(form);
      setName('');
      setBook('');
      setRange('');
      setFile(null);
      onCreated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-surface border border-line rounded-card p-5 flex flex-wrap gap-3 items-end">
      <div className="flex-1 min-w-[200px]">
        <label className="block text-xs text-ink-secondary mb-1">Fabric name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Dormeuil Amadeus 365 — navy" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      </div>
      <div className="flex-1 min-w-[160px]">
        <label className="block text-xs text-ink-secondary mb-1">Fabric book</label>
        <BookField books={books} value={book} onChange={setBook} />
      </div>
      <div className="flex-1 min-w-[160px]">
        <label className="block text-xs text-ink-secondary mb-1">Range</label>
        <RangeField value={range} onChange={setRange} />
      </div>
      <div>
        <label className="block text-xs text-ink-secondary mb-1">Fabric photo</label>
        <FileDrop file={file} onFile={setFile} />
      </div>
      <button disabled={busy} type="submit" className="bg-accent text-white rounded-card px-4 py-2 text-sm">
        {busy ? '...' : 'Import fabric'}
      </button>
    </form>
  );
}

function EditFabricForm({ fabric, books, onSaved, onCancel }) {
  const [name, setName] = useState(fabric.name);
  const [book, setBook] = useState(fabric.book || '');
  const [range, setRange] = useState(fabric.fabric_range || '');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await updateFabric(fabric.id, { name: name.trim(), book, fabric_range: range });
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="p-3 space-y-2">
      <input value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      <BookField books={books} value={book} onChange={setBook} />
      <RangeField value={range} onChange={setRange} />
      <div className="flex gap-2">
        <button disabled={busy} type="submit" className="text-xs bg-accent text-white rounded-card px-3 py-1.5">{busy ? '...' : 'Save'}</button>
        <button type="button" onClick={onCancel} className="text-xs text-ink-secondary">Cancel</button>
      </div>
    </form>
  );
}

export default function Fabrics() {
  const [fabrics, setFabrics] = useState([]);
  const [q, setQ] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [bookFilter, setBookFilter] = useState('');
  const [rangeFilter, setRangeFilter] = useState('');
  const [editingId, setEditingId] = useState(null);

  const refresh = (query = q) => listFabrics(query).then((r) => setFabrics(r.data));
  useEffect(() => { refresh(); }, []);

  const books = useMemo(
    () => [...new Set(fabrics.map((f) => f.book).filter(Boolean))].sort(),
    [fabrics]
  );

  const visible = fabrics.filter(
    (f) =>
      (!nameFilter || f.id === nameFilter) &&
      (!bookFilter || f.book === bookFilter) &&
      (!rangeFilter || f.fabric_range === rangeFilter)
  );

  return (
    <div className="space-y-6">
      <CreateFabricForm books={books} onCreated={() => refresh()} />

      <div className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); refresh(e.target.value); }}
            placeholder="Search the fabric library..."
            className="w-full max-w-sm border border-line rounded-card px-3 py-2 text-sm"
          />
          <select value={nameFilter} onChange={(e) => setNameFilter(e.target.value)} className="border border-line rounded-card px-3 py-2 text-sm">
            <option value="">Filter by fabric...</option>
            {fabrics.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          <select value={bookFilter} onChange={(e) => setBookFilter(e.target.value)} className="border border-line rounded-card px-3 py-2 text-sm">
            <option value="">Filter by book...</option>
            {books.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <select value={rangeFilter} onChange={(e) => setRangeFilter(e.target.value)} className="border border-line rounded-card px-3 py-2 text-sm">
            <option value="">Filter by range...</option>
            {RANGES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-4 gap-4">
          {visible.map((f) => (
            <div key={f.id} className="bg-surface border border-line rounded-card overflow-hidden">
              {f.photo_filename ? (
                <img
                  src={`/api/uploads/${f.photo_filename}`}
                  alt={f.name}
                  className="w-full h-40 object-cover cursor-zoom-in"
                  onClick={() => openLightbox(`/api/uploads/${f.photo_filename}`)}
                />
              ) : (
                <div className="w-full h-40 bg-line flex items-center justify-center text-xs text-ink-secondary">No photo</div>
              )}
              {editingId === f.id ? (
                <EditFabricForm fabric={f} books={books} onSaved={() => { setEditingId(null); refresh(); }} onCancel={() => setEditingId(null)} />
              ) : (
                <div className="p-3">
                  <p className="text-sm font-medium">{f.name}</p>
                  <p className="text-xs text-ink-secondary">{[f.book, f.fabric_range].filter(Boolean).join(' — ')}</p>
                  <div className="flex gap-3 mt-1">
                    <button onClick={() => setEditingId(f.id)} className="text-xs text-ink-secondary">Edit</button>
                    <button onClick={() => deleteFabric(f.id).then(() => refresh())} className="text-xs text-red-600">Delete</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        {visible.length === 0 && <p className="text-sm text-ink-secondary">No fabrics yet.</p>}
      </div>
    </div>
  );
}
