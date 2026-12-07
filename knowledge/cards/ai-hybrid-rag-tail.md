+++
id = "ai-hybrid-rag-tail"
project = "resume-agent"
title = "简历助手 · 双端混合检索、版本防篡改与流式尾标状态机"
kind = "project"
status = "public"
source = "简历助手公开实现 · backend/app.py、backend/hybrid.py、backend/interviews.py、backend/evidence.py、backend/job_match.py 与 ops/cloudflare/search.mjs、evidence.mjs、build-vectors.py"
reviewed = 2026-12-07
+++

吴超独立设计并实现公开简历助手的全栈 RAG 工程链路，涵盖腾讯云 Python FastAPI 后端与 Cloudflare Workers 边缘端两套同口径检索与流式引用体系。

在双端混合检索对比上，腾讯云端（`backend/hybrid.py`）在本地加载量化版多语言 MiniLM ONNX 模型（`model_quantized.onnx` 与 `tokenizer.json`，截断长度 128，经掩码均值池化与 L2 归一化得到 384 维句向量），构建索引时对每张卡片分别编码“标题+正文”、“中文检索描述”、“英文检索描述”及“关联卡片不超过 2 张的审核题双语题面”四路矩阵并取逐卡最大相似度作为稠密分 `dense`；稀疏路对中文按二字滑窗（bigram）、对英文按小写词元构建倒排统计并计算带文档长度归一化的 BM25 分数；再结合 `PROJECTS` 项目别名、`TOPICS` 主题词命中及多轮上下文继承，按倒数排名加权融合（`dense` 权重 2、`sparse` 与 `topic` 各权重 1，平滑常数 4）。Cloudflare 边缘端（`ops/cloudflare/build-vectors.py` 与 `search.mjs`）为适应无本地 ONNX 运行时的边缘环境，离线调用 Workers AI `@cf/baai/bge-m3` 对卡片正文、分句描述与审阅题面生成向量，按每条向量绝对值最大值 `scale = 127 / max(|v|)` 做对称 Int8 量化并 Base64 编码打包进 `vectors.json`；线上请求在非 JD 模式且未命中预设审阅题时才实时调用一次 `ai.run("@cf/baai/bge-m3")` 生成查询向量计算余弦相似度，与中文二元组/英文词项 IDF 打分及 `TOPICS` 别名加分融合；当 Workers AI 不可用或限流报错时，自动降级为纯词项 IDF 与别名召回，保证边缘检索可用性。

在预设审核题与防篡改校验上，`backend/interviews.py` 将 `interviews.json` 中每道双语审核题的中英文题面经 NFKC 规范化与去标点小写后建立精确映射索引。收到提问并命中审核题后，服务端并不盲目返回旧答案，而是调用 `supported(entry, cards)` 校验当前公开知识库是否包含全部 `entry["sources"]`，并按顺序提取 `(id, source, body)` 三元组序列化计算 SHA-256 摘要前 20 位，强制要求与 `entry["evidenceVersion"]` 完全一致；一旦底层卡片正文或出处发生修订或撤回，校验立即失效并自动回退为基于最新公开卡片的自由 RAG 检索，避免展示过期口径。

在流式输出与 `EvidenceTail` 尾标状态机上，非 JD 模式要求模型在回答末尾附加 `[[SOURCES]]` 及空格分隔的卡片 ID（用于前端展示引用来源，且不准在正文中暴露内部 ID）。由于 SSE 分片随时可能把 `[[SOURCES]]` 或某个 `card-id` 劈成两半，且模型偶有省略 `[[SOURCES]]` 直接换行输出 ID 的情况，`EvidenceTail`（Python 与 JS 双端实现）维护 `pending` 字符缓冲区、`footer` 收集态与按长度降序编译的正则模式：每次 `feed(chunk)` 合并 `pending + chunk` 扫描，一旦进入 `footer` 态即吞掉后续分片返回空串；若匹配到 `[[SOURCES]]` 或 `\n<card-id>` 则立即切入 `footer` 态截断尾标；若正文中直接出现独立 `<card-id>` 则即时替换为卡片人类可读 `title` 并记录内联引用；对残余文本尾部 `1 .. max_token_len - 1` 个字符检查是否为任意候选 token 的前缀，仅将可疑后缀暂存 `pending` 留待下一分片核对，从而在不阻塞正常段落流式吐字的前提下杜绝半截 `[[SOURCES]]` 泄漏到前端。流结束时冲刷残留 `pending`，若模型漏写尾标则通过 `mentioned_sources` 匹配回答中的唯一英文标识符或连续中文片段（Python 端 5/8 字片段且需独立命中、JS 端 10 字片段及标题命中）兜底补全引用来源。

在 JD 岗位对照模式上，当请求 `mode="jd"` 时，检索层跳过项目过滤直接加载全量公开卡片，且 `store.reserve` 不持久化访客提交的 JD 文本（`search.mjs` 亦标记 `coverage = "not_applicable"`）。服务端向模型注入防注入约束（将 JD 仅视为数据、最多对比 3–5 项核心要求、严格按文档归属区分语言且禁止把学习兴趣或技术笔记编造为生产经验），同时开启 OpenAI `response_format: {"type": "json_object"}` 并抑制流式分片直接下发；待收到 `[DONE]` 后，后端使用 Pydantic `Comparison`（`items` 限制 1–5 项）校验证据 JSON，`job_match.render` 过滤 `source_ids` 仅保留本次实际存在的卡片标题，若某项无有效支撑卡片则强制覆写为“资料不足 / No documented evidence”并附带一条具体“可追问”问题后一次性输出。
