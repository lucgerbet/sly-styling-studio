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
  back: 'shot from directly behind, showing the back of the complete look in full',
  side: 'profile side view at a 90-degree angle, showing the side silhouette of the complete look',
};
function resolveAngle(value) {
  return ANGLES.includes(value) ? value : 'front';
}

function withItems(look) {
  const items = db.prepare(`
    SELECT skus.*, designs.name AS design_name, fabrics.name AS fabric_name
    FROM look_items
    JOIN skus ON skus.id = look_items.sku_id
    JOIN designs ON designs.id = skus.design_id
    LEFT JOIN fabrics ON fabrics.id = skus.fabric_id
    WHERE look_items.look_id = ?
    ORDER BY look_items.sort_order ASC
  `).all(look.id);
  const mannequin = look.mannequin_id
    ? db.prepare('SELECT * FROM mannequins WHERE id = ?').get(look.mannequin_id)
    : null;
  return { ...look, items, mannequin };
}

router.get('/', requireAdmin, (req, res) => {
  const { q } = req.query;
  let sql = 'SELECT * FROM looks';
  const params = [];
  if (q) {
    sql += ' WHERE name LIKE ?';
    params.push(`%${q}%`);
  }
  sql += ' ORDER BY created_at DESC';
  const rows = db.prepare(sql).all(...params);
  res.json({ data: rows.map(withItems), falConfigured: isConfigured() });
});

router.get('/:id', requireAdmin, (req, res) => {
  const look = db.prepare('SELECT * FROM looks WHERE id = ?').get(req.params.id);
  if (!look) return res.status(404).json({ error: 'Look not found' });
  res.json(withItems(look));
});

// A fixed design with a photo is, in the end, also a wearable item — so a Look can be
// built from design_ids directly, not just already-generated sku_ids. Each design_id is
// resolved to a ready SKU: reuse one already made this way for that design, or create it
// on the fly (same use_design_photo logic as POST /api/skus) so no fabric is required.
function resolveDesignToSku(designId) {
  const existing = db
    .prepare("SELECT * FROM skus WHERE design_id = ? AND fabric_id IS NULL AND status = 'ready'")
    .get(designId);
  if (existing) return existing;

  const design = db.prepare('SELECT * FROM designs WHERE id = ?').get(designId);
  if (!design) throw Object.assign(new Error(`design_id ${designId} not found`), { status: 404 });
  if (!design.photo_filename) throw Object.assign(new Error(`Design "${design.name}" has no photo to reuse`), { status: 400 });

  const imageFilename = randomUUID() + path.extname(design.photo_filename);
  fs.copyFileSync(path.join(UPLOAD_DIR, design.photo_filename), path.join(UPLOAD_DIR, imageFilename));
  const id = randomUUID();
  db.prepare(
    "INSERT INTO skus (id, design_id, fabric_id, image_filename, status) VALUES (?, ?, NULL, ?, 'ready')"
  ).run(id, designId, imageFilename);
  return db.prepare('SELECT * FROM skus WHERE id = ?').get(id);
}

router.post('/', requireAdmin, (req, res) => {
  const { name, sku_ids = [], design_ids = [], mannequin_id } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'name is required' });
  if ((!Array.isArray(sku_ids) || sku_ids.length === 0) && (!Array.isArray(design_ids) || design_ids.length === 0)) {
    return res.status(400).json({ error: 'select at least one SKU or design' });
  }
  if (mannequin_id && !db.prepare('SELECT id FROM mannequins WHERE id = ?').get(mannequin_id)) {
    return res.status(404).json({ error: 'mannequin_id not found' });
  }

  let resolvedSkuIds;
  try {
    resolvedSkuIds = [...sku_ids, ...design_ids.map((designId) => resolveDesignToSku(designId).id)];
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }

  const id = randomUUID();
  const insertLook = db.prepare('INSERT INTO looks (id, name, mannequin_id) VALUES (?, ?, ?)');
  const insertItem = db.prepare('INSERT INTO look_items (id, look_id, sku_id, sort_order) VALUES (?, ?, ?, ?)');
  db.transaction(() => {
    insertLook.run(id, name.trim(), mannequin_id || null);
    resolvedSkuIds.forEach((skuId, index) => insertItem.run(randomUUID(), id, skuId, index));
  })();
  res.status(201).json(withItems(db.prepare('SELECT * FROM looks WHERE id = ?').get(id)));
});

router.patch('/:id', requireAdmin, (req, res) => {
  const look = db.prepare('SELECT * FROM looks WHERE id = ?').get(req.params.id);
  if (!look) return res.status(404).json({ error: 'Look not found' });
  const { name, mannequin_id, sku_ids, design_ids, price, buy_link, material_description, styling_notes } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'name is required' });
  const nextMannequinId = mannequin_id !== undefined ? (mannequin_id || null) : look.mannequin_id;
  if (nextMannequinId && !db.prepare('SELECT id FROM mannequins WHERE id = ?').get(nextMannequinId)) {
    return res.status(404).json({ error: 'mannequin_id not found' });
  }
  const nextPrice = price !== undefined ? (price || null) : look.price;
  const nextBuyLink = buy_link !== undefined ? (buy_link || null) : look.buy_link;
  const nextMaterial = material_description !== undefined ? (material_description || null) : look.material_description;
  const nextStyling = styling_notes !== undefined ? (styling_notes || null) : look.styling_notes;

  // sku_ids/design_ids are only present when the caller means to replace the look's
  // garments (the edit form always sends both, even if empty, to distinguish "no change"
  // from "clear everything") — this used to be silently ignored, so editing a look could
  // never actually change which SKUs it renders.
  const updatingItems = sku_ids !== undefined || design_ids !== undefined;
  let resolvedSkuIds;
  if (updatingItems) {
    const nextSkuIds = Array.isArray(sku_ids) ? sku_ids : [];
    const nextDesignIds = Array.isArray(design_ids) ? design_ids : [];
    if (nextSkuIds.length === 0 && nextDesignIds.length === 0) {
      return res.status(400).json({ error: 'select at least one SKU or design' });
    }
    try {
      resolvedSkuIds = [...nextSkuIds, ...nextDesignIds.map((designId) => resolveDesignToSku(designId).id)];
    } catch (err) {
      return res.status(err.status || 500).json({ error: err.message });
    }
  }

  db.transaction(() => {
    if (updatingItems) {
      // The garments changed, so any existing renders no longer match — clear all angles
      // rather than leave a stale image that no longer reflects this look's items.
      db.prepare(
        'UPDATE looks SET name = ?, mannequin_id = ?, price = ?, buy_link = ?, material_description = ?, ' +
        'styling_notes = ?, image_filename = NULL, image_filename_back = NULL, image_filename_side = NULL, ' +
        'status = \'pending\', error = NULL, updated_at = datetime(\'now\') WHERE id = ?'
      ).run(name.trim(), nextMannequinId, nextPrice, nextBuyLink, nextMaterial, nextStyling, look.id);
      db.prepare('DELETE FROM look_items WHERE look_id = ?').run(look.id);
      const insertItem = db.prepare('INSERT INTO look_items (id, look_id, sku_id, sort_order) VALUES (?, ?, ?, ?)');
      resolvedSkuIds.forEach((skuId, index) => insertItem.run(randomUUID(), look.id, skuId, index));
    } else {
      db.prepare(
        'UPDATE looks SET name = ?, mannequin_id = ?, price = ?, buy_link = ?, material_description = ?, ' +
        'styling_notes = ?, updated_at = datetime(\'now\') WHERE id = ?'
      ).run(name.trim(), nextMannequinId, nextPrice, nextBuyLink, nextMaterial, nextStyling, look.id);
    }
  })();
  res.json(withItems(db.prepare('SELECT * FROM looks WHERE id = ?').get(look.id)));
});

router.post('/:id/generate', requireAdmin, async (req, res) => {
  const look = db.prepare('SELECT * FROM looks WHERE id = ?').get(req.params.id);
  if (!look) return res.status(404).json({ error: 'Look not found' });
  const { items } = withItems(look);
  const missingImage = items.find((i) => !i.image_filename);
  if (missingImage) {
    return res.status(400).json({ error: 'Every SKU in this look must be generated first' });
  }

  const angle = resolveAngle(req.body.angle);
  const column = ANGLE_COLUMN[angle];
  if (angle === 'front') {
    db.prepare('UPDATE looks SET status = \'generating\', error = NULL, updated_at = datetime(\'now\') WHERE id = ?').run(look.id);
  }

  try {
    // fal.ai's gemini-25-flash-image/edit accepts an array of reference images, so every
    // SKU render in the look is passed in together — plus an optional mannequin/model
    // base photo (picked from the mannequins library and stored on the look) so the
    // model has an actual body to dress instead of inventing one. For a back/side Look
    // render, prefer each SKU's own back/side angle if it was already generated —
    // falling back to its front render otherwise, since not every SKU will have every angle.
    const garmentList = items.map((i) => `${i.design_name}${i.fabric_name ? ` in ${i.fabric_name}` : ''}`).join(', ');
    const { mannequin } = withItems(look);
    const mannequinUrl = mannequin && mannequin.photo_filename ? filenameToUrl(mannequin.photo_filename) : null;
    const imageUrls = [
      ...(mannequinUrl ? [mannequinUrl] : []),
      ...items.map((i) => filenameToUrl(i[column] || i.image_filename)),
    ];
    const view = ANGLE_VIEW[angle];
    // Never say bare "mannequin" in the prompt: the word is ambiguous in English (it can
    // mean either a human fashion model or a plastic/foam headless display mannequin),
    // and the model would sometimes render the latter. Always spell out a real human.
    const prompt =
      req.body.prompt ||
      (mannequinUrl
        ? `The first image shows a real person (a fashion model); the following images ` +
          `each show one finished garment. Recreate this exact same real human person — same ` +
          `face, hairstyle, skin tone and body proportions as shown in the first image, fully ` +
          `recognizable and unchanged — now dressed in the complete look worn together: ${garmentList}. ` +
          `Only the outfit, pose and background change; the person's identity must stay the same. `
        : `The following images each show one finished garment. Compose a single photorealistic ` +
          `image of a real human fashion model — a real person with a face, real skin and real ` +
          `hair, standing and posing naturally — wearing the complete look together: ${garmentList}. ` +
          `Never render a plastic, foam, headless or faceless display mannequin — it must look ` +
          `like an actual person. `) +
      `Studio product photography, plain white or neutral studio background, soft even lighting, ` +
      `${view}, photorealistic, no visible AI artifacts.`;

    const imageBuffer = await generateImage({ imageUrls, prompt });

    const filename = randomUUID() + '.jpg';
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), imageBuffer);
    if (angle === 'front') {
      db.prepare(
        'UPDATE looks SET image_filename = ?, status = \'ready\', updated_at = datetime(\'now\') WHERE id = ?'
      ).run(filename, look.id);
    } else {
      db.prepare(`UPDATE looks SET ${column} = ?, updated_at = datetime('now') WHERE id = ?`).run(filename, look.id);
    }
    res.json(withItems(db.prepare('SELECT * FROM looks WHERE id = ?').get(look.id)));
  } catch (err) {
    if (angle === 'front') {
      db.prepare('UPDATE looks SET status = \'failed\', error = ?, updated_at = datetime(\'now\') WHERE id = ?').run(err.message, look.id);
    }
    res.status(502).json({ error: err.message });
  }
});

// ?angle=front|back|side (defaults to front) picks which view this upload fills in.
router.patch('/:id/image', requireAdmin, upload.single('image'), (req, res) => {
  const look = db.prepare('SELECT * FROM looks WHERE id = ?').get(req.params.id);
  if (!look) return res.status(404).json({ error: 'Look not found' });
  if (!req.file) return res.status(400).json({ error: 'image is required' });
  const angle = resolveAngle(req.body.angle);
  const column = ANGLE_COLUMN[angle];
  if (look[column]) fs.unlink(path.join(UPLOAD_DIR, look[column]), () => {});
  if (angle === 'front') {
    db.prepare('UPDATE looks SET image_filename = ?, status = \'ready\', error = NULL, updated_at = datetime(\'now\') WHERE id = ?')
      .run(req.file.filename, look.id);
  } else {
    db.prepare(`UPDATE looks SET ${column} = ?, updated_at = datetime('now') WHERE id = ?`).run(req.file.filename, look.id);
  }
  res.json(withItems(db.prepare('SELECT * FROM looks WHERE id = ?').get(look.id)));
});

router.delete('/:id', requireAdmin, (req, res) => {
  const look = db.prepare('SELECT * FROM looks WHERE id = ?').get(req.params.id);
  if (look) {
    [look.image_filename, look.image_filename_back, look.image_filename_side]
      .filter(Boolean)
      .forEach((f) => fs.unlink(path.join(UPLOAD_DIR, f), () => {}));
    db.prepare('DELETE FROM looks WHERE id = ?').run(look.id);
  }
  res.json({ ok: true });
});

export default router;
