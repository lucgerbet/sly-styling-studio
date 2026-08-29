import path from 'node:path';
import fs from 'node:fs';

// Persisted on the same volume as the SQLite DB in production (see docker-compose.yml -> /data).
export const UPLOAD_DIR = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.resolve(process.cwd(), 'uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
