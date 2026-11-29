# PostgreSQL Setup

This guide prepares the PostgreSQL database used by EventHub. The application uses PostgreSQL, the `pg` Node.js driver, and SQL migrations in `backend/src/db/migrations/`.

## Requirements

- PostgreSQL 15 or newer (the included Compose file uses PostgreSQL 15).
- A database role that can connect to the application database, create tables/indexes, and install the `pgcrypto` extension.
- Recommended database time zone: `Asia/Kolkata`. Event dates and times are stored separately as `DATE` and `TIME`; the event lifecycle compares them against PostgreSQL's local time.

## Install PostgreSQL

Install PostgreSQL using the official installer/package for your operating system. During installation, note the server host, port, and administrator account. The standard local port is `5432`.

You can instead run just PostgreSQL through the repository's Docker Compose service. From the repository root, after creating `backend/.env` with `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `DB_PORT`, run:

```bash
docker compose --env-file backend/.env up -d postgres
```

The service stores data in a named volume. Do not delete that volume unless you intend to erase the database.

## Create an application role and database

Connect to PostgreSQL as an administrator. The exact command can differ by platform; common examples are:

```bash
psql -U postgres -h localhost -p 5432
```

In the `psql` prompt, create a login role and set its password without putting the password in shell history:

```sql
CREATE ROLE erp_user WITH LOGIN;
\password erp_user
CREATE DATABASE event_registration OWNER erp_user;
```

Choose a strong unique password at the `\password` prompt. If you use different names or a non-default port, use the same values in `backend/.env`.

Set the database time zone (reconnect after changing the setting):

```sql
ALTER DATABASE event_registration SET timezone TO 'Asia/Kolkata';
```

Verify the connection using the application role:

```bash
psql -U erp_user -h localhost -p 5432 -d event_registration
```

Then check:

```sql
SELECT current_database(), current_user, current_setting('TimeZone');
```

The output should show `event_registration`, `erp_user`, and `Asia/Kolkata` (or the selected names and time zone if customized).

## Configure EventHub

Create `backend/.env` from the checked-in template.

**macOS/Linux**

```bash
cp backend/.env.example backend/.env
```

**Windows PowerShell**

```powershell
Copy-Item backend/.env.example backend/.env
notepad backend/.env
```

Set the database values to match the role and database:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=event_registration
DB_USER=erp_user
DB_PASSWORD=your-unique-local-password
```

Also set `PORT`, `FRONTEND_URL`, `JWT_SECRET`, and `JWT_EXPIRES_IN` as described in the template. `backend/.env` is ignored by Git; never commit it.

For Docker Compose, the backend uses the Compose service hostname `postgres` internally. The Compose file handles that value and reads the database name, role, password, JWT secret, and host-published database port from `backend/.env`.

## Initialize schema and apply migrations

The backend runs migrations automatically on startup:

```bash
cd backend
npm ci
npm run dev
```

The migration runner applies numbered SQL files in order and records them in `public.eventhub_migrations`. The initial migration creates the EventHub tables, indexes, triggers, and the required `pgcrypto` extension. Later migrations add event configuration and receptionist role support. No separate schema import is needed for a fresh database.

The configured role must own the database (as in the creation steps above) or have sufficient privileges to create the extension, migration tracking table, and schema objects. Existing databases are migrated on backend startup; back up important data before applying application upgrades.

## Database objects

The initial schema includes:

- `users` and `user_preferences`
- `events`, `registrations`, and `attendance`
- `notifications`, `subscriptions`, `activity_history`, and `feedback`
- supporting indexes, timestamp triggers, and the migration registry

Migration 004 expands the permitted user roles to include `receptionist`. Do not edit an already-applied migration; add a new numbered migration for future schema changes.

## Common database problems

| Problem | Check |
| --- | --- |
| Connection refused | PostgreSQL service is running and `DB_HOST`/`DB_PORT` are correct. |
| Password authentication failed | `DB_USER` and `DB_PASSWORD` match the PostgreSQL role. Re-enter the role password with `\\password erp_user` in `psql`. |
| Database does not exist | Create it and assign ownership to the configured role. |
| `pgcrypto` cannot be created | Check PostgreSQL package support and role/database privileges. |
| Application uses unexpected event times | Check `current_setting('TimeZone')`; use `Asia/Kolkata` for this application. |
| Existing Compose database is unchanged | The named `pgdata` volume preserves prior data. Updating env values does not rewrite the existing database role or password. |

If you need to change the password on a database that already exists, update the PostgreSQL role password and `backend/.env` to the same value. Avoid deleting or recreating the database to resolve authentication errors.
