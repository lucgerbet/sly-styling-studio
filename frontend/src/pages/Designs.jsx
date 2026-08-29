import { useEffect, useMemo, useState } from 'react';
import { listDesigns, createDesign, updateDesign, deleteDesign, listFabrics, createSku, generateSku } from '../api.js';
import { openLightbox } from '../lightbox.jsx';
import { FileDrop } from '../filedrop.jsx';

const NEW_CATEGORY = '__new__';

function CategoryField({ categories, value, onChange }) {
  const [addingNew, setAddingNew] = useState(false);

  if (addingNew) {
    return (
      <div className="flex gap-1">
        <input
          autoFocus
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="New category name"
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
      value={categories.includes(value) ? value : ''}
      onChange={(e) => (e.target.value === NEW_CATEGORY ? (setAddingNew(true), onChange('')) : onChange(e.target.value))}
      className="w-full border border-line rounded-card px-3 py-2 text-sm"
    >
      <option value="">Choose a category...</option>
      {categories.map((c) => <option key={c} value={c}>{c}</option>)}
      <option value={NEW_CATEGORY}>+ New category…</option>
    </select>
  );
}

function CreateDesignForm({ categories, fabrics, onCreated }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [file, setFile] = useState(null);
  const [alsoCreateSku, setAlsoCreateSku] = useState(false);
  const [fabricId, setFabricId] = useState('');
  const [generateNow, setGenerateNow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [skuErr, setSkuErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setSkuErr('');
    const form = new FormData();
    form.append('name', name.trim());
    form.append('category', category.trim());
    if (file) form.append('photo', file);
    try {
      const design = await createDesign(form);
      if (alsoCreateSku) {
        try {
          const sku = await createSku({
            design_id: design.id,
            fabric_id: fabricId || undefined,
            use_design_photo: !fabricId,
          });
          if (fabricId && generateNow) await generateSku(sku.id);
        } catch (err) {
          setSkuErr(err.message);
        }
      }
      setName('');
      setCategory('');
      setFile(null);
      setAlsoCreateSku(false);
      setFabricId('');
      setGenerateNow(false);
      onCreated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-surface border border-line rounded-card p-5 space-y-3">
      <div className="flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[160px]">
          <label className="block text-xs text-ink-secondary mb-1">Design name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Casual Notch jacket" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
        </div>
        <div className="flex-1 min-w-[160px]">
          <label className="block text-xs text-ink-secondary mb-1">Category</label>
          <CategoryField categories={categories} value={category} onChange={setCategory} />
        </div>
        <div>
          <label className="block text-xs text-ink-secondary mb-1">Photo</label>
          <FileDrop file={file} onFile={setFile} />
        </div>
        <button disabled={busy} type="submit" className="bg-accent text-white rounded-card px-4 py-2 text-sm">
          {busy ? '...' : 'Import design'}
        </button>
      </div>

      <div className="border-t border-line pt-3 space-y-2">
        <label className="flex items-center gap-2 text-xs text-ink-secondary">
          <input type="checkbox" checked={alsoCreateSku} onChange={(e) => setAlsoCreateSku(e.target.checked)} />
          Also create a SKU with this design
        </label>
        {alsoCreateSku && (
          <div className="flex flex-wrap gap-3 items-end pl-5">
            <div className="flex-1 min-w-[240px]">
              <label className="block text-xs text-ink-secondary mb-1">Fabric</label>
              <select value={fabricId} onChange={(e) => setFabricId(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm">
                <option value="">No fabric — this photo is already the finished result</option>
                {fabrics.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            {fabricId && (
              <label className="flex items-center gap-2 text-xs text-ink-secondary">
                <input type="checkbox" checked={generateNow} onChange={(e) => setGenerateNow(e.target.checked)} />
                Generate now with AI
              </label>
            )}
          </div>
        )}
        {skuErr && <p className="text-xs text-red-600 pl-5">SKU creation failed: {skuErr}</p>}
      </div>
    </form>
  );
}

function EditDesignForm({ design, categories, onSaved, onCancel }) {
  const [name, setName] = useState(design.name);
  const [category, setCategory] = useState(design.category || '');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await updateDesign(design.id, { name: name.trim(), category });
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="p-3 space-y-2">
      <input value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      <CategoryField categories={categories} value={category} onChange={setCategory} />
      <div className="flex gap-2">
        <button disabled={busy} type="submit" className="text-xs bg-accent text-white rounded-card px-3 py-1.5">{busy ? '...' : 'Save'}</button>
        <button type="button" onClick={onCancel} className="text-xs text-ink-secondary">Cancel</button>
      </div>
    </form>
  );
}

export default function Designs() {
  const [designs, setDesigns] = useState([]);
  const [fabrics, setFabrics] = useState([]);
  const [q, setQ] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [editingId, setEditingId] = useState(null);

  const refresh = (query = q) => {
    listDesigns(query).then((r) => setDesigns(r.data));
    listFabrics().then((r) => setFabrics(r.data));
  };
  useEffect(() => { refresh(); }, []);

  const categories = useMemo(
    () => [...new Set(designs.map((d) => d.category).filter(Boolean))].sort(),
    [designs]
  );

  const visible = designs.filter(
    (d) => (!nameFilter || d.id === nameFilter) && (!categoryFilter || d.category === categoryFilter)
  );

  return (
    <div className="space-y-6">
      <CreateDesignForm categories={categories} fabrics={fabrics} onCreated={() => refresh()} />

      <div className="space-y-3">
        <div className="flex flex-wrap gap-3">
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); refresh(e.target.value); }}
            placeholder="Search the design library..."
            className="w-full max-w-sm border border-line rounded-card px-3 py-2 text-sm"
          />
          <select value={nameFilter} onChange={(e) => setNameFilter(e.target.value)} className="border border-line rounded-card px-3 py-2 text-sm">
            <option value="">Filter by design...</option>
            {designs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="border border-line rounded-card px-3 py-2 text-sm">
            <option value="">Filter by category...</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-4 gap-4">
          {visible.map((d) => (
            <div key={d.id} className="bg-surface border border-line rounded-card overflow-hidden">
              {d.photo_filename ? (
                <img
                  src={`/api/uploads/${d.photo_filename}`}
                  alt={d.name}
                  className="w-full h-40 object-contain bg-line cursor-zoom-in"
                  onClick={() => openLightbox(`/api/uploads/${d.photo_filename}`)}
                />
              ) : (
                <div className="w-full h-40 bg-line flex items-center justify-center text-xs text-ink-secondary">No photo</div>
              )}
              {editingId === d.id ? (
                <EditDesignForm
                  design={d}
                  categories={categories}
                  onSaved={() => { setEditingId(null); refresh(); }}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <div className="p-3">
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="text-xs text-ink-secondary">{d.category}</p>
                  <div className="flex gap-3 mt-1">
                    <button onClick={() => setEditingId(d.id)} className="text-xs text-ink-secondary">Edit</button>
                    <button onClick={() => deleteDesign(d.id).then(() => refresh())} className="text-xs text-red-600">Delete</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        {visible.length === 0 && <p className="text-sm text-ink-secondary">No designs yet.</p>}
      </div>
    </div>
  );
}
