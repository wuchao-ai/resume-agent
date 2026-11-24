from .knowledge import load_public

PROJECTS = {
    "low-code": ("低代码", "装配", "low-code", "low code"),
    "logistics": ("物流", "logistics", "tms"),
    "insurance": ("保险", "insurance"),
    "quality-ai": ("质量", "quality", "worker", "租约", "预算", "budget"),
}
TOPICS = {
    "quality-execution": ("worker", "执行", "租约", "lease", "接管"),
    "quality-gateway": ("gpt", "模型", "gateway", "用量"),
    "quality-budget": ("费用", "预算", "cost", "budget", "扣费"),
}


def retrieve(question, previous_projects=()):
    text = question.casefold()
    projects = [p for p, words in PROJECTS.items() if any(w in text for w in words)]
    if not projects:
        for index, ordinal in enumerate(("第一个", "第二个", "第三个", "第四个")):
            if ordinal in text and index < len(previous_projects):
                projects = [previous_projects[index]]
                break
    projects = projects or list(previous_projects) or list(PROJECTS)
    cards = [c for c in load_public() if c["project"] in projects]
    cards.sort(key=lambda c: -sum(w in text for w in TOPICS.get(c["id"], ())))
    return cards, projects
