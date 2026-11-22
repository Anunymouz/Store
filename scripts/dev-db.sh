#!/usr/bin/env bash
# Starts local Postgres 16 and idempotently creates the role and databases.
set -euo pipefail

if command -v pg_ctlcluster >/dev/null 2>&1; then
  pg_lsclusters | grep -q ' online ' || pg_ctlcluster 16 main start
  for _ in $(seq 1 20); do
    su postgres -c "pg_isready -q" 2>/dev/null && break
    sleep 1
  done
  psql_admin() { su postgres -c "psql -v ON_ERROR_STOP=1 -tAc \"$1\""; }
else
  docker inspect needam-pg >/dev/null 2>&1 || docker run -d --name needam-pg -p 5432:5432 \
    -e POSTGRES_PASSWORD=postgres postgres:16
  docker start needam-pg >/dev/null
  sleep 3
  psql_admin() { docker exec needam-pg psql -U postgres -v ON_ERROR_STOP=1 -tAc "$1"; }
fi

if [ "$(psql_admin "SELECT 1 FROM pg_roles WHERE rolname='needam'")" != "1" ]; then
  psql_admin "CREATE ROLE needam LOGIN SUPERUSER PASSWORD 'needam'"
fi
for db in store_dev store_test store_e2e; do
  if [ "$(psql_admin "SELECT 1 FROM pg_database WHERE datname='$db'")" != "1" ]; then
    psql_admin "CREATE DATABASE $db OWNER needam"
  fi
done
echo "Databases ready: store_dev store_test store_e2e"
