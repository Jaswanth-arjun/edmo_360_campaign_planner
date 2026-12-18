#!/usr/bin/env bash
set -euo pipefail

# First-time setup for EDMO 360 Campaign Planner on Ubuntu 24.04 LTS (EC2).
# Run as root (sudo bash deploy/ec2/setup-ec2.sh YOUR_DOMAIN).

DOMAIN="${1:-}"
APP_DIR="/opt/edmo360"
DATA_DIR="/var/lib/edmo"
BACKUP_DIR="/var/backups/edmo"
ENV_DIR="/etc/edmo360"

if [ -z "${DOMAIN}" ]; then
  echo "Usage: sudo bash deploy/ec2/setup-ec2.sh <your-domain-or-duckdns-hostname>"
  exit 1
fi

echo "[1/8] Installing system packages (Node.js 22, Nginx, Certbot, SQLite)..."
apt-get update -y
apt-get install -y curl ca-certificates gnupg nginx certbot python3-certbot-nginx sqlite3

if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

echo "[2/8] Ensuring 2 GB swap file on EBS (prevents OOM during builds on 1 GB instances)..."
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "[3/8] Creating dedicated edmo service user and persistent EBS directories..."
if ! id -u edmo >/dev/null 2>&1; then
  useradd --system --no-create-home --shell /usr/sbin/nologin edmo
fi

mkdir -p "${DATA_DIR}" "${BACKUP_DIR}" "${ENV_DIR}"
chown -R edmo:edmo "${DATA_DIR}"
chmod 750 "${DATA_DIR}"
chmod 700 "${BACKUP_DIR}"

echo "[4/8] Configuring production environment file..."
if [ ! -f "${ENV_DIR}/server.env" ]; then
  cp "${APP_DIR}/deploy/ec2/server.env.example" "${ENV_DIR}/server.env"
  sed -i "s|https://YOUR_DOMAIN|https://${DOMAIN}|g" "${ENV_DIR}/server.env"
fi
chown root:edmo "${ENV_DIR}/server.env"
chmod 640 "${ENV_DIR}/server.env"

echo "[5/8] Installing dependencies, generating Prisma client, and building app..."
chown -R edmo:edmo "${APP_DIR}"
sudo -u edmo env HOME=/tmp npm_config_cache=/tmp/.npm bash -c "cd ${APP_DIR} && npm ci --include=dev && npm run prisma:generate -w server && npm run build"

echo "[6/8] Running initial Prisma migration and one-time demo seed..."
sudo -u edmo env HOME=/tmp npm_config_cache=/tmp/.npm bash -c "set -a && source ${ENV_DIR}/server.env && set +a && cd ${APP_DIR} && npm run db:deploy -w server"
if [ ! -f "${DATA_DIR}/.seeded" ]; then
  sudo -u edmo env HOME=/tmp npm_config_cache=/tmp/.npm bash -c "set -a && source ${ENV_DIR}/server.env && set +a && cd ${APP_DIR} && npm run db:seed -w server"
  sudo -u edmo touch "${DATA_DIR}/.seeded"
fi
chmod 640 "${DATA_DIR}/edmo.db"

echo "[7/8] Installing systemd service and daily SQLite backup cron..."
cp "${APP_DIR}/deploy/ec2/edmo360.service" /etc/systemd/system/edmo360.service
systemctl daemon-reload
systemctl enable edmo360
systemctl restart edmo360

install -m 750 "${APP_DIR}/deploy/ec2/backup-db.sh" /usr/local/bin/edmo360-backup-db
cat <<'CRON' > /etc/cron.d/edmo360-backup
0 3 * * * root /usr/local/bin/edmo360-backup-db >> /var/log/edmo360-backup.log 2>&1
CRON
chmod 644 /etc/cron.d/edmo360-backup

echo "[8/8] Configuring Nginx reverse proxy for ${DOMAIN}..."
sed "s|YOUR_DOMAIN|${DOMAIN}|g" "${APP_DIR}/deploy/ec2/nginx.conf" > /etc/nginx/sites-available/edmo360
ln -sf /etc/nginx/sites-available/edmo360 /etc/nginx/sites-enabled/edmo360
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

echo ""
echo "Setup complete! Next step: enable HTTPS with Let's Encrypt:"
echo "  sudo certbot --nginx -d ${DOMAIN}"

