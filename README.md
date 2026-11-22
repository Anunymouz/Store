# Needam

Ghanaian marketplace (Next.js App Router, Prisma 6, Postgres 16).

## Setup

```bash
pnpm install
cp .env.example .env        # then adjust if needed
scripts/dev-db.sh           # starts Postgres, creates store_dev, store_test, store_e2e
pnpm db:migrate             # prisma migrate deploy against store_dev (applies existing migrations only)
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
- Apply migrations with `pnpm db:migrate` (`prisma migrate deploy`); it never resets or drops anything.
- Create a new migration with `pnpm exec prisma migrate dev --create-only --name <x>` against `store_dev` only,
  then review the SQL before applying it: delete any spurious `ALTER COLUMN "searchVector" DROP DEFAULT`
  line (known drift on the generated search column) and anything that drops the partial unique indexes
  (SellerCoverage, Conversation). Then run `pnpm db:migrate` and `pnpm exec prisma generate`.
