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
reserve 在 SQLite 的 BEGIN IMMEDIATE 写事务中统计当月已占用金额，检查上限并写入唯一预留票据；估算包含输入上下文和本次输出上限。settle 用原票据和实际输入、输出 token 更新金额，缺少有效用量时保留预留。

并发推演：余额 10，两笔请求各需 7。第一笔写入票据后第二笔应看到剩余 3；如果等待写锁超时，这笔请求还没有预留凭据。可用两条独立连接比对票据数量和已占金额，再模拟第一笔返回用量、断流两种结局。预留过于保守会降低调用可用性，过早释放则可能重复分配同一额度。以上数字是演算示例。
