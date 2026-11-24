+++
id = "quality-execution"
project = "quality-ai"
title = "质量 AI 平台 · 任务执行"
kind = "contribution"
status = "public"
source = "质量 AI 平台 worker/execution.py 与本人职责确认"
reviewed = 2026-11-24
+++

吴超负责 Python Worker。任务领取时取得租约，执行中续租并记录结果；租约过期后允许接管。接管要结合已有步骤状态，不能把未知外部调用直接当作失败重试。
