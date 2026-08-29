import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DATABASE_PATH
  ? path.resolve(__dirname, process.env.DATABASE_PATH)
  : path.resolve(__dirname, './styling.db');

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS designs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT,
      photo_filename TEXT,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fabrics (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      photo_filename TEXT,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- A SKU is a design, optionally combined with a fabric and rendered by fal.ai.
    -- fabric_id is nullable: a SKU can also be a design photo that's already the
    -- finished product shot (e.g. a screenshot of an existing garment), reused as-is.
    CREATE TABLE IF NOT EXISTS skus (
      id TEXT PRIMARY KEY,
      design_id TEXT NOT NULL,
      fabric_id TEXT,
      image_filename TEXT,
      image_filename_back TEXT,
      image_filename_side TEXT,
      price TEXT,
      buy_link TEXT,
      material_description TEXT,
      styling_notes TEXT,
      status TEXT NOT NULL DEFAULT 'pending', -- pending | generating | ready | failed
      error TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (design_id) REFERENCES designs(id) ON DELETE CASCADE,
      FOREIGN KEY (fabric_id) REFERENCES fabrics(id) ON DELETE CASCADE
    );

    -- A reusable mannequin/model base photo that a Look can be dressed onto.
    CREATE TABLE IF NOT EXISTS mannequins (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      photo_filename TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- A Look composes several SKUs into one worn-on-mannequin render.
    CREATE TABLE IF NOT EXISTS looks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      image_filename TEXT,
      image_filename_back TEXT,
      image_filename_side TEXT,
      mannequin_id TEXT,
      price TEXT,
      buy_link TEXT,
      material_description TEXT,
      styling_notes TEXT,
      status TEXT NOT NULL DEFAULT 'pending', -- pending | generating | ready | failed
      error TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (mannequin_id) REFERENCES mannequins(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS look_items (
      id TEXT PRIMARY KEY,
      look_id TEXT NOT NULL,
      sku_id TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      FOREIGN KEY (look_id) REFERENCES looks(id) ON DELETE CASCADE,
      FOREIGN KEY (sku_id) REFERENCES skus(id) ON DELETE CASCADE
    );

    -- A Showroom is a client-facing curated set of SKUs and/or Looks, shared via a link.
    -- It doubles as a small personalized "mini website": title is the occasion/subtitle
    -- shown in the hero, and the stylist_* / contact_note fields power a "note from your
    -- stylist" section and a general contact CTA on the public page.
    CREATE TABLE IF NOT EXISTS showrooms (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      client_name TEXT NOT NULL,
      title TEXT,
      stylist_name TEXT,
      stylist_message TEXT,
      stylist_photo_filename TEXT,
      contact_note TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS showroom_items (
      id TEXT PRIMARY KEY,
      showroom_id TEXT NOT NULL,
      item_type TEXT NOT NULL, -- 'sku' | 'look'
      item_id TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      FOREIGN KEY (showroom_id) REFERENCES showrooms(id) ON DELETE CASCADE
    );

    -- item_id is nullable: a "general" item_type is a whole-showroom inquiry (e.g. from
    -- the contact section) that isn't tied to one specific SKU/Look.
    CREATE TABLE IF NOT EXISTS interests (
      id TEXT PRIMARY KEY,
      showroom_id TEXT NOT NULL,
      item_type TEXT NOT NULL, -- 'sku' | 'look' | 'general'
      item_id TEXT,
      name TEXT,
      phone TEXT,
      message TEXT,
      status TEXT DEFAULT 'new',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (showroom_id) REFERENCES showrooms(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_skus_design ON skus(design_id);
    CREATE INDEX IF NOT EXISTS idx_skus_fabric ON skus(fabric_id);
    CREATE INDEX IF NOT EXISTS idx_look_items_look ON look_items(look_id);
    CREATE INDEX IF NOT EXISTS idx_showroom_items_showroom ON showroom_items(showroom_id);
    CREATE INDEX IF NOT EXISTS idx_interests_showroom ON interests(showroom_id);
    CREATE INDEX IF NOT EXISTS idx_interests_status ON interests(status);
  `);

  // Fabric book (e.g. Dormeuil, Loro Piana) + range/tier (e.g. Classic, Prestige) were
  // added after the initial fabrics table — ALTER TABLE ADD COLUMN guarded by a column
  // check since SQLite has no "ADD COLUMN IF NOT EXISTS".
  const fabricColumns = db.prepare('PRAGMA table_info(fabrics)').all().map((c) => c.name);
  if (!fabricColumns.includes('book')) db.exec('ALTER TABLE fabrics ADD COLUMN book TEXT');
  if (!fabricColumns.includes('fabric_range')) db.exec('ALTER TABLE fabrics ADD COLUMN fabric_range TEXT');

  // mannequin_id (which mannequin/model base a Look is dressed onto) was added after
  // the initial looks table.
  const lookColumns = db.prepare('PRAGMA table_info(looks)').all().map((c) => c.name);
  if (!lookColumns.includes('mannequin_id')) db.exec('ALTER TABLE looks ADD COLUMN mannequin_id TEXT');
  if (!lookColumns.includes('image_filename_back')) db.exec('ALTER TABLE looks ADD COLUMN image_filename_back TEXT');
  if (!lookColumns.includes('image_filename_side')) db.exec('ALTER TABLE looks ADD COLUMN image_filename_side TEXT');

  // Back/side angle renders, added after the initial skus table (front-only).
  const skuColumnsForAngles = db.prepare('PRAGMA table_info(skus)').all().map((c) => c.name);
  if (!skuColumnsForAngles.includes('image_filename_back')) db.exec('ALTER TABLE skus ADD COLUMN image_filename_back TEXT');
  if (!skuColumnsForAngles.includes('image_filename_side')) db.exec('ALTER TABLE skus ADD COLUMN image_filename_side TEXT');

  // Commerce fields (price, buy link, material/styling copy) for the showroom "mini
  // website", added after the initial skus/looks tables.
  const skuColumnsForCommerce = db.prepare('PRAGMA table_info(skus)').all().map((c) => c.name);
  if (!skuColumnsForCommerce.includes('price')) db.exec('ALTER TABLE skus ADD COLUMN price TEXT');
  if (!skuColumnsForCommerce.includes('buy_link')) db.exec('ALTER TABLE skus ADD COLUMN buy_link TEXT');
  if (!skuColumnsForCommerce.includes('material_description')) db.exec('ALTER TABLE skus ADD COLUMN material_description TEXT');
  if (!skuColumnsForCommerce.includes('styling_notes')) db.exec('ALTER TABLE skus ADD COLUMN styling_notes TEXT');

  const lookColumnsForCommerce = db.prepare('PRAGMA table_info(looks)').all().map((c) => c.name);
  if (!lookColumnsForCommerce.includes('price')) db.exec('ALTER TABLE looks ADD COLUMN price TEXT');
  if (!lookColumnsForCommerce.includes('buy_link')) db.exec('ALTER TABLE looks ADD COLUMN buy_link TEXT');
  if (!lookColumnsForCommerce.includes('material_description')) db.exec('ALTER TABLE looks ADD COLUMN material_description TEXT');
  if (!lookColumnsForCommerce.includes('styling_notes')) db.exec('ALTER TABLE looks ADD COLUMN styling_notes TEXT');

  // Mini-website fields (stylist note + contact CTA), added after the initial showrooms table.
  const showroomColumns = db.prepare('PRAGMA table_info(showrooms)').all().map((c) => c.name);
  if (!showroomColumns.includes('stylist_name')) db.exec('ALTER TABLE showrooms ADD COLUMN stylist_name TEXT');
  if (!showroomColumns.includes('stylist_message')) db.exec('ALTER TABLE showrooms ADD COLUMN stylist_message TEXT');
  if (!showroomColumns.includes('stylist_photo_filename')) db.exec('ALTER TABLE showrooms ADD COLUMN stylist_photo_filename TEXT');
  if (!showroomColumns.includes('contact_note')) db.exec('ALTER TABLE showrooms ADD COLUMN contact_note TEXT');

  // interests.item_id used to be NOT NULL; relax it for "general" (whole-showroom, not
  // tied to one item) inquiries from the contact section. Nothing else has a FK to
  // interests, so this rebuild is safe without the look_items-style dangling-FK risk.
  const interestsItemIdCol = db.prepare('PRAGMA table_info(interests)').all().find((c) => c.name === 'item_id');
  if (interestsItemIdCol && interestsItemIdCol.notnull) {
    db.exec(`
      ALTER TABLE interests RENAME TO interests_old;
      CREATE TABLE interests (
        id TEXT PRIMARY KEY,
        showroom_id TEXT NOT NULL,
        item_type TEXT NOT NULL,
        item_id TEXT,
        name TEXT,
        phone TEXT,
        message TEXT,
        status TEXT DEFAULT 'new',
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (showroom_id) REFERENCES showrooms(id) ON DELETE CASCADE
      );
      INSERT INTO interests SELECT * FROM interests_old;
      DROP TABLE interests_old;
      CREATE INDEX IF NOT EXISTS idx_interests_showroom ON interests(showroom_id);
      CREATE INDEX IF NOT EXISTS idx_interests_status ON interests(status);
    `);
  }

  // skus.fabric_id used to be NOT NULL; relax it so a SKU can stand on its own (e.g. a
  // design photo that's already the finished product shot). SQLite can't drop a NOT
  // NULL constraint with ALTER TABLE, so rebuild the table when it's still present.
  const fabricIdCol = db.prepare('PRAGMA table_info(skus)').all().find((c) => c.name === 'fabric_id');
  if (fabricIdCol && fabricIdCol.notnull) {
    db.pragma('foreign_keys = OFF');
    db.exec(`
      ALTER TABLE skus RENAME TO skus_old;
      CREATE TABLE skus (
        id TEXT PRIMARY KEY,
        design_id TEXT NOT NULL,
        fabric_id TEXT,
        image_filename TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        error TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (design_id) REFERENCES designs(id) ON DELETE CASCADE,
        FOREIGN KEY (fabric_id) REFERENCES fabrics(id) ON DELETE CASCADE
      );
      INSERT INTO skus SELECT * FROM skus_old;
      DROP TABLE skus_old;
      CREATE INDEX IF NOT EXISTS idx_skus_design ON skus(design_id);
      CREATE INDEX IF NOT EXISTS idx_skus_fabric ON skus(fabric_id);
    `);
    db.pragma('foreign_keys = ON');
  }

  // The skus rename above made SQLite auto-rewrite look_items' FK to point at
  // "skus_old" (ALTER TABLE RENAME follows references in other tables); once skus_old
  // was dropped that left look_items with a FK to a table that no longer exists, which
  // broke every INSERT INTO look_items (used whenever a Look is created). Rebuild
  // look_items with the FK pointing at "skus" again when this dangling reference is found.
  const lookItemsSql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='look_items'").get();
  if (lookItemsSql && lookItemsSql.sql.includes('skus_old')) {
    db.pragma('foreign_keys = OFF');
    db.exec(`
      ALTER TABLE look_items RENAME TO look_items_old;
      CREATE TABLE look_items (
        id TEXT PRIMARY KEY,
        look_id TEXT NOT NULL,
        sku_id TEXT NOT NULL,
        sort_order INTEGER DEFAULT 0,
        FOREIGN KEY (look_id) REFERENCES looks(id) ON DELETE CASCADE,
        FOREIGN KEY (sku_id) REFERENCES skus(id) ON DELETE CASCADE
      );
      INSERT INTO look_items SELECT * FROM look_items_old;
      DROP TABLE look_items_old;
      CREATE INDEX IF NOT EXISTS idx_look_items_look ON look_items(look_id);
    `);
    db.pragma('foreign_keys = ON');
  }
}

export default db;
