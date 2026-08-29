export default function Landing({ onStart }) {
  return (
    <div className="max-w-2xl mx-auto text-center py-16 space-y-6">
      <h1 className="text-2xl font-semibold">SLY Atelier — Styling Studio</h1>
      <p className="text-sm text-ink-secondary leading-relaxed">
        Cet outil vous aide à préparer une proposition visuelle pour un client, étape par étape :
        choisissez les pièces (Designs), habillez-les avec un tissu pour générer un rendu (SKU),
        combinez-les en un total look porté par un mannequin, puis envoyez le tout dans une page
        personnalisée que le client peut consulter et où il peut acheter directement.
      </p>
      <button
        onClick={onStart}
        className="bg-accent text-white rounded-card px-6 py-3 text-sm font-medium"
      >
        Create a rendering
      </button>
      <p className="text-xs text-ink-secondary">
        Besoin de gérer la bibliothèque (import en masse, tissus, modifications) ? Utilisez les onglets ci-dessus.
      </p>
    </div>
  );
}
