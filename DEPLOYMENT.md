# EventHub Deployment Guide

This guide covers the repository's Docker Compose deployment and a manual Node.js/PostgreSQL deployment. EventHub's frontend makes relative `/api` requests, so production hosting must route `/api/*` to the backend and serve frontend routes with SPA fallback.

## Before deployment

1. Use a supported Node.js runtime version 18 or newer if deploying the services manually. The current Dockerfiles use Node 18.
2. Create a PostgreSQL 15+ database and application role, preferably on a private network. See [DATABASE_SETUP.md](DATABASE_SETUP.md).
3. Set a unique database password and a cryptographically random `JWT_SECRET` for this environment. Never reuse development secrets.
4. Set `FRONTEND_URL` to the exact public frontend origin, including `https://` and any non-default port.
5. Use HTTPS for public access. Restrict the PostgreSQL port to the backend host/network.
6. Ensure the deployment database connection can use the configured PostgreSQL authentication/encryption policy. The current `pg` Pool has no SSL option; a database that requires TLS cannot be used until that connection configuration is extended.

## Option A: Docker Compose

Requirements: Docker Engine/Desktop and Docker Compose v2.

1. Create `backend/.env` from `backend/.env.example` and fill in a unique `DB_PASSWORD` and `JWT_SECRET`. Quote any value containing `$` with single quotes for Compose interpolation. Do not commit the resulting file.
2. From the repository root, build and start the services:

   ```bash
   docker compose --env-file backend/.env up --build -d
   ```

3. Check service status and logs:

   ```bash
   docker compose ps
   docker compose logs -f backend
   ```

4. Open `http://localhost:5173` and verify the API at `http://localhost:3001/api/health`.

Compose starts PostgreSQL 15, waits for its health check, starts the API, and builds the frontend into nginx. Nginx serves the SPA and proxies `/api/` to the backend container. Backend startup applies pending migrations.

The named `pgdata` volume persists database content. Stop containers while retaining data with:

```bash
docker compose down
```

Do not use `docker compose down -v` unless you explicitly intend to remove the PostgreSQL volume and all of its data. A container restart does not apply changed PostgreSQL role passwords to an already-initialized data volume; update the role inside PostgreSQL and the environment value together.

For a public deployment, put HTTPS termination and domain routing in a trusted reverse proxy/load balancer in front of nginx. Set `FRONTEND_URL` to the public origin. Do not expose the database port publicly. The Compose file is a single-host baseline, not a high-availability production architecture.

## Option B: Deploy frontend and backend separately

### PostgreSQL

Provision PostgreSQL 15+ on a private network, create a dedicated role/database, set its time zone to `Asia/Kolkata`, and allow network access only from the backend. Keep backups and test restores. The backend currently expects a direct PostgreSQL connection without TLS options; use a private network that meets your security policy or extend the pool configuration before using an SSL-required database service.

### Backend API

1. Copy `backend/.env.example` to the backend host as `.env` (or provide the same variables through the host's secret manager).
2. Configure:

   - `PORT` — HTTP listener port; default `3001`.
   - `FRONTEND_URL` — exact browser origin allowed by CORS.
   - `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` — PostgreSQL connection details.
   - `JWT_SECRET` — unique random secret; changing it invalidates existing login tokens.
   - `JWT_EXPIRES_IN` — token lifetime; default `7d`.

3. Install locked production dependencies and start the API:

   ```bash
   cd backend
   npm ci --omit=dev
   npm start
   ```

   `npm start` runs `node src/server.js`. On startup, the server applies unapplied migrations before listening. Run it under a process manager/container orchestrator that restarts it after failure, and forward requests to it through HTTPS reverse proxying.

### Frontend

1. Install dependencies and build the static frontend:

   ```bash
   cd frontend
   npm ci
   npm run build
   ```

2. Publish the contents of `frontend/dist` to a static host or nginx. Configure the host to:

   - serve `index.html` for frontend routes that do not match a static file;
   - proxy `/api/*` to the backend API, preserving the `/api/` path;
   - use HTTPS and the same public origin as the browser app whenever possible.

The frontend does not currently consume build-time environment variables or an API base URL. Its API calls are relative `/api` paths, so a reverse proxy is required when hosting frontend and API separately. `frontend/.env.example` records that no frontend variables are currently needed.

## First start and updates

- New database: start the backend; its migration runner creates the schema and records migration checksums in `public.eventhub_migrations`.
- Existing database: back it up, deploy the backend, and let startup apply pending migrations. Do not modify migration files already recorded as applied.
- Frontend-only release: rebuild `frontend/dist` and publish the new static files.
- Backend release: run `npm ci` (or `npm ci --omit=dev` for production), then restart the managed API process.

## Production checklist

- [ ] `backend/.env` and other secret files are not committed.
- [ ] `JWT_SECRET` and PostgreSQL password are unique, random, and managed as secrets.
- [ ] Initial/bootstrap Organizer credentials are replaced before production use.
- [ ] PostgreSQL is private, backed up, and restricted to the backend.
- [ ] HTTPS is enabled for browser/API traffic.
- [ ] CORS `FRONTEND_URL` matches the browser origin exactly.
- [ ] Reverse proxy supports SPA history fallback and forwards `/api/` to the API.
- [ ] Database TLS requirements are compatible with the current Node PostgreSQL Pool configuration.
- [ ] Password recovery delivery is configured appropriately; this repository does not configure an SMTP provider.
- [ ] Logs and health endpoint are monitored; `GET /api/health` is available for service checks.
