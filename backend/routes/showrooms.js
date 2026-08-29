import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID, randomBytes } from 'node:crypto';
import db from '../db.js';
import { UPLOAD_DIR } from '../lib/uploads.js';
import { requireAdmin } from '../lib/adminAuth.js';

const router = Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '') || '.jpg';
    cb(null, randomUUID() + ext);
  },
});
const upload = multer({ storage, limits: { fileSize: 15 * 1024 * 1024 } });

function generateSlug() {
  return randomBytes(5).toString('base64url');
}

// A showroom item is either a SKU (design+fabric render) or a Look (multi-SKU worn render).
function loadItem(itemType, itemId) {
  if (itemType === 'sku') {
    const sku = db.prepare(`
      SELECT skus.id, skus.image_filename, skus.image_filename_back, skus.image_filename_side,
        skus.price, skus.buy_link, skus.material_description, skus.styling_notes,
        designs.name AS design_name, fabrics.name AS fabric_name
      FROM skus JOIN designs ON designs.id = skus.design_id LEFT JOIN fabrics ON fabrics.id = skus.fabric_id
      WHERE skus.id = ?
    `).get(itemId);
    if (!sku) return null;
    return {
      type: 'sku',
      id: sku.id,
      image_filename: sku.image_filename,
      image_filename_back: sku.image_filename_back,
      image_filename_side: sku.image_filename_side,
      price: sku.price,
      buy_link: sku.buy_link,
      material_description: sku.material_description,
      styling_notes: sku.styling_notes,
      label: sku.fabric_name ? `${sku.design_name} — ${sku.fabric_name}` : sku.design_name,
    };
  }
  if (itemType === 'look') {
    const look = db.prepare(
      'SELECT id, name, image_filename, image_filename_back, image_filename_side, price, buy_link, ' +
      'material_description, styling_notes FROM looks WHERE id = ?'
    ).get(itemId);
    if (!look) return null;
    return {
      type: 'look',
      id: look.id,
      image_filename: look.image_filename,
      price: look.price,
      buy_link: look.buy_link,
      material_description: look.material_description,
      styling_notes: look.styling_notes,
      image_filename_back: look.image_filename_back,
      image_filename_side: look.image_filename_side,
      label: look.name,
    };
  }
  return null;
}

function loadShowroom(showroom) {
  const rows = db.prepare(
    'SELECT * FROM showroom_items WHERE showroom_id = ? ORDER BY sort_order ASC'
  ).all(showroom.id);
  const items = rows.map((r) => loadItem(r.item_type, r.item_id)).filter(Boolean);
  return { ...showroom, items };
}

router.get('/', requireAdmin, (_req, res) => {
  const showrooms = db.prepare('SELECT * FROM showrooms ORDER BY created_at DESC').all();
  const counts = db.prepare('SELECT showroom_id, COUNT(*) AS count FROM interests GROUP BY showroom_id').all();
  const countByShowroom = Object.fromEntries(counts.map((c) => [c.showroom_id, c.count]));
  res.json({ data: showrooms.map((s) => ({ ...s, interest_count: countByShowroom[s.id] || 0 })) });
});

router.post('/', requireAdmin, (req, res) => {
  const { client_name, title, stylist_name, stylist_message, contact_note, items } = req.body;
  if (!client_name || !client_name.trim()) return res.status(400).json({ error: 'client_name is required' });
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'items must be a non-empty array of { type, id }' });
  }
  const id = randomUUID();
  let slug = generateSlug();
  while (db.prepare('SELECT 1 FROM showrooms WHERE slug = ?').get(slug)) slug = generateSlug();

  const insertShowroom = db.prepare(
    'INSERT INTO showrooms (id, slug, client_name, title, stylist_name, stylist_message, contact_note) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const insertItem = db.prepare('INSERT INTO showroom_items (id, showroom_id, item_type, item_id, sort_order) VALUES (?, ?, ?, ?, ?)');
  db.transaction(() => {
    insertShowroom.run(id, slug, client_name.trim(), title || null, stylist_name || null, stylist_message || null, contact_note || null);
    items.forEach((item, index) => insertItem.run(randomUUID(), id, item.type, item.id, index));
  })();

  res.status(201).json(loadShowroom(db.prepare('SELECT * FROM showrooms WHERE id = ?').get(id)));
});

router.get('/:id/detail', requireAdmin, (req, res) => {
  const showroom = db.prepare('SELECT * FROM showrooms WHERE id = ?').get(req.params.id);
  if (!showroom) return res.status(404).json({ error: 'Showroom not found' });
  const interests = db.prepare('SELECT * FROM interests WHERE showroom_id = ? ORDER BY created_at DESC').all(showroom.id);
  res.json({ ...loadShowroom(showroom), interests });
});

// Edit an existing showroom: client name/title/stylist note/contact info and/or its full item list.
router.patch('/:id', requireAdmin, (req, res) => {
  const showroom = db.prepare('SELECT * FROM showrooms WHERE id = ?').get(req.params.id);
  if (!showroom) return res.status(404).json({ error: 'Showroom not found' });
  const { client_name, title, stylist_name, stylist_message, contact_note, items } = req.body;

  db.transaction(() => {
    db.prepare(
      'UPDATE showrooms SET client_name = ?, title = ?, stylist_name = ?, stylist_message = ?, contact_note = ?, updated_at = datetime(\'now\') WHERE id = ?'
    ).run(
      client_name !== undefined ? client_name.trim() : showroom.client_name,
      title !== undefined ? title : showroom.title,
      stylist_name !== undefined ? stylist_name : showroom.stylist_name,
      stylist_message !== undefined ? stylist_message : showroom.stylist_message,
      contact_note !== undefined ? contact_note : showroom.contact_note,
      showroom.id
    );
    if (Array.isArray(items)) {
      db.prepare('DELETE FROM showroom_items WHERE showroom_id = ?').run(showroom.id);
      const insertItem = db.prepare('INSERT INTO showroom_items (id, showroom_id, item_type, item_id, sort_order) VALUES (?, ?, ?, ?, ?)');
      items.forEach((item, index) => insertItem.run(randomUUID(), showroom.id, item.type, item.id, index));
    }
  })();

  res.json(loadShowroom(db.prepare('SELECT * FROM showrooms WHERE id = ?').get(showroom.id)));
});

// Optional photo of the stylist, shown in the public page's "note from your stylist" section.
router.patch('/:id/stylist-photo', requireAdmin, upload.single('photo'), (req, res) => {
  const showroom = db.prepare('SELECT * FROM showrooms WHERE id = ?').get(req.params.id);
  if (!showroom) return res.status(404).json({ error: 'Showroom not found' });
  if (!req.file) return res.status(400).json({ error: 'photo is required' });
  if (showroom.stylist_photo_filename) fs.unlink(path.join(UPLOAD_DIR, showroom.stylist_photo_filename), () => {});
  db.prepare('UPDATE showrooms SET stylist_photo_filename = ?, updated_at = datetime(\'now\') WHERE id = ?')
    .run(req.file.filename, showroom.id);
  res.json(loadShowroom(db.prepare('SELECT * FROM showrooms WHERE id = ?').get(showroom.id)));
});

router.delete('/:id', requireAdmin, (req, res) => {
  const showroom = db.prepare('SELECT * FROM showrooms WHERE id = ?').get(req.params.id);
  if (showroom && showroom.stylist_photo_filename) {
    fs.unlink(path.join(UPLOAD_DIR, showroom.stylist_photo_filename), () => {});
  }
  db.prepare('DELETE FROM showrooms WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Public: the client-facing link, and the "I'm interested" submission — no auth.
router.get('/by-slug/:slug', (req, res) => {
  const showroom = db.prepare('SELECT * FROM showrooms WHERE slug = ?').get(req.params.slug);
  if (!showroom) return res.status(404).json({ error: 'Showroom not found' });
  res.json(loadShowroom(showroom));
});

router.post('/by-slug/:slug/interests', (req, res) => {
  const showroom = db.prepare('SELECT * FROM showrooms WHERE slug = ?').get(req.params.slug);
  if (!showroom) return res.status(404).json({ error: 'Showroom not found' });
  const { item_type, item_id, name, phone, message } = req.body;
  // "general" is a whole-showroom inquiry from the contact section (e.g. "request an
  // appointment"), not tied to one specific SKU/Look, so it skips the showroom_items check.
  if (item_type !== 'general') {
    const item = db.prepare('SELECT 1 FROM showroom_items WHERE showroom_id = ? AND item_type = ? AND item_id = ?')
      .get(showroom.id, item_type, item_id);
    if (!item) return res.status(400).json({ error: 'item is not part of this showroom' });
  }
  const id = randomUUID();
  db.prepare(
    'INSERT INTO interests (id, showroom_id, item_type, item_id, name, phone, message) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, showroom.id, item_type, item_type === 'general' ? null : item_id, name || null, phone || null, message || null);
  res.status(201).json(db.prepare('SELECT * FROM interests WHERE id = ?').get(id));
});

export default router;
