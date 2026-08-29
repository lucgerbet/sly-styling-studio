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

// List + search (?q=) the fabric library.
router.get('/', requireAdmin, (req, res) => {
  const { q } = req.query;
  let sql = 'SELECT * FROM fabrics';
  const params = [];
  if (q) {
    sql += ' WHERE name LIKE ?';
    params.push(`%${q}%`);
  }
  sql += ' ORDER BY created_at DESC';
  res.json({ data: db.prepare(sql).all(...params) });
});

router.get('/:id', requireAdmin, (req, res) => {
  const fabric = db.prepare('SELECT * FROM fabrics WHERE id = ?').get(req.params.id);
  if (!fabric) return res.status(404).json({ error: 'Fabric not found' });
  res.json(fabric);
});

router.post('/', requireAdmin, upload.single('photo'), (req, res) => {
  const { name, notes, book, fabric_range } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'name is required' });
  const id = randomUUID();
  db.prepare(
    'INSERT INTO fabrics (id, name, photo_filename, notes, book, fabric_range) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, name.trim(), req.file ? req.file.filename : null, notes || null, book || null, fabric_range || null);
  res.status(201).json(db.prepare('SELECT * FROM fabrics WHERE id = ?').get(id));
});

router.patch('/:id', requireAdmin, (req, res) => {
  const fabric = db.prepare('SELECT * FROM fabrics WHERE id = ?').get(req.params.id);
  if (!fabric) return res.status(404).json({ error: 'Fabric not found' });
  const { name, notes, book, fabric_range } = req.body;
  if (name !== undefined && !name.trim()) return res.status(400).json({ error: 'name cannot be empty' });
  db.prepare(
    'UPDATE fabrics SET name = ?, notes = ?, book = ?, fabric_range = ?, updated_at = datetime(\'now\') WHERE id = ?'
  ).run(
    name !== undefined ? name.trim() : fabric.name,
    notes !== undefined ? (notes || null) : fabric.notes,
    book !== undefined ? (book || null) : fabric.book,
    fabric_range !== undefined ? (fabric_range || null) : fabric.fabric_range,
    fabric.id
  );
  res.json(db.prepare('SELECT * FROM fabrics WHERE id = ?').get(fabric.id));
});

router.patch('/:id/photo', requireAdmin, upload.single('photo'), (req, res) => {
  const fabric = db.prepare('SELECT * FROM fabrics WHERE id = ?').get(req.params.id);
  if (!fabric) return res.status(404).json({ error: 'Fabric not found' });
  if (!req.file) return res.status(400).json({ error: 'photo is required' });
  if (fabric.photo_filename) fs.unlink(path.join(UPLOAD_DIR, fabric.photo_filename), () => {});
  db.prepare('UPDATE fabrics SET photo_filename = ?, updated_at = datetime(\'now\') WHERE id = ?')
    .run(req.file.filename, fabric.id);
  res.json(db.prepare('SELECT * FROM fabrics WHERE id = ?').get(fabric.id));
});

router.delete('/:id', requireAdmin, (req, res) => {
  const fabric = db.prepare('SELECT * FROM fabrics WHERE id = ?').get(req.params.id);
  if (fabric) {
    if (fabric.photo_filename) fs.unlink(path.join(UPLOAD_DIR, fabric.photo_filename), () => {});
    db.prepare('DELETE FROM fabrics WHERE id = ?').run(fabric.id);
  }
  res.json({ ok: true });
});

export default router;
