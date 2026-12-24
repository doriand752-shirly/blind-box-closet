"""
Harden Postgres on the Blind Box Closet VPS without wiping user data.

- Bind Postgres to 127.0.0.1 only (not the public interface)
- Rotate the DB password and update DATABASE_URL
- Keep JWT_SECRET / collections / friendships intact
- Restart API so clients keep working via :8787

Usage:
  $env:VPS_IP='83.149.90.247'
  $env:VPS_PASSWORD='...'
  python scripts/harden_db_vps.py
"""
from __future__ import annotations

import os
import re
import secrets
import string
import time
from pathlib import Path
from urllib.parse import quote_plus

import paramiko

HOST = os.environ.get("VPS_IP", "83.149.90.247")
USER = os.environ.get("VPS_USER", "root")
PASS = os.environ.get("VPS_PASSWORD")
REMOTE = "/opt/blind-box-closet"
ROOT = Path(__file__).resolve().parents[1]

if not PASS:
    raise SystemExit("Set VPS_PASSWORD env var")


def connect() -> paramiko.SSHClient:
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(HOST, username=USER, password=PASS, timeout=45)
    return client


def redact(cmd: str) -> str:
    # Avoid leaking DB passwords / env values in local logs.
    cmd = re.sub(r"PASSWORD='[^']*'", "PASSWORD='***'", cmd)
    cmd = re.sub(r"PASSWORD=\"[^\"]*\"", 'PASSWORD="***"', cmd)
    cmd = re.sub(r"PASSWORD=[^\s]+", "PASSWORD=***", cmd)
    cmd = re.sub(r"(ALTER USER bbc WITH PASSWORD ')[^']*(')", r"\1***\2", cmd)
    return cmd


def run(client: paramiko.SSHClient, cmd: str, timeout: int = 300) -> str:
    print(f"$ {redact(cmd)}")
    stdin, stdout, stderr = client.exec_command(cmd, timeout=timeout)
    out = stdout.read().decode("utf-8", "replace")
    err = stderr.read().decode("utf-8", "replace")
    code = stdout.channel.recv_exit_status()
    if out.strip():
        print(out.encode("ascii", "replace").decode("ascii"))
    if err.strip():
        print(err.encode("ascii", "replace").decode("ascii"))
    if code != 0:
        raise RuntimeError(f"Command failed ({code}): {redact(cmd)}")
    return out


def gen_password(n: int = 32) -> str:
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(n))


def read_env(sftp: paramiko.SFTPClient) -> dict[str, str]:
    path = f"{REMOTE}/server/.env"
    raw = sftp.file(path, "r").read().decode("utf-8", "replace")
    env: dict[str, str] = {}
    for line in raw.splitlines():
        if not line.strip() or line.strip().startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip()
    return env


def write_env(sftp: paramiko.SFTPClient, env: dict[str, str]) -> None:
    order = [
        "PORT",
        "HOST",
        "DATABASE_URL",
        "JWT_SECRET",
        "APPLE_CLIENT_ID",
        "APPLE_AUTH_OPTIONAL",
        "ADMIN_EMAILS",
        "PUBLIC_BASE_URL",
        "MEDIA_ROOT",
        "POSTGRES_PASSWORD",
    ]
    lines: list[str] = []
    seen = set()
    for k in order:
        if k in env:
            lines.append(f"{k}={env[k]}")
            seen.add(k)
    for k, v in env.items():
        if k not in seen:
            lines.append(f"{k}={v}")
    with sftp.file(f"{REMOTE}/server/.env", "w") as f:
        f.write("\n".join(lines) + "\n")


def upload_compose(client: paramiko.SSHClient) -> None:
    local = ROOT / "server" / "docker-compose.yml"
    sftp = client.open_sftp()
    sftp.put(str(local), f"{REMOTE}/server/docker-compose.yml")
    sftp.close()


def main() -> None:
    new_pw = os.environ.get("BBC_DB_PASSWORD") or gen_password()
    db_url = f"postgres://bbc:{quote_plus(new_pw)}@127.0.0.1:5433/blindboxcloset"

    client = connect()
    sftp = client.open_sftp()
    env = read_env(sftp)

    # 1) Rotate password while old container still accepts bbc/bbc (or current URL).
    # Escape single quotes for SQL.
    sql_pw = new_pw.replace("'", "''")
    run(
        client,
        "docker exec bbc-postgres psql -U bbc -d blindboxcloset -v ON_ERROR_STOP=1 "
        f"-c \"ALTER USER bbc WITH PASSWORD '{sql_pw}';\"",
        timeout=60,
    )

    env["DATABASE_URL"] = db_url
    env["POSTGRES_PASSWORD"] = new_pw
    env.setdefault("PORT", "8787")
    env.setdefault("HOST", "0.0.0.0")
    env.setdefault("PUBLIC_BASE_URL", f"https://{HOST}")
    env.setdefault("NODE_ENV", "production")
    env.setdefault("MEDIA_ROOT", f"{REMOTE}/media")
    env.setdefault("ADMIN_EMAILS", "dorian172@outlook.com,doriandood.pro@gmail.com")
    env.setdefault("APPLE_CLIENT_ID", "com.blindboxcloset.app")
    env.setdefault("APPLE_AUTH_OPTIONAL", "1")
    write_env(sftp, env)
    sftp.close()

    # 2) Upload hardened compose (localhost bind) and recreate DB container.
    # Volume is preserved — user data stays.
    upload_compose(client)
    # Pass POSTGRES_PASSWORD for compose interpolation on recreate.
    run(
        client,
        f"cd {REMOTE}/server && POSTGRES_PASSWORD='{new_pw}' docker compose up -d",
        timeout=180,
    )
    for _ in range(30):
        try:
            run(
                client,
                "docker exec bbc-postgres pg_isready -U bbc -d blindboxcloset",
                timeout=30,
            )
            break
        except RuntimeError:
            time.sleep(2)
    else:
        raise RuntimeError("Postgres not ready after recreate")

    # Confirm new password works via localhost TCP (same path the API uses).
    run(
        client,
        "docker exec "
        f"-e PGPASSWORD='{new_pw}' "
        "bbc-postgres psql -U bbc -d blindboxcloset -h 127.0.0.1 -v ON_ERROR_STOP=1 "
        "-c 'SELECT COUNT(*) AS users FROM users;' "
        "-c 'SELECT COUNT(*) AS collection_rows FROM user_figures;'",
        timeout=60,
    )

    # Ensure UFW does not allow 5433 publicly; keep API open.
    run(client, "ufw delete allow 5433/tcp || true", timeout=60)
    run(client, "ufw allow 8787/tcp || true", timeout=60)
    run(client, "ufw status | head -40 || true", timeout=60)

    # Verify nothing listens publicly on 5433 (docker-proxy should be 127.0.0.1 only).
    run(
        client,
        "ss -lntp | grep 5433 || true; ss -lntp | grep 8787 || true",
        timeout=60,
    )

    # 3) Restart API so it picks up new DATABASE_URL.
    run(client, "systemctl restart blind-box-closet.service")
    time.sleep(3)
    run(client, "curl -s http://127.0.0.1:8787/health")
    run(client, "curl -s http://127.0.0.1:8787/catalog/brands | head -c 200; echo")

    # External checks from the VPS itself.
    run(client, f"curl -s http://{HOST}:8787/health")

    # Save password marker only on server (.env already has it). Do not print password.
    print("Hardening complete.")
    print("- Postgres bound to 127.0.0.1:5433")
    print("- DB password rotated (stored in server .env only)")
    print("- API restarted; JWT sessions unchanged")
    client.close()


if __name__ == "__main__":
    main()
