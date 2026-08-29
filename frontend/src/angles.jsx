export const ANGLES = ['front', 'back', 'side'];
export const ANGLE_LABEL = { front: 'Front', back: 'Back', side: 'Side' };
export const ANGLE_COLUMN = { front: 'image_filename', back: 'image_filename_back', side: 'image_filename_side' };

// Small pill tab bar to switch between an item's front/back/side renders. A filled dot
// marks an angle that already has an image; the active tab is highlighted.
export function AngleTabs({ item, active, onChange }) {
  return (
    <div className="flex gap-1">
      {ANGLES.map((angle) => (
        <button
          key={angle}
          type="button"
          onClick={() => onChange(angle)}
          className={`text-xs rounded-card px-2 py-1 border flex items-center gap-1 ${active === angle ? 'border-accent bg-accent text-white' : 'border-line text-ink-secondary'}`}
        >
          {ANGLE_LABEL[angle]}
          <span className={`w-1.5 h-1.5 rounded-full ${item[ANGLE_COLUMN[angle]] ? (active === angle ? 'bg-white' : 'bg-accent') : 'bg-line'}`} />
        </button>
      ))}
    </div>
  );
}
