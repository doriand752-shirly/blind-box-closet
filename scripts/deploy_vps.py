"""Deploy Blind Box Closet API to VPS and seed catalog."""
from __future__ import annotations

import os
import tarfile
import tempfile
from pathlib import Path

import paramiko

ROOT = Path(__file__).resolve().parents[1]
SERVER = ROOT / "server"

HOST = os.environ.get("VPS_IP", "83.149.90.247")
USER = os.environ.get("VPS_USER", "root")
PASS = os.environ.get("VPS_PASSWORD")
REMOTE = "/opt/blind-box-closet"


def ssh_connect():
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


def run(client: paramiko.SSHClient, cmd: str, timeout: int = 600):
    print(f"$ {cmd}")
    stdin, stdout, stderr = client.exec_command(cmd, timeout=timeout)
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


def make_archive() -> Path:
    tmp = Path(tempfile.mkdtemp()) / "bbc-server.tar.gz"
    with tarfile.open(tmp, "w:gz") as tar:
        for path in SERVER.rglob("*"):
            if not path.is_file():
                continue
            rel = path.relative_to(SERVER)
            parts = rel.parts
            if "node_modules" in parts or "media" in parts or parts[-1] == ".env":
                continue
            tar.add(path, arcname=str(Path("server") / rel))
        # include privacy for optional hosting
        privacy = ROOT / "privacy" / "privacy.html"
        if privacy.exists():
            tar.add(privacy, arcname="privacy/privacy.html")
        service = SERVER / "deploy" / "blind-box-closet.service"
        nginx = SERVER / "deploy" / "nginx-bbc.conf"
        tar.add(service, arcname="deploy/blind-box-closet.service")
        tar.add(nginx, arcname="deploy/nginx-bbc.conf")
        caddy = SERVER / "deploy" / "Caddyfile"
        tar.add(caddy, arcname="deploy/Caddyfile")
    return tmp


def main():
    archive = make_archive()
    print(f"Archive: {archive} ({archive.stat().st_size} bytes)")

    client = ssh_connect()
    sftp = client.open_sftp()

    run(client, f"mkdir -p {REMOTE}/server {REMOTE}/media {REMOTE}/deploy")
    remote_tar = "/tmp/bbc-server.tar.gz"
    print("Uploading…")
    sftp.put(str(archive), remote_tar)
    run(client, f"tar -xzf {remote_tar} -C {REMOTE}")
    run(client, f"cp {REMOTE}/deploy/blind-box-closet.service /etc/systemd/system/")

    # Preserve secrets across deploys so sessions and DB access stay valid.
    jwt_secret = f"bbc-{os.urandom(24).hex()}"
    database_url = "postgres://bbc:bbc@127.0.0.1:5433/blindboxcloset"
    postgres_password = "bbc"
    public_base_url = f"https://{HOST}"
    try:
        with sftp.file(f"{REMOTE}/server/.env", "r") as existing:
            for line in existing.read().decode("utf-8", "replace").splitlines():
                if line.startswith("JWT_SECRET="):
                    value = line.split("=", 1)[1].strip()
                    if value:
                        jwt_secret = value
                elif line.startswith("DATABASE_URL="):
                    value = line.split("=", 1)[1].strip()
                    if value:
                        database_url = value
                elif line.startswith("POSTGRES_PASSWORD="):
                    value = line.split("=", 1)[1].strip()
                    if value:
                        postgres_password = value
                elif line.startswith("PUBLIC_BASE_URL="):
                    value = line.split("=", 1)[1].strip()
                    if value.startswith("https://"):
                        public_base_url = value
    except OSError:
        pass

    env = f"""PORT=8787
HOST=0.0.0.0
NODE_ENV=production
DATABASE_URL={database_url}
JWT_SECRET={jwt_secret}
APPLE_CLIENT_ID=com.blindboxcloset.app
APPLE_AUTH_OPTIONAL=1
ADMIN_EMAILS=dorian172@outlook.com,doriandood.pro@gmail.com
PUBLIC_BASE_URL={public_base_url}
MEDIA_ROOT={REMOTE}/media
POSTGRES_PASSWORD={postgres_password}
"""
    with sftp.file(f"{REMOTE}/server/.env", "w") as f:
        f.write(env)

    # deps: docker, node, postgres
    run(
        client,
        "command -v docker >/dev/null || (curl -fsSL https://get.docker.com | sh)",
        timeout=900,
    )
    run(
        client,
        "command -v node >/dev/null || (curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs)",
        timeout=900,
    )
    run(
        client,
        f"cd {REMOTE}/server && POSTGRES_PASSWORD='{postgres_password}' docker compose up -d",
        timeout=300,
    )
    run(client, "sleep 4")
    run(client, f"cd {REMOTE}/server && npm install", timeout=600)
    run(client, f"cd {REMOTE}/server && npx tsx scripts/seed.ts", timeout=300)
    run(client, "ufw allow 8787/tcp || true")
    run(client, "ufw allow 80/tcp || true")
    run(client, "ufw allow 443/tcp || true")
    run(client, "ufw delete allow 5433/tcp || true")
    run(client, "systemctl daemon-reload")
    run(client, "systemctl enable --now blind-box-closet.service")
    run(client, "systemctl restart blind-box-closet.service")
    run(client, "sleep 2; curl -s http://127.0.0.1:8787/health || true")

    sftp.close()
    client.close()
    print("Deploy complete.")


if __name__ == "__main__":
    main()
