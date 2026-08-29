import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { migrate } from './db.js';
import designsRouter from './routes/designs.js';
import fabricsRouter from './routes/fabrics.js';
import skusRouter from './routes/skus.js';
import looksRouter from './routes/looks.js';
import mannequinsRouter from './routes/mannequins.js';
import showroomsRouter from './routes/showrooms.js';
import interestsRouter from './routes/interests.js';
import { UPLOAD_DIR } from './lib/uploads.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

migrate();
console.log('[db] Migrations OK');

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'sly-styling-studio' });
});

app.use('/api/designs', designsRouter);
app.use('/api/fabrics', fabricsRouter);
app.use('/api/skus', skusRouter);
app.use('/api/looks', looksRouter);
app.use('/api/mannequins', mannequinsRouter);
app.use('/api/showrooms', showroomsRouter);
app.use('/api/interests', interestsRouter);
app.use('/api/uploads', express.static(UPLOAD_DIR));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

const distPath = path.resolve(__dirname, process.env.FRONTEND_DIST || '../frontend/dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error('[error]', err);
  res.status(500).json({ error: 'Internal server error', detail: err.message });
});

const PORT = process.env.PORT || 3004;
app.listen(PORT, () => {
  console.log(`\n  SLY Atelier — Styling Studio → http://localhost:${PORT}\n`);
});
