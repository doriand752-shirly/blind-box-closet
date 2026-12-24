"""Enable HTTPS for the Blind Box Closet API with Caddy + Let's Encrypt IP certs.

Keeps HTTP :8787 open so already-installed app builds keep working until they update.
"""
from __future__ import annotations

import os
from pathlib import Path

import paramiko

HOST = os.environ.get("VPS_IP", "83.149.90.247")
USER = os.environ.get("VPS_USER", "root")
PASS = os.environ.get("VPS_PASSWORD")
REMOTE = "/opt/blind-box-closet"
ROOT = Path(__file__).resolve().parents[1]


def connect() -> paramiko.SSHClient:
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    key_path = os.environ.get("VPS_SSH_KEY") or str(Path.home() / ".ssh" / "id_ed25519_vps")
    kwargs = {
        "hostname": HOST,
        "username": USER,
        "timeout": 30,
        "allow_agent": False,
        "look_for_keys": False,
    }
    if Path(key_path).is_file():
        kwargs["key_filename"] = key_path
    elif PASS:
        kwargs["password"] = PASS
    else:
        raise SystemExit("Set VPS_SSH_KEY or VPS_PASSWORD before deploying")
    client.connect(**kwargs)
    return client


def run(client: paramiko.SSHClient, cmd: str, timeout: int = 600) -> str:
    print(f"$ {cmd}")
    _stdin, stdout, stderr = client.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode("utf-8", "replace")
    err = stderr.read().decode("utf-8", "replace")
    code = stdout.channel.recv_exit_status()
    if out.strip():
        print(out.encode("ascii", "replace").decode("ascii"))
    if err.strip():
        print(err.encode("ascii", "replace").decode("ascii"))
    if code != 0:
        raise RuntimeError(f"Command failed ({code}): {cmd}")
    return out


def upsert_env(raw: str) -> str:
    lines = raw.splitlines()
    values = {
        "PUBLIC_BASE_URL": f"https://{HOST}",
        "NODE_ENV": "production",
    }
    seen: set[str] = set()
    next_lines: list[str] = []
    for line in lines:
        if "=" in line and not line.strip().startswith("#"):
            key = line.split("=", 1)[0].strip()
            if key in values:
                next_lines.append(f"{key}={values[key]}")
                seen.add(key)
                continue
        next_lines.append(line)
    for key, value in values.items():
        if key not in seen:
            next_lines.append(f"{key}={value}")
    return "\n".join(next_lines) + "\n"


def main() -> None:
    client = connect()
    sftp = client.open_sftp()

    run(client, f"mkdir -p {REMOTE}/server/src {REMOTE}/deploy")
    for name in ("auth.ts", "index.ts"):
        local = ROOT / "server" / "src" / name
        sftp.put(str(local), f"{REMOTE}/server/src/{name}")
        print(f"uploaded {name}")

    sftp.put(
        str(ROOT / "server" / "deploy" / "blind-box-closet.service"),
        "/etc/systemd/system/blind-box-closet.service",
    )
    sftp.put(str(ROOT / "server" / "deploy" / "Caddyfile"), f"{REMOTE}/deploy/Caddyfile")

    with sftp.file(f"{REMOTE}/server/.env", "r") as existing:
        current_env = existing.read().decode("utf-8", "replace")
    with sftp.file(f"{REMOTE}/server/.env", "w") as env_file:
        env_file.write(upsert_env(current_env))

    run(
        client,
        "command -v caddy >/dev/null || ("
        "apt-get update && "
        "apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg && "
        "curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg && "
        "curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list && "
        "chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list && "
        "apt-get update && apt-get install -y caddy)",
        timeout=900,
    )
    run(client, f"cp {REMOTE}/deploy/Caddyfile /etc/caddy/Caddyfile")
    run(client, "caddy fmt --overwrite /etc/caddy/Caddyfile")
    run(client, "ufw allow 80/tcp || true")
    run(client, "ufw allow 443/tcp || true")
    run(client, "ufw allow 8787/tcp || true")
    run(client, "systemctl daemon-reload")
    run(client, "systemctl restart blind-box-closet.service")
    run(client, "systemctl enable --now caddy")
    run(client, "systemctl reload caddy || systemctl restart caddy")
    run(client, "sleep 4")
    run(client, "systemctl is-active blind-box-closet.service")
    run(client, "systemctl is-active caddy")
    run(client, "curl -sS http://127.0.0.1:8787/health")
    run(client, "curl -sS --retry 8 --retry-delay 3 --retry-all-errors https://127.0.0.1/health -k || true")
    run(client, f"curl -sS --retry 8 --retry-delay 3 --retry-all-errors https://{HOST}/health")

    sftp.close()
    client.close()
    print("HTTPS enable complete.")


if __name__ == "__main__":
    main()
