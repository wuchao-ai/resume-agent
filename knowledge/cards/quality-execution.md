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
PostgreSQL 中，claim 用 FOR UPDATE SKIP LOCKED 选取一条可运行或租约到期的记录，更新状态并递增 attempt 和 epoch。续租和后续写入以任务 ID、代次、运行状态及有效租约为条件。接管方先检查步骤记录；有副作用的步骤在执行前记为 dispatched，未确认的调用转入复核。
