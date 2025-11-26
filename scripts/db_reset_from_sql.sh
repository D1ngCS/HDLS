#!/usr/bin/env bash
set -euo pipefail

# Reset MySQL database from hospital_drug_library_database.sql using .env

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$ROOT_DIR/.env"
SQL_FILE="$ROOT_DIR/hospital_drug_library_database.sql"
SEED_FILE="$ROOT_DIR/hospital_drug_library_seed.sql"

echo "\n=== HDLS DB reset from SQL ==="

read_env() {
  local key="$1"
  if [ -f "$ENV_FILE" ]; then
    val=$(grep -E "^${key}=" "$ENV_FILE" | head -1 | cut -d'=' -f2- | sed 's/^"//;s/"$//') || true
    echo "$val"
  else
    echo ""
  fi
}

DB_NAME="$(read_env DB_NAME)"; DB_NAME="${DB_NAME:-hospital_drug_library}"
DB_USER="$(read_env DB_USER)"; DB_USER="${DB_USER:-hdls}"
DB_PASSWORD="$(read_env DB_PASSWORD)"; DB_PASSWORD="${DB_PASSWORD:-}"
DB_HOST="$(read_env DB_HOST)"; DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="$(read_env DB_PORT)"; DB_PORT="${DB_PORT:-3306}"

echo "Using DB connection: user=$DB_USER host=$DB_HOST port=$DB_PORT name=$DB_NAME"
if [ ! -f "$SQL_FILE" ]; then
  echo "[ERROR] SQL file not found: $SQL_FILE" >&2
  exit 1
fi
if [ ! -f "$SEED_FILE" ]; then
  echo "[ERROR] Seed SQL file not found: $SEED_FILE" >&2
  exit 1
fi

if [ -n "$DB_PASSWORD" ]; then
  export MYSQL_PWD="$DB_PASSWORD"
fi

echo "Dropping database if exists: $DB_NAME"
mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -e "DROP DATABASE IF EXISTS \`$DB_NAME\`;" || {
  echo "[ERROR] Failed to drop database. Check credentials/permissions." >&2
  exit 1
}

echo "Importing SQL file: $SQL_FILE"
mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" < "$SQL_FILE" || {
  echo "[ERROR] Failed to import SQL." >&2
  exit 1
}

echo "Importing seed data: $SEED_FILE"
mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" < "$SEED_FILE" || {
  echo "[ERROR] Failed to import seed SQL." >&2
  exit 1
}

echo "Done. Database '$DB_NAME' has been recreated from SQL."

