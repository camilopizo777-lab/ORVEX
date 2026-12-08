import os
import sys
import paramiko

# Required env vars: VPS_HOST, VPS_SSH_KEY (optional: VPS_USER)

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

script = r"""
set -e
echo '=== bare repo refs ==='
git --git-dir=/root/git-repos/orvex.git log --oneline -3 main
echo '=== update working copy ==='
cd /opt/apps/orvex
git remote get-url vps >/dev/null 2>&1 || git remote add vps /root/git-repos/orvex.git
git fetch vps main
git merge --ff-only vps/main
git log --oneline -3
echo '=== backup sqlite volume ==='
MP=$(docker volume inspect orvex_orvex_sqlite --format '{{.Mountpoint}}')
mkdir -p /opt/backups/orvex
tar czf "/opt/backups/orvex/sqlite_predeploy_$(date +%F_%H%M%S).tar.gz" -C "$MP" .
echo '=== rebuild and restart (backend, frontend, queue worker) ==='
docker compose -f compose.yaml -f compose.production-media.yaml up --build -d orvex_backend orvex_frontend orvex_queue
echo '=== ensure queue worker is running ==='
if ! docker compose -f compose.yaml -f compose.production-media.yaml ps orvex_queue | grep -q 'Up'; then
  docker compose -f compose.yaml -f compose.production-media.yaml restart orvex_queue
fi
echo '=== status ==='
docker compose -f compose.yaml -f compose.production-media.yaml ps
"""

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
client.connect(
    os.environ["VPS_HOST"],
    username=os.environ.get("VPS_USER", "root"),
    key_filename=os.environ["VPS_SSH_KEY"],
    timeout=30,
    allow_agent=False,
)
_, stdout, stderr = client.exec_command(script, timeout=900)
print(stdout.read().decode("utf-8", errors="replace"))
err = stderr.read().decode("utf-8", errors="replace")
if err.strip():
    print("STDERR:\n" + err)
_, stdout, _ = client.exec_command("echo EXIT_STATUS_SENTINEL", timeout=20)
print(stdout.read().decode("utf-8", errors="replace").strip())
client.close()
