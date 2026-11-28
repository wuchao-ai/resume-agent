"""Reviewed interview answers keyed by stable ID and either language's question."""

import hashlib
import json
import re
import unicodedata
from functools import lru_cache

from .knowledge import ROOT


def normalized(text):
    return re.sub(r"[\W_]+", "", unicodedata.normalize("NFKC", text).casefold())


@lru_cache(maxsize=1)
def index():
    entries = json.loads((ROOT / "interviews.json").read_text())
    questions = {}
    for entry in entries:
        for language in ("zh", "en"):
            key = normalized(entry[language])
            if key in questions:
                raise ValueError("Duplicate interview question")
            questions[key] = entry
    return questions


def lookup(text):
    return index().get(normalized(text))

def supported(entry, cards):
    if entry is None:
        return False
    by_id = {c["id"]: c for c in cards}
    if not all(s in by_id for s in entry["sources"]):
        return False
    snapshot = [(s, by_id[s]["source"], by_id[s]["body"]) for s in entry["sources"]]
    version = hashlib.sha256(json.dumps(snapshot, ensure_ascii=False).encode()).hexdigest()[:20]
    return entry["evidenceVersion"] == version
