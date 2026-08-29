import { useEffect, useState } from 'react';
import { getShowroomBySlug, submitInterest } from '../api.js';
import { openLightbox } from '../lightbox.jsx';
import { ANGLE_COLUMN, AngleTabs } from '../angles.jsx';

function InterestForm({ slug, item, onSent }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await submitInterest(slug, { item_type: item.type, item_id: item.id, name, phone, message });
      onSent();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-3 space-y-2">
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone / WeChat" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
      <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="A message? (optional)" className="w-full border border-line rounded-card px-3 py-2 text-sm" rows={2} />
      <button disabled={busy} type="submit" className="w-full bg-accent text-white rounded-card py-2 text-sm">
        {busy ? 'Sending...' : 'Send'}
      </button>
    </form>
  );
}

function ItemCard({ item, slug }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [angle, setAngle] = useState('front');
  const filename = item[ANGLE_COLUMN[angle]] || item.image_filename;
  const hasMultipleAngles = item.image_filename_back || item.image_filename_side;

  return (
    <div className="bg-surface border border-line rounded-card overflow-hidden">
      <img
        src={`/api/uploads/${filename}`}
        alt={item.label}
        className="w-full h-72 object-contain bg-line cursor-zoom-in"
        onClick={() => openLightbox(`/api/uploads/${filename}`)}
      />
      <div className="p-4 space-y-2">
        {hasMultipleAngles && <AngleTabs item={item} active={angle} onChange={setAngle} />}
        <p className="text-sm font-medium">{item.label}</p>
        {item.price && <p className="text-sm font-semibold">{item.price}</p>}
        {item.material_description && (
          <p className="text-xs text-ink-secondary whitespace-pre-line">{item.material_description}</p>
        )}
        {item.styling_notes && (
          <p className="text-xs text-ink-secondary whitespace-pre-line"><span className="font-medium">How to wear it — </span>{item.styling_notes}</p>
        )}
        <div className="pt-1">
          {sent ? (
            <p className="text-sm text-green-700">Thank you, your stylist will get back to you very soon.</p>
          ) : open ? (
            <InterestForm slug={slug} item={item} onSent={() => setSent(true)} />
          ) : (
            <div className="space-y-2">
              {item.buy_link && (
                <a href={item.buy_link} target="_blank" rel="noreferrer" className="block w-full text-center bg-accent text-white rounded-card py-2 text-sm">
                  Buy now
                </a>
              )}
              <button onClick={() => setOpen(true)} className={`w-full rounded-card py-2 text-sm ${item.buy_link ? 'border border-line' : 'bg-accent text-white'}`}>
                I'm interested
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ContactSection({ slug, showroom }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await submitInterest(slug, { item_type: 'general', item_id: null, name, phone, message });
      setSent(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-2xl mx-auto px-6 py-10 text-center">
      <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide mb-2">Get in touch</h2>
      {showroom.contact_note && <p className="text-sm text-ink-secondary mb-4 whitespace-pre-line">{showroom.contact_note}</p>}
      {sent ? (
        <p className="text-sm text-green-700">Thank you, your stylist will get back to you very soon.</p>
      ) : open ? (
        <form onSubmit={submit} className="space-y-2 text-left max-w-sm mx-auto">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone / WeChat" className="w-full border border-line rounded-card px-3 py-2 text-sm" />
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What would you like to ask or book?" className="w-full border border-line rounded-card px-3 py-2 text-sm" rows={3} />
          <button disabled={busy} type="submit" className="w-full bg-accent text-white rounded-card py-2 text-sm">
            {busy ? 'Sending...' : 'Send'}
          </button>
        </form>
      ) : (
        <button onClick={() => setOpen(true)} className="bg-accent text-white rounded-card px-6 py-2.5 text-sm">
          Request an appointment
        </button>
      )}
    </section>
  );
}

export default function PublicShowroom({ slug }) {
  const [showroom, setShowroom] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    getShowroomBySlug(slug).then(setShowroom).catch(() => setError(true));
  }, [slug]);

  if (error) {
    return <div className="min-h-screen flex items-center justify-center text-ink-secondary">This link is no longer valid.</div>;
  }
  if (!showroom) return null;

  const hasStylistSection = showroom.stylist_name || showroom.stylist_message || showroom.stylist_photo_filename;

  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-line bg-surface px-6 py-10 text-center">
        <p className="text-xs text-ink-secondary uppercase tracking-wide">SLY Atelier — selection for</p>
        <h1 className="text-2xl font-semibold mt-1">{showroom.client_name}</h1>
        {showroom.title && <p className="text-sm text-ink-secondary mt-2">{showroom.title}</p>}
      </header>

      {hasStylistSection && (
        <section className="max-w-2xl mx-auto px-6 py-10 text-center border-b border-line">
          {showroom.stylist_photo_filename && (
            <img
              src={`/api/uploads/${showroom.stylist_photo_filename}`}
              alt={showroom.stylist_name || 'Your stylist'}
              className="w-20 h-20 rounded-full object-cover mx-auto mb-4 cursor-zoom-in"
              onClick={() => openLightbox(`/api/uploads/${showroom.stylist_photo_filename}`)}
            />
          )}
          <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide mb-3">A note from your stylist</h2>
          {showroom.stylist_message && <p className="text-base whitespace-pre-line">{showroom.stylist_message}</p>}
          {showroom.stylist_name && <p className="text-sm text-ink-secondary mt-3">— {showroom.stylist_name}</p>}
        </section>
      )}

      <section className="max-w-4xl mx-auto px-6 py-10">
        <h2 className="text-sm font-semibold text-ink-secondary uppercase tracking-wide mb-6 text-center">Your selection</h2>
        <div className="grid grid-cols-2 gap-6">
          {showroom.items.map((item) => (
            <ItemCard key={`${item.type}-${item.id}`} item={item} slug={slug} />
          ))}
        </div>
      </section>

      <div className="border-t border-line">
        <ContactSection slug={slug} showroom={showroom} />
      </div>
    </div>
  );
}
