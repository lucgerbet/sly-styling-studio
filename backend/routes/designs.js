import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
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

// List + search (?q=) the design library.
router.get('/', requireAdmin, (req, res) => {
  const { q } = req.query;
  let sql = 'SELECT * FROM designs';
  const params = [];
  if (q) {
    sql += ' WHERE name LIKE ? OR category LIKE ?';
    params.push(`%${q}%`, `%${q}%`);
  }
  sql += ' ORDER BY created_at DESC';
  res.json({ data: db.prepare(sql).all(...params) });
});

router.get('/:id', requireAdmin, (req, res) => {
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id);
  if (!design) return res.status(404).json({ error: 'Design not found' });
  res.json(design);
});

router.post('/', requireAdmin, upload.single('photo'), (req, res) => {
  const { name, category, notes } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'name is required' });
  const id = randomUUID();
  db.prepare(
    'INSERT INTO designs (id, name, category, photo_filename, notes) VALUES (?, ?, ?, ?, ?)'
  ).run(id, name.trim(), category || null, req.file ? req.file.filename : null, notes || null);
  res.status(201).json(db.prepare('SELECT * FROM designs WHERE id = ?').get(id));
});

router.patch('/:id', requireAdmin, (req, res) => {
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id);
  if (!design) return res.status(404).json({ error: 'Design not found' });
  const { name, category, notes } = req.body;
  if (name !== undefined && !name.trim()) return res.status(400).json({ error: 'name cannot be empty' });
  db.prepare('UPDATE designs SET name = ?, category = ?, notes = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
    name !== undefined ? name.trim() : design.name,
    category !== undefined ? (category || null) : design.category,
    notes !== undefined ? (notes || null) : design.notes,
    design.id
  );
  res.json(db.prepare('SELECT * FROM designs WHERE id = ?').get(design.id));
});

router.patch('/:id/photo', requireAdmin, upload.single('photo'), (req, res) => {
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id);
  if (!design) return res.status(404).json({ error: 'Design not found' });
  if (!req.file) return res.status(400).json({ error: 'photo is required' });
  if (design.photo_filename) fs.unlink(path.join(UPLOAD_DIR, design.photo_filename), () => {});
  db.prepare('UPDATE designs SET photo_filename = ?, updated_at = datetime(\'now\') WHERE id = ?')
    .run(req.file.filename, design.id);
  res.json(db.prepare('SELECT * FROM designs WHERE id = ?').get(design.id));
});

router.delete('/:id', requireAdmin, (req, res) => {
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(req.params.id);
  if (design) {
    if (design.photo_filename) fs.unlink(path.join(UPLOAD_DIR, design.photo_filename), () => {});
    db.prepare('DELETE FROM designs WHERE id = ?').run(design.id);
  }
  res.json({ ok: true });
});

export default router;
