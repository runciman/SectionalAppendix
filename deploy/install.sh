#!/usr/bin/env bash
# Run once on Ubuntu after configuring DNS. No Git checkout required.
set -euo pipefail
cd "$(dirname "$0")"
: "${1:?Usage: sudo bash install.sh CERTIFICATE_CONTACT_EMAIL}"
[[ $EUID -eq 0 ]]
id holu >/dev/null
for program in certbot nginx visudo openssl rsync curl; do command -v "$program" >/dev/null; done
/usr/bin/node -e 'const [major, minor] = process.versions.node.split(".").map(Number); if (major < 22 || major === 22 && minor < 12) process.exit(1)'
command -v npm >/dev/null
id sectional-mcp &>/dev/null || useradd --system --no-create-home --shell /usr/sbin/nologin sectional-mcp
install -d -m 755 -o holu /opt/sectional-mcp
install -d -m 755 /var/www/sectional-mcp-acme
if [[ ! -e /etc/sectional-mcp.env ]]; then
  token=$(openssl rand -hex 32)
  (umask 077; printf 'MCP_TOKEN=%s\n' "$token" > /etc/sectional-mcp.env)
fi
chown root:root /etc/sectional-mcp.env
chmod 600 /etc/sectional-mcp.env
install -m 644 sectional-mcp.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable sectional-mcp.service
rule=$(mktemp)
trap 'rm -f "$rule"' EXIT
echo 'holu ALL=(root) NOPASSWD: /usr/bin/systemctl restart sectional-mcp.service' > "$rule"
visudo -cf "$rule"
install -m 440 "$rule" /etc/sudoers.d/sectional-mcp

domain=mcp.sectionalappendix.com
site=/etc/nginx/conf.d/sectional-mcp.conf
publish_config() {
  cat "$@" > "$site.new"
  if [[ -f $site ]]; then cp "$site" "$site.previous"; fi
  mv "$site.new" "$site"
  if ! nginx -t || ! systemctl reload nginx; then
    if [[ -f $site.previous ]]; then mv "$site.previous" "$site"; else rm -f "$site"; fi
    exit 1
  fi
  rm -f "$site.previous"
}
if [[ ! -f /etc/letsencrypt/live/$domain/fullchain.pem ]]; then
  publish_config mcp-http.conf
fi
certbot certonly --webroot -w /var/www/sectional-mcp-acme --cert-name "$domain" -d "$domain" \
  --email "$1" --keep-until-expiring --deploy-hook 'systemctl reload nginx'
publish_config mcp-http.conf mcp-https.conf
echo 'Ready for MCP deployment. The token is stored in /etc/sectional-mcp.env.'
