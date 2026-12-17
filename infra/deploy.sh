#!/bin/sh
# On the machine, as the deploy account (pnpm deploy:prod and the Release workflow run it): the stack with this image,
# started and checked from inside the server's container (no port of the machine needed). Usage: sh deploy.sh <image> [pull]
#   the compose files: infra/compose.sh (the proxy's network when infra/.env names PROXY_NETWORK, else the host port).
set -eu
cd "$(dirname "$0")"
test -f .env || { echo "Il manque infra/.env : pnpm deploy:prod --init"; exit 1; }
export SERVER_IMAGE="$1"
if [ "${2:-}" = pull ]; then sh compose.sh pull server; fi
if ! sh compose.sh up -d --wait --no-build --remove-orphans; then
  echo "✖ la pile n'a pas démarré (ou le serveur n'est pas en bonne santé)"; sh compose.sh logs --tail 40 server; exit 1
fi
for i in 1 2 3 4 5 6 7 8 9 10; do
  if sh compose.sh exec -T server wget -q -O /dev/null http://127.0.0.1:23100/api/health > /dev/null 2>&1; then
    echo "✓ serveur en bonne santé ($SERVER_IMAGE)"; break
  fi
  [ "$i" = 10 ] && { echo "✖ le serveur ne répond pas dans son conteneur (/api/health)"; sh compose.sh logs --tail 40 server; exit 1; }
  sleep 2
done
sh compose.sh exposure || echo "⚠ exposition inattendue (ci-dessus) : pnpm deploy:prod --check"
# the server's last 3 images kept (this one and the 2 other ones created last: the way back), the older ones removed —
# newest first by creation date (in UTC: the dates sort as text), never by name; an untagged image (<none>) has no name
# to remove by
TZ=UTC docker images --format '{{.CreatedAt}}|{{.Repository}}:{{.Tag}}' | LC_ALL=C sort -r | cut -d'|' -f2- \
  | grep -E 'slopesque-server:' | grep -v ':<none>$' | grep -vx "$SERVER_IMAGE" | tail -n +3 \
  | xargs -r docker rmi > /dev/null 2>&1 || true
