"""Build a public knowledge index exclusively from the approved manifest."""

import json
import re
import sys
import tomllib
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "knowledge"
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")


def load_public(root: Path = ROOT) -> list[dict]:
    ids = json.loads((root / "public.json").read_text())
    if not isinstance(ids, list) or any(
        not isinstance(i, str) or not SLUG.fullmatch(i) for i in ids
    ):
        raise ValueError("Invalid public manifest")
    if len(set(ids)) != len(ids):
        raise ValueError("Duplicate public ID")
    records = []
    for slug in ids:
        path = root / "cards" / (slug + ".md")
        if not path.resolve().is_relative_to((root / "cards").resolve()):
            raise ValueError("Invalid card location")
        header, body = path.read_text().removeprefix("+++\n").split("\n+++\n", 1)
        meta = tomllib.loads(header)
        if meta.get("id") != slug or meta.get("status") != "public":
            raise ValueError(f"Unapproved card: {slug}")
        for field in ("title", "project", "source"):
            if not isinstance(meta.get(field), str) or not meta[field].strip():
                raise ValueError(f"Missing {field}: {slug}")
        if (
            meta.get("kind") not in ("project", "contribution", "technical")
            or not body.strip()
        ):
            raise ValueError(f"Invalid card content: {slug}")
        if not isinstance(meta.get("reviewed"), date):
            raise ValueError(f"Missing review date: {slug}")
        records.append({**meta, "body": body.strip()})
    return records


if __name__ == "__main__":
    json.dump(load_public(), sys.stdout, ensure_ascii=False, default=str, indent=2)
