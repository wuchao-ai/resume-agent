"""PostgreSQL accounting. One row per accepted request, month fixed at admission."""

import hashlib
import hmac
import os
import psycopg
from psycopg.rows import dict_row
import time
from contextlib import contextmanager


CAP = 20_000_000_000
# Conservative full-context reservation, including long-context standard rates.
INPUT_MAX, OUTPUT_MAX = 1_050_000, 1200
HOLD = INPUT_MAX * 200 + OUTPUT_MAX * 750


class Refused(Exception):
    def __init__(self, code, status=409):
        self.code, self.status = code, status


def digest(value):
    return hmac.new(
        os.environ["RESUME_SECRET"].encode(), value.encode(), hashlib.sha256
    ).hexdigest()


@contextmanager
def db(write=False):
    with psycopg.connect(
        os.environ["RESUME_DATABASE_URL"], row_factory=dict_row, connect_timeout=4
    ) as con:
        if write:
            # Serialize this small application's quota reservations across service processes.
            con.execute("SELECT pg_advisory_xact_lock(17604517, 20)")
        yield con


def initialize():
    with db(True) as c:
        c.execute("""
        CREATE TABLE IF NOT EXISTS visitor(id TEXT PRIMARY KEY);
        ALTER TABLE visitor ADD COLUMN IF NOT EXISTS question_limit INTEGER NOT NULL DEFAULT 100 CHECK (question_limit IN (20,100));
        ALTER TABLE visitor ALTER COLUMN question_limit SET DEFAULT 100;
        UPDATE visitor SET question_limit=100 WHERE question_limit=20;
        CREATE TABLE IF NOT EXISTS question(id TEXT PRIMARY KEY, visitor TEXT NOT NULL REFERENCES visitor(id), at BIGINT,
        month TEXT, original TEXT, lang TEXT, projects TEXT, category TEXT, sources TEXT,
        state TEXT, charged INTEGER, amount BIGINT);
        ALTER TABLE question ADD COLUMN IF NOT EXISTS candidate_sources TEXT;
        ALTER TABLE question ADD COLUMN IF NOT EXISTS track TEXT NOT NULL DEFAULT 'fullstack';
        CREATE INDEX IF NOT EXISTS question_month ON question(month);
        CREATE INDEX IF NOT EXISTS question_owner ON question(visitor);
        """)


def used(c, visitor):
    return c.execute(
        "SELECT coalesce(sum(charged),0) AS used FROM question WHERE visitor=%s",
        (visitor,),
    ).fetchone()["used"]


def balance(c, visitor):
    row = c.execute("SELECT question_limit FROM visitor WHERE id=%s", (visitor,)).fetchone()
    limit = row["question_limit"] if row else 100
    return {"limit": limit, "remaining": max(0, limit - used(c, visitor))}


def reserve(visitor, rid, text, lang, projects, category, sources, track="fullstack"):
    with db(True) as c:
        c.execute(
            "INSERT INTO visitor(id) VALUES(%s) ON CONFLICT DO NOTHING", (visitor,)
        )
        row = c.execute(
            "SELECT visitor,state FROM question WHERE id=%s", (rid,)
        ).fetchone()
        if row:
            if row["visitor"] != visitor:
                raise Refused("request_conflict")
            return row["state"]
        if balance(c, visitor)["remaining"] == 0:
            raise Refused("quota_exhausted", 429)
        month = c.execute(
            "SELECT to_char(now() AT TIME ZONE 'UTC','YYYY-MM') AS month"
        ).fetchone()["month"]
        total = c.execute(
            "SELECT coalesce(sum(amount),0) AS total FROM question WHERE month=%s",
            (month,),
        ).fetchone()["total"]
        if total + HOLD > CAP:
            raise Refused("monthly_budget", 429)
        c.execute(
            "INSERT INTO question(id,visitor,at,month,original,lang,projects,category,sources,candidate_sources,track,state,charged,amount) VALUES(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (
                rid,
                visitor,
                int(time.time()),
                month,
                text,
                lang,
                projects,
                category,
                sources,
                sources,
                track,
                "pending",
                1,
                HOLD,
            ),
        )
    return None


def finish(
    rid, state, visible, usage=None, known_free=False, first_ms=None, total_ms=None, *, cited_sources=None, answered_projects=None
):
    amount = 0 if known_free else HOLD
    if usage:
        i, o = usage.get("prompt_tokens"), usage.get("completion_tokens")
        if (
            type(i) is int
            and type(o) is int
            and 0 <= i <= INPUT_MAX
            and 0 <= o <= OUTPUT_MAX
        ):
            amount = i * (100 if i <= 272000 else 200) + o * (
                500 if i <= 272000 else 750
            )
    with db(True) as c:
        c.execute(
            "UPDATE question SET state=%s,charged=%s,amount=%s,first_ms=%s,total_ms=%s,input_tokens=%s,output_tokens=%s,sources=coalesce(%s,sources),projects=coalesce(%s,projects) WHERE id=%s AND state='pending'",
            (
                state,
                int(visible or state == "unknown"),
                amount,
                first_ms,
                total_ms,
                (usage or {}).get("prompt_tokens"),
                (usage or {}).get("completion_tokens"),
                cited_sources, answered_projects, rid,
            ),
        )
