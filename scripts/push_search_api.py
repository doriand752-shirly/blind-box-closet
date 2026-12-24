"""Upload server/src/index.ts and restart the API. Does not reseed or touch .env."""
from __future__ import annotations

import os
from pathlib import Path

import paramiko

ROOT = Path(__file__).resolve().parents[1]
HOST = os.environ.get("VPS_IP", "83.149.90.247")
REMOTE = "/opt/blind-box-closet/server/src/index.ts"


def main() -> None:
    key = os.environ.get("VPS_SSH_KEY") or str(Path.home() / ".ssh" / "id_ed25519_vps")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(
        hostname=HOST,
        username="root",
        timeout=30,
        allow_agent=False,
        look_for_keys=False,
        key_filename=key,
    )
    sftp = client.open_sftp()
    sftp.put(str(ROOT / "server" / "src" / "index.ts"), REMOTE)
    sftp.close()
    cmd = (
        "systemctl restart blind-box-closet.service && sleep 2 && "
        "curl -sG http://127.0.0.1:8787/catalog/search "
        "--data-urlencode q=macaron --data-urlencode brands=smiski,sonny-angel"
    )
    _stdin, stdout, stderr = client.exec_command(cmd, timeout=60)
    out = stdout.read().decode("utf-8", "replace")
    err = stderr.read().decode("utf-8", "replace")
    code = stdout.channel.recv_exit_status()
    print(out[:2000])
    if err.strip():
        print(err[:800])
    if code != 0:
        raise SystemExit(code)
    client.close()


if __name__ == "__main__":
    main()
