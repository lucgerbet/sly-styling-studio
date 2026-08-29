import { useState } from 'react';

// Drag-and-drop capable file input. `compact` renders as a small pill button
// (for inline "manual upload" actions) instead of a full dashed dropzone.
export function FileDrop({ file, onFile, accept = 'image/*', placeholder = 'Drop a photo here or click to browse', compact = false, compactLabel = 'Manual upload' }) {
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (files) => {
    if (files && files[0]) onFile(files[0]);
  };

  const dragProps = {
    onDragOver: (e) => { e.preventDefault(); setDragOver(true); },
    onDragLeave: () => setDragOver(false),
    onDrop: (e) => {
      e.preventDefault();
      setDragOver(false);
      handleFiles(e.dataTransfer.files);
    },
  };

  if (compact) {
    return (
      <label
        {...dragProps}
        className={`text-xs border rounded-card px-3 py-1.5 cursor-pointer ${dragOver ? 'border-accent bg-accent/10 text-accent' : 'border-line'}`}
      >
        {dragOver ? 'Drop to upload' : compactLabel}
        <input type="file" accept={accept} className="hidden" onChange={(e) => handleFiles(e.target.files)} />
      </label>
    );
  }

  return (
    <label
      {...dragProps}
      className={`flex items-center justify-center text-center border-2 border-dashed rounded-card px-4 py-3 text-xs cursor-pointer min-w-[220px] transition-colors ${dragOver ? 'border-accent bg-accent/5 text-accent' : 'border-line text-ink-secondary'}`}
    >
      <span className="truncate">{dragOver ? 'Drop to upload' : (file ? file.name : placeholder)}</span>
      <input type="file" accept={accept} className="hidden" onChange={(e) => handleFiles(e.target.files)} />
    </label>
  );
}
