#!/bin/sh
# On the machine, as the deploy account: the reverse proxy (Caddy, in a container) seen and Slopesque's site added.
#   sh caddy.sh check  <dir>                 what Caddy serves: its container, its network, each site's blocks (Slopesque,
#                                            the published books) and their upstream —
#                                            a container's name on its network, or not (an address, a missing container:
#                                            the check fails for Slopesque's site, another project's is only shown; an
#                                            address on 127.0.0.1 passes only when Caddy runs on the host's network)
#   sh caddy.sh network <dir> <env-file>     PROXY_NETWORK added to <env-file> when Caddy is on a Docker network (before
#                                            the server starts: it joins that network as « slopesque-server »)
#   sh caddy.sh install <dir> <env-file>     the site read on stdin, {{UPSTREAM}} filled in as <env-file> says (PROXY_NETWORK:
#                                            the container slopesque-server:23100, which publishes no port; else
#                                            127.0.0.1:PUBLIC_PORT, Caddy on the host's network), checked, Caddy reloaded
# <dir>: the folder of the sites' files (mounted in Caddy's container).
set -eu
cmd=$1 dir=$2
C=$(docker ps --format '{{.Names}} {{.Image}}' | awk 'tolower($2) ~ /caddy/ { print $1; exit }')
[ -n "$C" ] || { echo "✖ aucun conteneur Caddy en marche"; exit 1; }
mode=$(docker inspect -f '{{.HostConfig.NetworkMode}}' "$C")
nets=$(docker inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$C")
net=$(for n in $nets; do case $n in bridge|host|none) ;; *) echo "$n"; break ;; esac; done)
conf=$(docker inspect -f '{{join .Args " "}}' "$C" | sed -n 's/.*--config \([^ ]*\).*/\1/p'); conf=${conf:-/etc/caddy/Caddyfile}
real=$(cd "$dir" && pwd -P)
mount=$(docker inspect -f '{{range .Mounts}}{{.Source}}|{{.Destination}}{{"\n"}}{{end}}' "$C" | awk -F'|' -v d="$real" 'index(d, $1) == 1 { print $2 substr(d, length($1) + 1); exit }')
ext=$(ls "$dir" | sed -n 's/^[^.]*\(\..*\)$/\1/p' | sort | uniq -c | sort -rn | awk 'NR == 1 { print $2 }')
echo "Caddy : conteneur $C, réseau ${mode} ${net:+(sites joints par $net)}, configuration $conf, sites $dir → ${mount:-pas monté ?}"

if [ "$cmd" = network ]; then
  envf=$3
  if [ -n "$net" ] && ! grep -qE '^PROXY_NETWORK=' "$envf"; then echo "PROXY_NETWORK=$net" >> "$envf"; echo "réseau du proxy ajouté à infra/.env : $net"; fi
  exit 0
fi

if [ "$cmd" = check ]; then
  names=" $(if [ -n "$net" ]; then docker network inspect -f '{{range .Containers}}{{.Name}} {{end}}' "$net"; fi) "
  bad=0
  for f in "$dir"/*; do
    [ -f "$f" ] || continue
    # each block of the file (Slopesque's, the published books' if any): its address and its upstream
    pairs=$(grep -vE '^[[:space:]]*#' "$f" | awk '
      /^[^[:space:]].*\{[[:space:]]*$/ { site = $0; sub(/[[:space:]]*\{[[:space:]]*$/, "", site) }
      /^[[:space:]]+reverse_proxy[[:space:]]/ { up = $2; sub(/\{/, "", up); print (site == "" ? "?" : site) " " up }')
    while read -r site up; do
      [ -n "$up" ] || continue
      host=${up#*://}; host=${host%%:*}
      if printf '%s' "$names" | grep -q " $host "; then echo "  ✓ $(basename "$f") : $site → $up (conteneur $host sur $net)";
      elif [ "$mode" = host ] && { [ "$host" = 127.0.0.1 ] || [ "$host" = localhost ]; }; then
        echo "  ✓ $(basename "$f") : $site → $up (Caddy sur le réseau de la machine)"
      else
        case $(basename "$f") in
          slopesque.*) echo "  ✖ $(basename "$f") : $site → $up (pas un conteneur nommé sur ${net:-le réseau de Caddy})"; bad=1 ;;
          *) echo "  ⚠ $(basename "$f") : $site → $up (pas un conteneur nommé sur ${net:-le réseau de Caddy} ; un autre site : sans effet sur Slopesque)" ;;
        esac
      fi
    done <<EOF
$pairs
EOF
  done
  exit $bad # Slopesque's site joining no container fails the check; another project's site is only shown
fi

if [ "$cmd" = install ]; then
  envf=$3
  # the upstream follows the server's compose files (infra/compose.sh): on the proxy's network, or on the host's port
  proxy=$(sed -n 's/^PROXY_NETWORK=\(..*\)$/\1/p' "$envf" | tail -n 1)
  if [ -n "$proxy" ]; then
    case " $nets " in
      *" $proxy "*) upstream=slopesque-server:23100 ;;
      *) echo "✖ PROXY_NETWORK=$proxy (infra/.env) n'est pas un réseau de Caddy ($nets) : site inchangé"; exit 1 ;;
    esac
  elif [ -n "$net" ]; then
    echo "✖ Caddy est sur le réseau $net mais infra/.env n'a pas PROXY_NETWORK (sh caddy.sh network, puis redéployer) : site inchangé"; exit 1
  elif [ "$mode" = host ]; then upstream=127.0.0.1:$(grep -E '^PUBLIC_PORT=' "$envf" | cut -d= -f2)
  else echo "✖ Caddy n'est ni sur un réseau Docker nommé ni sur celui de la machine ($mode) : site inchangé"; exit 1; fi
  file="$dir/slopesque${ext:-.caddyfile}"
  old=$(mktemp); [ -f "$file" ] && cp "$file" "$old" || : > "$old"
  sed "s#{{UPSTREAM}}#$upstream#g" > "$file"
  if docker exec "$C" caddy validate --config "$conf" --adapter caddyfile > /dev/null 2>&1 && docker exec "$C" caddy reload --config "$conf" --adapter caddyfile; then
    echo "✓ site Caddy : $file → $upstream, Caddy rechargé"; rm -f "$old"
  else
    echo "✖ Caddy refuse la configuration : site retiré, Caddy inchangé"; docker exec "$C" caddy validate --config "$conf" --adapter caddyfile 2>&1 | tail -5
    if [ -s "$old" ]; then mv "$old" "$file"; else rm -f "$file" "$old"; fi
    exit 1
  fi
fi
