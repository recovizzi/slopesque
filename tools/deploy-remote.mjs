// @ts-check
// The script `pnpm deploy:prod` runs on the machine (run.sh): the deploy account's commands, the files read through
// redirections from the temporary folder. Pure: the caller names every choice.

/**
 * @param {{ check: boolean, init: boolean, books: boolean, image: string, tag: string, infra: string, caddyDir: string,
 *   direct: boolean, user: string, remoteDir: string, machineFiles: string[] }} o
 * @returns {string} run.sh
 */
export function remoteScript({
  check,
  init,
  books,
  image,
  tag,
  infra,
  caddyDir,
  direct,
  user,
  remoteDir,
  machineFiles,
}) {
  const lines = [
    '#!/bin/sh',
    'set -eu',
    `D=${remoteDir}`,
    'trap \'rm -rf "$D"\' EXIT',
    ...(direct ? ['as_() { sh -c "$1"; }'] : ['sudo -v', `as_() { sudo -iu ${user} sh -c "$1"; }`]),
    `as_ 'docker info --format "docker {{.ServerVersion}}" > /dev/null'`,
  ];
  if (check)
    // read only: the scripts run from the temporary folder (sh -s, on stdin), the machine's infra/ left as it is; a
    // broken site or a data service on a port fails the check, after the rest is shown
    lines.push(
      'bad=0',
      `as_ 'sh -s check ${caddyDir}' < "$D/caddy.sh" || bad=1`,
      `as_ 'if cd ${infra} 2>/dev/null && test -f .env; then sh -s exposure; else echo "Exposition : pas encore de infra/.env"; fi' < "$D/compose.sh" || bad=1`,
      `as_ 'u=$(grep -E "^PUBLIC_URL=" ${infra}/.env 2>/dev/null | cut -d= -f2-); echo "PUBLIC_URL de la machine : \${u:-(pas encore de infra/.env)}"; b=$(grep -E "^BOOKS_PUBLIC_URL=" ${infra}/.env 2>/dev/null | cut -d= -f2-); echo "BOOKS_PUBLIC_URL de la machine : \${b:-(aucune : publication des livres désactivée)}"; echo "conteneurs :"; docker ps --format "  {{.Names}}  ({{.Image}})"'`,
      'exit $bad',
    );
  else {
    lines.push(
      `as_ 'mkdir -p ${infra}'`,
      `for f in ${machineFiles.join(' ')}; do as_ "cat > ${infra}/$f" < "$D/$f"; done`,
    );
    if (init)
      lines.push(
        `as_ 'cd ${infra} && if [ -f .env ]; then cat > /dev/null; echo "infra/.env déjà là : gardé tel quel"; else umask 077 && cat > .env && echo "infra/.env écrit (secrets tirés au hasard)"; fi' < "$D/machine.env"`,
        `as_ 'sh ${infra}/caddy.sh network ${caddyDir} ${infra}/.env'`,
      );
    if (image === 'local')
      lines.push(
        'echo "→ chargement de l\'image sur la machine"',
        `as_ 'gunzip | docker load > /dev/null' < "$D/image.tar.gz"`,
      );
    if (books)
      lines.push(
        `as_ 'cd ${infra} && test -f .env || { echo "infra/.env absent : lance --init en premier"; exit 1; }; umask 077 && { grep -v "^BOOKS_PUBLIC_URL=" .env; cat; } > .env.new && mv .env.new .env && echo "BOOKS_PUBLIC_URL dans infra/.env"' < "$D/books.env"`,
      );
    lines.push(`as_ 'sh ${infra}/deploy.sh ${tag}${image === 'local' ? '' : ' pull'}'`);
    if (init || books) lines.push(`as_ 'sh ${infra}/caddy.sh install ${caddyDir} ${infra}/.env' < "$D/site.caddyfile"`);
  }
  return `${lines.join('\n')}\n`;
}
