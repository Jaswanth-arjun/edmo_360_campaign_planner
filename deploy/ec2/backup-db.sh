#!/usr/bin/env bash
set -euo pipefail

# Safe online SQLite backup using sqlite3's .backup command.
# Keeps the last 14 daily backups in /var/backups/edmo.

DB_PATH="/var/lib/edmo/edmo.db"
BACKUP_DIR="/var/backups/edmo"
TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/edmo-${TIMESTAMP}.db"

if [ ! -f "${DB_PATH}" ]; then
  echo "[backup] Database not found at ${DB_PATH}; skipping."
  exit 0
fi

mkdir -p "${BACKUP_DIR}"
sqlite3 "${DB_PATH}" ".backup '${BACKUP_FILE}'"
chmod 600 "${BACKUP_FILE}"

# Prune backups older than 14 days
find "${BACKUP_DIR}" -name "edmo-*.db" -type f -mtime +14 -delete
echo "[backup] Created ${BACKUP_FILE}"

