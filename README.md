# EventHub

EventHub is an event-management web application with separate Organizer, Participant, and Receptionist workflows. This repository contains the React frontend, Express API, PostgreSQL schema migrations, and Docker Compose configuration.

## Features

- **Organizer:** create and manage events, review registrations, manage attendance, view dashboard metrics, and access event history.
- **Participant:** create an account, browse published events, register, and review registrations and history.
- **Receptionist:** view event listings and event details using read-only access.
- **Shared:** authentication, profile preferences, theme selection, and notifications.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 18, React Router 6, Vite 5 |
| Backend | Node.js, Express 4, node-cron |
| Database | PostgreSQL 15 or newer; `pg` Node driver |
| Authentication | JSON Web Tokens and bcryptjs |
| Containers | Docker and Docker Compose v2 (optional) |

The project uses separate frontend and backend npm packages and lockfiles. Install with `npm ci` so npm uses the committed lockfile versions. The lockfiles currently resolve the frontend to React 18.3.1, React Router 6.30.6, Vite 5.4.21, and `@vitejs/plugin-react` 4.7.0. The backend lockfile resolves Express 4.22.3, `pg` 8.23.1, `jsonwebtoken` 9.0.3, `bcryptjs` 2.4.3, `cors` 2.8.6, `dotenv` 16.6.1, `node-cron` 3.0.3, and `nodemon` 3.1.14.

## Prerequisites

- Node.js **18 or newer** and npm **9 or newer** (the lockfiles use lockfile version 3). The supplied Dockerfiles use Node 18.
- PostgreSQL **15 or newer**, either installed locally or run through Docker Compose.
- Git.
- Optional: Docker Engine/Desktop with Docker Compose v2 for the container workflow.

PostgreSQL should use the `Asia/Kolkata` time zone for event date/time comparisons. See [DATABASE_SETUP.md](DATABASE_SETUP.md).

## Repository layout

```text
frontend/                 React/Vite application
  .env.example            Notes on frontend environment configuration
  package.json            Frontend dependencies and scripts
  package-lock.json       Pinned frontend dependency tree
backend/                  Express API and database migrations
  .env.example            Backend configuration template
  package.json            Backend dependencies and scripts
  package-lock.json       Pinned backend dependency tree
  src/db/migrations/      Numbered SQL migrations, applied on API startup
docker-compose.yml        Optional PostgreSQL + API + nginx stack
DATABASE_SETUP.md         PostgreSQL installation and initialization
DEPLOYMENT.md             Local, container, and server deployment guidance
```

## Local development setup

### 1. Clone the repository

```bash
git clone <your-github-repository-url>
cd <repository-directory>
```

### 2. Create and configure PostgreSQL

Install/start PostgreSQL and create the database role and database. Follow the platform-specific instructions in [DATABASE_SETUP.md](DATABASE_SETUP.md).

The backend applies the numbered migrations automatically when it starts. You do not need to import the SQL files manually into a new database.

### 3. Configure the backend

Copy the template and edit the values for your local database:

**macOS/Linux**

```bash
cp backend/.env.example backend/.env
```

**Windows PowerShell**

```powershell
Copy-Item backend/.env.example backend/.env
notepad backend/.env
```

Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` to match PostgreSQL. Generate a unique `JWT_SECRET` (for example, `openssl rand -base64 48` where OpenSSL is available). Keep `PORT=3001` and `FRONTEND_URL=http://localhost:5173` for the default local setup. If using Compose and a secret contains `$`, quote it with single quotes in `backend/.env` so Compose treats it literally. Never commit `backend/.env`.

### 4. Install and start the backend

In terminal 1:

```bash
cd backend
npm ci
npm run dev
```

For a non-watch local start, use `npm start`. On startup the backend connects to PostgreSQL, applies any unapplied migrations, starts the status-refresh job, and listens on port 3001.

### 5. Install and start the frontend

In terminal 2:

```bash
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173**. Use `localhost` for the default setup because `FRONTEND_URL` is an exact CORS origin. The frontend uses relative `/api` requests; Vite proxies them to `http://127.0.0.1:3001`. There are currently no frontend environment variables to set. `frontend/.env.example` documents this.

To verify the API is available, open **http://localhost:3001/api/health**; it should return JSON with `status: "ok"`.

## Accounts

- The public Create Account flow creates Participant accounts.
- The initial schema migration inserts a starter Organizer account. Its password is intentionally not documented here; replace any starter credential before using the app outside local development.
- Receptionist accounts are provisioned by an administrator; the public registration form does not grant that role.
- Do not run `seed_users.js`, `seed_demo.js`, or other seed scripts against a database containing real user data. Seed scripts can add or modify accounts and sample records. The normal application startup does not run these scripts.

## Available npm scripts

| Package | Command | Purpose |
| --- | --- | --- |
| `frontend` | `npm run dev` | Start Vite development server on port 5173 |
| `frontend` | `npm run build` | Build production assets into `frontend/dist` |
| `frontend` | `npm run preview` | Preview a built frontend locally |
| `backend` | `npm run dev` | Start the API with nodemon |
| `backend` | `npm start` | Start the API with Node.js |

There is no `npm test` script currently defined in either package.

## Docker Compose quick start

After Docker is installed and running, create `backend/.env` from the template and set a strong database password and JWT secret. Then, from the repository root:

```bash
docker compose --env-file backend/.env up --build -d
```

Open **http://localhost:5173**. The Compose stack contains PostgreSQL 15, the backend API, and nginx serving the built frontend and proxying `/api` to the backend. PostgreSQL data is stored in the named `pgdata` volume. Commands to inspect logs and stop the stack are in [DEPLOYMENT.md](DEPLOYMENT.md).

## Troubleshooting

- **Database connection refused:** confirm PostgreSQL is running, check `DB_HOST`/`DB_PORT`, and confirm the database and role exist. In Compose, the backend connects to the service name `postgres` internally.
- **Password authentication failed:** make `DB_USER` and `DB_PASSWORD` match the PostgreSQL role; recreate neither the database nor its data just to change credentials.
- **Frontend API requests fail or show a 502:** start the backend on port 3001, verify `/api/health`, and use `http://localhost:5173` for the default CORS origin.
- **CORS error:** set `FRONTEND_URL` to the exact browser origin, including protocol and port, then restart the backend.
- **Port already in use:** stop the process using 5173 or 3001 before starting the local services. The Vite proxy and default backend port are configured for 5173 and 3001.
- **Migration/extension error:** ensure the configured database role owns the database or has permission to create the required `pgcrypto` extension and schema objects. See [DATABASE_SETUP.md](DATABASE_SETUP.md).
- **Login token errors after changing `JWT_SECRET`:** sign in again; tokens created with the previous secret are no longer valid.
- **Compose appears to retain old database contents:** the named `pgdata` volume persists across container restarts. `docker compose down -v` deletes that database volume and all data in it; only use it when you intentionally want a clean database.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for container and manual deployment instructions, required environment variables, reverse-proxy configuration, persistence, and production security considerations.

## Security notes

- Never commit `.env` files or production credentials. Use unique database passwords and JWT secrets per environment.
- Serve production traffic over HTTPS and restrict database network access to the backend.
- The current PostgreSQL pool does not configure TLS options. If a managed database requires SSL, the backend connection configuration must be extended before deploying there; do not expose a plaintext PostgreSQL connection over a public network.
- Configure a production email/OTP delivery service before relying on password recovery outside local development; this repository currently does not configure an SMTP provider.
- The default Organizer insert is for initial development/bootstrap. Replace its credential and review seeded accounts before production use.
