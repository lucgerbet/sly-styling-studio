import { useEffect, useState } from 'react';
import {
  listSkus, listDesigns, listLooks, createLook, updateLook, generateLook, uploadLookImage, deleteLook,
  listMannequins, createMannequin, updateMannequin, deleteMannequin, createMannequinFromImage,
} from '../api.js';
import { openLightbox, ZoomButton } from '../lightbox.jsx';
import { FileDrop } from '../filedrop.jsx';
import { ANGLE_LABEL, ANGLE_COLUMN, AngleTabs } from '../angles.jsx';

function CreateMannequinForm({ onCreated }) {
  const [name, setName] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const form = new FormData();
    form.append('name', name.trim());
    if (file) form.append('photo', file);
    try {
      await createMannequin(form);
      setName('');
      setFile(null);
      onCreated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-surface border border-line rounded-card p-5 flex flex-wrap gap-3 items-end">
      <div className="flex-1 min-w-[200px]">
        <label className="block text-xs text-ink-secondary mb-1">Mannequin name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Male mannequin — standing" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="block text-xs text-ink-secondary mb-1">Mannequin photo</label>
        <FileDrop file={file} onFile={setFile} />
      </div>
      <button disabled={busy} type="submit" className="bg-accent text-white rounded-card px-4 py-2 text-sm">
        {busy ? '...' : 'Import mannequin'}
      </button>
    </form>
  );
}

function EditMannequinForm({ mannequin, onSaved, onCancel }) {
  const [name, setName] = useState(mannequin.name);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await updateMannequin(mannequin.id, { name: name.trim() });
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="p-3 space-y-2">
      <input value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      <div className="flex gap-2">
        <button disabled={busy} type="submit" className="text-xs bg-accent text-white rounded-card px-3 py-1.5">{busy ? '...' : 'Save'}</button>
        <button type="button" onClick={onCancel} className="text-xs text-ink-secondary">Cancel</button>
      </div>
    </form>
  );
}

function MannequinLibrary({ mannequins, onChanged }) {
  const [editingId, setEditingId] = useState(null);

  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide">Mannequin bases</h2>
      <CreateMannequinForm onCreated={onChanged} />
      <div className="grid grid-cols-6 gap-3">
        {mannequins.map((m) => (
          <div key={m.id} className="bg-surface border border-line rounded-card overflow-hidden">
            {m.photo_filename ? (
              <img
                src={`/api/uploads/${m.photo_filename}`}
                alt={m.name}
                className="w-full h-32 object-contain bg-line cursor-zoom-in"
                onClick={() => openLightbox(`/api/uploads/${m.photo_filename}`)}
              />
            ) : (
              <div className="w-full h-32 bg-line flex items-center justify-center text-xs text-ink-secondary">No photo</div>
            )}
            {editingId === m.id ? (
              <EditMannequinForm mannequin={m} onSaved={() => { setEditingId(null); onChanged(); }} onCancel={() => setEditingId(null)} />
            ) : (
              <div className="p-2">
                <p className="text-xs font-medium truncate">{m.name}</p>
                <div className="flex gap-2 mt-1">
                  <button onClick={() => setEditingId(m.id)} className="text-xs text-ink-secondary">Edit</button>
                  <button onClick={() => deleteMannequin(m.id).then(onChanged)} className="text-xs text-red-600">Delete</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      {mannequins.length === 0 && <p className="text-sm text-ink-secondary">No mannequins yet — import one to dress your looks onto a body.</p>}
    </div>
  );
}

function MannequinField({ mannequins, value, onChange }) {
  return (
    <div className="flex-1 min-w-[200px]">
      <label className="block text-xs text-ink-secondary mb-1">Mannequin</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm">
        <option value="">No mannequin — compose the garments only</option>
        {mannequins.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
    </div>
  );
}

function itemKey(type, id) { return `${type}:${id}`; }

function selectedToIds(selected) {
  const sku_ids = [];
  const design_ids = [];
  selected.forEach((key) => {
    const [type, id] = key.split(':');
    (type === 'sku' ? sku_ids : design_ids).push(id);
  });
  return { sku_ids, design_ids };
}

function LookItemPicker({ skus, designs, selected, onToggle }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const matches = (...parts) => !q || parts.some((p) => p && p.toLowerCase().includes(q));

  const readySkus = skus.filter((s) => s.image_filename && matches(s.design?.name, s.fabric?.name));
  const readyDesigns = designs.filter((d) => d.photo_filename && matches(d.name, d.category));

  return (
    <>
      <div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by design or fabric name..."
          className="w-full max-w-sm border border-line rounded-card px-3 py-2 text-sm mb-3"
        />
      </div>
      <div>
        <p className="text-xs text-ink-secondary mb-2">Already-generated SKUs</p>
        <div className="grid grid-cols-4 gap-3">
          {readySkus.map((s) => {
            const key = itemKey('sku', s.id);
            return (
              <button
                type="button"
                key={key}
                onClick={() => onToggle('sku', s.id)}
                className={`relative border rounded-card overflow-hidden text-left ${selected.has(key) ? 'border-accent ring-2 ring-accent' : 'border-line'}`}
              >
                <img src={`/api/uploads/${s.image_filename}`} alt="" className="w-full h-28 object-contain bg-line" />
                <ZoomButton src={`/api/uploads/${s.image_filename}`} />
                <div className="p-2">
                  <p className="text-xs font-medium">{s.design?.name}</p>
                  <p className="text-xs text-ink-secondary">{s.fabric?.name}</p>
                </div>
              </button>
            );
          })}
        </div>
        {readySkus.length === 0 && <p className="text-sm text-ink-secondary">No generated SKUs yet.</p>}
      </div>
      <div>
        <p className="text-xs text-ink-secondary mb-2">Fixed designs (used as-is, no fabric needed)</p>
        <div className="grid grid-cols-4 gap-3">
          {readyDesigns.map((d) => {
            const key = itemKey('design', d.id);
            return (
              <button
                type="button"
                key={key}
                onClick={() => onToggle('design', d.id)}
                className={`relative border rounded-card overflow-hidden text-left ${selected.has(key) ? 'border-accent ring-2 ring-accent' : 'border-line'}`}
              >
                <img src={`/api/uploads/${d.photo_filename}`} alt="" className="w-full h-28 object-contain bg-line" />
                <ZoomButton src={`/api/uploads/${d.photo_filename}`} />
                <div className="p-2">
                  <p className="text-xs font-medium">{d.name}</p>
                  <p className="text-xs text-ink-secondary">{d.category}</p>
                </div>
              </button>
            );
          })}
        </div>
        {readyDesigns.length === 0 && <p className="text-sm text-ink-secondary">No designs with a photo yet.</p>}
      </div>
    </>
  );
}

function CreateLookForm({ skus, designs, mannequins, onCreated }) {
  const [name, setName] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [mannequinId, setMannequinId] = useState('');
  const [busy, setBusy] = useState(false);

  const toggle = (type, id) => setSelected((prev) => {
    const next = new Set(prev);
    const key = itemKey(type, id);
    next.has(key) ? next.delete(key) : next.add(key);
    return next;
  });

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || selected.size === 0) return;
    setBusy(true);
    try {
      const { sku_ids, design_ids } = selectedToIds(selected);
      await createLook({ name: name.trim(), sku_ids, design_ids, mannequin_id: mannequinId || undefined });
      setName('');
      setSelected(new Set());
      setMannequinId('');
      onCreated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-surface border border-line rounded-card p-5 space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs text-ink-secondary mb-1">Look name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Winter office total look" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
        </div>
        <MannequinField mannequins={mannequins} value={mannequinId} onChange={setMannequinId} />
      </div>
      <LookItemPicker skus={skus} designs={designs} selected={selected} onToggle={toggle} />
      <button disabled={busy} type="submit" className="bg-accent text-white rounded-card px-4 py-2 text-sm">
        {busy ? '...' : `Create look (${selected.size} items)`}
      </button>
    </form>
  );
}

function EditLookForm({ look, skus, designs, mannequins, onSaved, onCancel }) {
  const [name, setName] = useState(look.name);
  const [mannequinId, setMannequinId] = useState(look.mannequin_id || '');
  const [price, setPrice] = useState(look.price || '');
  const [buyLink, setBuyLink] = useState(look.buy_link || '');
  const [materialDescription, setMaterialDescription] = useState(look.material_description || '');
  const [stylingNotes, setStylingNotes] = useState(look.styling_notes || '');
  const [selected, setSelected] = useState(new Set(look.items.map((i) => itemKey('sku', i.id))));
  const [busy, setBusy] = useState(false);

  const toggle = (type, id) => setSelected((prev) => {
    const next = new Set(prev);
    const key = itemKey(type, id);
    next.has(key) ? next.delete(key) : next.add(key);
    return next;
  });

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim() || selected.size === 0) return;
    setBusy(true);
    try {
      const { sku_ids, design_ids } = selectedToIds(selected);
      await updateLook(look.id, {
        name: name.trim(),
        mannequin_id: mannequinId || null,
        price: price.trim(),
        buy_link: buyLink.trim(),
        material_description: materialDescription.trim(),
        styling_notes: stylingNotes.trim(),
        sku_ids,
        design_ids,
      });
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <input value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      <MannequinField mannequins={mannequins} value={mannequinId} onChange={setMannequinId} />
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs text-ink-secondary mb-1">Price</label>
          <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="¥28,000" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-ink-secondary mb-1">Buy link</label>
          <input value={buyLink} onChange={(e) => setBuyLink(e.target.value)} placeholder="https://sly-atelier.com/..." className="w-full border border-line rounded-card px-3 py-2 text-sm" />
        </div>
      </div>
      <div>
        <label className="block text-xs text-ink-secondary mb-1">Material description</label>
        <textarea value={materialDescription} onChange={(e) => setMaterialDescription(e.target.value)} placeholder="Wool vest, cotton shirt, wool trousers..." rows={2} className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="block text-xs text-ink-secondary mb-1">When & how to wear it</label>
        <textarea value={stylingNotes} onChange={(e) => setStylingNotes(e.target.value)} placeholder="A versatile smart-casual look for..." rows={2} className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      </div>
      <LookItemPicker skus={skus} designs={designs} selected={selected} onToggle={toggle} />
      <div className="flex gap-2">
        <button disabled={busy} type="submit" className="text-xs bg-accent text-white rounded-card px-3 py-1.5">{busy ? '...' : `Save (${selected.size} items)`}</button>
        <button type="button" onClick={onCancel} className="text-xs text-ink-secondary">Cancel</button>
      </div>
    </form>
  );
}

function SaveAsMannequinForm({ look, imageFilename, onSaved, onCancel }) {
  const [name, setName] = useState(`${look.name} — mannequin`);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await createMannequinFromImage({ name: name.trim(), image_filename: imageFilename });
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <input value={name} onChange={(e) => setName(e.target.value)} className="flex-1 min-w-[160px] border border-line rounded-card px-2 py-1.5 text-xs" />
      <button disabled={busy} type="submit" className="text-xs bg-accent text-white rounded-card px-3 py-1.5">{busy ? '...' : 'Save'}</button>
      <button type="button" onClick={onCancel} className="text-xs text-ink-secondary">Cancel</button>
    </form>
  );
}

function LookCard({ look, skus, designs, mannequins, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(false);
  const [savingMannequin, setSavingMannequin] = useState(false);
  const [angle, setAngle] = useState('front');
  const filename = look[ANGLE_COLUMN[angle]];

  const generate = async () => {
    setBusy(true);
    setErr('');
    try {
      await generateLook(look.id, angle);
      onChanged();
    } catch (e) {
      setErr(e.message);
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const uploadManually = async (file) => {
    const form = new FormData();
    form.append('image', file);
    form.append('angle', angle);
    await uploadLookImage(look.id, form);
    onChanged();
  };

  return (
    <div className="bg-surface border border-line rounded-card overflow-hidden">
      {filename ? (
        <img
          src={`/api/uploads/${filename}`}
          alt=""
          className="w-full h-64 object-contain bg-line cursor-zoom-in"
          onClick={() => openLightbox(`/api/uploads/${filename}`)}
        />
      ) : (
        <div className="w-full h-64 bg-line flex items-center justify-center text-xs text-ink-secondary">
          {angle === 'front' && look.status === 'generating' ? 'Generating...' : 'No render yet'}
        </div>
      )}
      <div className="p-3 space-y-2">
        {editing ? (
          <EditLookForm look={look} skus={skus} designs={designs} mannequins={mannequins} onSaved={() => { setEditing(false); onChanged(); }} onCancel={() => setEditing(false)} />
        ) : savingMannequin ? (
          <SaveAsMannequinForm look={look} imageFilename={filename} onSaved={() => { setSavingMannequin(false); onChanged(); }} onCancel={() => setSavingMannequin(false)} />
        ) : (
          <>
            <p className="text-sm font-medium">{look.name}</p>
            <p className="text-xs text-ink-secondary">{look.items.map((i) => i.design_name).join(' + ')}</p>
            <p className="text-xs text-ink-secondary">{look.mannequin ? `On: ${look.mannequin.name}` : 'No mannequin selected'}</p>
            {look.price && <p className="text-xs font-medium">{look.price}</p>}
            <AngleTabs item={look} active={angle} onChange={setAngle} />
            {err && <p className="text-xs text-red-600">{err}</p>}
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={generate} disabled={busy} className="text-xs bg-accent text-white rounded-card px-3 py-1.5">
                {busy ? 'Generating...' : `Generate ${ANGLE_LABEL[angle].toLowerCase()}`}
              </button>
              <FileDrop compact onFile={uploadManually} />
              <button onClick={() => setEditing(true)} className="text-xs text-ink-secondary">Edit</button>
              {filename && (
                <button onClick={() => setSavingMannequin(true)} className="text-xs text-ink-secondary">Save as mannequin</button>
              )}
              <button onClick={() => deleteLook(look.id).then(onChanged)} className="text-xs text-red-600">Delete</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function Looks() {
  const [skus, setSkus] = useState([]);
  const [designs, setDesigns] = useState([]);
  const [looks, setLooks] = useState([]);
  const [mannequins, setMannequins] = useState([]);
  const [q, setQ] = useState('');

  const refresh = (query = q) => {
    listSkus().then((r) => setSkus(r.data));
    listDesigns().then((r) => setDesigns(r.data));
    listLooks(query).then((r) => setLooks(r.data));
    listMannequins().then((r) => setMannequins(r.data));
  };
  useEffect(() => { refresh(); }, []);

  return (
    <div className="space-y-6">
      <MannequinLibrary mannequins={mannequins} onChanged={() => refresh()} />

      <CreateLookForm skus={skus} designs={designs} mannequins={mannequins} onCreated={() => refresh()} />

      <div className="space-y-3">
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); refresh(e.target.value); }}
          placeholder="Search the look library..."
          className="w-full max-w-sm border border-line rounded-card px-3 py-2 text-sm"
        />
        <div className="grid grid-cols-3 gap-4">
          {looks.map((l) => <LookCard key={l.id} look={l} skus={skus} designs={designs} mannequins={mannequins} onChanged={() => refresh()} />)}
        </div>
        {looks.length === 0 && <p className="text-sm text-ink-secondary">No looks yet.</p>}
      </div>
    </div>
  );
}
