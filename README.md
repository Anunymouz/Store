# Needam

Ghanaian marketplace (Next.js App Router, Prisma 6, Postgres 16).

## Setup

```bash
pnpm install
cp .env.example .env        # then adjust if needed
scripts/dev-db.sh           # starts Postgres, creates store_dev, store_test, store_e2e
pnpm db:migrate             # prisma migrate dev against store_dev
pnpm db:seed
pnpm dev
```

## Tests

- `pnpm test` runs Vitest. Its global setup runs `prisma migrate deploy` and `prisma db seed`
  against `TEST_DATABASE_URL` (non-destructive; never `migrate reset`). Test isolation comes from
  `resetDb()` in `tests/helpers/db.ts`, which truncates all app tables except the reference
  tables listed in `REFERENCE_TABLES`. Files run sequentially because they share one DB.
- `pnpm test:e2e` runs Playwright against its own `store_e2e` database (`E2E_DATABASE_URL`)
  with `OTP_TEST_MODE=1`. Set `PW_CHROMIUM_PATH` to use a pre-installed Chromium.
- Create migrations with `prisma migrate dev` against `store_dev` only.
