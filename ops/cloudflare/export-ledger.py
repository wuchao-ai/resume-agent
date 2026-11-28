"""从 PostgreSQL 一致快照生成 D1 导入文件，私有记录仅写入指定本地文件。"""
import json
import os
import subprocess
import sys
from pathlib import Path

target = Path(sys.argv[1])
tables = {
    "visitor": "id,question_limit,is_evaluation",
    "question": "id,visitor,at,month,original,lang,projects,category,sources,candidate_sources,state,charged,amount,coverage,version,first_ms,total_ms,input_tokens,output_tokens",
    "review": "id,question_id,at,version,sources,verdict,note",
}
sql = "SELECT json_build_object("+",".join(
    f"'{name}',(SELECT coalesce(json_agg(t),'[]') FROM (SELECT {cols} FROM resume_agent.{name} ORDER BY id) t)"
    for name,cols in tables.items())+");"
result = subprocess.run(["ssh",os.getenv("RESUME_SSH_TARGET","root@118.195.213.239"),
                         "sudo -u postgres psql -XqAt -v ON_ERROR_STOP=1 -d quality_ai"],
                        input=sql,text=True,capture_output=True,check=True)
rows = json.loads(result.stdout)
if any(q["state"]=="pending" for q in rows["question"]):
    raise RuntimeError("存在在途问题；核清后重试")
def literal(v):
    if v is None: return "NULL"
    if isinstance(v,int): return str(int(v))
    return "'"+v.replace("'","''")+"'"
os.umask(0o077)
with target.open("x") as out:
    for name,cols in tables.items():
        # 单行语句便于 D1 流式导入，多行正文以十六进制保存，避免拆句。
        for row in rows[name]:
            def safe(v):
                if isinstance(v,str):
                    return "CAST(X'"+v.encode().hex()+"' AS TEXT)"
                return literal(v)
            out.write(f"INSERT INTO {name}({cols}) VALUES("+",".join(safe(row[c]) for c in cols.split(","))+");\n")
months={}
for q in rows["question"]:
    months[q["month"]]=months.get(q["month"],0)+q["amount"]
print(json.dumps({"counts":{k:len(v) for k,v in rows.items()},"months":months,
                  "charged":sum(q["charged"] for q in rows["question"])},sort_keys=True))
