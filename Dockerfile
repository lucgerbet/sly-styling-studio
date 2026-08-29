# syntax=docker/dockerfile:1

# ---- Stage 1: build the React/Vite frontend ----
FROM node:22-bookworm-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---- Stage 2: install backend production deps (better-sqlite3 is native) ----
FROM node:22-bookworm-slim AS backend-deps
WORKDIR /app/backend
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

# ---- Stage 3: runtime ----
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app/backend

# Backend source + production node_modules + the built frontend (served as /public).
COPY backend/ ./
COPY --from=backend-deps /app/backend/node_modules ./node_modules
COPY --from=frontend /app/frontend/dist ./public

# Defaults (overridable via compose env). SQLite + uploaded photos live on a mounted volume.
ENV FRONTEND_DIST=./public
ENV DATABASE_PATH=/data/styling.db
ENV UPLOADS_DIR=/data/uploads
ENV PORT=3004

EXPOSE 3004
CMD ["node", "index.js"]
