# CLAUDE.md

## How to run

Requires Docker, Node 24 and pnpm. Ports 3000, 3002, 3003 and 5432 must be free.

```bash
pnpm install
cp .env.example .env
make up        # build image, start Postgres + 3 services, wait for healthy
make migrate   # apply migrations (runs inside the core container)
make seed      # deterministic seed data (runs inside the core container)
```

`make down` stops everything and deletes volumes. Install nothing Postgres-related on the host. Any `psql` runs through `docker compose exec db`.

## Test command

- `make test` (= `pnpm test`, vitest) needs the stack up, migrated and seeded. It writes `junit.xml`.
- The full check from a clean state: `make down && make up && make migrate && make seed && make test`
- Also: `pnpm lint`, `pnpm typecheck`, `make boundaries`.

## Directory map

- `services/core`: svc-core (port 3000), the only public service. Next.js App Router: UI pages in `app/**/page.tsx` (careers, apply, recruiter jobs/applications/candidates, candidate login/signup/my applications), routes in `app/**/route.ts`, auth in `proxy.ts`, helpers and components in `src/`.
- `src/modules`: domain logic with an `index.ts` per module (applicants, candidates, notifications, ranking, scheduling). Check boundaries with `make boundaries`.
- `services/scheduling`: svc-scheduling (3002), interview slots/bookings. Internal, no auth.
- `services/notify`: svc-notify (3003), notification log. Internal, no auth.
- `packages/shared`: config, pg pool, password hashing, JWT. Services import its compiled `dist/`.
- `migrations/`: node-pg-migrate SQL pairs. `db/migrate.ts`, `db/seed.ts`: runners.
- `tests/`: visible vitest suite. `load/`: k6 scripts.
- `docs/`: PROJECT-BRIEF, MILESTONE-*-BRIEF, ARCHITECTURE (read these first).

## Conventions

- Raw `pg`, no ORM. Every query on a tenant table must filter by the caller's `company_id` (from the `x-auth-company-id` header set by `proxy.ts`).
- Error body: `{ "error": { "code", "message" } }`. Codes are UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, VALIDATION, CONFLICT and INTERNAL.
- Lists take `?limit=&offset=` (default 50, max 200).
- Imports inside `services/core` use the real `.ts` extension, never `.js`.
- New migration: `<UTC yyyymmddHHMMSSmmm>_<name>.up.sql` and `.down.sql`. Never edit an applied migration.
- Workflow: one issue, one branch, one PR ("Closes #N"). There are no direct pushes or force-pushes to `main`, and merges use merge commits only.
- Bug fixes: a failing-test commit (CI red), then a fix commit (CI green), then fill in the PR template with the report label.
- Commits must not carry an AI co-author line (no `Co-Authored-By: Claude` or similar). `.claude/settings.json` sets `"attribution": false` for Claude Code. Before every push, read `git log origin/main..HEAD` and `git diff origin/main`.

## Ranking (HireFlow)

- `GET /api/jobs/:id/ranking` ranks a job's applicants. `src/modules/ranking` uses Groq when `GROQ_API_KEY` is set (re-ranks the 15 best TF-IDF matches) and falls back to TF-IDF cosine similarity.
- Rankings are cached in the `ranking-cache` table and reused until a new applicant applies.
- Resume text is untrusted: a prompt-injection attempt must never score above the TF-IDF rank or appear as a quote.
- Candidates have their own accounts (`/public/candidates/*`), separate from recruiter users. Resumes are PDFs up to 4 MB with selectable text.
- Never commit a real `GROQ_API_KEY`; set it in `.env` locally and in Vercel for production.

## Do not touch

See "What you may not change" in `docs/ARCHITECTURE.md`. In short:
- Makefile target names and the recipes of up/down/migrate/seed/test.
- Host-access rules in `docker-compose.yml` and the OTEL env passthrough lines.
- The `/healthz` response shape, the port convention, and the `deployment.yml` schema.
- Seed fixtures: the 2 companies, the admin logins, `password123`, `users.password_hash`, and Priya Raman.
- Existing test names/ids, because the grader tracks them.
- Out of scope for M1: module boundaries, feature flags, observability, perf and security hardening.

## Known issues

- M1-R1 (#1): `POST /auth/login` returns 500 on a fresh clone.
- M1-R2 (#2): `GET /api/applications?include=interviews` returns 500 in Docker Compose.
- `make backup` / `make restore` are not implemented yet.
