# Host the Sectional Appendix MCP service on Ubuntu

The existing website stays in /var/www/sectional-appendix. The MCP service uses a separate release directory in /opt/sectional-mcp. Both receive the same generated indexes in one GitHub Actions run. The site continues deploying on its own until you enable MCP.

## One-time setup

1. Point the DNS A record for mcp.sectionalappendix.com at the VPS. Only publish an AAAA record if the VPS serves IPv6. Allow inbound HTTP and HTTPS. Keep 8787 private. Check there is no existing Nginx site for this hostname.
2. Use a VPS with systemd, Nginx loading /etc/nginx/conf.d/*.conf, Certbot, OpenSSL, sudo, curl, rsync, npm and Node.js 22.12+ at /usr/bin/node. The deployment account is holu and SSH uses port 2222. Check disk space for the website and two MCP releases. Unchanged files use hard links.
3. From your local checkout, substitute the actual SSH host and certificate contact address.

```sh
VPS_HOST=your-vps-host
scp -P 2222 -r deploy "holu@$VPS_HOST:sectional-deploy"
ssh -t -p 2222 "holu@$VPS_HOST" 'sudo bash sectional-deploy/install.sh admin@example.com'
```

The installer creates a dedicated service user and a root-only token file, grants holu passwordless permission to restart only this unit, installs systemd and Nginx configuration, and requests a certificate. Review any Certbot prompts. Check that certificate renewal is scheduled on the VPS. The endpoint will be unavailable until the first deployment. Rerun the installer for changes to the unit or Nginx templates. It preserves the existing token.

4. In GitHub Actions settings, keep the existing VPS_HOST and VPS_SSH_KEY secrets. Add a VPS_KNOWN_HOSTS secret containing a verified OpenSSH known_hosts line for the same host on port 2222. Obtain the Ed25519 public host key from the trusted VPS console with `cat /etc/ssh/ssh_host_ed25519_key.pub`. Format the line as `[your-vps-host]:2222 ssh-ed25519 AAAA...`. Never upload the private host key.
5. Set the repository **variable** DEPLOY_MCP to `true`. Run **Build and deploy** on main after these files have been pushed. Only trusted maintainers should control workflow code, deployment keys and releases.

## Connect

Use Streamable HTTP at `https://mcp.sectionalappendix.com/mcp`. In a private SSH session read the token with `sudo cat /etc/sectional-mcp.env`. Store just the value after MCP_TOKEN= in the client's secret store. Send it as `Authorization: Bearer <token>`. Keep tokens out of URLs, CI logs and chat.

This is a shared read-only credential. Use a client supporting custom bearer headers. OAuth discovery and browser sign-in are not provided. The server accepts clients that omit Origin or send the exact HTTPS origin for this host. Nginx limits requests to 64 KiB and five per second per source IP with a burst of 20.

To rotate the token, run these commands on the VPS and update clients.

```sh
sudo bash -ec 'token=$(openssl rand -hex 32); umask 077; printf "MCP_TOKEN=%s\\n" "$token" > /etc/sectional-mcp.env.new; mv /etc/sectional-mcp.env.new /etc/sectional-mcp.env'
sudo systemctl restart sectional-mcp.service
```

## Verification and recovery

The workflow builds, runs tests, publishes the website, compares the live manifest to the build, then installs MCP dependencies in a fresh release. It switches the current symlink and restarts the unit. The unit checks that credentials are required and runs an authenticated search and diagram lookup. The deployment also requires an unauthenticated HTTPS POST to return 401.

If the restart or HTTPS check fails, the script restores the previous MCP release when available. The website remains on the newly published build. For a failed first deployment, inspect the logs and rerun the workflow after correcting the issue. Setting DEPLOY_MCP to false pauses updates and leaves the existing service running.

```sh
sudo systemctl status sectional-mcp.service
sudo journalctl -u sectional-mcp.service -n 60 --no-pager
sudo nginx -t
curl -i -X POST https://mcp.sectionalappendix.com/mcp
```

To disable the service immediately, run `sudo systemctl disable --now sectional-mcp.service` and pause MCP deployments. Remove the dedicated Nginx configuration before reusing port 8787.
