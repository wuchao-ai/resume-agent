"""仅打包清单中的公开资料和仍能通过来源校验的面试题。"""
import ast
import hashlib
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root))
from backend.knowledge import load_public
from backend.interviews import index, supported

cards = load_public()
entries = {entry["id"]: entry for entry in index().values() if supported(entry, cards)}
# 构建环境不需要安装 ONNX；只读取检索模块中的公开词表常量。
aliases = {}
for node in ast.parse((root / "backend/search.py").read_text()).body:
    if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name):
        name = node.targets[0].id
        if name in ("PROJECTS", "TOPICS", "TRACK_PROJECTS"):
            aliases[name] = ast.literal_eval(node.value)
data = dict(cards=[{k: c[k] for k in ("id","project","title","kind","body")} for c in cards],
            entries=list(entries.values()), **aliases)
data["version"] = hashlib.sha256(json.dumps(data,ensure_ascii=False).encode()).hexdigest()[:12]
Path(__file__).with_name("knowledge.json").write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n")
