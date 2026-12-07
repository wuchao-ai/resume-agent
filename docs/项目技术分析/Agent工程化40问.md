# AI 应用与 Agent 工程化 · 40 道深度技术问答

面向全栈开发工程师及 AI 应用 / Agent 工程化方向深度面试整理。全部题目严格围绕质量 AI 平台（Spring Boot + PostgreSQL + Python Worker）、嘉诚页面装配平台（NestJS + Vue 3 + Codex / DeepSeek Harness）与公开简历助手（FastAPI + ONNX MiniLM / Cloudflare Workers AI `@cf/baai/bge-m3`）已核实源码提炼，提供中英文双语题面、原理与边界拆解及对应知识卡映射（题号 `Q555`–`Q594`）。

| 题号范围 | 核心技术专题 | 所属项目 | 对应知识卡 |
| --- | --- | --- | --- |
| Q555–Q564 | 租约队列、接管边界与不可变快照缓存 | `quality-ai` | [`ai-lease-snapshot`](../../knowledge/cards/ai-lease-snapshot.md) |
| Q565–Q574 | 执行模式、MCP 实时鉴权与预算预留 | `quality-ai` | [`ai-mcp-budget-guard`](../../knowledge/cards/ai-mcp-budget-guard.md) |
| Q575–Q584 | AI 运行适配、提案校验修复与幂等回滚 | `low-code` | [`ai-proposal-repair`](../../knowledge/cards/ai-proposal-repair.md) |
| Q585–Q594 | 双端混合检索、版本防篡改与流式尾标状态机 | `resume-agent` | [`ai-hybrid-rag-tail`](../../knowledge/cards/ai-hybrid-rag-tail.md) |

## 四条高频连续追问路线（建议复习串联顺序）

- **高可靠异步任务与配置发布线（`Q555`–`Q564`）**：从 PostgreSQL `FOR UPDATE SKIP LOCKED` 同时捞取新任务和过期租约讲起，顺接 `attempt` 与 `epoch` 递增防晚到覆盖、`clock_timestamp()` 时钟选型、`dispatched` 副作用人工复核边界，再延展到草稿 `revision` 乐观锁、不可变 `config_snapshot` 冻结及 `SnapshotCache` 的 Redis 摘要校验回源。
- **多模式编排、实时权限与硬预算防线（`Q565`–`Q574`）**：先辨析 `pre_tool`、`agent`、`sequence` 三种模式边界，再讲清 `worker_tool_access` 七表交集在 `@wrap_model_call` 与 `gateway.invoke` 中的逐轮实时重检、`readOnlyTools` 与 `file_references` 纵深防御，最后落脚到轮数/Token 逐轮扣减及 SQLite `BEGIN IMMEDIATE` 最坏费用预留与断流不退回机制。
- **低代码多模型适配、强约束校验与原子提交线（`Q575`–`Q584`）**：从 `AIPageAgentRuntime` 统一抽象及 `shadow` 无副作用降级讲到 `PageChangeProposal` 三道验证关卡，深挖 `parseWithSingleRepair` 与 `AIRecoveryControllerService` 错误指纹定向修复循环，最终收束到视口自适应、`checkRenderQuality` 与 `commitAIPageChangeTransaction` 失败整轮回滚后置登记 `operationId`。
- **双端混合 RAG、流式尾标与幻觉抑制线（`Q585`–`Q594`）**：对比腾讯云本地量化 MiniLM + BM25 与 Cloudflare `@cf/baai/bge-m3` Int8 量化 + IDF 降级策略，展开 `evidenceVersion` SHA-256 防篡改校验、`EvidenceTail` 前缀缓冲状态机防 `[[SOURCES]]` 半截泄漏，以及 JD 模式禁止实时透传、Pydantic 强校验与“资料不足”覆写边界。

## 专题一：质量 AI 平台 · 租约队列、接管边界与不可变快照缓存（Q555–Q564）

参考知识卡：[质量 AI 平台 · 租约队列、接管边界与不可变快照缓存](../../knowledge/cards/ai-lease-snapshot.md)

### Q555 质量 AI 平台多 Worker 并发领取任务时，PostgreSQL FOR UPDATE SKIP LOCKED 如何同时覆盖新入队任务与租约过期任务？

When multiple workers poll the quality AI platform concurrently, how does PostgreSQL FOR UPDATE SKIP LOCKED claim both newly queued runs and expired leases?

execution.py 的 claim 在单个事务中使用 CTE 先检索 ai_run 表：条件同时匹配 (status='queued' AND least(available_at, deadline)<=now()) 的新入队/到点重试任务，以及 (status='running' AND lease_until<=now()) 的租约已过期任务，按 available_at, id 排序并 LIMIT 1 加上 FOR UPDATE SKIP LOCKED。SKIP LOCKED 让并发 Worker 自动跳过已被其他事务锁住的行而不产生锁等待，拿到唯一候选行后在同一语句的 UPDATE 中将其状态设为 running、递增 attempt 与 epoch，并用数据库 clock_timestamp() 设置新租约 lease_until。

### Q556 为什么 ai_run 的领取语句必须同时递增 attempt 和 epoch（租约代次），两者分别解决什么问题？

Why does the claim statement on ai_run increment both attempt and epoch simultaneously, and what distinct problems does each solve?

attempt 记录任务实际经历了多少次执行尝试，用于判断 MAX_ATTEMPTS（上限 3 次）与计算临时失败的指数退避时间（2**(attempt-1) 秒），并作为 run_step(run_id, attempt) 与附件临时状态 asset 的关联维度；epoch 则是单调递增的租约代次（lease epoch），每次被新 Worker 领取或接管都会加 1，专门用于隔离同一任务在不同执行者或不同代次间的并发写冲突，保证旧代次无法冒充新代次写入结果。

### Q557 心跳续租与结果回写时的条件栅栏（FENCE）如何防止 GC 停顿或网络抖动后“旧 Worker 晚到覆盖新 Worker 结果”？

How does the conditional FENCE on heartbeats and final writes prevent a slow or GC-paused old worker from overwriting a new worker's results?

execution.py 定义了统一栅栏条件 FENCE：id=%s AND epoch=%s AND status='running' AND lease_until>clock_timestamp()。后台心跳线程每 5 秒（lease/3）续租时带上 FENCE 与 deadline>clock_timestamp()；执行过程中的状态检查（prepare_step）、流式事件入库（Checkpoints._gate）以及最终 finish 持 FOR UPDATE 落库前全部必须命中该 FENCE。一旦原 Worker 停顿超过 15 秒租约并被新 Worker 接管，数据库中的 epoch 已经递增，旧 Worker 恢复后的任何续租或写回都会因条件不匹配而影响行数为 0，从而被直接拒收。

### Q558 为什么 execution.py 要用 PostgreSQL 的 clock_timestamp() 而不是 now() 或 Worker 本地时间来判断和续签租约？

Why does execution.py rely on PostgreSQL clock_timestamp() instead of now() or worker local wall-clock time for lease checks and renewals?

首先，分布式多台 Worker 机器之间存在时钟漂移风险，租约必须以共享数据库为单一可信时钟源；其次，在 PostgreSQL 中 now() 返回的是当前事务开始时刻的冻结时间（transaction_timestamp），若一个事务内包含耗时逻辑，now() 不会随真实流逝推进。clock_timestamp() 返回语句执行时的真实数据库墙钟时间，因此无论是续租更新 lease_until，还是 FENCE 检查 lease_until>clock_timestamp() 与 deadline<=clock_timestamp()，都能精确反映数据库此刻的真实时间。

### Q559 有副作用的步骤为什么必须在执行前先将 run_step 标记为 dispatched，接管时为何转入人工复核而不是直接重试？

Why must side-effecting steps record a dispatched marker in run_step before invocation, and why do takeovers route them to needs_review instead of retrying?

虽然数据库 FENCE 能拦截旧 Worker 晚到的结果写回，但它无法撤回旧进程已经发往外部系统的网络请求。因此对于不可幂等重放的副作用步骤，prepare_step(job, side_effect=True) 会先在持锁核对栅栏后向 run_step 写入 outcome='dispatched' 落盘标记（外部网关调用亦先写 gateway_call='dispatched'）。若进程在调用发出后、收到回执前失联或被取消，接管方检测到存在未决的 'dispatched' 记录时，无法确定外部写是否已经生效，直接重试会造成重复副作用，因此保守转入 needs_review 并落盘失败状态等待人工核查。

### Q560 如果演练在“派发前、已派发无回执、已记录结果”三个时点暂停原 Worker，接管方如何根据步骤记录判断后续动作？

In a takeover drill pausing the original worker before dispatch, after dispatch without receipt, or after recording results, how does the new worker decide the next step?

接管方拿到新 epoch 后不会盲目重跑，而是先查 run_step 与 gateway_call 等持久化步骤记录：一、在派发前暂停，库中无 'dispatched' 记录，prepare_step 校验通过后写入新标记并正常执行外部调用；二、在已派发但无回执时暂停，库中存在 'dispatched' 未决标记，若无可用的下游回执核查能力，prepare_step 返回 needs_review 终止自动重放；三、在已记录结果后暂停，若旧 Worker 已完成 finish 将 ai_run 置为 completed，任务不再满足 claim 条件；若已落盘步骤结果（如 dispatch_checkpoint）但未完成最终收口，可结合检查点复用既有结果。

### Q561 如果要让外部副作用步骤在断联接管后支持自动恢复而非一律人工复核，系统与下游分别必须满足什么契约？

What contracts must both the platform and downstream services satisfy to support automatic recovery instead of needs_review for side-effecting steps?

从质量 AI 平台当前设计与 gateway.py 的 callReceipts 机制来看，自动恢复必须满足三项前置契约：第一，平台侧为每次逻辑调用生成稳定确定的 call_id（如 uuid5(run_id, step_key)）并通过 Idempotency-Key 或元数据传递给下游；第二，下游必须支持按该标识做幂等重放，或提供独立的只读回执查询接口（对应 gateway.py 中配置的 callReceipts 端点 /receipts/{call_id}）；第三，下游保存幂等键与回执结果的保留窗口必须严格覆盖最长的租约过期与接管重试周期。缺少任一条件时仍只能退回 needs_review。

### Q562 模板管理台从草稿（draft）保存、测试运行到正式发布（publish），为什么要结合 revision 乐观锁与同版本测试门禁？

Why does TemplateController combine an optimistic revision lock with a matching test-run gate across draft saving, testing, and publishing?

TemplateController 在 save、test、publish、restore 等写操作中先对 template 行加 FOR UPDATE 行锁，并强校验客户端提交的 revision 与库内当前值相等，不等则抛出 409 STALE_REVISION，防止多人并发编辑草稿时后写覆盖前写。同时 publish 接口根据当前草稿重新冻结配置并计算规范化 SHA-256 digest，严格查询 run_config 与 config_snapshot，要求必须存在同一 template_key、同一 revision 且同一 digest、purpose='test' 且状态为 completed 的测试记录（否则报 409 SUCCESSFUL_CURRENT_TEST_REQUIRED），确保未经验证通过的草稿改动无法直接上线。

### Q563 为什么质量 AI 平台不让运行任务直接读取可变模板表，而是把配置冻结为不可变 JSONB 快照并保存摘要（digest）？

Why do runs reference an immutable JSONB config_snapshot with a SHA-256 digest rather than reading the mutable template table directly?

模板草稿支持持续编辑、绑定调整以及资源引用 :latest 的解析，如果在任务排队或长链路多轮执行期间直接读可变模板，会导致同一条 run 前后轮次看到不同提示词、模型或工具列表，彻底破坏可观测性与审计归因。因此 Catalog.freeze 在测试或发布时把所有模型、技能、专家和连接器版本全部钉死并展开到 resolved 字段，连同规范化 SHA-256 digest 存入不可变的 config_snapshot.config（JSONB）中。RunController 入队时通过 run_config 绑定具体的 snapshot_id，即使后续模板再改版或激活其他发布版本，存量运行始终严格使用当时冻结的配置。

### Q564 SnapshotCache 在读取发布快照时，如何结合 Redis 缓存、摘要校验与 PostgreSQL 回源保证高性能与防脏读？

How does SnapshotCache combine Redis caching, digest verification, and PostgreSQL fallback to ensure both low-latency reads and integrity?

RunController 创建生产运行前通过 SnapshotCache.load(releaseId, digest) 读取配置。它以 quality:snapshot:<release>:<digest> 为键查询 Redis（100ms 读超时）；命中后并非直接信任缓存内容，而是对取出的 JSON 重新计算 SHA-256，确认与数据库中查出的快照 digest 完全匹配才返回并累计 hits 计数，防止缓存篡改或内容错乱。若 Redis 未配置、缓存未命中、摘要校验失败或抛出 JedisException，则记录 cacheErrors 并无缝回源 PostgreSQL config_snapshot 表读取 config::text，反序列化并做规范化摘要校验后再以 setex(..., 3600, canonical) 异步式回填 Redis，实现高并发零阻塞降级。

## 专题二：质量 AI 平台 · 执行模式、MCP 实时鉴权与预算预留（Q565–Q574）

参考知识卡：[质量 AI 平台 · 执行模式、MCP 实时鉴权与预算预留](../../knowledge/cards/ai-mcp-budget-guard.md)

### Q565 质量 AI 平台工作台为什么拆分出 pre_tool、agent、sequence 三种执行模式，各自适应什么编排场景？

Why does the quality AI workbench separate pre_tool, agent, and sequence execution modes, and what workflows suit each?

在 dispatch.py 与 Catalog.freeze 中，这三种模式对应不同的控制权与确定性需求：pre_tool 模式下，Runtime 先按预设 tools 与固定参数 toolParameters 顺序拉取全部外部数据，再把汇聚结果一次性交给模型分析，适合输入来源固定、不允许模型自由发散调工具的标准化质检场景；agent 模式基于 create_deep_agent 与 PostgresSaver 构建多轮自主循环，由模型根据上下文按需多次调用 MCP 工具并自我修正，适合复杂排查；sequence 模式则按 steps 数组及其 after 拓扑依赖顺序串联 model、tool 与 script 步骤，适合多阶段确定性流水线。

### Q566 在 agent 模式下，为什么不在任务启动时一次性缓存工具列表，而要在 @wrap_model_call 和每次 gateway.invoke 时实时重检？

In agent mode, why does the worker re-evaluate tool permissions in @wrap_model_call and every gateway.invoke instead of caching them once at startup?

一个 Agent 任务可能持续数分钟甚至经历租约过期接管，在此期间管理员随时可能出于风控原因在控制台撤销某个连接器的 tool_grant 授权、禁用模板或停用某个调用方应用。因此 Runtime.agent 通过 @wrap_model_call 中间件 allowlist 在每一轮模型推理前重查数据库视图 worker_tool_access 动态过滤传给模型的工具列表，并在模型返回后复核其发起的 tool_calls 是否仍在当前可见集合中；进入 gateway.invoke 准备真正执行外部 MCP 调用前，再次在事务中核对租约与 authorize(db)，保证撤权能够即时拦截在途运行。

### Q567 PostgreSQL 视图 worker_tool_access 如何动态计算“模板白名单 + 主体权限 + 连接器授权”的运行时权限交集？

How does the worker_tool_access PostgreSQL view dynamically compute the intersection of template allowlist, caller/expert permissions, and connector grants?

V6__gateway.sql 定义的 worker_tool_access 视图将七张表实时 JOIN 在一起，使任意一环失效都会立即导致对应工具从结果集中消失：首先通过 run_config 关联 ai_run 与冻结的 config_snapshot，校验模板配置的 tools 数组确实包含目标 connector/tool；其次关联 template 与 client_app 及 template_binding，要求模板、调用方应用均处于 enabled=true 且两者绑定关系仍存在；再次关联 catalog_version 中启用态的 expert，检查其 dependencies 声明依赖该 connector；最后关联 tool_grant 授权表与启用态 connector，同时返回连接器定义的权威参数 schema 供 Worker 比对。

### Q568 除了工具清单交集外，工具网关对参数结构、附件文件引用和 MCP 读写属性还实施了哪些纵深防御？

Beyond the tool allowlist intersection, what defense-in-depth checks does the gateway enforce on arguments, file references, and MCP read-only constraints?

第一，参数双检：Worker 先用冻结快照里的工具 schema 执行 Draft202012Validator 本地校验，在 authorize(db) 中还核对视图返回库内实时 schema 与快照 schema 完全一致，防止连接器契约漂移；第二，文件越权防护：file_references 递归扫描工具入参中所有 fileId 与 fileIds 字段，并在授权事务内逐个核查是否存在于当前任务的 worker_file_access 视图中，阻断模型猜测或注入他人文件 ID；第三，只读强制与响应限流：mcp_lookup 在调用 streamable_http_client 前强制校验工具名位于部署端配置的 readOnlyTools 白名单内，返回后限制载荷不超过 maxToolResultBytes 与 maxBytes。

### Q569 在 agent 模式下开启 fixedAgentParameters 有什么安全作用？Worker 是如何防止模型绕过它的？

What security purpose does fixedAgentParameters serve in agent mode, and how does the worker prevent the model from bypassing it?

即使模型有自主决定何时调用工具的权力，业务上往往不允许模型随意改写诸如租户 ID、查询范围或环境标识等敏感参数（即防止提示词注入诱骗模型篡改参数越权读取）。当模板开启 fixedAgentParameters 且在 Catalog.freeze 时校验了预设 toolParameters 后，Runtime.agent 封装的暴露函数 invoke 在接收到模型生成的 **args 之后、调用 self.tool(ref, args) 之前，会执行 args.update(toolParameters.get(ref, {})) 强制用管理员配置的固定参数覆盖同名字段，随后再做 JSON Schema 校验与文件授权核对。

### Q570 Runtime 在多轮执行中如何逐轮扣减轮数、工具调用次数、时间与 Token 预算，避免长循环失控？

How does the runtime enforce and decrement round, tool-call, timeout, and output-token budgets across turns to prevent runaway agent loops?

Runtime 对每个执行实例在多个维度实施硬性逐轮门控：一、每次调模型前递增 self.rounds 并核对 maxModelRounds（超限抛 model_budget），LangGraph 亦受 4*maxModelRounds+12 的 recursion_limit 保护；二、每次调工具前递增 self.calls 并核对 maxToolCalls（超限抛 tool_budget）；三、若配置 maxTotalOutputTokens，每轮动态计算 remaining = total - self.output_tokens，将当轮请求上限收紧为 min(remaining, maxOutputTokens)，若余量耗尽抛 output_budget，每轮完成按实际 completion_tokens 累加；四、每次模型请求前用 tiktoken 检查 maxContextTokens/maxContextBytes，流式与 MCP 均套用 while_active 协程每 0.2s 轮询租约并执行 timeoutMs/toolTimeoutMs 硬超时。

### Q571 为什么 openai_budget.reserve 必须在 SQLite 的 BEGIN IMMEDIATE 写事务内按“全上下文 + 输出上限”最坏费用预留？

Why must openai_budget.reserve acquire a SQLite BEGIN IMMEDIATE write lock and reserve the worst-case cost of full context plus max output?

多 Worker 进程并发调用官方 OpenAI 模型时，如果只在调用前普通读取余额再扣减，两个进程可能同时读到“余额足够”而并发发出请求，导致总花销击穿月度上限 CAP（500 亿纳美元）。使用 SQLite BEGIN IMMEDIATE 会在事务一开头就获取写锁串行化同机所有进程的预算核验：在事务内统计当月 spend 表已占金额，结合 RATES 中对应模型的最大上下文窗口（如 gpt-6-luna 的 105 万、gpt-5.4-mini 的 40 万）与本次 max_completion_tokens 的最高标准单价算出最坏理论费用，确认 used + amount <= CAP 后写入唯一 ticket 票据再放行请求。

### Q572 结合余额 10、两笔各需 7 的并发推演，说明 reserve 事务锁超时和预留粒度如何影响系统安全性与可用性？

Using the example of a balance of 10 and two concurrent requests needing 7 each, how do transaction lock timeouts and reservation sizing affect safety and availability?

假设某月剩余可用额度为 10，两个 Worker 几乎同时各需预留 7：由于 BEGIN IMMEDIATE 写锁互斥，第一笔请求先进入事务写入额度 7 的票据并提交；第二笔拿到写锁后统计已占金额增加 7，看到剩余只有 3，因 3 < 7 而直接抛出 openai_monthly_budget 拒绝超支，而不是双双通过。如果第二笔等待写锁超过 sqlite3 5 秒超时（timeout=5）抛出 sqlite3.Error，gateway.py 会转为 openai_budget_unavailable 中止调用，此时尚未写入票据也就不会误占额度。此外在工程权衡上，按全上下文最高单价预留最安全但会降低并发吞吐，而过早释放或低估则可能漏放超额请求。

### Q573 当上游模型 SSE 流中途断开、超时或缺少有效 usage 时，为什么预算控制选择保留最坏预留而不是释放差额？

When an upstream model SSE stream drops early, times out, or lacks valid usage, why does the budget system keep the worst-case reservation instead of refunding it?

在流式响应中，token 用量通常只在流末尾靠近 [DONE] 时随 usage 字段返回；如果中途断网或超时，上游服务端实际上可能已经完成了大部分乃至全部推理生成并产生了真实计费。gateway.py 明确规定仅当收到 [DONE] 结束信号（done=True）时才调用 openai_budget.settle，且 settle 还会校验 prompt_tokens 和 completion_tokens 均为非负整数后才按实际阶梯单价（如 gpt-6-luna 在输入<=272000 时的优惠单价）更新 ticket 金额。一旦断流或 usage 无效，系统宁可把该笔票据保留在最坏预留额，也不把未确认花掉的钱重新放回可用额度被后续请求重复透支。

### Q574 对于模型与 MCP 外部调用，Worker 如何把预算预留、gateway_call 凭证表与 dispatch_checkpoint 检查点协同起来？

How does the worker coordinate budget reservations, the gateway_call ledger, and dispatch_checkpoint for external model and MCP calls?

每次外部调用都会经过 Checkpoints.call -> gateway.invoke 的统一管线：首先 Checkpoints.call 按 step_key（如 model/1、tool/1/connector:...）查询 dispatch_checkpoint，若已有成功检查点（如接管重放已走完的步骤）直接复用结果，避免重复调模型和重复扣预算；若无检查点，invoke 基于 uuid5(run_id, step_key) 生成幂等 call_id，先查 gateway_call 若曾处于 dispatched/needs_review 则走 recover（如查下游 receipt）否则走 action；调用前原子写 gateway_call='dispatched' 并核对权限，随后由 action 内部走 openai_budget 预留/结算或 mcp_lookup；成功后同步把结果与 usage_record 写入 dispatch_checkpoint 与 gateway_call='completed'。

## 专题三：嘉诚低代码 · AI 运行适配、提案校验修复与幂等回滚（Q575–Q584）

参考知识卡：[嘉诚低代码 · AI 运行适配、提案校验修复与幂等回滚](../../knowledge/cards/ai-proposal-repair.md)

### Q575 嘉诚 AI 页面搭建为什么要引入 AIPageAgentRuntime 统一抽象，如何抹平 Codex 与 DeepSeek Harness 的底层差异？

Why did Jiacheng AI page builder introduce the AIPageAgentRuntime abstraction, and how does it unify Codex and DeepSeek Harness runtimes?

平台需要同时支撑原生模型直连（native）、本地 DeepSeek Sidecar（deepseek-harness）与 Codex App Server（codex）多种后端代理引擎，不同引擎在进程通信、流式推送与内部工具调用格式上差异很大。因此后端抽象了统一的 AIPageAgentRuntime 接口与 AgentRuntimeEvent 事件联合类型（message.delta、activity、status、candidate.check、proposal.ready、completed）。CodexRuntime 包装协调器输出并注入版本与消耗累计；DeepSeekHarnessRuntime 则把 Sidecar 的会话流、validateCandidate 回调验证和 bridge.completed 统计信息全部转换为标准事件，使上层编排与前端 SSE 消费完全与具体模型运行时解耦。

### Q576 AIPageAgentRuntimeSelectorService 在什么严格条件下才允许从正式运行方式安全降级到 native？shadow 模式如何做到无副作用？

Under what strict conditions does AIPageAgentRuntimeSelectorService allow fallback to native, and how does shadow mode avoid side effects?

为避免同一任务在半途产生重复或不一致的页面操作，selector 中的 isSafeToFallback 设定了极其严格的降级条件：首先 deploymentEnvironment 不能是 production（生产环境必须 fail-closed），fallback 需配置为 native；其次 execution.candidateProduced 必须为 false（一旦已经产出过候选即禁止切换运行时），且运行未取消、未超截止时间、未耗尽 Token 预算；最后错误码必须属于 HARNESS_UNAVAILABLE、HARNESS_HANDSHAKE_FAILED 或 HARNESS_VERSION_MISMATCH 这类启动接入故障。至于 shadow 模式，consumeShadow 会复制一份隔离的空 operationIds 集合异步空跑旁路并将事件流全部丢弃，决不进入 proposal.ready、历史记录或前端 SSE。

### Q577 为什么 PageChangeProposal 不让大模型直接输出 Vue 源码或任意 JSON 修改画布，而要经历解码、Schema 与业务语义三道关卡？

Why does Jiacheng constrain AI output to PageChangeProposal through decoding, JSON Schema, and business validation instead of generating raw code or arbitrary JSON?

低代码平台核心资产是结构化页面 DSL 与组件目录，直接让模型写代码既无法在编辑器画布中继续拖拽编辑，也极易引入 XSS 或不可控样式。因此后端强制输出受控的 PageChangeProposal，并设立三层递进拦截：第一层由 AIProposalDecoder 从文本提取与清洗 JSON 并检查安全边界；第二层由编译后的 Ajv2020 校验器（含自定义 x-maxTotalComponents 关键字限制组件树总量）核验数据结构契约；第三层由 AIProposalBusinessValidatorService 核查协议与目录版本、组件白名单、嵌套权限、属性安全及画布基准修订号，把大模型自由生成的不确定性严格关进确定性护栏。

### Q578 AIProposalBusinessValidatorService 如何校验组件白名单、字段安全类型、父子嵌套以及跨步骤临时引用？

How does AIProposalBusinessValidatorService validate component allowlists, safe field types, nesting rules, and cross-operation temporary references?

验证器首先调用 simulateAIPageOperations 按操作顺序模拟构建画布节点映射，核查临时引用 node.ref 不得重复、引用的现有组件 ID 或前置步骤新建的 ref 在执行到该步时必须存在且未被删除；接着逐个检查节点 type 是否存在于目录清单且 status === 'enabled'；对每个字段先检查是否在 manifest.risk.forbiddenFields 黑名单中，再匹配 allowedProps/allowedStyles（或设计标准编译字段）的 valueType（严格验证 length 单位、安全 https/站内 url、color、枚举等），并调用 containsUnsafeContent 正则扫描拦截 script、javascript:、事件处理器、token 等危险字段或载荷；最后用 assertChildrenAllowed 检查父容器是否允许承载对应子组件类型。

### Q579 为什么提案校验与渲染检查前后都要核对 baseRevision === pageRevision 与 catalogVersion？

Why do validation and pre-commit render checks verify both baseRevision === pageRevision and catalogVersion?

AI 生成提案往往需要数秒甚至数十秒，在此期间用户可能手动修改、删除了画布上的组件，或者切换到其他页面。核对 proposal.baseRevision === pageRevision（以及在异步 checkRenderQuality 返回后通过 getCurrentRevision() 再次复核）能防止模型基于陈旧页面快照生成的 update_component 或插入操作覆盖人工最新编辑或命中已不存在的目标节点。而核对 catalogVersion 则确保前后端组件清单、属性规则与设计标准版本完全对齐，一旦平台后台更新或下架了组件定义，旧目录版本生成的提案会被立即识别为过期而拒绝应用。

### Q580 AIProposalParserService.parseWithSingleRepair 如何区分不可重试问题与可修复格式问题，并防止修复步跑偏？

How does AIProposalParserService.parseWithSingleRepair distinguish non-retryable errors from repairable format errors without drifting from user intent?

parseWithSingleRepair 先调用 AIProposalDecoder.decode 执行首次解码，若遇到输出长度超安全范围或 finishReason 等标为 retryable=false 的致命问题则立即抛出 AIProposalParseError 停止；仅当属于可修复的格式/Schema 缺损时，才把具体的 validationIssues 与 originalOutput 一并交给 ModelProposalFormatRepairer。修复器在零工具（tools: []）、强绑定 PAGE_CHANGE_PROPOSAL_SCHEMA 且系统提示词明确禁止改变用户意图、组件选择或操作含义的约束下执行单次修复，随后对修复输出重新解码。若第二次仍不合规就直接报错结束，成功则标记 repaired=true 并累加 repairUsage。

### Q581 在 Agent 运行链路中，AIRecoveryControllerService 如何结合错误指纹和修复预算决定打回重修、降级简化或交由用户？

Inside the agent runtime, how does AIRecoveryControllerService use error fingerprints and repair budgets to choose between targeted repair, simplification, or asking the user?

在 DeepSeekHarnessRuntime 的 validateCandidate 回调中，无论解析还是业务校验抛出可识别异常，都会提取统一格式的 RepairIssue 并通过 createRepairFingerprint 生成错误指纹，连同当前已用 repairAttemptCount、maxRepairAttempts、剩余 Token 与 deadlineAt 组成 AgentRunState 交给 AIRecoveryControllerService.decide。若在预算内且未出现连续重复指纹，控制器将具体 issue（含 safeRepairSuggestion 与可用目标提示）打回给 Sidecar 触发定向修复；一旦达到重复错误（repeated_error）或修复次数耗尽（repair_attempts_exhausted），只要非危险意图且非设计模式硬阻断，控制器会尝试通过确定性降级生成安全简化方案（use_simplified），否则构造 ask_user 选项提案或直接 stop 并附带诊断信息。

### Q582 除了静态结构校验，嘉诚为什么在前端事务提交前还要做根容器尺寸自适应、视觉 Lint 与 checkRenderQuality 渲染检查？

Beyond static schema validation, why does Jiacheng perform root viewport fitting, visual linting, and checkRenderQuality before committing to the canvas?

静态校验合法的组件树在真实浏览器视口下仍可能出现溢出撑爆画布、文字遮挡或隐藏层叠等视觉问题。因此 commitAIPageChangeTransaction 在编译出 draft 后分三步兜底：第一，仅当提案含 replace_page_children 整页替换且存在 viewport 时，把超出可用视口宽/高的 Flex 根节点固定像素维度收口为 100%（保留局部修改的原几何尺寸）；第二，运行确定性规则 lintAIPageCandidate 拦截 block 级视觉隐患；第三，调用可选的 checkRenderQuality 在真实渲染环境测量回归问题，若发生页面修订变化则拒绝、若存在阻塞级渲染问题则不触碰当前画布直接返回失败。

### Q583 前端 commitAIPageChangeTransaction 在更新画布、同步派生状态与记录撤销历史时，如何实现整轮原子回滚？

How does frontend commitAIPageChangeTransaction guarantee atomic rollback across canvas mutation, derived state sync, flushing, and history recording?

事务真正写入前，先用局部变量保存好修改前的引用 previousChildren = pageData.children 与 previousConfig = pageData.config。进入 beginTransaction() 的 try 块后，依次把画布替换为编译后的 draft.pageData.children 和 config，调用 synchronizeDerivedState() 同步组件索引等派生状态，await flushChanges() 等待界面响应式刷新落地，最后调用 recordHistory(previousPageData, draft.pageData) 写入撤销栈（返回 false 时主动抛错）。上述任一步抛出异常都会进入 catch 分支，立即把 pageData.children 与 config 恢复为 previousChildren 和 previousConfig，重新同步派生状态并再次 flushChanges()，确保失败后画布与撤销历史保持原样。

### Q584 为什么 operationId 登记和页面 revision 递增必须放在事务和历史记录全部成功退出之后？如何形成全链路幂等？

Why must recording the operationId and incrementing page revision wait until the transaction and history steps succeed, and how does end-to-end idempotency work?

如果在事务内提前把 operationId 加入 processedOperationIds 或提前递增 revision，一旦后续 flushChanges 或 recordHistory 失败触发回滚，用户即使重试同一合法提案也会被误判为 DUPLICATE_OPERATION 或版本冲突，导致再也无法应用。因此 commitAIPageChangeTransaction 将这两步严格放在 try/finally 正常退出之后执行。在全链路上，前端通过 processedOperationIds 防止单次页面会话重复提交，后端在 Codex/DeepSeek 运行时内用 execution.operationIds 防单次 run 重复产出，配合 AI 执行服务的认领/回执状态机，实现了生成、恢复与提交多环节的幂等防重。

## 专题四：简历助手 · 双端混合检索、版本防篡改与流式尾标状态机（Q585–Q594）

参考知识卡：[简历助手 · 双端混合检索、版本防篡改与流式尾标状态机](../../knowledge/cards/ai-hybrid-rag-tail.md)

### Q585 简历助手为什么同时维护腾讯云 Python 端与 Cloudflare Workers 边缘端两套混合检索实现，两者有哪些关键架构差异？

Why does the resume assistant maintain both a Tencent Cloud Python backend and a Cloudflare Workers edge search engine, and how do their retrieval designs differ?

两套实现共享同一份公开知识卡与审核题数据源以保证对外口径一致，但针对部署环境算力差异做了架构适配：腾讯云端运行完整 Python FastAPI 服务，借助 onnxruntime 在本地 CPU 离线和在线直接推理量化版多语言 MiniLM ONNX 模型（384 维），配合完整长度归一化的 BM25 算法做混合检索；Cloudflare 边缘 Worker 受限于 CPU 与包体积无法跑本地 ONNX，因此采用离线脚本预先调用 Workers AI @cf/baai/bge-m3 生成并 Int8 量化打包全量文档向量进 vectors.json，线上只对查询做一次嵌入计算并与词项 IDF 融合，在边缘低延迟下实现了同等级别的语义召回。

### Q586 腾讯云 Python 端（hybrid.py）如何把句向量、中文二元组 BM25 与主题别名信号融合为最终排序？

How does the Tencent Cloud Python backend (hybrid.py) fuse dense embeddings, Chinese bigram BM25, and topic signals into the final ranking?

hybrid.py 将检索拆为三路信号并用加权倒数排名融合（RRF 变体）：第一路稠密向量由本地 MiniLM（max_length=128，掩码均值池化+L2 归一化）计算余弦相似度得到 dense；第二路稀疏文本用 terms 函数对英文取小写词元、对中文按连续两字滑窗切片（bigram）并过滤停用词，套用带文档长度归一化的 BM25 公式（k1=1.2, b=0.75）计算 sparse；第三路统计 TOPICS 主题关键词命中数。若未限定项目，先过滤低分噪音，随后对三路各自按阈值过滤（dense>=0.25, sparse>=1.8, topic>=1）后排序（同分共享名次），按权重 2 / (4 + place) 与 1 / (4 + place) 累加融合分决定前 4 张返回卡片。

### Q587 Cloudflare 边缘端为什么对向量做 Int8 对称量化？当 Workers AI 服务限流或报错时系统如何降级？

Why does the Cloudflare edge backend apply symmetric Int8 quantization to vectors, and how does it degrade gracefully when Workers AI fails or rate-limits?

由于 Workers 边缘节点包体积与内存受限，直接将全量高维浮点向量矩阵打包入代码会导致体积膨胀。build-vectors.py 在构建阶段按每条向量各自绝对值最大值计算 scale = 127 / max(|v|)，将每个分量量化为 [-127, 127] 的单字节有符号整数并以 Base64 写入 vectors.json，运行时用 Int8Array 解包并现场计算范数做余弦相似度，在大幅压缩体积的同时保留了向量夹角关系。在 search.mjs 中，请求 JD 模式或命中审核题时直接跳过向量 API 节省配额；自由问答调用 ai.run('@cf/baai/bge-m3') 若触发异常或未绑定 ai，catch 分支会直接无感退回到纯词项 IDF（含 +4 主题别名加分与项目别名匹配）完成召回，不会中断问答流程。

### Q588 为什么腾讯云端在 build_index 时要为每张卡片分别编码“正文、中文描述、英文描述、双语审阅题面”四类向量再取最大值？

Why does build_index on Tencent Cloud encode separate vectors for card body, Chinese description, English description, and reviewed bilingual questions before taking the element-wise maximum?

如果把标题、长正文和各种中英文检索描述拼接成一整段后再过截断长度为 128 的 MiniLM 编码器，长卡片后面的核心细节或英文描述会被直接截断，且多主题混杂会互相稀释句向量表征。因此 build_index 刻意将“标题+正文”、“中文检索描述”、“英文检索描述”各自独立编码为三组向量矩阵，另外将引用不超过 2 张卡片的审阅题中英文题面也独立编码为 question_vectors（命中相似度>=0.50 时参与提升对应首卡得分），取各路余弦相似度的逐卡最大值作为 dense。这样即使用户用口语化或全英文换说法提问同一故障，也能精准命中核心证据卡。

### Q589 对于 interviews.json 中的已审核面试题，supported 函数如何利用 SHA-256 evidenceVersion 防止答案陈旧或篡改？

For reviewed interview entries in interviews.json, how does the supported function use SHA-256 evidenceVersion to guard against stale or tampered answers?

interviews.py 在启动时对 interviews.json 中英文题面做 NFKC 规范化、小写化并剔除非字母数字字符后建立精确匹配字典。当用户提问命中审核题后，服务端并不会无条件信任历史预设答稿，而是调用 supported(entry, cards) 核验：先确认 entry['sources'] 列出的全部卡片当前都在公开集合中，再按原顺序抽取每张卡的 (id, source, body) 三元组做 JSON 序列化并计算 SHA-256 摘要前 20 位，强制要求等于 entry['evidenceVersion']。只要对应知识卡的正文或出处被修改了一处标点，摘要即不匹配，app.py 立即将 entry 置空并回退到基于最新卡片的自由 RAG 检索，杜绝引用过期事实。

### Q590 在 SSE 流式问答中，为什么不能用简单的字符串 replace('[[SOURCES]]') 隐藏参考标记，而必须设计 EvidenceTail 状态机？

In SSE streaming responses, why can't simple string replacement hide [[SOURCES]], and why is the EvidenceTail state machine required?

大模型输出的 SSE 分片边界完全随机，[[SOURCES]] 这 11 个字符或卡片 ID（如 ai-lease-snapshot）极可能被劈在相邻两个 chunk 中（例如前一片以 '[[SOU' 结尾，后一片以 'RCES]] ai-lease-snapshot' 开头）。如果对每个 chunk 单独做 replace，前半截 '[[SOU' 会被当成普通文本直接吐给前端导致界面出现乱码泄漏；而如果整段缓冲等到流结束再输出，又会彻底丧失流式首字响应体验。EvidenceTail 通过最小前缀暂存机制，只在缓冲区末尾匹配到候选 token 的真前缀时短暂扣留那几个可疑字符，正常正文字符一律零延迟放行。

### Q591 EvidenceTail.feed 状态机在遇到不完整标记前缀、正文中夹带卡片 ID 以及模型漏写 [[SOURCES]] 直接换行输出 ID 时分别怎么处理？

How does EvidenceTail.feed handle partial marker prefixes, inline card IDs in prose, and omitted [[SOURCES]] markers followed by newline-delimited IDs?

EvidenceTail 在构造时将 '[[SOURCES]]'、所有 '\n' + card.id 以及裸 card.id 按长度降序编译成统一正则。每次 feed(chunk) 时：一、若此前已进入 footer 态，说明正文已结束，直接把当前分片拼入 self.footer 并返回空串截断下发；二、拼接 pending + chunk 扫描正则，若命中 '[[SOURCES]]' 或 '\n' + card.id（兼容模型漏写标记直接换行吐 ID 的异常格式），则输出匹配前的正文并将后续全部收归 footer 后直接返回；三、若正文中夹带裸 card.id，则记录进 inline 列表并即时替换为人类可读的卡片 title；四、对残余文本检查末尾 1 至最大 token 长度减 1 个字符是否为任意候选 token 的前缀，仅暂存最短可疑尾缀到 pending，其余立即输出，流结束后再冲刷残留 pending。

### Q592 如果大模型完全忘记在结尾附上 [[SOURCES]] 和卡片 ID，EvidenceTail 如何兜底识别出回答实际依据了哪些卡片？

If the model omits [[SOURCES]] and all card IDs entirely, how does EvidenceTail recover the actual supporting cards?

当流结束且常规 sources() 解析（合并 inline 与 footer 中的小写连字符 ID）为空时，Python 端在 visible=True 的情况下走两条兜底（app.py 第 271-274 行）：若命中审核题或总共只召回 1 张卡，直接使用本次 cards；否则调用 tail.mentioned_sources 从完整回答中提取长度>=4 的英文技术标识符以及 5 字/8 字连续中文片段，与各卡片正文做交集并扣除其他卡片也命中的共享词，只要存在唯一英文标识符、>=8 字中文独有匹配或两个不重叠的 5 字短引文，就判定引用了该卡片。Cloudflare 端（evidence.mjs）则在 sources(visibleText) 中通过匹配卡片标题、英文标识符和 10 字独有中文切片完成同等兜底。

### Q593 在 JD 岗位对照模式（mode='jd'）下，系统在证据池范围、流式控制和结构化校验上做了哪些专门设计来抑制幻觉？

In JD comparison mode (mode='jd'), how do evidence scoping, streaming suppression, and schema validation work together to prevent hallucinations?

在 mode='jd' 时，系统执行四重防线：第一，检索层传入空查询串加载全量公开卡片作为完整核验池，且 store.reserve 不落盘访客提交的 JD 原文（coverage 记为 not_applicable）；第二，系统提示词明确把 JD 视为纯数据，要求只对比 3–5 项核心需求、严格区分语言并禁止把学习兴趣推演成生产经历；第三，向 OpenAI 传入 response_format={'type': 'json_object'}，并在流式接收阶段对 jd 分支只缓存 parts 不实时下发分片，防止未校验或超限的半成品 JSON 泄露到界面；第四，收到 [DONE] 后由 job_match.render 用 Pydantic Comparison 模型（items 限制 1–5 项）强校验 JSON，并将 source_ids 过滤为本次真实存在的卡片标题，若某需求有效引用为空则强制覆写为“资料不足 / No documented evidence”并附上可追问问题后再一次性渲染输出。

### Q594 从 AI 工程的事实边界（Grounding）角度看，简历助手是如何防止模型编造未记录指标或混淆职责归属的？

From a grounding perspective, how does the resume assistant prevent fabricating undocumented metrics or misattributing ownership?

系统从数据层、提示词层和可观测层协同收紧事实边界：在数据层，公开检索仅读取 status='public' 的已审阅知识卡，且每张卡严格标注 kind（contribution 个人职责 vs project 项目整体）与源码/职责出处；在提示词层，明确要求“仅当卡片显式写明个人职责时才归属到吴超、不得从技术笔记或学习兴趣推断生产经验、不得编造或推算未记录的性能/故障率百分比”；在可观测层，analytics.coverage 对包含“成功率、故障率、节省多少”等指标追问自动标记 insufficient，对询问“负责/分工”却未命中 contribution 卡的标记 partial，配合 author 审阅面板与 knowledge_version 摘要追踪，确保每次口径变更与回答覆盖度都可核验。
