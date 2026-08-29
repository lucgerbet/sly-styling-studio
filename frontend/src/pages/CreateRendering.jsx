import { useEffect, useState } from 'react';
import {
  listDesigns, listFabrics, listMannequins,
  createSku, generateSku, createLook, generateLook, updateSku, updateLook, createShowroom,
} from '../api.js';
import { openLightbox, ZoomButton } from '../lightbox.jsx';

const STEPS = [
  { key: 'designs', label: 'Base designs' },
  { key: 'skus', label: 'Fabrics & renders' },
  { key: 'look', label: 'Total look' },
  { key: 'showroom', label: 'Client showroom' },
];

function Stepper({ step, onBack }) {
  return (
    <div className="flex items-center gap-2 mb-6">
      {onBack && (
        <button onClick={onBack} className="text-xs text-ink-secondary mr-2">&larr; Back</button>
      )}
      {STEPS.map((s, i) => (
        <div key={s.key} className="flex items-center gap-2">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-card text-xs ${
            i === step ? 'bg-accent text-white' : i < step ? 'bg-line text-ink-secondary' : 'text-ink-secondary'
          }`}>
            <span className="font-semibold">{i + 1}</span>
            <span>{s.label}</span>
          </div>
          {i < STEPS.length - 1 && <span className="text-ink-secondary">›</span>}
        </div>
      ))}
    </div>
  );
}

function DesignPicker({ designs, selected, onToggle }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const withPhoto = designs.filter((d) => d.photo_filename);
  const visible = withPhoto.filter((d) => !q || d.name.toLowerCase().includes(q) || (d.category || '').toLowerCase().includes(q));

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-secondary">
        Sélectionnez une ou plusieurs pièces de base. Choisissez-en plusieurs si vous voulez composer un total look
        (par ex. veste + pantalon).
      </p>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Rechercher un design..."
        className="w-full max-w-sm border border-line rounded-card px-3 py-2 text-sm"
      />
      <div className="grid grid-cols-4 gap-3">
        {visible.map((d) => {
          const isSelected = selected.some((s) => s.id === d.id);
          return (
            <button
              type="button"
              key={d.id}
              onClick={() => onToggle(d)}
              className={`relative border rounded-card overflow-hidden text-left ${isSelected ? 'border-accent ring-2 ring-accent' : 'border-line'}`}
            >
              <img src={`/api/uploads/${d.photo_filename}`} alt="" className="w-full h-32 object-contain bg-line" />
              <ZoomButton src={`/api/uploads/${d.photo_filename}`} />
              {isSelected && (
                <span className="absolute top-2 left-2 bg-accent text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">✓</span>
              )}
              <div className="p-2">
                <p className="text-xs font-medium">{d.name}</p>
                <p className="text-xs text-ink-secondary">{d.category}</p>
              </div>
            </button>
          );
        })}
      </div>
      {visible.length === 0 && <p className="text-sm text-ink-secondary">Aucun design avec photo trouvé.</p>}
    </div>
  );
}

function SkuRow({ design, fabrics, row, onFabricChange, onRetry }) {
  const [bookQuery, setBookQuery] = useState('');
  const [fabricQuery, setFabricQuery] = useState('');
  const bq = bookQuery.trim().toLowerCase();
  const fq = fabricQuery.trim().toLowerCase();
  const visibleFabrics = fabrics.filter((f) =>
    (!bq || (f.book || '').toLowerCase().includes(bq)) &&
    (!fq || f.name.toLowerCase().includes(fq))
  );
  const selectedFabric = fabrics.find((f) => f.id === row.fabricId);

  return (
    <div className="bg-surface border border-line rounded-card p-4 flex flex-wrap items-center gap-4">
      <img src={`/api/uploads/${design.photo_filename}`} alt="" className="w-20 h-20 object-contain bg-line rounded-card border border-line" />
      <div className="flex-1 min-w-[160px]">
        <p className="text-sm font-medium">{design.name}</p>
        <p className="text-xs text-ink-secondary">{design.category}</p>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div>
          <label className="block text-xs text-ink-secondary mb-1">Rechercher un book</label>
          <input
            value={bookQuery}
            onChange={(e) => setBookQuery(e.target.value)}
            placeholder="ex: ALBINI..."
            className="border border-line rounded-card px-2 py-1.5 text-sm w-36"
          />
        </div>
        <div>
          <label className="block text-xs text-ink-secondary mb-1">Rechercher un tissu</label>
          <input
            value={fabricQuery}
            onChange={(e) => setFabricQuery(e.target.value)}
            placeholder="Nom du tissu..."
            className="border border-line rounded-card px-2 py-1.5 text-sm w-36"
          />
        </div>
        <div>
          <label className="block text-xs text-ink-secondary mb-1">Tissu ({visibleFabrics.length})</label>
          <select
            value={row.fabricId || ''}
            onChange={(e) => onFabricChange(design.id, e.target.value)}
            disabled={row.status === 'creating' || row.status === 'generating'}
            className="border border-line rounded-card px-2 py-1.5 text-sm min-w-[220px]"
          >
            <option value="">Choisir un tissu...</option>
            {visibleFabrics.map((f) => <option key={f.id} value={f.id}>{f.name}{f.book ? ` — ${f.book}` : ''}</option>)}
          </select>
        </div>
        {selectedFabric?.photo_filename && (
          <img src={`/api/uploads/${selectedFabric.photo_filename}`} alt="" className="w-10 h-10 object-cover rounded-card border border-line" />
        )}
      </div>

      <div className="flex items-center gap-3 min-w-[160px]">
        {row.status === 'creating' || row.status === 'generating' ? (
          <p className="text-xs text-ink-secondary">Génération en cours...</p>
        ) : row.status === 'ready' ? (
          <>
            <img
              src={`/api/uploads/${row.sku.image_filename}`}
              alt=""
              className="w-16 h-16 object-contain bg-line rounded-card border border-accent cursor-zoom-in"
              onClick={() => openLightbox(`/api/uploads/${row.sku.image_filename}`)}
            />
            <span className="text-xs text-green-700">✓ Prêt</span>
          </>
        ) : row.status === 'failed' ? (
          <div className="text-xs text-red-600">
            Échec: {row.error}
            <button onClick={() => onRetry(design.id)} className="ml-2 underline">Réessayer</button>
          </div>
        ) : (
          <p className="text-xs text-ink-secondary">En attente d'un tissu</p>
        )}
      </div>
    </div>
  );
}

export default function CreateRendering({ onFinish }) {
  const [step, setStep] = useState(0);
  const [designs, setDesigns] = useState([]);
  const [fabrics, setFabrics] = useState([]);
  const [mannequins, setMannequins] = useState([]);
  const [selectedDesigns, setSelectedDesigns] = useState([]);
  const [rows, setRows] = useState({}); // design_id -> { fabricId, status, sku, error }
  const [lookName, setLookName] = useState('');
  const [mannequinId, setMannequinId] = useState('');
  const [look, setLook] = useState(null);
  const [lookBusy, setLookBusy] = useState(false);
  const [lookErr, setLookErr] = useState('');
  const [clientName, setClientName] = useState('');
  const [includeSkus, setIncludeSkus] = useState(true);
  const [commerce, setCommerce] = useState({}); // key -> { price, buy_link, material_description, styling_notes }
  const [showroomBusy, setShowroomBusy] = useState(false);
  const [showroomErr, setShowroomErr] = useState('');
  const [showroomLink, setShowroomLink] = useState('');

  useEffect(() => {
    listDesigns().then((r) => setDesigns(r.data));
    listFabrics().then((r) => setFabrics(r.data));
    listMannequins().then((r) => setMannequins(r.data));
  }, []);

  const toggleDesign = (design) => {
    setSelectedDesigns((prev) => {
      const exists = prev.some((d) => d.id === design.id);
      if (exists) {
        setRows((r) => { const next = { ...r }; delete next[design.id]; return next; });
        return prev.filter((d) => d.id !== design.id);
      }
      setRows((r) => ({ ...r, [design.id]: { fabricId: '', status: 'idle' } }));
      return [...prev, design];
    });
  };

  const runGenerate = async (designId, fabricId) => {
    setRows((r) => ({ ...r, [designId]: { ...r[designId], status: 'creating', error: '' } }));
    try {
      const sku = await createSku({ design_id: designId, fabric_id: fabricId });
      setRows((r) => ({ ...r, [designId]: { ...r[designId], sku, status: 'generating' } }));
      const generated = await generateSku(sku.id, 'front');
      setRows((r) => ({ ...r, [designId]: { ...r[designId], sku: generated, status: 'ready' } }));
    } catch (err) {
      setRows((r) => ({ ...r, [designId]: { ...r[designId], status: 'failed', error: err.message } }));
    }
  };

  const onFabricChange = (designId, fabricId) => {
    setRows((r) => ({ ...r, [designId]: { ...r[designId], fabricId } }));
    if (fabricId) runGenerate(designId, fabricId);
  };

  const onRetry = (designId) => {
    const row = rows[designId];
    if (row?.fabricId) runGenerate(designId, row.fabricId);
  };

  const allReady = selectedDesigns.length > 0 && selectedDesigns.every((d) => rows[d.id]?.status === 'ready');
  const readySkus = selectedDesigns.map((d) => rows[d.id]?.sku).filter(Boolean);

  const goToLookStep = () => {
    setLookName(selectedDesigns.map((d) => d.name).join(' + ').slice(0, 80));
    setStep(2);
  };

  const createTotalLook = async () => {
    if (!lookName.trim()) return;
    setLookBusy(true);
    setLookErr('');
    try {
      let current = look;
      if (!current) {
        current = await createLook({
          name: lookName.trim(),
          sku_ids: readySkus.map((s) => s.id),
          mannequin_id: mannequinId || undefined,
        });
        setLook(current);
      }
      const generated = await generateLook(current.id, 'front');
      setLook(generated);
    } catch (err) {
      setLookErr(err.message);
    } finally {
      setLookBusy(false);
    }
  };

  const goToShowroomStep = () => {
    const initial = {};
    if (look) initial[`look:${look.id}`] = { price: '', buy_link: '', material_description: '', styling_notes: '' };
    readySkus.forEach((s) => { initial[`sku:${s.id}`] = { price: '', buy_link: '', material_description: '', styling_notes: '' }; });
    setCommerce(initial);
    setStep(3);
  };

  const updateCommerceField = (key, field, value) => {
    setCommerce((c) => ({ ...c, [key]: { ...c[key], [field]: value } }));
  };

  const createTheShowroom = async () => {
    if (!clientName.trim()) return;
    setShowroomBusy(true);
    setShowroomErr('');
    try {
      const items = [];
      if (look) {
        const key = `look:${look.id}`;
        await updateLook(look.id, { name: look.name, mannequin_id: look.mannequin_id || null, ...commerce[key] });
        items.push({ type: 'look', id: look.id });
      }
      if (includeSkus) {
        for (const sku of readySkus) {
          const key = `sku:${sku.id}`;
          await updateSku(sku.id, { design_id: sku.design_id, fabric_id: sku.fabric_id, ...commerce[key] });
          items.push({ type: 'sku', id: sku.id });
        }
      }
      const showroom = await createShowroom({ client_name: clientName.trim(), items });
      setShowroomLink(`${window.location.origin}/showroom/${showroom.slug}`);
    } catch (err) {
      setShowroomErr(err.message);
    } finally {
      setShowroomBusy(false);
    }
  };

  if (showroomLink) {
    return (
      <div className="max-w-xl mx-auto text-center py-16 space-y-4">
        <h2 className="text-lg font-semibold">C'est prêt !</h2>
        <p className="text-sm text-ink-secondary">La page showroom de {clientName} est en ligne. Envoyez-lui ce lien :</p>
        <div className="bg-surface border border-line rounded-card p-3 break-all text-sm text-blue-600">{showroomLink}</div>
        <div className="flex justify-center gap-2">
          <button onClick={() => navigator.clipboard.writeText(showroomLink)} className="text-xs border border-line rounded-card px-4 py-2">Copier le lien</button>
          <a href={showroomLink} target="_blank" rel="noreferrer" className="text-xs border border-line rounded-card px-4 py-2">Ouvrir</a>
          <button onClick={onFinish} className="text-xs bg-accent text-white rounded-card px-4 py-2">Créer une autre proposition</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Stepper step={step} onBack={step > 0 ? () => setStep(step - 1) : null} />

      {step === 0 && (
        <div className="space-y-4">
          <DesignPicker designs={designs} selected={selectedDesigns} onToggle={toggleDesign} />
          <button
            disabled={selectedDesigns.length === 0}
            onClick={() => setStep(1)}
            className="bg-accent text-white rounded-card px-4 py-2 text-sm disabled:opacity-40"
          >
            Suivant ({selectedDesigns.length} sélectionné{selectedDesigns.length > 1 ? 's' : ''})
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <p className="text-sm text-ink-secondary">
            Choisissez un tissu pour chaque pièce — le rendu se génère automatiquement dès que vous sélectionnez un tissu.
          </p>
          {selectedDesigns.map((d) => (
            <SkuRow key={d.id} design={d} fabrics={fabrics} row={rows[d.id] || { status: 'idle' }} onFabricChange={onFabricChange} onRetry={onRetry} />
          ))}
          <button
            disabled={!allReady}
            onClick={goToLookStep}
            className="bg-accent text-white rounded-card px-4 py-2 text-sm disabled:opacity-40"
          >
            Continuer
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <p className="text-sm text-ink-secondary">
            On assemble maintenant toutes les pièces en un rendu porté par un mannequin.
          </p>
          <div className="flex flex-wrap gap-2">
            {readySkus.map((s) => (
              <img key={s.id} src={`/api/uploads/${s.image_filename}`} alt="" className="w-16 h-16 object-contain bg-line rounded-card border border-line" />
            ))}
          </div>
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-xs text-ink-secondary mb-1">Nom du look</label>
              <input value={lookName} onChange={(e) => setLookName(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm" />
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs text-ink-secondary mb-1">Mannequin</label>
              <select value={mannequinId} onChange={(e) => setMannequinId(e.target.value)} className="w-full border border-line rounded-card px-3 py-2 text-sm">
                <option value="">Aucun — composer les pièces seules</option>
                {mannequins.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
          </div>

          {!look && (
            <button disabled={lookBusy} onClick={createTotalLook} className="bg-accent text-white rounded-card px-4 py-2 text-sm disabled:opacity-40">
              {lookBusy ? 'Génération...' : 'Let\'s create a total look'}
            </button>
          )}
          {lookErr && <p className="text-xs text-red-600">{lookErr}</p>}

          {look && !look.image_filename && (
            <p className="text-xs text-red-600">
              Le rendu n'a pas pu être généré.{' '}
              <button disabled={lookBusy} onClick={createTotalLook} className="underline">Réessayer</button>
            </p>
          )}

          {look?.image_filename && (
            <div className="space-y-3">
              <img
                src={`/api/uploads/${look.image_filename}`}
                alt=""
                className="w-64 h-80 object-contain bg-line rounded-card border border-accent cursor-zoom-in"
                onClick={() => openLightbox(`/api/uploads/${look.image_filename}`)}
              />
              <button onClick={goToShowroomStep} className="bg-accent text-white rounded-card px-4 py-2 text-sm">
                Suivant — créer le showroom client
              </button>
            </div>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-ink-secondary mb-1">Nom du client</label>
            <input value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Mrs. Zhang" className="w-full max-w-sm border border-line rounded-card px-3 py-2 text-sm" />
          </div>

          {look && (
            <div className="bg-surface border border-line rounded-card p-4 flex gap-4">
              {look.image_filename && <img src={`/api/uploads/${look.image_filename}`} alt="" className="w-20 h-20 object-contain bg-line rounded-card border border-line" />}
              <div className="flex-1 space-y-2">
                <p className="text-sm font-medium">{look.name} (total look)</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  <input value={commerce[`look:${look.id}`]?.price || ''} onChange={(e) => updateCommerceField(`look:${look.id}`, 'price', e.target.value)} placeholder="Prix, ex: ¥28,000" className="border border-line rounded-card px-3 py-1.5 text-sm" />
                  <input value={commerce[`look:${look.id}`]?.buy_link || ''} onChange={(e) => updateCommerceField(`look:${look.id}`, 'buy_link', e.target.value)} placeholder="Lien d'achat" className="border border-line rounded-card px-3 py-1.5 text-sm" />
                </div>
                <textarea value={commerce[`look:${look.id}`]?.material_description || ''} onChange={(e) => updateCommerceField(`look:${look.id}`, 'material_description', e.target.value)} placeholder="Description matière" rows={2} className="w-full border border-line rounded-card px-3 py-1.5 text-sm" />
                <textarea value={commerce[`look:${look.id}`]?.styling_notes || ''} onChange={(e) => updateCommerceField(`look:${look.id}`, 'styling_notes', e.target.value)} placeholder="Quand et comment le porter" rows={2} className="w-full border border-line rounded-card px-3 py-1.5 text-sm" />
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-ink-secondary">
            <input type="checkbox" checked={includeSkus} onChange={(e) => setIncludeSkus(e.target.checked)} />
            Inclure aussi chaque pièce individuellement dans le showroom
          </label>

          {includeSkus && readySkus.map((sku) => (
            <div key={sku.id} className="bg-surface border border-line rounded-card p-4 flex gap-4">
              <img src={`/api/uploads/${sku.image_filename}`} alt="" className="w-20 h-20 object-contain bg-line rounded-card border border-line" />
              <div className="flex-1 space-y-2">
                <p className="text-sm font-medium">{sku.design?.name}</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  <input value={commerce[`sku:${sku.id}`]?.price || ''} onChange={(e) => updateCommerceField(`sku:${sku.id}`, 'price', e.target.value)} placeholder="Prix" className="border border-line rounded-card px-3 py-1.5 text-sm" />
                  <input value={commerce[`sku:${sku.id}`]?.buy_link || ''} onChange={(e) => updateCommerceField(`sku:${sku.id}`, 'buy_link', e.target.value)} placeholder="Lien d'achat" className="border border-line rounded-card px-3 py-1.5 text-sm" />
                </div>
                <textarea value={commerce[`sku:${sku.id}`]?.material_description || ''} onChange={(e) => updateCommerceField(`sku:${sku.id}`, 'material_description', e.target.value)} placeholder="Description matière" rows={2} className="w-full border border-line rounded-card px-3 py-1.5 text-sm" />
                <textarea value={commerce[`sku:${sku.id}`]?.styling_notes || ''} onChange={(e) => updateCommerceField(`sku:${sku.id}`, 'styling_notes', e.target.value)} placeholder="Quand et comment le porter" rows={2} className="w-full border border-line rounded-card px-3 py-1.5 text-sm" />
              </div>
            </div>
          ))}

          {showroomErr && <p className="text-xs text-red-600">{showroomErr}</p>}
          <button disabled={showroomBusy || !clientName.trim()} onClick={createTheShowroom} className="bg-accent text-white rounded-card px-4 py-2 text-sm disabled:opacity-40">
            {showroomBusy ? 'Création...' : 'Créer le showroom et obtenir le lien'}
          </button>
        </div>
      )}
    </div>
  );
}
