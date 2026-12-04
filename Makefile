.PHONY: up down migrate seed test boundaries backup restore

up:
	docker compose up -d --build --wait --wait-timeout 120

down:
	docker compose down -v

# The runner (db/migrate.ts) reads MIGRATION_DATABASE_URL, falling back to
# DATABASE_URL when unset.
migrate:
	docker compose exec -T core pnpm run migrate

seed:
	docker compose exec -T core pnpm run seed

test:
	pnpm test

boundaries:
	pnpm exec depcruise --config .dependency-cruiser.js src

backup:
	@mkdir -p backups
	docker compose exec -T db pg_dump -U postgres --clean --if-exists ats > backups/$$(date -u +"%Y-%m-%dT%H:%M:%SZ").sql

restore:
	@if [ -z "$(FILE)" ]; then echo "Usage: make restore FILE=<path_to_dump>" >&2; exit 1; fi
	@file="$(FILE)"; \
	if [ ! -f "$$file" ] && [ -f "backups/$$file" ]; then file="backups/$$file"; fi; \
	if [ ! -f "$$file" ]; then echo "File not found: $$file" >&2; exit 1; fi; \
	docker compose exec -T db psql -U postgres -d ats -v ON_ERROR_STOP=1 --single-transaction < "$$file"
