#!/bin/bash
set -euo pipefail
release=$(pwd -P)
[[ "$release" == /opt/resume-agent/releases/* ]]
getent passwd resume-agent >/dev/null || useradd --system --home /var/lib/resume-agent --shell /sbin/nologin resume-agent
if [[ ! -e /etc/resume-agent.env ]]; then
    (umask 077; { echo "RESUME_DB=/var/lib/resume-agent/ledger.sqlite"; echo "COOKIE_PATH=/resume/"; echo "RESUME_SECRET=$(openssl rand -hex 32)"; echo "RESUME_ADMIN=$(openssl rand -hex 32)"; } >/etc/resume-agent.env)
fi
python3.12 ops/provision-db.py
python3.12 -m venv .venv
.venv/bin/pip -q install --require-hashes -r ops/requirements.txt
model_dir=/opt/resume-agent/models/minilm-2c4055b
bash ops/prepare-retrieval-model.sh "$model_dir"
mkdir -p .local
ln -sfn "$model_dir" .local/retrieval-model
.venv/bin/python -c 'from backend.hybrid import embed; assert embed(["检索"]).shape == (1, 384)'
install -m 644 ops/resume-agent.service /etc/systemd/system/resume-agent.service
install -d /etc/nginx/snippets
install -m 644 ops/resume-location.conf /etc/nginx/snippets/resume-location.conf
python3 - <<'PY'
from pathlib import Path
import shutil
p=Path('/etc/nginx/conf.d/quality-ai.conf')
s=p.read_text()
marker='include /etc/nginx/snippets/resume-location.conf;'
if marker not in s:
    match='listen 443 ssl default_server;'
    assert s.count(match)==1
    shutil.copy2(p,p.with_suffix('.pre-resume'))
    p.write_text(s.replace(match,match+'\n '+marker))
PY
nginx -t
# 迁移服务使用同一个监听端口，恢复独立站时先释放端口。
if systemctl cat resume-agent-handoff.service >/dev/null 2>&1; then
    systemctl disable --now resume-agent-handoff.service
fi
ln -sfn "$release" /opt/resume-agent/next
mv -Tf /opt/resume-agent/next /opt/resume-agent/current
systemctl daemon-reload
systemctl enable resume-agent
systemctl restart resume-agent
for attempt in {1..20}; do
    if curl -fsS http://127.0.0.1:4189/api/health >/dev/null; then break; fi
    sleep 1
done
curl -fsS http://127.0.0.1:4189/api/health
systemctl reload nginx
