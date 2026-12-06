# Design

## Context

`resume-agent` 采用审核清单 `knowledge/public.json` + Markdown 证据卡 + 双语审核题库 `knowledge/interviews.json`（带 SHA-256 `evidenceVersion` 校验）的架构。此前已为嘉诚低代码平台沉淀 10 个专题共 50 道深问（`Q125`–`Q174`）。本次为北汽 BQMS 后端工程（`bqms-admin`）沉淀 10 个专题共 100 道深问（`Q175`–`Q274`）。

## Goals / Non-Goals

- **Goals**
  - 保持既有 `Q001`–`Q174` 及原有 4 张 `bqms-*` 业务卡不变，避免破坏既有证据哈希与回归测试。
  - 新增 10 张高内聚、边界清晰的后端专题卡，每张卡支撑 10 道深度技术问答，明确区分工程源码实现与个人参与职责边界。
  - 同步生成面向日常自学的《北汽 BQMS 后端 100 问》文档（含中英题面、原理解析与源码文件行号定位）。
  - 双端（腾讯云 CVM + Cloudflare Workers）同步部署并公网验收。
- **Non-Goals**
  - 不修改数据库 Schema、会话机制或预算扣费逻辑。
  - 不收录任何内网 IP、数据库账号密码、密钥或客户隐私数据。

## Decisions

1. **十张专题卡与百问一一映射**：按 `bqms-datasource`（Q175–Q184）、`bqms-clickhouse`（Q185–Q194）、`bqms-shiro-auth`（Q195–Q204）、`bqms-aop-dict`（Q205–Q214）、`bqms-workflow`（Q215–Q224）、`bqms-async-excel`（Q225–Q234）、`bqms-storage-doc`（Q235–Q244）、`bqms-gateway-sign`（Q245–Q254）、`bqms-es-job`（Q255–Q264）、`bqms-domain-arch`（Q265–Q274）组织，每道题单源精确绑定对应专题卡，确保 `build-vectors.py` 与 `hybrid.py` 将全部 100 对双语题面纳入单卡示例向量增强自由提问召回。
2. **检索词表无冲突扩展**：在 `backend/search.py` 的 `PROJECTS["bqms"]` 中仅增加具有项目区分度的词项（如 `bqms-admin`、`clickhouse`、`fastdfs`），而把技术细节词项放入新增 10 张卡片对应的 `TOPICS[card_id]` 与 `backend/hybrid.py` 的 `DESCRIPTIONS`，避免干扰 `erp-java`、`logistics-tms`、`quality-ai` 等既有跨项目检索测试。
3. **推荐题轮换衔接**：在 `frontend/src/interviewPrompts.ts` 前段轮换批次（索引 12–15 区间）放入首道后端深问 `Q175`，保持 `Q001`–`Q100` 相对顺序与 `Q101`、`Q125` 既有批次断言完全兼容。
