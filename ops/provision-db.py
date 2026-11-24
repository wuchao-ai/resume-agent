"""Run as root on CVM; credentials go only to protected env or psql stdin."""

import json
import os
import secrets
import subprocess
import sys
from pathlib import Path

test = "--test" in sys.argv
role = "resume_agent_test" if test else "resume_agent"
env = Path("/etc/resume-agent-test.env" if test else "/etc/resume-agent.env")
old = env.read_text() if env.exists() else ""
if "RESUME_DATABASE_URL=" in old:
    sys.exit(0)
pw = secrets.token_hex(32)
sql = f"""
BEGIN;
CREATE ROLE {role} LOGIN PASSWORD '{pw}';
GRANT CONNECT ON DATABASE quality_ai TO {role};
CREATE SCHEMA {role} AUTHORIZATION {role};
REVOKE ALL ON SCHEMA {role} FROM PUBLIC;
ALTER ROLE {role} IN DATABASE quality_ai SET search_path TO {role};
COMMIT;
"""
subprocess.run(
    [
        "sudo",
        "-u",
        "postgres",
        "psql",
        "-X",
        "-d",
        "quality_ai",
        "-v",
        "ON_ERROR_STOP=1",
        "-q",
    ],
    input=sql,
    text=True,
    check=True,
    stdout=subprocess.DEVNULL,
    stderr=subprocess.DEVNULL,
)
os.umask(0o077)
with env.open("a") as f:
    f.write(f"\nRESUME_DATABASE_URL=postgresql://{role}:{pw}@127.0.0.1/quality_ai\n")
