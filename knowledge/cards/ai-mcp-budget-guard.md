+++
id = "ai-mcp-budget-guard"
project = "quality-ai"
title = "质量 AI 平台 · 执行模式、MCP 实时鉴权与预算预留"
kind = "contribution"
status = "public"
source = "质量 AI 平台 worker/dispatch.py、worker/gateway.py、worker/openai_budget.py、backend/src/main/java/local/quality/Catalog.java 与 V6__gateway.sql"
reviewed = 2026-12-07
+++

吴超负责质量 AI 平台调度运行时、GPT/MCP 网关接入及预算控制模块。平台支持在同一套冻结快照与检查点框架下运行三种执行模式，并在每次外部调用前对权限交集与预算余量执行硬拦截。

在工作台执行模式编排上，`Catalog.freeze` 校验并冻结 `mode` 为 `pre_tool`、`agent` 或 `sequence` 三种之一，由 `dispatch.py` 的 `Runtime.run` 统一分派。`pre_tool` 模式先按快照 `tools` 列表及固定参数 `toolParameters` 顺序执行全部工具，将汇总结果作为输入交由模型做单次分析，适合上下文确定、不允许模型自主发散调用的质检判定；`agent` 模式基于 `create_deep_agent` 与 `PostgresSaver` 检查点器构建多轮智能体循环，由 `DispatchModel` 暴露可见工具供模型按需调用 MCP 工具与自我迭代；`sequence` 模式则按 `steps` 数组的 `after` 依赖拓扑顺序执行 `model`、`tool` 与确定性 `script` 步骤，将上游节点输出精准路由给下游步骤。

在工具网关实时重检与权限交集上，数据库视图 `worker_tool_access`（`V6__gateway.sql`）每次查询都会实时关联七张表，计算四层约束的交集：模板配置中声明的工具（`config_snapshot.config->'tools'`）、模板与调用方均处于启用态且存在绑定（`template.enabled`、`client_app.enabled`、`template_binding`）、专家配置已声明依赖该连接器（`catalog_version` 中 `expert` 的 `dependencies`），以及主体授权表 `tool_grant` 和启用态连接器（`connector`）提供的准确参数 `schema`。在 `agent` 模式下，`@wrap_model_call` 中间件 `allowlist` 会在每一轮模型调用前重查 `worker_tool_access` 并校验与快照 `schema` 完全一致，动态过滤传给模型的工具列表，并在模型返回后再次核对 `tool_calls` 未越界。进入 `gateway.invoke` 执行真实外部调用前，会先在 PostgreSQL 事务内通过 `_gate(db)` 校验租约与取消状态、写入 `gateway_call` 标记，再调用 `authorize(db)` 实时重检 `worker_tool_access`（以及参数中所有 `fileId`/`fileIds` 对应的 `worker_file_access` 文件授权）；此外 `mcp_lookup` 通过 `streamable_http_client` 调用 MCP 工具前还会检查部署绑定配置中的 `readOnlyTools` 白名单，禁止通过该链路调用写操作工具；若 `agent` 模式开启 `fixedAgentParameters`，Worker 还会用预设参数强制覆盖模型入参以防参数注入越权。

在多维预算扣减与最坏费用预留上，`Runtime` 在每轮交互前递增并拦截 `maxModelRounds`（`model_budget`）和 `maxToolCalls`（`tool_budget`）；若配置了 `maxTotalOutputTokens`，每轮动态计算剩余额度 `min(remaining, maxOutputTokens)` 作为当轮输出上限，归零即抛出 `output_budget`。请求发送前 `model_reply` 用 `tiktoken` 检查上下文 Token 与字节上限，流式读取过程中 `while_active` 每 0.2 秒轮询租约并控制 `timeoutMs`/`toolTimeoutMs`，同时累计响应字节截断超限响应（`maxBytes`/`maxToolResultBytes`）。针对官方 OpenAI 通道，`openai_budget.reserve` 在 SQLite `BEGIN IMMEDIATE` 写事务内汇总当月 `spend` 表已占用金额（单位为整型纳美元 `nano-US dollars`），按当前模型最大上下文窗口与 `max_completion_tokens` 的最高单价算出本次调用的最坏理论费用，确认未超过月度上限 `CAP` 后写入唯一 `ticket` 票据；只有当流式响应完整收到 `[DONE]` 结束信号且拿到合法整型 `prompt_tokens`/`completion_tokens` 时，`settle` 才按实际用量（含 `gpt-6-luna` 分段单价规则）把票据金额更新为真实花费；一旦发生网络断流、超时或响应缺少 `usage`，系统有意保留该笔最坏预留额度不予退回，以宁可保守冻结也不超支的原则防止并发漏洞穿透预算上限。
