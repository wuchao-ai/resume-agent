"""Maintenance-only live evaluation against public HTTPS, sharing the production budget."""

import json
import os
import secrets
import statistics
import sys
import time
from pathlib import Path
from uuid import uuid4
import httpx
from backend import store

base, dataset, output = sys.argv[1:]
sid = secrets.token_hex(16)
with store.db(True) as c:
    c.execute(
        "INSERT INTO visitor(id,email,is_evaluation) VALUES(%s,%s,true)",
        (sid, store.digest("evaluation:" + sid)),
    )
items = json.loads(Path(dataset).read_text())
results = []
history = []
with httpx.Client(
    base_url=base, timeout=90, cookies={"resume_sid": sid + "." + store.digest(sid)}
) as client:
    for item in items:
        rid = str(uuid4())
        start = time.monotonic()
        text = ""
        first = None
        terminal = "incomplete"
        with client.stream(
            "POST",
            "api/chat",
            json={
                "id": rid,
                "lang": "zh",
                "text": item["question"],
                "history": history[-6:],
            },
        ) as response:
            response.raise_for_status()
            for line in response.iter_lines():
                if not line.startswith("data:"):
                    continue
                packet = json.loads(line[5:])
                if packet["type"] == "delta":
                    text += packet["text"]
                    if first is None and text.strip():
                        first = time.monotonic() - start
                else:
                    terminal = packet["type"]
        elapsed = time.monotonic() - start
        with store.db() as c:
            record = c.execute(
                "SELECT state,sources,amount FROM question WHERE id=%s", (rid,)
            ).fetchone()
        results.append(
            dict(
                **item,
                answer=text,
                first=first,
                elapsed=elapsed,
                terminal=terminal,
                ledger=record,
            )
        )
        Path(output).write_text(json.dumps(results, ensure_ascii=False, indent=2))
        print(
            len(results), terminal, round(first or 0, 2), round(elapsed, 2), flush=True
        )
        history.extend(
            [
                {"role": "user", "content": item["question"]},
                {"role": "assistant", "content": text},
            ]
        )
