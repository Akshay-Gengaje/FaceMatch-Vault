#!/usr/bin/env bash
# ╔══════════════════════════════════════════════════════════╗
# ║         FaceVault  —  Start Script                      ║
# ║  Launches backend (port 8000) + frontend (port 3000)    ║
# ║  Ctrl+C stops both cleanly                              ║
# ╚══════════════════════════════════════════════════════════╝

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

C='\033[0;36m'; G='\033[0;32m'; Y='\033[0;33m'
R='\033[0;31m'; D='\033[2m';    N='\033[0m'

BACKEND_LOG="$ROOT/data/backend.log"
FRONTEND_LOG="$ROOT/data/frontend.log"
BACKEND_PID_FILE="$ROOT/data/.backend.pid"
FRONTEND_PID_FILE="$ROOT/data/.frontend.pid"

mkdir -p data

# ── Cleanup on exit ───────────────────────────────────────────────────────────
cleanup() {
    echo -e "\n${Y}Stopping FaceVault ...${N}"
    if [[ -f "$BACKEND_PID_FILE" ]]; then
        kill "$(cat $BACKEND_PID_FILE)" 2>/dev/null || true
        rm -f "$BACKEND_PID_FILE"
    fi
    if [[ -f "$FRONTEND_PID_FILE" ]]; then
        kill "$(cat $FRONTEND_PID_FILE)" 2>/dev/null || true
        rm -f "$FRONTEND_PID_FILE"
    fi
    # Kill any lingering processes on these ports
    fuser -k 8000/tcp 2>/dev/null || true
    fuser -k 3000/tcp 2>/dev/null || true
    echo -e "${G}Stopped.${N}"
    exit 0
}
trap cleanup INT TERM EXIT

# ── Kill any existing processes on our ports ──────────────────────────────────
echo -e "${D}Checking ports ...${N}"
fuser -k 8000/tcp 2>/dev/null || true
fuser -k 3000/tcp 2>/dev/null || true
sleep 1

# ── Verify embeddings exist ───────────────────────────────────────────────────
if [[ ! -f "data/embeddings.json" ]] || [[ "$(cat data/embeddings.json)" == "[]" ]]; then
    echo -e "${Y}╔══════════════════════════════════════════════════════════╗${N}"
    echo -e "${Y}║  ⚠  WARNING: embeddings.json is empty                   ║${N}"
    echo -e "${Y}║  Add images to images/ and run:                         ║${N}"
    echo -e "${Y}║  python3 backend/scripts/process_images.py              ║${N}"
    echo -e "${Y}╚══════════════════════════════════════════════════════════╝${N}"
    echo ""
    read -t 5 -p "Continue anyway? [Y/n] " ans || ans="y"
    [[ "$ans" =~ ^[Nn]$ ]] && exit 0
fi

# ── Banner ────────────────────────────────────────────────────────────────────
echo -e "${C}"
echo "  ╔══════════════════════════════════╗"
echo "  ║   ⬡  FaceVault  Starting...     ║"
echo "  ╚══════════════════════════════════╝"
echo -e "${N}"

# ── Start backend ─────────────────────────────────────────────────────────────
echo -e "${C}[1/2]${N} Starting FastAPI backend (port 8000) ..."
export TF_CPP_MIN_LOG_LEVEL=3
export TF_ENABLE_ONEDNN_OPTS=0

python3 -m uvicorn backend.main:app \
    --host 0.0.0.0 \
    --port 8000 \
    --reload \
    --log-level warning \
    > "$BACKEND_LOG" 2>&1 &

BACKEND_PID=$!
echo $BACKEND_PID > "$BACKEND_PID_FILE"
echo -e "  ${D}Backend PID: $BACKEND_PID — logs: data/backend.log${N}"

# Wait for backend to be ready
echo -ne "  Waiting for backend"
for i in {1..30}; do
    if curl -sf http://localhost:8000/health > /dev/null 2>&1; then
        echo -e " ${G}✓${N}"
        break
    fi
    echo -n "."
    sleep 1
    if [[ $i -eq 30 ]]; then
        echo -e " ${R}✗${N}"
        echo -e "${R}Backend failed to start. Check: cat data/backend.log${N}"
        cat "$BACKEND_LOG" | tail -20
        exit 1
    fi
done

# Show backend health
HEALTH=$(curl -sf http://localhost:8000/health 2>/dev/null || echo '{}')
EMBEDDINGS=$(echo $HEALTH | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('embeddings_loaded',0))" 2>/dev/null || echo "?")
PERSONS=$(echo $HEALTH | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('persons_known',0))" 2>/dev/null || echo "?")
echo -e "  ${G}Backend ready${N} — ${EMBEDDINGS} embeddings, ${PERSONS} persons"

# ── Start frontend ────────────────────────────────────────────────────────────
echo -e "${C}[2/2]${N} Starting Next.js frontend (port 3000) ..."

cd "$ROOT/frontend"
npm run dev -- --port 3000 \
    > "$ROOT/$FRONTEND_LOG" 2>&1 &

FRONTEND_PID=$!
echo $FRONTEND_PID > "$ROOT/$FRONTEND_PID_FILE"
echo -e "  ${D}Frontend PID: $FRONTEND_PID — logs: data/frontend.log${N}"
cd "$ROOT"

# Wait for frontend
echo -ne "  Waiting for frontend"
for i in {1..60}; do
    if curl -sf http://localhost:3000 > /dev/null 2>&1; then
        echo -e " ${G}✓${N}"
        break
    fi
    echo -n "."
    sleep 2
    if [[ $i -eq 60 ]]; then
        echo -e " ${R}✗${N}"
        echo -e "${R}Frontend failed to start. Check: cat data/frontend.log${N}"
        exit 1
    fi
done

# ── Ready ─────────────────────────────────────────────────────────────────────
echo ""
echo -e "${G}╔══════════════════════════════════════════════════════════╗${N}"
echo -e "${G}║              ✅  FACEVAULT IS RUNNING                    ║${N}"
echo -e "${G}╠══════════════════════════════════════════════════════════╣${N}"
echo -e "${G}║${N}  App        →  ${C}http://localhost:3000${N}"
echo -e "${G}║${N}  API        →  ${C}http://localhost:8000${N}"
echo -e "${G}║${N}  API docs   →  ${C}http://localhost:8000/docs${N}"
echo -e "${G}║${N}  Persons    →  ${C}${PERSONS} known identities${N}"
echo -e "${G}╠══════════════════════════════════════════════════════════╣${N}"
echo -e "${G}║${N}  ${D}Ctrl+C to stop both servers${N}"
echo -e "${G}╚══════════════════════════════════════════════════════════╝${N}"
echo ""

# ── Keep alive ────────────────────────────────────────────────────────────────
wait $BACKEND_PID $FRONTEND_PID
