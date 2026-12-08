import os
import paramiko

script = "cd /opt/apps/orvex && docker compose -f compose.yaml -f compose.production-media.yaml up --build --force-recreate -d orvex_frontend >/dev/null 2>&1 && docker compose -f compose.yaml -f compose.production-media.yaml ps"
c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect(os.environ["VPS_HOST"], username="root", key_filename=os.environ["VPS_SSH_KEY"], timeout=30, allow_agent=False)
_, o, e = c.exec_command(script, timeout=600)
print(o.read().decode("utf-8", "replace").encode("ascii", "replace").decode())
c.close()
