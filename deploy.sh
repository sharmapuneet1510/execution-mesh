#!/bin/bash
set -e

# ── Config ────────────────────────────────────────────────────────────────────
NETWORK="ai-infra_infra-net"
PG_CONTAINER="infra-postgres"
OLLAMA_CONTAINER="infra-ollama"
OLLAMA_PORT="11434"
OLLAMA_FALLBACK_MODEL="qwen2.5-coder:7b"
PG_USER="postgres"
DB_NAME="execplane"

# ── 1. External network ───────────────────────────────────────────────────────
echo "🔌 Checking external network '$NETWORK'..."
if ! docker network inspect "$NETWORK" &>/dev/null; then
  echo "❌  Network '$NETWORK' not found."
  echo "    Start the ai-infra stack first:  cd ../ai-infra && docker compose up -d"
  exit 1
fi
echo "   ✓ Network OK"

# ── 2. Postgres container ─────────────────────────────────────────────────────
echo "🐘 Checking Postgres container '$PG_CONTAINER'..."
if ! docker inspect --format '{{.State.Running}}' "$PG_CONTAINER" 2>/dev/null | grep -q true; then
  echo "❌  Container '$PG_CONTAINER' is not running."
  echo "    Start the ai-infra stack first:  cd ../ai-infra && docker compose up -d"
  exit 1
fi
echo "   ✓ Postgres running"

# ── 3. Ollama container + model ───────────────────────────────────────────────
echo "🤖 Checking Ollama container '$OLLAMA_CONTAINER'..."
if ! docker inspect --format '{{.State.Running}}' "$OLLAMA_CONTAINER" 2>/dev/null | grep -q true; then
  echo "⚠️  Ollama container '$OLLAMA_CONTAINER' is not running."
  echo "    AI intake features will be unavailable until Ollama is started."
  echo "    Start the ai-infra stack:  cd ../ai-infra && docker compose up -d"
else
  echo "   ✓ Ollama running"
  echo "🔍 Checking Ollama models..."
  MODEL_COUNT=$(docker exec "$OLLAMA_CONTAINER" \
    curl -sf "http://localhost:$OLLAMA_PORT/api/tags" 2>/dev/null \
    | python3 -c "import sys,json; d=json.load(sys.stdin); print(len(d.get('models',[])))" 2>/dev/null || echo "0")

  if [ "$MODEL_COUNT" = "0" ] || [ -z "$MODEL_COUNT" ]; then
    echo "   ⚠️  No models found. Pulling '$OLLAMA_FALLBACK_MODEL' in background (won't block deploy)..."
    docker exec -d "$OLLAMA_CONTAINER" ollama pull "$OLLAMA_FALLBACK_MODEL"
    echo "   ✓ Pull started — track with: docker exec $OLLAMA_CONTAINER ollama list"
  else
    echo "   ✓ $MODEL_COUNT model(s) available"
  fi
fi

# ── 4. Ensure database exists ─────────────────────────────────────────────────
echo "🗄️  Ensuring database '$DB_NAME' exists..."
DB_EXISTS=$(docker exec "$PG_CONTAINER" psql -U "$PG_USER" -tAc \
  "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" 2>/dev/null || echo "")
if [ "$DB_EXISTS" != "1" ]; then
  docker exec "$PG_CONTAINER" psql -U "$PG_USER" -c "CREATE DATABASE $DB_NAME;"
  echo "   ✓ Database '$DB_NAME' created"
else
  echo "   ✓ Database '$DB_NAME' already exists"
fi

# ── 5. Build & deploy ─────────────────────────────────────────────────────────
echo ""
echo "🔨 Rebuilding images (no cache)..."
docker compose build --no-cache

echo "🚀 Restarting containers..."
docker compose up -d

echo "⏳ Waiting for backend to be ready..."
for i in $(seq 1 20); do
  if curl -sf http://localhost:8000/health &>/dev/null; then
    echo "   ✓ Backend is up"
    break
  fi
  sleep 2
  if [ "$i" -eq 20 ]; then
    echo "⚠️  Backend didn't respond after 40s — check logs: docker compose logs app-backend"
  fi
done

echo ""
echo "📋 Status:"
docker compose ps

echo ""
echo "✅ Done — http://localhost:3000"
