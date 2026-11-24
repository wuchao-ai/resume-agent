+++
id = "quality-gateway"
project = "quality-ai"
title = "质量 AI 平台 · GPT 接入"
kind = "contribution"
status = "public"
source = "质量 AI 平台 worker/gateway.py 与本人职责确认"
reviewed = 2026-11-24
+++

吴超负责 GPT 接入。Python 通过 httpx 发起带 Bearer 鉴权的 Chat Completions 请求，逐段读取 SSE 并提取最终 token 用量，处理超时和不完整响应。
