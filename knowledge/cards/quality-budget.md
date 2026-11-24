+++
id = "quality-budget"
project = "quality-ai"
title = "质量 AI 平台 · 费用控制"
kind = "contribution"
status = "public"
source = "质量 AI 平台 worker/openai_budget.py 与本人职责确认"
reviewed = 2026-11-24
+++

吴超负责预算控制。调用前在 SQLite 事务中按最坏费用预留，返回用量后结算，断流或用量未知时保留预留。简历助手有独立的每月 20 美元预算。
