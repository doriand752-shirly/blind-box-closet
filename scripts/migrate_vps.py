"""Migrate Blind Box Closet from old VPS to a new VPS (DB + media + API)."""
from __future__ import annotations

import os
import tarfile
import tempfile
import time
from pathlib import Path

import paramiko

OLD_HOST = os.environ.get("OLD_VPS_IP", "83.149.90.247")
OLD_PASS = os.environ.get("OLD_VPS_PASSWORD") or os.environ.get("VPS_PASSWORD")
NEW_HOST = os.environ.get("NEW_VPS_IP", "83.149.90.247")
NEW_PASS = os.environ.get("NEW_VPS_PASSWORD")
USER = os.environ.get("VPS_USER", "root")
REMOTE = "/opt/blind-box-closet"
LOCAL_BUNDLE = Path(tempfile.gettempdir()) / "bbc-migrate-bundle.tar.gz"

if not OLD_PASS:
    raise SystemExit("Set OLD_VPS_PASSWORD or VPS_PASSWORD")
if not NEW_PASS:
    raise SystemExit("Set NEW_VPS_PASSWORD")


def connect(host: str, password: str) -> paramiko.SSHClient:
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(host, username=USER, password=password, timeout=45)
    return client


def run(client: paramiko.SSHClient, cmd: str, timeout: int = 900) -> str:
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


def sftp_get(client: paramiko.SSHClient, remote: str, local: Path) -> None:
    sftp = client.open_sftp()
    print(f"Downloading {remote} → {local}")
    sftp.get(remote, str(local))
    sftp.close()
    print(f"Downloaded {local.stat().st_size} bytes")


def sftp_put(client: paramiko.SSHClient, local: Path, remote: str) -> None:
    sftp = client.open_sftp()
    print(f"Uploading {local} → {remote}")
    sftp.put(str(local), remote)
    sftp.close()


def read_env_value(client: paramiko.SSHClient, key: str) -> str:
    out = run(
        client,
        f"grep -E '^{key}=' {REMOTE}/server/.env | head -1 || true",
        timeout=60,
    )
    for line in out.splitlines():
        if line.startswith(f"{key}="):
            return line.split("=", 1)[1].strip()
    return ""


def export_old() -> tuple[Path, str]:
    old = connect(OLD_HOST, OLD_PASS)
    jwt = read_env_value(old, "JWT_SECRET") or f"bbc-{os.urandom(16).hex()}"
    admins = read_env_value(old, "ADMIN_EMAILS") or "dorian172@outlook.com,doriandood.pro@gmail.com"

    run(
        old,
        "docker exec bbc-postgres pg_dump -U bbc -d blindboxcloset "
        "--clean --if-exists --no-owner --no-acl > /tmp/bbc-db.sql",
        timeout=300,
    )
    run(
        old,
        "tar -C /opt/blind-box-closet -czf /tmp/bbc-media.tar.gz media",
        timeout=300,
    )
    # Bundle dump + media + env snapshot for one transfer.
    run(
        old,
        "mkdir -p /tmp/bbc-migrate && "
        "cp /tmp/bbc-db.sql /tmp/bbc-migrate/bbc-db.sql && "
        "cp /tmp/bbc-media.tar.gz /tmp/bbc-migrate/bbc-media.tar.gz && "
        f"printf '%s\\n' 'JWT_SECRET={jwt}' 'ADMIN_EMAILS={admins}' > /tmp/bbc-migrate/secrets.env && "
        "tar -C /tmp/bbc-migrate -czf /tmp/bbc-migrate-bundle.tar.gz .",
        timeout=300,
    )
    if LOCAL_BUNDLE.exists():
        LOCAL_BUNDLE.unlink()
    sftp_get(old, "/tmp/bbc-migrate-bundle.tar.gz", LOCAL_BUNDLE)
    run(
        old,
        "rm -rf /tmp/bbc-migrate /tmp/bbc-db.sql /tmp/bbc-media.tar.gz /tmp/bbc-migrate-bundle.tar.gz",
        timeout=60,
    )
    old.close()
    return LOCAL_BUNDLE, jwt if jwt else read_env_value  # type: ignore[return-value]


def provision_and_restore(bundle: Path, jwt_secret: str, admins: str) -> None:
    new = connect(NEW_HOST, NEW_PASS)
    run(
        new,
        "export DEBIAN_FRONTEND=noninteractive; "
        "apt-get update -y && apt-get install -y curl ca-certificates gnupg ufw",
        timeout=900,
    )
    run(
        new,
        "command -v docker >/dev/null || (curl -fsSL https://get.docker.com | sh)",
        timeout=900,
    )
    run(
        new,
        "command -v node >/dev/null || "
        "(curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs)",
        timeout=900,
    )
    run(new, f"mkdir -p {REMOTE}/server {REMOTE}/media {REMOTE}/deploy /tmp/bbc-migrate")
    sftp_put(new, bundle, "/tmp/bbc-migrate-bundle.tar.gz")

    # Upload current server code from local repo.
    root = Path(__file__).resolve().parents[1]
    server = root / "server"
    archive = Path(tempfile.gettempdir()) / "bbc-server-code.tar.gz"
    with tarfile.open(archive, "w:gz") as tar:
        for path in server.rglob("*"):
            if not path.is_file():
                continue
            rel = path.relative_to(server)
            parts = rel.parts
            if "node_modules" in parts or "media" in parts or parts[-1] == ".env":
                continue
            tar.add(path, arcname=str(Path("server") / rel))
        service = server / "deploy" / "blind-box-closet.service"
        nginx = server / "deploy" / "nginx-bbc.conf"
        tar.add(service, arcname="deploy/blind-box-closet.service")
        if nginx.exists():
            tar.add(nginx, arcname="deploy/nginx-bbc.conf")
    sftp_put(new, archive, "/tmp/bbc-server-code.tar.gz")

    run(new, f"tar -xzf /tmp/bbc-server-code.tar.gz -C {REMOTE}")
    run(new, f"cp {REMOTE}/deploy/blind-box-closet.service /etc/systemd/system/")
    run(new, "tar -xzf /tmp/bbc-migrate-bundle.tar.gz -C /tmp/bbc-migrate")
    run(new, f"tar -xzf /tmp/bbc-migrate/bbc-media.tar.gz -C {REMOTE}")

    env = f"""PORT=8787
HOST=0.0.0.0
DATABASE_URL=postgres://bbc:bbc@127.0.0.1:5433/blindboxcloset
JWT_SECRET={jwt_secret}
APPLE_CLIENT_ID=com.blindboxcloset.app
APPLE_AUTH_OPTIONAL=1
ADMIN_EMAILS={admins}
PUBLIC_BASE_URL=http://{NEW_HOST}:8787
MEDIA_ROOT={REMOTE}/media
"""
    sftp = new.open_sftp()
    with sftp.file(f"{REMOTE}/server/.env", "w") as f:
        f.write(env)
    sftp.close()

    run(new, f"cd {REMOTE}/server && docker compose up -d", timeout=300)
    # Wait for postgres readiness.
    for _ in range(30):
        try:
            run(
                new,
                "docker exec bbc-postgres pg_isready -U bbc -d blindboxcloset",
                timeout=30,
            )
            break
        except RuntimeError:
            time.sleep(2)
    else:
        raise RuntimeError("Postgres did not become ready")

    run(
        new,
        "docker exec -i bbc-postgres psql -U bbc -d blindboxcloset < /tmp/bbc-migrate/bbc-db.sql",
        timeout=600,
    )

    # Rewrite absolute media URLs to the new host.
    old_base = f"http://{OLD_HOST}:8787"
    new_base = f"http://{NEW_HOST}:8787"
    run(
        new,
        "docker exec bbc-postgres psql -U bbc -d blindboxcloset -v ON_ERROR_STOP=1 -c "
        f"\"UPDATE figures SET image_url = REPLACE(image_url, '{old_base}', '{new_base}') WHERE image_url LIKE '%{OLD_HOST}%'; "
        f"UPDATE series SET cover_image_url = REPLACE(cover_image_url, '{old_base}', '{new_base}') WHERE cover_image_url LIKE '%{OLD_HOST}%'; "
        f"UPDATE brands SET hero_image_url = REPLACE(hero_image_url, '{old_base}', '{new_base}') WHERE hero_image_url LIKE '%{OLD_HOST}%'; "
        f"UPDATE brands SET logo_url = REPLACE(logo_url, '{old_base}', '{new_base}') WHERE logo_url LIKE '%{OLD_HOST}%';\"",
        timeout=120,
    )

    run(new, f"cd {REMOTE}/server && npm install", timeout=600)
    run(new, "ufw allow 22/tcp || true")
    run(new, "ufw allow 8787/tcp || true")
    run(new, "ufw allow 8787/tcp || true")
    # Enable firewall only if inactive — avoid locking ourselves out mid-migrate.
    run(
        new,
        "ufw status | grep -qi inactive && ufw --force enable || true",
        timeout=60,
    )
    run(new, "systemctl daemon-reload")
    run(new, "systemctl enable --now blind-box-closet.service")
    run(new, "systemctl restart blind-box-closet.service")
    time.sleep(3)
    run(new, "curl -s http://127.0.0.1:8787/health")
    run(
        new,
        "docker exec bbc-postgres psql -U bbc -d blindboxcloset -c "
        "\"SELECT (SELECT COUNT(*) FROM users) AS users, "
        "(SELECT COUNT(*) FROM friendships) AS friendships, "
        "(SELECT COUNT(*) FROM user_figures) AS collection_rows, "
        "(SELECT COUNT(*) FROM figures) AS figures;\"",
    )
    run(
        new,
        "rm -rf /tmp/bbc-migrate /tmp/bbc-migrate-bundle.tar.gz /tmp/bbc-server-code.tar.gz",
        timeout=60,
    )
    new.close()


def setup_old_proxy() -> None:
    """Keep old public IP working by proxying API traffic to the new VPS."""
    old = connect(OLD_HOST, OLD_PASS)
    # Stop local API so port 8787 is free for the proxy.
    run(old, "systemctl stop blind-box-closet.service || true", timeout=60)
    run(old, "systemctl disable blind-box-closet.service || true", timeout=60)
    run(
        old,
        "export DEBIAN_FRONTEND=noninteractive; apt-get install -y nginx || true",
        timeout=300,
    )
    conf = f"""server {{
    listen 8787;
    listen [::]:8787;
    location / {{
        proxy_pass http://{NEW_HOST}:8787;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300;
        client_max_body_size 20m;
    }}
}}
"""
    sftp = old.open_sftp()
    with sftp.file("/etc/nginx/sites-available/bbc-proxy", "w") as f:
        f.write(conf)
    sftp.close()
    run(
        old,
        "ln -sfn /etc/nginx/sites-available/bbc-proxy /etc/nginx/sites-enabled/bbc-proxy && "
        "rm -f /etc/nginx/sites-enabled/default && "
        "nginx -t && systemctl enable --now nginx && systemctl reload nginx",
        timeout=120,
    )
    time.sleep(2)
    run(old, f"curl -s http://127.0.0.1:8787/health || curl -s http://{NEW_HOST}:8787/health")
    old.close()


def main() -> None:
    print(f"Migrating {OLD_HOST} → {NEW_HOST}")
    old = connect(OLD_HOST, OLD_PASS)
    jwt = read_env_value(old, "JWT_SECRET") or f"bbc-{os.urandom(16).hex()}"
    admins = (
        read_env_value(old, "ADMIN_EMAILS")
        or "dorian172@outlook.com,doriandood.pro@gmail.com"
    )
    old.close()

    # Re-open for export (fresh session after reading secrets).
    old = connect(OLD_HOST, OLD_PASS)
    run(
        old,
        "docker exec bbc-postgres pg_dump -U bbc -d blindboxcloset "
        "--clean --if-exists --no-owner --no-acl > /tmp/bbc-db.sql",
        timeout=300,
    )
    run(old, "tar -C /opt/blind-box-closet -czf /tmp/bbc-media.tar.gz media", timeout=300)
    run(
        old,
        "mkdir -p /tmp/bbc-migrate && "
        "cp /tmp/bbc-db.sql /tmp/bbc-migrate/bbc-db.sql && "
        "cp /tmp/bbc-media.tar.gz /tmp/bbc-migrate/bbc-media.tar.gz && "
        f"printf '%s\\n' 'JWT_SECRET={jwt}' 'ADMIN_EMAILS={admins}' > /tmp/bbc-migrate/secrets.env && "
        "tar -C /tmp/bbc-migrate -czf /tmp/bbc-migrate-bundle.tar.gz .",
        timeout=300,
    )
    if LOCAL_BUNDLE.exists():
        LOCAL_BUNDLE.unlink()
    sftp_get(old, "/tmp/bbc-migrate-bundle.tar.gz", LOCAL_BUNDLE)
    run(
        old,
        "rm -rf /tmp/bbc-migrate /tmp/bbc-db.sql /tmp/bbc-media.tar.gz /tmp/bbc-migrate-bundle.tar.gz",
        timeout=60,
    )
    old.close()

    provision_and_restore(LOCAL_BUNDLE, jwt, admins)
    setup_old_proxy()
    print("Migration complete.")
    print(f"New API: http://{NEW_HOST}:8787/health")
    print(f"Legacy proxy: http://{OLD_HOST}:8787/health → {NEW_HOST}")


if __name__ == "__main__":
    main()
