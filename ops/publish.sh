#!/bin/bash
set -euo pipefail
remote="${RESUME_SSH_TARGET:-root@118.195.213.239}"
release=/opt/resume-agent/releases/$(date -u +%Y%m%dT%H%M%SZ)
ssh "$remote" "install -d '$release'"
COPYFILE_DISABLE=1 tar -czf - --exclude=__pycache__ backend frontend/dist knowledge/interviews.json knowledge/public.json $(python3.12 -c 'import json; print(" ".join("knowledge/cards/"+i+".md" for i in json.load(open("knowledge/public.json"))))') ops pyproject.toml uv.lock | ssh "$remote" "tar -xz -C '$release' && cd '$release' && bash ops/install-release.sh"
echo "$release"
