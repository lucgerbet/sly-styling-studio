// This app has a public surface (client-facing micro-boutiques, meant to be opened
// without any login) alongside an internal admin surface (SKU studio, boutique
// builder, leads). Traefik-level Basic Auth on the whole host — the pattern used by
// the other internal-only apps — would also lock clients out of their own boutique
// link, so admin access is gated in the app instead: a shared passphrase checked
// against this header, sent by the frontend after a one-time prompt.
export function requireAdmin(req, res, next) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return next(); // no password configured (local dev default) — open
  if (req.get('X-Admin-Key') === expected) return next();
  res.status(401).json({ error: 'Unauthorized' });
}
