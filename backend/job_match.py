"""Render evidence-linked job comparisons without persisting the submitted JD."""

import json
from pydantic import BaseModel, Field


class Match(BaseModel):
    requirement: str
    evidence: str
    source_ids: list[str]
    follow_up: str


class Comparison(BaseModel):
    items: list[Match] = Field(min_length=1, max_length=5)


def render(raw, cards, lang):
    result = Comparison.model_validate_json(raw)
    titles = {card["id"]: card["title"] for card in cards}
    labels = (
        ("Sources", "Follow up", "No documented evidence")
        if lang == "en"
        else ("资料", "可追问", "资料不足")
    )
    sections = []
    for i, item in enumerate(result.items, 1):
        cited = [titles[s] for s in item.source_ids if s in titles]
        sections.append(
            f"{i}. **{item.requirement}**\n{item.evidence if cited else labels[2]}\n{labels[0]} · {', '.join(cited) or labels[2]}\n{labels[1]} · {item.follow_up}"
        )
    return "\n\n".join(sections)
