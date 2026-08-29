import { Router } from 'express';
import db from '../db.js';
import { requireAdmin } from '../lib/adminAuth.js';

const router = Router();

function itemLabel(itemType, itemId) {
  if (itemType === 'general') return 'General inquiry';
  if (itemType === 'sku') {
    const row = db.prepare(`
      SELECT designs.name AS design_name, fabrics.name AS fabric_name
      FROM skus JOIN designs ON designs.id = skus.design_id LEFT JOIN fabrics ON fabrics.id = skus.fabric_id
      WHERE skus.id = ?
    `).get(itemId);
    if (!row) return 'Deleted SKU';
    return row.fabric_name ? `${row.design_name} — ${row.fabric_name}` : row.design_name;
  }
  const look = db.prepare('SELECT name FROM looks WHERE id = ?').get(itemId);
  return look ? look.name : 'Deleted Look';
}

router.get('/', requireAdmin, (_req, res) => {
  const rows = db.prepare(`
    SELECT interests.*, showrooms.client_name, showrooms.slug AS showroom_slug
    FROM interests
    JOIN showrooms ON showrooms.id = interests.showroom_id
    ORDER BY interests.created_at DESC
  `).all();
  res.json({ data: rows.map((r) => ({ ...r, item_label: itemLabel(r.item_type, r.item_id) })) });
});

router.patch('/:id', requireAdmin, (req, res) => {
  const { status } = req.body;
  if (!status) return res.status(400).json({ error: 'status is required' });
  db.prepare('UPDATE interests SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json(db.prepare('SELECT * FROM interests WHERE id = ?').get(req.params.id));
});

export default router;
