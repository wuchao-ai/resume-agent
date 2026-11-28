import hashlib
import json
import time
from . import store


def migrate():
    with store.db(True) as c:
        c.execute(
            "ALTER TABLE question ADD COLUMN IF NOT EXISTS coverage TEXT, ADD COLUMN IF NOT EXISTS version TEXT"
        )
        c.execute(
            """ALTER TABLE question ADD COLUMN IF NOT EXISTS first_ms integer, ADD COLUMN IF NOT EXISTS total_ms integer, ADD COLUMN IF NOT EXISTS input_tokens integer, ADD COLUMN IF NOT EXISTS output_tokens integer; ALTER TABLE visitor ADD COLUMN IF NOT EXISTS is_evaluation boolean NOT NULL DEFAULT false"""
        )
        c.execute("""CREATE TABLE IF NOT EXISTS review(id BIGSERIAL PRIMARY KEY, question_id TEXT NOT NULL,
                    at INTEGER NOT NULL, version TEXT NOT NULL, sources TEXT NOT NULL,
                    verdict TEXT NOT NULL, note TEXT NOT NULL)""")


def knowledge_version(cards, entry=None):
    facts = "\n".join(c["id"] + " " + c["body"] for c in cards)
    if entry:
        facts += "\n" + entry["id"] + " " + entry["answer"]
    return hashlib.sha256(facts.encode()).hexdigest()[:12]


def coverage(question, cards, projects):
    text = question.casefold()
    if any(
        w in text
        for w in (
            "成功率",
            "下载量",
            "故障率",
            "节省多少",
            "failure rate",
            "success rate",
        )
    ):
        return "insufficient"
    if any(w in text for w in ("负责", "分工", "个人", "contribution")) and not any(
        c["kind"] == "contribution" for c in cards
    ):
        return "partial"
    if not cards:
        return "insufficient"
    return "partial" if len(projects) > 1 else "matched"


def mark(rid, ver, coverage):
    with store.db(True) as c:
        c.execute(
            "UPDATE question SET coverage=%s,version=%s WHERE id=%s",
            (coverage, ver, rid),
        )
