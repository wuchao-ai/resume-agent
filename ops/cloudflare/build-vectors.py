"""生成公开证据向量。临时查询评测另存本地，不参与生产索引。"""
import ast
import base64
import json
import os
import subprocess
import sys
from pathlib import Path

import httpx

folder = Path(__file__).resolve().parent
root = folder.parents[1]
data = json.loads((folder / "knowledge.json").read_text())
model = "@cf/baai/bge-m3"
# 管理员可使用已有的 Workers AI 访问权限，或受保护的构建 Worker。
endpoint = os.getenv("RESUME_EMBED_URL")
if endpoint:
    token = Path(os.environ["RESUME_EMBED_KEY_FILE"]).read_text().strip()
else:
    account = os.environ["CLOUDFLARE_ACCOUNT_ID"]
    endpoint = f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{model}"
    token = os.environ.get("CLOUDFLARE_API_TOKEN") or json.loads(
        subprocess.check_output(["npx","--yes","wrangler@4","auth","token","--json"]))["token"]
proxy = os.getenv("HTTPS_PROXY") or os.getenv("https_proxy")
client = httpx.Client(headers={"Authorization":"Bearer "+token}, timeout=100, trust_env=False, proxy=proxy)
descriptions = next(ast.literal_eval(n.value) for n in ast.parse((root/"backend/hybrid.py").read_text()).body
                    if isinstance(n, ast.Assign) and getattr(n.targets[0],"id",None)=="DESCRIPTIONS")
rows = []
for card in data["cards"]:
    rows.append((card["id"],card["title"]+" "+card["body"]))
    if card["id"] in descriptions:
        for part in descriptions[card["id"]].split("。"):
            if part.strip(): rows.append((card["id"],part))
for e in data["entries"]:
    if len(e["sources"])<=2:
        rows.extend((e["sources"][0], e[k]) for k in ("zh","en"))
test = "--eval" in sys.argv
if test:
    rows=[(q,q) for name in ("retrieval-paraphrases","retrieval-holdout","retrieval-transfer")
          for q,_ in json.loads((root/"tests"/(name+".json")).read_text())]
result=[]
for start in range(0,len(rows),16):
    chunk=rows[start:start+16]
    r=client.post(endpoint,
                  json={"text":[t for _,t in chunk]})
    if r.status_code!=200: raise RuntimeError(f"Embedding HTTP {r.status_code}: {r.text[:240]}")
    payload=r.json()
    values=payload.get("result",payload)["data"]
    if len(values)!=len(chunk): raise ValueError("Unexpected embedding count")
    for (key,_),v in zip(chunk,values):
        scale=127/max(map(abs,v))
        b=bytes(round(x*scale)%256 for x in v)
        result.append([key,base64.b64encode(b).decode()])
target=root/".local/cf-eval-vectors.json" if test else folder/"vectors.json"
target.write_text(json.dumps(result,ensure_ascii=False,separators=(",",":"))+"\n")
print(len(result),"vectors")
