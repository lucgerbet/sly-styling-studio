import { useEffect, useState } from 'react';
import { listDesigns, listFabrics, listSkus, createSku, importSku, updateSku, generateSku, uploadSkuImage, deleteSku } from '../api.js';
import { openLightbox } from '../lightbox.jsx';
import { FileDrop } from '../filedrop.jsx';
import { ANGLE_LABEL, ANGLE_COLUMN, AngleTabs } from '../angles.jsx';

function CreateSkuForm({ designs, fabrics, onCreated }) {
  const [designId, setDesignId] = useState('');
  const [fabricId, setFabricId] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!designId || !fabricId) return;
    setBusy(true);
    try {
      await createSku({ design_id: designId, fabric_id: fabricId });
      onCreated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-surface border border-line rounded-card p-5 flex flex-wrap gap-3 items-end">
      <div className="flex-1 min-w-[200px]">
        <label className="block text-xs text-ink-secondary mb-1">Design</label>
        <select value={designId} onChange={(e) => setDesignId(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm">
          <option value="">Choose a design...</option>
          {designs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
      <div className="flex-1 min-w-[200px]">
        <label className="block text-xs text-ink-secondary mb-1">Fabric</label>
        <select value={fabricId} onChange={(e) => setFabricId(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm">
          <option value="">Choose a fabric...</option>
          {fabrics.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </div>
      <button disabled={busy || !designId || !fabricId} type="submit" className="bg-accent text-white rounded-card px-4 py-2 text-sm">
        {busy ? '...' : 'Create SKU'}
      </button>
    </form>
  );
}

function ImportSkuForm({ designs, fabrics, onCreated }) {
  const [designId, setDesignId] = useState('');
  const [fabricId, setFabricId] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!designId || !fabricId || !file) return;
    setBusy(true);
    setErr('');
    try {
      const form = new FormData();
      form.append('design_id', designId);
      form.append('fabric_id', fabricId);
      form.append('photo', file);
      await importSku(form);
      setDesignId('');
      setFabricId('');
      setFile(null);
      onCreated();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-surface border border-line rounded-card p-5 flex flex-wrap gap-3 items-end">
      <div className="flex-1 min-w-[200px]">
        <label className="block text-xs text-ink-secondary mb-1">Design</label>
        <select value={designId} onChange={(e) => setDesignId(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm">
          <option value="">Choose a design...</option>
          {designs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
      <div className="flex-1 min-w-[200px]">
        <label className="block text-xs text-ink-secondary mb-1">Fabric</label>
        <select value={fabricId} onChange={(e) => setFabricId(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm">
          <option value="">Choose a fabric...</option>
          {fabrics.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </div>
      <div>
        <label className="block text-xs text-ink-secondary mb-1">Existing render</label>
        <FileDrop file={file} onFile={setFile} />
      </div>
      {err && <p className="text-xs text-red-600 w-full">{err}</p>}
      <button disabled={busy || !designId || !fabricId || !file} type="submit" className="bg-accent text-white rounded-card px-4 py-2 text-sm">
        {busy ? '...' : 'Import SKU'}
      </button>
    </form>
  );
}

function EditSkuForm({ sku, designs, fabrics, onSaved, onCancel }) {
  const [designId, setDesignId] = useState(sku.design_id);
  const [fabricId, setFabricId] = useState(sku.fabric_id || '');
  const [price, setPrice] = useState(sku.price || '');
  const [buyLink, setBuyLink] = useState(sku.buy_link || '');
  const [materialDescription, setMaterialDescription] = useState(sku.material_description || '');
  const [stylingNotes, setStylingNotes] = useState(sku.styling_notes || '');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateSku(sku.id, {
        design_id: designId,
        fabric_id: fabricId,
        price: price.trim(),
        buy_link: buyLink.trim(),
        material_description: materialDescription.trim(),
        styling_notes: stylingNotes.trim(),
      });
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="p-3 space-y-2">
      <select value={designId} onChange={(e) => setDesignId(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm">
        {designs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
      <select value={fabricId} onChange={(e) => setFabricId(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm">
        <option value="">No fabric</option>
        {fabrics.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs text-ink-secondary mb-1">Price</label>
          <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="¥12,800" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-ink-secondary mb-1">Buy link</label>
          <input value={buyLink} onChange={(e) => setBuyLink(e.target.value)} placeholder="https://sly-atelier.com/..." className="w-full border border-line rounded-card px-3 py-2 text-sm" />
        </div>
      </div>
      <div>
        <label className="block text-xs text-ink-secondary mb-1">Material description</label>
        <textarea value={materialDescription} onChange={(e) => setMaterialDescription(e.target.value)} placeholder="100% Super 110's wool, 280g/m²..." rows={2} className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="block text-xs text-ink-secondary mb-1">When & how to wear it</label>
        <textarea value={stylingNotes} onChange={(e) => setStylingNotes(e.target.value)} placeholder="Perfect for business meetings; pair with..." rows={2} className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      </div>
      <div className="flex gap-2">
        <button disabled={busy} type="submit" className="text-xs bg-accent text-white rounded-card px-3 py-1.5">{busy ? '...' : 'Save'}</button>
        <button type="button" onClick={onCancel} className="text-xs text-ink-secondary">Cancel</button>
      </div>
    </form>
  );
}

function SkuCard({ sku, designs, fabrics, editing, onEdit, onCancelEdit, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [angle, setAngle] = useState('front');
  const filename = sku[ANGLE_COLUMN[angle]];

  const generate = async () => {
    setBusy(true);
    setErr('');
    try {
      await generateSku(sku.id, angle);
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
    await uploadSkuImage(sku.id, form);
    onChanged();
  };

  return (
    <div className="bg-surface border border-line rounded-card overflow-hidden">
      {filename ? (
        <img
          src={`/api/uploads/${filename}`}
          alt=""
          className="w-full h-48 object-contain bg-line cursor-zoom-in"
          onClick={() => openLightbox(`/api/uploads/${filename}`)}
        />
      ) : (
        <div className="w-full h-48 bg-line flex items-center justify-center text-xs text-ink-secondary">
          {angle === 'front' && sku.status === 'generating' ? 'Generating...' : 'No render yet'}
        </div>
      )}
      {editing ? (
        <EditSkuForm sku={sku} designs={designs} fabrics={fabrics} onSaved={onChanged} onCancel={onCancelEdit} />
      ) : (
        <div className="p-3 space-y-2">
          <p className="text-sm font-medium">{sku.design?.name}</p>
          <p className="text-xs text-ink-secondary">{sku.fabric?.name}</p>
          {sku.price && <p className="text-xs font-medium">{sku.price}</p>}
          <AngleTabs item={sku} active={angle} onChange={setAngle} />
          {err && <p className="text-xs text-red-600">{err}</p>}
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={generate} disabled={busy} className="text-xs bg-accent text-white rounded-card px-3 py-1.5">
              {busy ? 'Generating...' : `Generate ${ANGLE_LABEL[angle].toLowerCase()}`}
            </button>
            <FileDrop compact onFile={uploadManually} />
            <button onClick={onEdit} className="text-xs text-ink-secondary">Edit</button>
            <button onClick={() => deleteSku(sku.id).then(onChanged)} className="text-xs text-red-600">Delete</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Skus() {
  const [designs, setDesigns] = useState([]);
  const [fabrics, setFabrics] = useState([]);
  const [skus, setSkus] = useState([]);
  const [q, setQ] = useState('');
  const [falConfigured, setFalConfigured] = useState(true);
  const [editingId, setEditingId] = useState(null);

  const refresh = (query = q) => {
    listDesigns().then((r) => setDesigns(r.data));
    listFabrics().then((r) => setFabrics(r.data));
    listSkus(query).then((r) => { setSkus(r.data); setFalConfigured(r.falConfigured); });
  };
  useEffect(() => { refresh(); }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide mb-2">Create SKU (generate with AI)</h2>
        <CreateSkuForm designs={designs} fabrics={fabrics} onCreated={() => refresh()} />
      </div>

      <div>
        <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide mb-2">Import SKU (already have a render)</h2>
        <ImportSkuForm designs={designs} fabrics={fabrics} onCreated={() => refresh()} />
      </div>

      {!falConfigured && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-card px-3 py-2">
          The fal.ai API isn't configured yet (FAL_KEY / PUBLIC_BASE_URL) — the "Generate" button
          will return an error until then. Use "Manual upload" to add a hand-made render.
        </p>
      )}

      <div className="space-y-3">
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); refresh(e.target.value); }}
          placeholder="Search the SKU library..."
          className="w-full max-w-sm border border-line rounded-card px-3 py-2 text-sm"
        />
        <div className="grid grid-cols-3 gap-4">
          {skus.map((s) => (
            <SkuCard
              key={s.id}
              sku={s}
              designs={designs}
              fabrics={fabrics}
              editing={editingId === s.id}
              onEdit={() => setEditingId(s.id)}
              onCancelEdit={() => setEditingId(null)}
              onChanged={() => { setEditingId(null); refresh(); }}
            />
          ))}
        </div>
        {skus.length === 0 && <p className="text-sm text-ink-secondary">No SKUs yet.</p>}
      </div>
    </div>
  );
}
