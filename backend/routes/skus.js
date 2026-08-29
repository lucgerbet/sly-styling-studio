import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import db from '../db.js';
import { UPLOAD_DIR } from '../lib/uploads.js';
import { requireAdmin } from '../lib/adminAuth.js';
import { generateImage, isConfigured, filenameToUrl } from '../lib/fal.js';

const router = Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '') || '.jpg';
    cb(null, randomUUID() + ext);
  },
});
const upload = multer({ storage, limits: { fileSize: 15 * 1024 * 1024 } });

const ANGLES = ['front', 'back', 'side'];
const ANGLE_COLUMN = { front: 'image_filename', back: 'image_filename_back', side: 'image_filename_side' };
const ANGLE_VIEW = {
  front: 'straight-on front view',
  back: 'shot from directly behind, showing the back of the garment in full — back yoke, ' +
    'back seams, vents and back hem construction',
  side: 'profile side view at a 90-degree angle, showing the side silhouette and side seam ' +
    'of the garment',
};
function resolveAngle(value) {
  return ANGLES.includes(value) ? value : 'front';
}

function withJoins(sku) {
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(sku.design_id);
  const fabric = db.prepare('SELECT * FROM fabrics WHERE id = ?').get(sku.fabric_id);
  return { ...sku, design, fabric };
}

// List + search (?q= matches design or fabric name) the SKU library.
router.get('/', requireAdmin, (req, res) => {
  const { q } = req.query;
  let sql = `
    SELECT skus.* FROM skus
    JOIN designs ON designs.id = skus.design_id
    LEFT JOIN fabrics ON fabrics.id = skus.fabric_id
  `;
  const params = [];
  if (q) {
    sql += ' WHERE designs.name LIKE ? OR fabrics.name LIKE ?';
    params.push(`%${q}%`, `%${q}%`);
  }
  sql += ' ORDER BY skus.created_at DESC';
  const rows = db.prepare(sql).all(...params);
  res.json({ data: rows.map(withJoins), falConfigured: isConfigured() });
});

router.get('/:id', requireAdmin, (req, res) => {
  const sku = db.prepare('SELECT * FROM skus WHERE id = ?').get(req.params.id);
  if (!sku) return res.status(404).json({ error: 'SKU not found' });
  res.json(withJoins(sku));
});

// Create a SKU for a design, optionally paired with a fabric (status='pending' until
// generated). If use_design_photo is set — e.g. the design photo is already itself a
// finished product shot, such as a screenshot of an existing SKU — the design's photo
// is copied over as the SKU's own render and the SKU is marked ready immediately.
router.post('/', requireAdmin, (req, res) => {
  const { design_id, fabric_id, use_design_photo } = req.body;
  if (!design_id) return res.status(400).json({ error: 'design_id is required' });
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(design_id);
  if (!design) return res.status(404).json({ error: 'design_id not found' });
  let fabric = null;
  if (fabric_id) {
    fabric = db.prepare('SELECT * FROM fabrics WHERE id = ?').get(fabric_id);
    if (!fabric) return res.status(404).json({ error: 'fabric_id not found' });
  }

  let imageFilename = null;
  let status = 'pending';
  if (use_design_photo) {
    if (!design.photo_filename) return res.status(400).json({ error: 'This design has no photo to reuse' });
    imageFilename = randomUUID() + path.extname(design.photo_filename);
    fs.copyFileSync(path.join(UPLOAD_DIR, design.photo_filename), path.join(UPLOAD_DIR, imageFilename));
    status = 'ready';
  }

  const id = randomUUID();
  db.prepare(
    'INSERT INTO skus (id, design_id, fabric_id, image_filename, status) VALUES (?, ?, ?, ?, ?)'
  ).run(id, design_id, fabric_id || null, imageFilename, status);
  res.status(201).json(withJoins(db.prepare('SELECT * FROM skus WHERE id = ?').get(id)));
});

// Import a SKU render that already exists elsewhere (e.g. a past shoot): create the
// design×fabric row and attach the photo in one step, skipping generation entirely.
router.post('/import', requireAdmin, upload.single('photo'), (req, res) => {
  const { design_id, fabric_id } = req.body;
  if (!design_id || !fabric_id) return res.status(400).json({ error: 'design_id and fabric_id are required' });
  if (!req.file) return res.status(400).json({ error: 'photo is required' });
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(design_id);
  const fabric = db.prepare('SELECT * FROM fabrics WHERE id = ?').get(fabric_id);
  if (!design || !fabric) return res.status(404).json({ error: 'design_id or fabric_id not found' });
  const id = randomUUID();
  db.prepare(
    "INSERT INTO skus (id, design_id, fabric_id, image_filename, status) VALUES (?, ?, ?, ?, 'ready')"
  ).run(id, design_id, fabric_id, req.file.filename);
  res.status(201).json(withJoins(db.prepare('SELECT * FROM skus WHERE id = ?').get(id)));
});

// Reassign which design/fabric this SKU is paired with (e.g. to fix a wrong import), and/or
// update its client-facing commerce copy (price, buy link, material description, styling notes).
router.patch('/:id', requireAdmin, (req, res) => {
  const sku = db.prepare('SELECT * FROM skus WHERE id = ?').get(req.params.id);
  if (!sku) return res.status(404).json({ error: 'SKU not found' });
  const nextDesignId = req.body.design_id || sku.design_id;
  const nextFabricId = req.body.fabric_id !== undefined ? (req.body.fabric_id || null) : sku.fabric_id;
  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(nextDesignId);
  if (!design) return res.status(404).json({ error: 'design_id not found' });
  if (nextFabricId && !db.prepare('SELECT id FROM fabrics WHERE id = ?').get(nextFabricId)) {
    return res.status(404).json({ error: 'fabric_id not found' });
  }
  const { price, buy_link, material_description, styling_notes } = req.body;
  db.prepare(
    'UPDATE skus SET design_id = ?, fabric_id = ?, price = ?, buy_link = ?, material_description = ?, ' +
    'styling_notes = ?, updated_at = datetime(\'now\') WHERE id = ?'
  ).run(
    nextDesignId,
    nextFabricId,
    price !== undefined ? (price || null) : sku.price,
    buy_link !== undefined ? (buy_link || null) : sku.buy_link,
    material_description !== undefined ? (material_description || null) : sku.material_description,
    styling_notes !== undefined ? (styling_notes || null) : sku.styling_notes,
    sku.id
  );
  res.json(withJoins(db.prepare('SELECT * FROM skus WHERE id = ?').get(sku.id)));
});

// Generate the SKU's image via fal.ai (Nano Banana / gemini-25-flash-image edit): the
// design photo + the fabric photo are both passed as reference images so the model can
// actually combine them, instead of describing the fabric in text only.
router.post('/:id/generate', requireAdmin, async (req, res) => {
  const sku = db.prepare('SELECT * FROM skus WHERE id = ?').get(req.params.id);
  if (!sku) return res.status(404).json({ error: 'SKU not found' });
  const { design, fabric } = withJoins(sku);
  if (!design.photo_filename) {
    return res.status(400).json({ error: 'The design needs a reference photo first' });
  }
  if (!fabric) {
    return res.status(400).json({ error: 'This SKU has no fabric to combine with — assign one first' });
  }

  const angle = resolveAngle(req.body.angle);
  const column = ANGLE_COLUMN[angle];
  // The overall status/error only track the front angle, so generating a back/side view
  // never flips a card that's already "ready" (from its front render) to "generating"/"failed".
  if (angle === 'front') {
    db.prepare('UPDATE skus SET status = \'generating\', error = NULL, updated_at = datetime(\'now\') WHERE id = ?').run(sku.id);
  }

  try {
    const imageUrls = [filenameToUrl(design.photo_filename)];
    const view = ANGLE_VIEW[angle];
    let prompt;
    if (fabric.photo_filename) {
      imageUrls.push(filenameToUrl(fabric.photo_filename));
      prompt =
        req.body.prompt ||
        `The first image shows a garment; the second image shows a fabric swatch. Recreate the exact ` +
        `same garment from the first image with pixel-perfect fidelity to every construction detail: ` +
        `identical cut, silhouette, collar and lapel shape, and — critically — the exact same pocket ` +
        `style and placement (flap, patch, welt or besom, keep the precise type, do not swap or ` +
        `simplify it), every button, zipper, drawstring, snap, seam line and stitch exactly as shown, ` +
        `unchanged in count, position and style. Change ONLY the fabric: rebuild it in the exact ` +
        `fabric from the second image, matching its precise color (including subtle undertones — do ` +
        `not shift the hue, saturation or lightness), weave structure, pattern or print scale, and ` +
        `surface texture (matte, sheen, nap, ribbing) with the same close fidelity as the swatch. Do ` +
        `not invent, omit, resize or simplify any construction detail from the first image. Studio ` +
        `product photography, ghost mannequin presentation, pure white seamless background, soft ` +
        `even lighting, ${view}, photorealistic, sharp focus on fabric texture and hardware details.`;
    } else {
      const fabricDescription = [fabric.name, fabric.notes].filter(Boolean).join(' — ');
      prompt =
        req.body.prompt ||
        `Using the reference image for the exact garment construction — cut, silhouette, collar, ` +
        `lapels, and critically the exact same pocket style and placement (flap, patch, welt or ` +
        `besom, keep the precise type), every button, zipper, drawstring, seam and stitch, unchanged ` +
        `in count, position and style — recreate this exact garment made in the following fabric: ` +
        `${fabricDescription}. Keep every construction detail completely unchanged; only the fabric's ` +
        `color, weave and texture change to match this description precisely. Do not invent, omit, ` +
        `resize or simplify any construction detail. Studio product photography, ghost mannequin ` +
        `presentation, pure white seamless background, soft even lighting, ${view}, photorealistic, ` +
        `sharp focus on fabric texture and hardware details.`;
    }

    const imageBuffer = await generateImage({ imageUrls, prompt });

    const filename = randomUUID() + '.jpg';
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), imageBuffer);
    if (angle === 'front') {
      db.prepare(
        'UPDATE skus SET image_filename = ?, status = \'ready\', updated_at = datetime(\'now\') WHERE id = ?'
      ).run(filename, sku.id);
    } else {
      db.prepare(`UPDATE skus SET ${column} = ?, updated_at = datetime('now') WHERE id = ?`).run(filename, sku.id);
    }
    res.json(withJoins(db.prepare('SELECT * FROM skus WHERE id = ?').get(sku.id)));
  } catch (err) {
    if (angle === 'front') {
      db.prepare('UPDATE skus SET status = \'failed\', error = ?, updated_at = datetime(\'now\') WHERE id = ?').run(err.message, sku.id);
    }
    res.status(502).json({ error: err.message });
  }
});

// Fallback while Higgsfield API access isn't configured yet: upload the result manually.
// ?angle=front|back|side (defaults to front) picks which view this upload fills in.
router.patch('/:id/image', requireAdmin, upload.single('image'), (req, res) => {
  const sku = db.prepare('SELECT * FROM skus WHERE id = ?').get(req.params.id);
  if (!sku) return res.status(404).json({ error: 'SKU not found' });
  if (!req.file) return res.status(400).json({ error: 'image is required' });
  const angle = resolveAngle(req.body.angle);
  const column = ANGLE_COLUMN[angle];
  if (sku[column]) fs.unlink(path.join(UPLOAD_DIR, sku[column]), () => {});
  if (angle === 'front') {
    db.prepare('UPDATE skus SET image_filename = ?, status = \'ready\', error = NULL, updated_at = datetime(\'now\') WHERE id = ?')
      .run(req.file.filename, sku.id);
  } else {
    db.prepare(`UPDATE skus SET ${column} = ?, updated_at = datetime('now') WHERE id = ?`).run(req.file.filename, sku.id);
  }
  res.json(withJoins(db.prepare('SELECT * FROM skus WHERE id = ?').get(sku.id)));
});

router.delete('/:id', requireAdmin, (req, res) => {
  const sku = db.prepare('SELECT * FROM skus WHERE id = ?').get(req.params.id);
  if (sku) {
    [sku.image_filename, sku.image_filename_back, sku.image_filename_side]
      .filter(Boolean)
      .forEach((f) => fs.unlink(path.join(UPLOAD_DIR, f), () => {}));
    db.prepare('DELETE FROM skus WHERE id = ?').run(sku.id);
  }
  res.json({ ok: true });
});

export default router;
