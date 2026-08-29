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

// List + search (?q=) the mannequin/model base library.
router.get('/', requireAdmin, (req, res) => {
  const { q } = req.query;
  let sql = 'SELECT * FROM mannequins';
  const params = [];
  if (q) {
    sql += ' WHERE name LIKE ?';
    params.push(`%${q}%`);
  }
  sql += ' ORDER BY created_at DESC';
  res.json({ data: db.prepare(sql).all(...params) });
});

router.get('/:id', requireAdmin, (req, res) => {
  const mannequin = db.prepare('SELECT * FROM mannequins WHERE id = ?').get(req.params.id);
  if (!mannequin) return res.status(404).json({ error: 'Mannequin not found' });
  res.json(mannequin);
});

router.post('/', requireAdmin, upload.single('photo'), (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'name is required' });
  const id = randomUUID();
  db.prepare(
    'INSERT INTO mannequins (id, name, photo_filename) VALUES (?, ?, ?)'
  ).run(id, name.trim(), req.file ? req.file.filename : null);
  res.status(201).json(db.prepare('SELECT * FROM mannequins WHERE id = ?').get(id));
});

// Turn an existing render already on disk (e.g. a Look's generated image, once it came
// out as a good real-human result) into a new reusable mannequin, without re-downloading
// and re-uploading it by hand.
router.post('/from-image', requireAdmin, (req, res) => {
  const { name, image_filename } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'name is required' });
  if (!image_filename) return res.status(400).json({ error: 'image_filename is required' });
  const sourcePath = path.join(UPLOAD_DIR, image_filename);
  if (!fs.existsSync(sourcePath)) return res.status(404).json({ error: 'source image not found' });
  const newFilename = randomUUID() + path.extname(image_filename);
  fs.copyFileSync(sourcePath, path.join(UPLOAD_DIR, newFilename));
  const id = randomUUID();
  db.prepare('INSERT INTO mannequins (id, name, photo_filename) VALUES (?, ?, ?)').run(id, name.trim(), newFilename);
  res.status(201).json(db.prepare('SELECT * FROM mannequins WHERE id = ?').get(id));
});

router.patch('/:id', requireAdmin, (req, res) => {
  const mannequin = db.prepare('SELECT * FROM mannequins WHERE id = ?').get(req.params.id);
  if (!mannequin) return res.status(404).json({ error: 'Mannequin not found' });
  const { name } = req.body;
  if (name !== undefined && !name.trim()) return res.status(400).json({ error: 'name cannot be empty' });
  db.prepare('UPDATE mannequins SET name = ?, updated_at = datetime(\'now\') WHERE id = ?')
    .run(name !== undefined ? name.trim() : mannequin.name, mannequin.id);
  res.json(db.prepare('SELECT * FROM mannequins WHERE id = ?').get(mannequin.id));
});

router.patch('/:id/photo', requireAdmin, upload.single('photo'), (req, res) => {
  const mannequin = db.prepare('SELECT * FROM mannequins WHERE id = ?').get(req.params.id);
  if (!mannequin) return res.status(404).json({ error: 'Mannequin not found' });
  if (!req.file) return res.status(400).json({ error: 'photo is required' });
  if (mannequin.photo_filename) fs.unlink(path.join(UPLOAD_DIR, mannequin.photo_filename), () => {});
  db.prepare('UPDATE mannequins SET photo_filename = ?, updated_at = datetime(\'now\') WHERE id = ?')
    .run(req.file.filename, mannequin.id);
  res.json(db.prepare('SELECT * FROM mannequins WHERE id = ?').get(mannequin.id));
});

router.delete('/:id', requireAdmin, (req, res) => {
  const mannequin = db.prepare('SELECT * FROM mannequins WHERE id = ?').get(req.params.id);
  if (mannequin) {
    db.prepare('UPDATE looks SET mannequin_id = NULL WHERE mannequin_id = ?').run(mannequin.id);
    if (mannequin.photo_filename) fs.unlink(path.join(UPLOAD_DIR, mannequin.photo_filename), () => {});
    db.prepare('DELETE FROM mannequins WHERE id = ?').run(mannequin.id);
  }
  res.json({ ok: true });
});

export default router;
