#!/usr/bin/env bash
set -euo pipefail

# Safe update script for EDMO 360 Campaign Planner on EC2.
# Pulls latest code, rebuilds, runs pending migrations, and restarts systemd.
# Does NOT re-seed or reset the database.

APP_DIR="/opt/edmo360"
ENV_FILE="/etc/edmo360/server.env"

echo "[1/4] Taking a pre-deploy SQLite backup..."
if [ -x /usr/local/bin/edmo360-backup-db ]; then
  /usr/local/bin/edmo360-backup-db
fi

echo "[2/4] Pulling latest code and rebuilding..."
sudo -u edmo env HOME=/tmp npm_config_cache=/tmp/.npm bash -c "cd ${APP_DIR} && git pull --ff-only && npm ci --include=dev && npm run prisma:generate -w server && npm run build"

echo "[3/4] Applying any pending Prisma migrations..."
sudo -u edmo env HOME=/tmp npm_config_cache=/tmp/.npm bash -c "set -a && source ${ENV_FILE} && set +a && cd ${APP_DIR} && npm run db:deploy -w server"

echo "[4/4] Restarting edmo360 service..."
systemctl restart edmo360
systemctl status edmo360 --no-pager -l

