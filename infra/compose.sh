#!/bin/sh
# On the machine, as the deploy account: docker compose on Slopesque's stack with the files infra/.env asks for, and
# what the stack exposes. Run from anywhere (it works in its own folder, next to infra/.env).
#   sh compose.sh <docker compose arguments…>   docker-compose.prod.yml, plus docker-compose.proxy.yml when infra/.env
#                                               names the proxy's network (PROXY_NETWORK: the server reachable there
#                                               only, no port on the host), else docker-compose.port.yml (the port on
#                                               PUBLIC_BIND:PUBLIC_PORT)
#   sh compose.sh exposure                      each running container of the stack, its published ports and networks;
#                                               fails when a data service publishes a port, or the server can't be
#                                               reached the way infra/.env says
set -eu
cd "$(dirname "$0")"
test -f .env || { echo "Il manque infra/.env : pnpm deploy:prod --init"; exit 1; }
net=$(sed -n 's/^PROXY_NETWORK=\(..*\)$/\1/p' .env | tail -n 1)

if [ "${1:-}" != exposure ]; then
  if [ -n "$net" ]; then more=docker-compose.proxy.yml; else more=docker-compose.port.yml; fi
  exec docker compose -f docker-compose.prod.yml -f "$more" --env-file .env "$@"
fi

if [ -n "$net" ]; then echo "Exposition : le serveur sur le réseau du proxy $net seulement, aucun port sur la machine (PROXY_NETWORK)"
else echo "Exposition : le serveur sur un port de la machine (pas de PROXY_NETWORK : docker-compose.port.yml)"; fi
rows=$(docker ps --filter label=com.docker.compose.project=slopesque \
  --format '{{.Label "com.docker.compose.service"}}|{{.Names}}|{{.Ports}}|{{.Networks}}')
[ -n "$rows" ] || { echo "  aucun conteneur de la pile en marche"; exit 0; }
bad=0
while IFS='|' read -r service name ports nets; do
  [ -n "$name" ] || continue
  # the published ports only ("127.0.0.1:23180->23100/tcp"), not the ones a container merely exposes ("23100/tcp")
  published=$(printf '%s\n' "$ports" | tr ',' '\n' | sed -n 's/^ *\([^ ]*->[^ ]*\) *$/\1/p' | tr '\n' ' ' | sed 's/ $//')
  wide=$(printf '%s\n' $published | grep -vE '^(127\.0\.0\.1|\[::1\]):' || :)
  if [ "$service" != server ]; then
    if [ -z "$published" ]; then mark='✓' note='aucun port publié (réseau interne)'
    else mark='✖' note="port publié $published : un service de données ne s'expose jamais"; bad=1; fi
  elif [ -n "$net" ]; then
    case ",$nets," in
      *",$net,"*)
        if [ -z "$published" ]; then mark='✓' note="aucun port publié : joignable sur le réseau $net seulement"
        else mark='⚠' note="port publié $published : aucun attendu avec PROXY_NETWORK (le prochain déploiement le retire)"; fi ;;
      *) mark='✖' note="pas sur le réseau du proxy $net : Caddy ne le joint pas"; bad=1 ;;
    esac
  elif [ -z "$published" ]; then mark='✖' note='aucun port publié et pas de PROXY_NETWORK : injoignable'; bad=1
  elif [ -n "$wide" ]; then mark='⚠' note="port publié $published : ouvert sur toutes les interfaces (derrière Caddy sur la machine : PUBLIC_BIND=127.0.0.1)"
  else mark='✓' note="port publié $published : la machine seulement"; fi
  echo "  $mark $name : $note ; réseaux $(printf '%s' "$nets" | tr ',' ' ')"
done <<EOF
$rows
EOF
exit $bad
