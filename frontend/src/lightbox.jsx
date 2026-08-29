import { useEffect, useState } from 'react';

let listeners = [];
let currentSrc = null;

export function openLightbox(src) {
  currentSrc = src;
  listeners.forEach((l) => l(src));
}

function useLightboxSrc() {
  const [src, setSrc] = useState(currentSrc);
  useEffect(() => {
    listeners.push(setSrc);
    return () => { listeners = listeners.filter((l) => l !== setSrc); };
  }, []);
  return src;
}

export function Lightbox() {
  const src = useLightboxSrc();

  useEffect(() => {
    if (!src) return;
    const onKey = (e) => { if (e.key === 'Escape') openLightbox(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-6 cursor-zoom-out"
      onClick={() => openLightbox(null)}
    >
      <img src={src} alt="" className="max-w-full max-h-full object-contain cursor-default" onClick={(e) => e.stopPropagation()} />
      <button
        onClick={() => openLightbox(null)}
        className="absolute top-4 right-4 text-white text-2xl leading-none w-10 h-10 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
      >
        &times;
      </button>
    </div>
  );
}

// Small magnifier button to overlay on selectable thumbnails, so clicking it
// previews the image full-screen without triggering the thumbnail's own
// selection click handler.
export function ZoomButton({ src }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); openLightbox(src); }}
      className="absolute top-1.5 right-1.5 bg-black/60 hover:bg-black/80 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs"
      aria-label="Preview full-screen"
    >
      &#128269;
    </button>
  );
}
