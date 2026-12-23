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
# ==============================================================================

REPO_URL="${REPO_URL:-https://github.com/luxeenet/backend-pamTok.git}"
BRANCH="${BRANCH:-main}"
DEFAULT_APP_DIR="/opt/pamtok-backend"
SKIP_GIT_PULL="${SKIP_GIT_PULL:-0}"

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
  log "Installing system dependencies (git, curl, build-essential, ffmpeg, redis-server)..."
  $SUDO apt-get update -y
  $SUDO apt-get install -y curl git ca-certificates gnupg build-essential ffmpeg redis-server

  if command -v systemctl >/dev/null 2>&1; then
    $SUDO systemctl enable redis-server >/dev/null 2>&1 || true
    $SUDO systemctl start redis-server >/dev/null 2>&1 || true
  fi
else
  warn "apt-get not found. Ensure git, curl, build-essential, ffmpeg, and redis are installed."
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

# 6. Install Node dependencies & generate Prisma client
log "Installing Node.js dependencies..."
npm ci --omit=dev || npm install --omit=dev

if [ -f "prisma/schema.prisma" ]; then
  log "Generating Prisma client..."
  npx prisma generate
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

log "Deployment complete!"
pm2 status
printf "\nUseful commands:\n  pm2 logs\n  pm2 restart all\n  pm2 monit\n"
