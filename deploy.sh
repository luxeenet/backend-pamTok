#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# PamTok Backend - One-Command VPS Deployment Script (Ubuntu / Debian)
#
# Usage (fresh VPS):
#   curl -fsSL https://raw.githubusercontent.com/luxeenet/backend-pamTok/main/deploy.sh | bash
#
# Usage (inside cloned repo):
#   bash deploy.sh
#
# Optional environment overrides:
#   APP_DIR=/opt/pamtok-backend   BRANCH=main   SKIP_GIT_PULL=0
#   DOMAIN=realapi.pamtok.com     CERTBOT_EMAIL=admin@pamtok.com
# ==============================================================================

REPO_URL="${REPO_URL:-https://github.com/luxeenet/backend-pamTok.git}"
BRANCH="${BRANCH:-main}"
DEFAULT_APP_DIR="/opt/pamtok-backend"
SKIP_GIT_PULL="${SKIP_GIT_PULL:-0}"
DOMAIN="${DOMAIN:-realapi.pamtok.com}"
CERTBOT_EMAIL="${CERTBOT_EMAIL:-}"
PORT="${PORT:-5000}"

if [ "$(id -u)" -eq 0 ]; then
  SUDO=""
else
  if command -v sudo >/dev/null 2>&1; then
    SUDO="sudo"
  else
    echo "Error: Please run as root or install sudo." >&2
    exit 1
  fi
fi

log() {
  printf "\n\033[1;32m[DEPLOY]\033[0m %s\n" "$1"
}

warn() {
  printf "\n\033[1;33m[WARN]\033[0m %s\n" "$1"
}

# 1. System packages
if command -v apt-get >/dev/null 2>&1; then
  log "Installing system dependencies (git, curl, build-essential, ffmpeg, redis-server, nginx, certbot)..."
  $SUDO apt-get update -y
  $SUDO apt-get install -y curl git ca-certificates gnupg build-essential ffmpeg redis-server nginx certbot python3-certbot-nginx

  if command -v systemctl >/dev/null 2>&1; then
    $SUDO systemctl enable --now redis-server >/dev/null 2>&1 || true
    $SUDO systemctl enable --now nginx >/dev/null 2>&1 || true
  else
    $SUDO service redis-server start >/dev/null 2>&1 || true
    $SUDO service nginx start >/dev/null 2>&1 || true
  fi

  if command -v redis-cli >/dev/null 2>&1; then
    if redis-cli ping 2>/dev/null | grep -q "PONG"; then
      log "Redis is running (PONG)."
    else
      warn "Redis did not respond to ping; attempting restart..."
      $SUDO systemctl restart redis-server >/dev/null 2>&1 || $SUDO service redis-server restart >/dev/null 2>&1 || true
      redis-cli ping 2>/dev/null | grep -q "PONG" && log "Redis is running (PONG)." || warn "Redis still not responding on 127.0.0.1:6379."
    fi
  fi

  # MongoDB 8.0
  if ! command -v mongod >/dev/null 2>&1; then
    log "Installing MongoDB 8.0..."
    . /etc/os-release
    OS_ID="${ID:-ubuntu}"
    CODENAME="${VERSION_CODENAME:-jammy}"
    $SUDO mkdir -p /usr/share/keyrings
    curl -fsSL https://www.mongodb.org/static/pgp/server-8.0.asc | $SUDO gpg --yes --dearmor -o /usr/share/keyrings/mongodb-server-8.0.gpg
    if [ "$OS_ID" = "debian" ]; then
      echo "deb [ signed-by=/usr/share/keyrings/mongodb-server-8.0.gpg ] https://repo.mongodb.org/apt/debian ${CODENAME}/mongodb-org/8.0 main" | $SUDO tee /etc/apt/sources.list.d/mongodb-org-8.0.list >/dev/null
    else
      echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-8.0.gpg ] https://repo.mongodb.org/apt/ubuntu ${CODENAME}/mongodb-org/8.0 multiverse" | $SUDO tee /etc/apt/sources.list.d/mongodb-org-8.0.list >/dev/null
    fi
    $SUDO apt-get update -y
    $SUDO apt-get install -y mongodb-org || warn "MongoDB 8.0 package install failed for ${OS_ID}/${CODENAME}; install mongod manually if needed."
  else
    log "MongoDB $(mongod --version | head -n 1) already installed."
  fi

  if command -v mongod >/dev/null 2>&1; then
    if command -v systemctl >/dev/null 2>&1; then
      $SUDO systemctl enable --now mongod >/dev/null 2>&1 || true
    else
      $SUDO service mongod start >/dev/null 2>&1 || true
    fi

    if command -v mongosh >/dev/null 2>&1; then
      if mongosh --quiet --eval "db.runCommand({ ping: 1 }).ok" 2>/dev/null | grep -q "1"; then
        log "MongoDB is running (ping ok)."
      else
        warn "MongoDB did not respond to ping; attempting restart..."
        $SUDO systemctl restart mongod >/dev/null 2>&1 || $SUDO service mongod restart >/dev/null 2>&1 || true
        mongosh --quiet --eval "db.runCommand({ ping: 1 }).ok" 2>/dev/null | grep -q "1" && log "MongoDB is running (ping ok)." || warn "MongoDB still not responding on 127.0.0.1:27017."
      fi
    fi
  fi
else
  warn "apt-get not found. Ensure git, curl, build-essential, ffmpeg, redis, nginx, and certbot are installed."
fi

# 2. Node.js (v20 LTS)
NEED_NODE=0
if ! command -v node >/dev/null 2>&1; then
  NEED_NODE=1
else
  NODE_MAJOR="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
  if [ "$NODE_MAJOR" -lt 18 ]; then
    NEED_NODE=1
  fi
fi

if [ "$NEED_NODE" -eq 1 ]; then
  log "Installing Node.js 20.x..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | $SUDO -E bash -
  $SUDO apt-get install -y nodejs
else
  log "Node.js $(node -v) already installed."
fi

# 3. PM2
if ! command -v pm2 >/dev/null 2>&1; then
  log "Installing PM2 globally..."
  $SUDO npm install -g pm2
else
  log "PM2 $(pm2 -v) already installed."
fi

# 4. Locate or clone repository
if [ -f "ecosystem.config.js" ] && [ -f "package.json" ]; then
  APP_DIR="$(pwd)"
  log "Detected existing backend in $APP_DIR"
else
  APP_DIR="${APP_DIR:-$DEFAULT_APP_DIR}"
  if [ ! -d "$APP_DIR/.git" ]; then
    log "Cloning $REPO_URL (branch: $BRANCH) into $APP_DIR..."
    $SUDO mkdir -p "$(dirname "$APP_DIR")"
    $SUDO chown -R "$(id -u):$(id -g)" "$(dirname "$APP_DIR")"
    git clone --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
  fi
  cd "$APP_DIR"
fi

if [ "$SKIP_GIT_PULL" != "1" ] && [ -d ".git" ]; then
  log "Pulling latest changes from origin/$BRANCH..."
  git checkout -- package-lock.json >/dev/null 2>&1 || true
  git fetch origin "$BRANCH"
  git checkout "$BRANCH"
  git pull --ff-only origin "$BRANCH" || warn "Could not fast-forward; using current working tree."
fi

# 5. Required directories & .env check
log "Preparing runtime directories..."
mkdir -p storage public/storage tmp

if [ ! -f ".env" ]; then
  if [ -f ".env.example" ]; then
    cp .env.example .env
    warn ".env was missing and has been created from .env.example. Fill in your secrets and re-run deploy.sh."
    exit 1
  else
    warn ".env file not found in $APP_DIR. Create .env before starting in production."
    exit 1
  fi
fi

# Ensure REDIS_URL is configured in .env so PM2 cluster Socket.IO adapter & feed cache work
if ! grep -qE '^REDIS_URL=.+' .env; then
  log "Setting default REDIS_URL=redis://127.0.0.1:6379 in .env..."
  if grep -qE '^REDIS_URL=' .env; then
    sed -i 's|^REDIS_URL=.*|REDIS_URL=redis://127.0.0.1:6379|' .env
  else
    printf '\nREDIS_URL=redis://127.0.0.1:6379\n' >> .env
  fi
fi

# Ensure MongoDb_Connection_String is configured in .env
if ! grep -qE '^MongoDb_Connection_String=.+' .env; then
  log "Setting default MongoDb_Connection_String=mongodb://127.0.0.1:27017/pamtok in .env..."
  if grep -qE '^MongoDb_Connection_String=' .env; then
    sed -i 's|^MongoDb_Connection_String=.*|MongoDb_Connection_String=mongodb://127.0.0.1:27017/pamtok|' .env
  else
    printf '\nMongoDb_Connection_String=mongodb://127.0.0.1:27017/pamtok\n' >> .env
  fi
fi

# 6. Install Node dependencies & generate Prisma client (non-fatal when using MongoDB)
log "Installing Node.js dependencies..."
npm install --omit=dev --no-audit --no-fund

if [ -f "prisma/schema.prisma" ]; then
  log "Generating Prisma client..."
  npx prisma generate || warn "Prisma generate failed (non-fatal; continuing with MongoDB)."
fi

# 7. Start / reload with PM2
log "Starting/reloading PM2 processes from ecosystem.config.js..."
pm2 startOrReload ecosystem.config.js --update-env
pm2 save

if command -v systemctl >/dev/null 2>&1; then
  STARTUP_CMD="$(pm2 startup systemd -u "$(whoami)" --hp "$HOME" 2>/dev/null | grep -E 'sudo|pm2' | tail -n 1 || true)"
  if [ -n "$STARTUP_CMD" ]; then
    eval "$STARTUP_CMD" >/dev/null 2>&1 || true
  fi
fi

# 8. Configure Reverse Proxy & SSL (Dokploy Traefik if present, otherwise host Nginx + Certbot)
if [ -d "/etc/dokploy/traefik/dynamic" ]; then
  log "Detected Dokploy Traefik. Configuring dynamic route + Let's Encrypt SSL for $DOMAIN..."
  DOCKER_HOST_IP="$(ip -4 addr show docker0 2>/dev/null | awk '/inet /{print $2}' | cut -d/ -f1 | head -n 1 || true)"
  DOCKER_HOST_IP="${DOCKER_HOST_IP:-172.17.0.1}"

  $SUDO tee "/etc/dokploy/traefik/dynamic/pamtok-backend.yml" >/dev/null <<EOF
http:
  routers:
    pamtok-backend-http:
      rule: "Host(\`$DOMAIN\`)"
      entryPoints:
        - web
      middlewares:
        - pamtok-https-redirect
      service: pamtok-backend
    pamtok-backend:
      rule: "Host(\`$DOMAIN\`)"
      entryPoints:
        - websecure
      tls:
        certResolver: letsencrypt
      service: pamtok-backend
  middlewares:
    pamtok-https-redirect:
      redirectScheme:
        scheme: https
        permanent: true
  services:
    pamtok-backend:
      loadBalancer:
        servers:
          - url: "http://$DOCKER_HOST_IP:$PORT"
EOF

  if command -v ufw >/dev/null 2>&1 && $SUDO ufw status 2>/dev/null | grep -q "Status: active"; then
    $SUDO ufw allow from 172.16.0.0/12 to any port "$PORT" proto tcp >/dev/null 2>&1 || true
    $SUDO ufw allow from 10.0.0.0/8 to any port "$PORT" proto tcp >/dev/null 2>&1 || true
    $SUDO ufw allow 1935/tcp >/dev/null 2>&1 || true
    $SUDO ufw allow 8000/tcp >/dev/null 2>&1 || true
  fi

  log "Traefik route written to /etc/dokploy/traefik/dynamic/pamtok-backend.yml -> http://$DOCKER_HOST_IP:$PORT"
elif command -v nginx >/dev/null 2>&1; then
  log "Configuring Nginx reverse proxy for $DOMAIN -> 127.0.0.1:$PORT..."
  NGINX_CONF="/etc/nginx/sites-available/$DOMAIN"
  $SUDO tee "$NGINX_CONF" >/dev/null <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMAIN;

    client_max_body_size 500M;

    location / {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }
}
EOF

  $SUDO ln -sf "$NGINX_CONF" "/etc/nginx/sites-enabled/$DOMAIN"
  $SUDO rm -f /etc/nginx/sites-enabled/default
  $SUDO nginx -t
  if command -v systemctl >/dev/null 2>&1; then
    if $SUDO systemctl is-active --quiet nginx; then
      $SUDO systemctl reload nginx
    else
      $SUDO systemctl start nginx || {
        warn "Nginx failed to start (port 80 may be in use by another service such as apache2):"
        $SUDO ss -tulpn 2>/dev/null | grep -E ':(80|443)\s' || true
        exit 1
      }
    fi
  else
    $SUDO service nginx restart
  fi

  # Open firewall ports if UFW is active
  if command -v ufw >/dev/null 2>&1 && $SUDO ufw status 2>/dev/null | grep -q "Status: active"; then
    log "Configuring UFW firewall rules..."
    $SUDO ufw allow 'Nginx Full' >/dev/null 2>&1 || true
    $SUDO ufw allow 1935/tcp >/dev/null 2>&1 || true
    $SUDO ufw allow 8000/tcp >/dev/null 2>&1 || true
  fi

  # 9. Provision / renew Let's Encrypt SSL certificate
  if command -v certbot >/dev/null 2>&1; then
    log "Configuring SSL with Certbot for $DOMAIN..."
    if [ -n "$CERTBOT_EMAIL" ]; then
      CERTBOT_EMAIL_ARG="--email $CERTBOT_EMAIL"
    else
      CERTBOT_EMAIL_ARG="--register-unsafely-without-email"
    fi

    if $SUDO certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --redirect $CERTBOT_EMAIL_ARG; then
      log "SSL enabled for https://$DOMAIN"
    else
      warn "Certbot failed for $DOMAIN (make sure DNS A record points to this VPS). Re-run: sudo certbot --nginx -d $DOMAIN"
    fi
  fi
fi

log "Deployment complete!"
pm2 status
if command -v redis-cli >/dev/null 2>&1; then
  printf "Redis status: %s\n" "$(redis-cli ping 2>/dev/null || echo 'NOT RESPONDING')"
fi
if command -v mongosh >/dev/null 2>&1; then
  printf "MongoDB status: %s\n" "$(mongosh --quiet --eval 'db.runCommand({ ping: 1 }).ok' 2>/dev/null | grep -q '1' && echo 'OK' || echo 'NOT RESPONDING')"
fi
if [ -d "/etc/dokploy/traefik/dynamic" ]; then
  printf "\nAPI URL: https://%s\nTraefik config: /etc/dokploy/traefik/dynamic/pamtok-backend.yml\nUseful commands:\n  pm2 logs\n  pm2 restart all\n  pm2 monit\n  redis-cli ping\n  mongosh --eval 'db.runCommand({ ping: 1 })'\n" "$DOMAIN"
else
  printf "\nAPI URL: https://%s\nUseful commands:\n  pm2 logs\n  pm2 restart all\n  pm2 monit\n  redis-cli ping\n  mongosh --eval 'db.runCommand({ ping: 1 })'\n  sudo nginx -t && sudo systemctl reload nginx\n" "$DOMAIN"
fi
