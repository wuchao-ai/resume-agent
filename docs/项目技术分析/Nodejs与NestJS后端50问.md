# Node.js 与 NestJS 后端 · 50 道深度技术问答

面向 Node.js / TypeScript 后端与全栈工程师深度面试整理。内容围绕嘉诚低代码页面装配平台（NestJS 8.x + TypeORM + MySQL/PostgreSQL + Ajv + SSE + Prometheus/Playwright）、狮桥私域移动接口（NestJS + TypeORM + MySQL）与力码保险中介中间层（Koa/Express + TypeScript）真实技术实践提炼，题号为 `Q465`–`Q514`。各专题均严守已公开材料与既有知识卡事实边界，不编造未核实的性能百分比或生产吞吐数字。

| 题号范围 | 核心技术专题 | 对应知识卡 |
| --- | --- | --- |
| Q465–Q474 | NestJS 请求管线、DTO/Ajv 双层校验与统一异常边界 | [`node-nestjs-pipeline`](../../knowledge/cards/node-nestjs-pipeline.md) |
| Q475–Q484 | TypeORM 事务批量写入、QueryBuilder 调优与并发乐观锁 | [`node-typeorm-tx`](../../knowledge/cards/node-typeorm-tx.md) |
| Q485–Q494 | 第三方 API 资源中心、OpenAPI 鉴权边界与可观测性接入 | [`node-openapi-resource`](../../knowledge/cards/node-openapi-resource.md) |
| Q495–Q504 | 力码多保司接口差异收敛、Node.js BFF 聚合与 TS 契约治理 | [`node-bff-insurer`](../../knowledge/cards/node-bff-insurer.md) |
| Q505–Q514 | AI 构建 SSE 流式代理、断开清理与 Playwright/Fixtures 回归体系 | [`node-sse-e2e`](../../knowledge/cards/node-sse-e2e.md) |

## 三条高频连续追问路线（建议复习串联顺序）

- **NestJS 架构分层与双层校验线**：从 `Q465` 模块边界划分讲到 `Q466` 请求生命周期顺序，顺接 `Q467`–`Q470` `ValidationPipe` 与 `Ajv` 分工及单次修复，再切入 `Q471` `401/403` 守卫区分与 `Q472`–`Q473` SSE 跳过包装和异常边界收敛。
- **TypeORM 数据一致性与并发控制线**：从 `Q475`–`Q477` `QueryBuilder` 交集检索、摘要投影与一对多分页，切入 `Q478`–`Q480` 既有 `Promise.all`/`Promise.any` 隐患与 `QueryRunner` 事务改造，再落到 `Q481`–`Q484` 乐观锁 `version`、页面修订号、私域状态 CAS 及狮桥库边界澄清。
- **开放能力、多保司 BFF 与流式验收线**：从 `Q485`–`Q490` 第三方 API 资源代理防 SSRF 与 OpenAPI 凭证隔离、`Q491`–`Q494` `prom-client` 低基数标签与 SkyWalking 排查，串联到 `Q495`–`Q504` 力码保司适配器与 TS 契约，最后以 `Q505`–`Q514` SSE 代理断开清理及 Playwright/fixtures 一致性体系收尾。

## NestJS 请求管线、DTO/Ajv 双层校验与统一异常边界

### Q465 嘉诚低代码平台的 NestJS 后端如何划分模块边界并避免模块间循环依赖？

How does the NestJS backend in Jiacheng's low-code platform separate modules and avoid circular dependencies?

服务端按业务域拆分为页面配置、组件资源、第三方 API 资源、项目权限与 AI 构建等独立 Module，每个模块内部严格遵循 Controller、Service、DTO 与 Entity 分层。跨模块协作只通过模块 exports 暴露必要服务，控制器不直接越层操作其他模块实体，从而控制依赖方向并减少循环依赖。

参考卡片　[`node-nestjs-pipeline`](../../knowledge/cards/node-nestjs-pipeline.md)

### Q466 一个 HTTP 请求进入 NestJS 管线后，Guard、Interceptor、Pipe 与 ExceptionFilter 的执行顺序是怎样的？

What is the execution order of Guard, Interceptor, Pipe, and ExceptionFilter for a request in NestJS?

入站请求先经路由匹配并进入 Guard 完成认证与权限校验，通过后执行前置 Interceptor（记录请求上下文与耗时），再进入 ValidationPipe 完成参数转换和校验，随后调用 Controller 与 Service 执行业务；正常返回时经后置 Interceptor 统一包装响应，任意阶段抛出异常则直接转入全局 ExceptionFilter 统一处理。

参考卡片　[`node-nestjs-pipeline`](../../knowledge/cards/node-nestjs-pipeline.md)

### Q467 既然已经用 ValidationPipe 和 class-validator，为什么还要在嘉诚后端引入 Ajv 校验 JSON Schema？

Why introduce Ajv JSON Schema validation on top of ValidationPipe and class-validator in the Jiacheng backend?

两者覆盖不同形态的数据契约：ValidationPipe 配合 class-validator 适合校验结构相对固定的接口入参、嵌套 DTO 与基础字段类型；而页面 JSON DSL、组件属性配置以及 AI 生成的 PageChangeProposal 属于高度动态且深层嵌套的结构，使用 Ajv 依据动态 JSON Schema 校验更灵活，且可与组件白名单及修订号语义检查衔接。

参考卡片　[`node-nestjs-pipeline`](../../knowledge/cards/node-nestjs-pipeline.md)

### Q468 在 NestJS ValidationPipe 中开启 whitelist 和 forbidNonWhitelisted 各自解决什么问题？

What problems do whitelist and forbidNonWhitelisted solve in NestJS ValidationPipe?

开启 whitelist 后，校验管道会自动剥离 DTO 中未通过装饰器声明的冗余字段，防止调用方传入未预期属性污染下游 Service 或 TypeORM 更新；在此基础上开启 forbidNonWhitelisted 会直接拒绝携带非法多余字段的请求并抛出校验错误，避免静默丢弃字段掩盖前后端联调时的字段名拼写或契约偏差。

参考卡片　[`node-nestjs-pipeline`](../../knowledge/cards/node-nestjs-pipeline.md)

### Q469 为什么在服务端使用 Ajv 时要对 JSON Schema 进行预编译并缓存校验函数？

Why precompile and cache Ajv validator functions instead of compiling schemas on every request?

Ajv 的编译过程会解析 Schema 语法树并动态生成校验函数，开销远高于执行校验本身。在初始化或 Schema 注册阶段预编译并缓存 validate 函数后，每次请求与 AI 候选校验只需直接执行已编译函数，既减少请求延迟和 CPU 抖动，也能避免频繁生成函数带来的额外内存压力。

参考卡片　[`node-nestjs-pipeline`](../../knowledge/cards/node-nestjs-pipeline.md)

### Q470 当 AI 生成的页面变更提案未通过 Schema 校验时，NestJS 管线和修复链路如何协同处理？

How do the NestJS pipeline and repair flow handle an AI page-change proposal that fails schema validation?

解析与 Ajv 校验会先区分错误性质：对于不可重试的致命问题（如权限越界或根本不合规的指令）立即报错拒收；对于可修复的结构或字段格式错误，将原始输出连同具体校验错误信息交给修复链路重试解码一次，同时仍需通过组件白名单、布局嵌套与页面修订号检查后才能进入后续流程。

参考卡片　[`node-nestjs-pipeline`](../../knowledge/cards/node-nestjs-pipeline.md)

### Q471 NestJS 的 JwtAuthGuard 与 RbacGuard 如何利用装饰器元数据区分 401 和 403 响应？

How do JwtAuthGuard and RbacGuard use decorator metadata to distinguish 401 from 403 responses?

控制器或路由方法通过自定义装饰器标记匿名放行或所需权限标识，Guard 借助 Reflector 读取方法与类级别的元数据。JwtAuthGuard 优先核对令牌有效性，无令牌或令牌过期失效返回 401 未认证；通过身份认证后，RbacGuard 再比对用户角色权限与路由所需权限，权限不足时返回 403 禁止访问。

参考卡片　[`node-nestjs-pipeline`](../../knowledge/cards/node-nestjs-pipeline.md)

### Q472 如果全局注册了统一响应包装 Interceptor，遇到 SSE 流式推送接口会发生什么问题，如何规避？

What happens when a global response-wrapping Interceptor meets an SSE streaming endpoint, and how do you avoid it?

统一包装 Interceptor 默认把控制器返回值改写为标准 JSON 封套对象，若作用在 SSE 端点上会破坏 text/event-stream 的分帧协议或提前截断流式写入。规避方式是在流式路由上标记跳过包装的自定义元数据让 Interceptor 放行，或使用原生响应流控制并显式绕过通用 JSON 包装。

参考卡片　[`node-nestjs-pipeline`](../../knowledge/cards/node-nestjs-pipeline.md)

### Q473 全局 ExceptionFilter 如何设计统一的异常边界，同时避免泄露内部数据库或代码堆栈？

How does a global ExceptionFilter enforce a unified error boundary without leaking internal database details or stack traces?

全局 ExceptionFilter 统一捕获 HttpException、ValidationPipe 参数校验明细、数据库唯一键冲突及未知运行时异常，将其归一化为只包含标准错误码、可读提示与 requestId 的结构化错误响应。内部详细堆栈和原始 SQL 仅写入服务端日志供排查，不向客户端响应体透传。

参考卡片　[`node-nestjs-pipeline`](../../knowledge/cards/node-nestjs-pipeline.md)

### Q474 如何对 NestJS 的 ValidationPipe、Guard 和 ExceptionFilter 编写可重复的自动化集成验证？

How can you build repeatable integration tests for NestJS ValidationPipe, Guard, and ExceptionFilter?

可结合 Jest 与 Supertest 启动 Nest 测试模块（挂载与生产一致的全局 Pipe、Guard、Interceptor 与 ExceptionFilter），针对合法载荷、多余未声明字段、缺失令牌、越权角色及数据库冲突模拟请求，直接断言返回的 HTTP 状态码与归一化错误码结构是否符合契约。

参考卡片　[`node-nestjs-pipeline`](../../knowledge/cards/node-nestjs-pipeline.md)

## TypeORM 事务批量写入、QueryBuilder 调优与并发乐观锁

### Q475 PageService 同时支持按标签和所属项目筛选页面时，TypeORM QueryBuilder 是如何组合查询条件的？

How does PageService combine tag and project filters in TypeORM QueryBuilder when listing pages?

PageService 先分别从标签关联查询目标资源 ID 集合、从项目关联查询目标页面 ID 集合，再在 QueryBuilder 中把标签条件放入 where、把项目条件通过 andWhere 串联。当两个筛选条件同时传入时，SQL 取两者的交集；排查空列表时应分别核对两组 ID 集合及交集是否为空。

参考卡片　[`node-typeorm-tx`](../../knowledge/cards/node-typeorm-tx.md)

### Q476 为什么嘉诚的页面分页查询只投影摘要字段而不选择 pageData，打开编辑时才查详情？

Why does the paginated page list project only summary columns without pageData, fetching full details only on edit?

低代码页面的 pageData 保存完整组件树、属性与样式 JSON，体积远大于元信息。列表分页只投影 ID、名称、路径与预览地址等摘要字段，可减少数据库大字段 I/O、降低网络传输与 JSON 序列化开销；仅在进入编辑器时再按页面 ID 查询完整配置。

参考卡片　[`node-typeorm-tx`](../../knowledge/cards/node-typeorm-tx.md)

### Q477 在 TypeORM 中对一对多关联使用 leftJoinAndSelect 并分页时，为什么容易出现条数失真，应如何处理？

Why can leftJoinAndSelect with pagination distort page sizes in TypeORM, and how should it be handled?

直接对一对多联表查询使用普通 SQL LIMIT 会按连接后的子表行数截断，导致主实体数量不足一页。TypeORM 的 take/skip 会内部拆成先查主表分页 ID 再回表关联的两阶段查询；在复杂关联场景中也可显式拆分为先分页查询主表 ID 集合、再按 ID 批量加载关联数据。

参考卡片　[`node-typeorm-tx`](../../knowledge/cards/node-typeorm-tx.md)

### Q478 既有实现里使用顺序写入、Promise.all 删除或 Promise.any 保存成员关联，在故障时会产生什么问题？

What consistency risks arise in existing code paths that use sequential writes, Promise.all deletes, or Promise.any for member saves?

顺序写入或仅用 Promise.all 并发删除多个关联表时，如果某一步失败，已完成的操作不会自动回滚，可能留下孤儿关系或页面与项目归属不一致；而先清旧关系再对多条保存使用 Promise.any 时，只要其中一条成功接口就可能提前返回，其余写入仍在后台运行或部分失败。

参考卡片　[`node-typeorm-tx`](../../knowledge/cards/node-typeorm-tx.md)

### Q479 如何使用 TypeORM QueryRunner 或 transaction 保证页面与项目、标签关系批量写入的原子性？

How do you use TypeORM QueryRunner or transaction to guarantee atomic batch writes across page, project, and tag relations?

通过 dataSource.transaction 或 QueryRunner 手动开启事务，把清理旧标签关联、清理旧项目关联、重建新关联以及更新页面主表全部绑定到同一个事务提供的 EntityManager 实例上执行。任一 SQL 失败即抛出异常触发整体回滚，确保不会出现只删旧关系却未写新关系的中间态。

参考卡片　[`node-typeorm-tx`](../../knowledge/cards/node-typeorm-tx.md)

### Q480 为什么在 TypeORM 数据库事务持锁期间严禁同步调用外部 HTTP 接口？

Why should you avoid synchronous external HTTP calls while holding a TypeORM database transaction?

外部 HTTP 请求耗时不可控且可能出现网络超时，若嵌套在数据库事务内部，会长时间占用连接池连接并持续持有行锁或间隙锁，引发同表并发更新阻塞甚至连接池耗尽。正确做法是在外部调用完成后再开启短事务落库，或在事务提交后再异步触发外部通知与状态推送。

参考卡片　[`node-typeorm-tx`](../../knowledge/cards/node-typeorm-tx.md)

### Q481 嘉诚 AI 执行服务中的 version 乐观锁条件更新如何解决多窗口同时恢复的任务冲突？

How does the optimistic version conditional update in Jiacheng's AI execution service prevent conflicts when two tabs resume concurrently?

服务端保存或认领执行记录时，在更新语句中同时匹配记录 ID 与读取到的期望 version（WHERE id = :id AND version = :expectedVersion），并检查数据库返回的受影响行数。若两个窗口同时发起恢复，先提交的一方会推进 version，后到的一方因受影响行数为 0 而被拒绝，避免并发覆写执行状态。

参考卡片　[`node-typeorm-tx`](../../knowledge/cards/node-typeorm-tx.md)

### Q482 AI 变更链路中的 pageRevision 基准校验与 24 小时 operationId 去重窗口各自承担什么职责？

What distinct roles do pageRevision verification and the 24-hour operationId deduplication window play in AI page changes?

pageRevision 校验解决“数据陈旧”问题，确保提案生成期间若画布已被人工修改，基于旧基准修订生成的提案不会直接覆盖最新内容；而用户、页面与 operationId 组合键的 24 小时去重窗口解决“重复提交与重放”问题，防止同一操作在网络重连或重试时被反复应用。

参考卡片　[`node-typeorm-tx`](../../knowledge/cards/node-typeorm-tx.md)

### Q483 狮桥私域小程序和 App 的状态提交接口如何防止并发请求重复推进同一条业务状态？

How do state-submission endpoints in Shiqiao's private-domain mini-program and app prevent duplicate state transitions?

在 NestJS + TypeORM + MySQL 的提交与状态更新接口中，可在事务内采用带前置状态的 CAS 条件更新（WHERE id = :id AND status = :expectedStatus）校验影响行数，或在关键状态变更前加行级悲观锁（pessimistic_write），保证同一业务单据在并发重试下只会被成功推进一次。

参考卡片　[`node-typeorm-tx`](../../knowledge/cards/node-typeorm-tx.md)

### Q484 为什么在介绍狮桥经验时，不能把私域移动接口的 TypeORM + MySQL 架构直接套用为 TMS 轨迹存储方案？

Why should the TypeORM + MySQL stack from Shiqiao's mobile apps not be cited as the storage architecture for TMS GPS trajectories?

在狮桥项目中，NestJS、TypeORM 与 MySQL 服务于私域小程序和 App 的查询、提交与业务状态接口；而 TMS 调度页面的车辆定位与历史轨迹涉及独立接口联调，现有公开记录并未确认 TMS 轨迹点采用的存储引擎、索引或采样频率，因此两者的存储架构不可混为一谈。

参考卡片　[`node-typeorm-tx`](../../knowledge/cards/node-typeorm-tx.md)

## 第三方 API 资源中心、OpenAPI 鉴权边界与可观测性接入

### Q485 嘉诚的第三方 HTTP API 资源中心是如何让低代码页面屏蔽外部接口差异的？

How does Jiacheng's third-party HTTP API resource center shield low-code pages from external API differences?

平台把地图、地理编码等开放 HTTP 接口注册为标准化资源元数据，在服务端集中定义请求地址、方法、鉴权方式、入参映射模板、响应字段提取与错误语义。低代码页面配置只需绑定平台分配的 resourceId 和输入表达式，无需在前端硬编码外部 URL 或适配不同厂商的字段结构。

参考卡片　[`node-openapi-resource`](../../knowledge/cards/node-openapi-resource.md)

### Q486 由服务端资源代理统一发起第三方 HTTP 请求时，在密钥保护与防 SSRF 上需要注意哪些边界？

What security boundaries must a server-side API resource proxy enforce for credential protection and SSRF prevention?

敏感凭证（如 API Key、签名密钥）全部加密存放在服务端资源表，代理请求时再解密注入请求头或签名参数，避免下发给浏览器泄露；同时针对用户可配置的外部目标 URL，必须在发起请求前校验允许的协议、域名白名单并拦截内网及保留 IP 段，防止代理沦为 SSRF 跳板。

参考卡片　[`node-openapi-resource`](../../knowledge/cards/node-openapi-resource.md)

### Q487 当外部开放 API 的返回字段结构或鉴权参数发生微调时，资源中心如何把影响控制在最低范围？

When an external API changes its response fields or auth parameters, how does the resource center contain the impact?

由于低代码页面仅依赖资源中心定义的内部标准输出字段和 resourceId，外部接口升级或变更参数格式时，只需在资源中心调整该资源的入参模板、鉴权适配器或响应映射规则，重新映射为原有内部输出契约即可，引用该资源的各个已装配页面无需逐一修改和重新发布。

参考卡片　[`node-openapi-resource`](../../knowledge/cards/node-openapi-resource.md)

### Q488 OpenAPI 对外开放应用管理模块是如何管理 appKey/appSecret 凭证并防止请求重放的？

How does the OpenAPI management module handle appKey/appSecret credentials and prevent request replay attacks?

外部应用注册后签发 appKey 与 appSecret，密钥明文仅在生成或重置时展示一次，服务端只保存不可逆摘要或加密密文；外部调用需凭此换取短期访问令牌或随请求附带时间戳、随机数 Nonce 与摘要签名，服务端校验时间窗与 Nonce 唯一性后放行，从而抵御凭证泄露与重放。

参考卡片　[`node-openapi-resource`](../../knowledge/cards/node-openapi-resource.md)

### Q489 嘉诚平台内部用户的 RBAC 鉴权与 OpenAPI 对外应用鉴权在模型和校验链路上有什么区别？

How do internal user RBAC authorization and external OpenAPI application authentication differ in Jiacheng's platform?

内部用户登录态依托用户、项目、角色及菜单按钮权限模型（由 ProjectAuthService 按用户和项目解析权限集合，并与组件申请审批分离）；而 OpenAPI 面向无人工会话的第三方系统接入，通过独立的应用凭证守卫校验应用启用状态、接口 Scope 与绑定项目范围，两者凭证来源与校验入口互不混用。

参考卡片　[`node-openapi-resource`](../../knowledge/cards/node-openapi-resource.md)

### Q490 如何防止已注册的外部 OpenAPI 应用越权读取或修改未授权项目的数据？

How do you prevent an authorized external OpenAPI application from accessing or modifying resources of unbound projects?

OpenAPI 守卫在验签或验证访问令牌确认应用身份后，不能仅凭应用有效就全局放行，还必须核对请求路径或参数中的项目标识是否位于该应用显式绑定的授权项目集合及接口 Scope 内，并将项目隔离条件注入后续 Service 查询中，拦截跨项目越权操作。

参考卡片　[`node-openapi-resource`](../../knowledge/cards/node-openapi-resource.md)

### Q491 接入 Prometheus（prom-client）采集接口指标时，为什么严禁把 userId 或 pageId 放入 label？

Why should high-cardinality identifiers like userId or pageId never be used as Prometheus metric labels with prom-client?

Prometheus 每组不同的 label 组合都会生成一条独立时间序列。若把 userId、pageId 或 requestId 等高基数标识写入标签，随用户和页面增长会导致时间序列数量呈指数级膨胀，拖垮内存与存储检索性能。应改用路由模板、HTTP 方法、状态码及资源类型等有限枚举作为标签。

参考卡片　[`node-openapi-resource`](../../knowledge/cards/node-openapi-resource.md)

### Q492 除业务接口耗时与错误率外，prom-client 的默认指标还能帮 Node.js 服务排查哪类性能退化？

Beyond request latency and error rates, what runtime regressions can prom-client's default metrics reveal in a Node.js service?

开启 collectDefaultMetrics 后可采集 Node.js 进程的事件循环延迟（Event Loop Lag）、堆内存分配趋势、垃圾回收（GC）停顿时长及活跃句柄数。当大体积页面 JSON 解析、同步计算阻塞主线程或定时器/事件监听未释放引发内存泄漏时，能从这些默认指标中提前发现异常波动。

参考卡片　[`node-openapi-resource`](../../knowledge/cards/node-openapi-resource.md)

### Q493 SkyWalking 链路追踪与日志中的 requestId 怎样配合定位跨模块或第三方超时问题？

How do SkyWalking distributed traces and requestId logs work together to diagnose slow queries or third-party timeouts?

当监控告警发现某接口耗时升高时，可通过告警时段的 traceId 或日志 requestId 在 SkyWalking 调用链中查看各 Span 耗时分布，快速区分慢在控制器校验、TypeORM 数据库 SQL 执行，还是第三方 API 资源出站调用，再回到对应模块的详细日志排查具体入参或异常堆栈。

参考卡片　[`node-openapi-resource`](../../knowledge/cards/node-openapi-resource.md)

### Q494 为 NestJS 服务暴露 Prometheus /metrics 抓取端点时，应设置哪些安全与性能边界？

What security and performance boundaries should be applied when exposing a Prometheus /metrics endpoint in NestJS?

在安全上应通过网关隔离或内网白名单限制 /metrics 仅允许监控采集器访问，避免向公网暴露内部路由分布与运行时状态，并可从通用业务鉴权及响应包装拦截器中排除该端点；在性能上保持指标内存直写与文本快速序列化，避免在采集回调中触发阻塞型数据库查询。

参考卡片　[`node-openapi-resource`](../../knowledge/cards/node-openapi-resource.md)

## 力码多保司接口差异收敛、Node.js BFF 聚合与 TS 契约治理

### Q495 在力码保险中介平台对接多家保险公司时，保司接口主要存在哪些工程差异？

What major engineering differences did Lima face when integrating insurance application and underwriting APIs across multiple insurers?

差异主要集中在四个维度：一是流程步数与异步形态不同（单步直出与预核保、投保、支付回调、出单拆步）；二是字段命名、日期金额单位及证件/职业编码体系不统一；三是报文协议与加解密签名方式各异（JSON 与表单或 XML）；四是错误返回机制混杂（非 2xx 状态码与 HTTP 200 内嵌业务拒保码）。

参考卡片　[`node-bff-insurer`](../../knowledge/cards/node-bff-insurer.md)

### Q496 力码的 Node.js（Koa / Express）中间层如何用适配器模式收敛多家保司的接口差异？

How did Lima's Node.js (Koa / Express) middleware use the adapter pattern to unify diverse insurer APIs?

中间层对上层 React 表单提供统一的内部投保与核保契约，下层按保司编码路由至独立适配器模块。出站时适配器把标准内部模型转换为目标保司的专属字段、字典编码及签名格式；入站时再把回包状态与核保提示归一为一致的前端消费模型，将差异隔离在适配层。

参考卡片　[`node-bff-insurer`](../../knowledge/cards/node-bff-insurer.md)

### Q497 在力码平台中，Node.js 中间层与后端 Java 业务服务分别承担哪些职责边界？

How were responsibilities split between the Node.js middleware and backend Java services at Lima?

Node.js（Koa / Express）中间层聚焦面向前端的协议适配、多接口聚合、字段与编码转换及响应模型裁剪，让 React 表单消费稳定结构；而核心投保单持久化、承保状态机流转及账务级业务规则等重事务逻辑仍由后端 Java 服务承担，两者配合完成产品接入联调。

参考卡片　[`node-bff-insurer`](../../knowledge/cards/node-bff-insurer.md)

### Q498 当某家保司把投保拆成预核保、正式投保和出单多步接口时，Node.js 中间层如何对前端聚合？

When an insurer splits underwriting and policy issuance into multiple sequential APIs, how does the Node.js middleware aggregate them?

中间层在服务端按保司要求的顺序编排多步调用（例如先校验参数与预核保、取得流水号后再发起正式投保），将中间态上下文收敛在适配器流程中，只向 React 页面返回聚合后的标准化阶段状态与结果数据，避免前端直接编排多段依赖请求带来的状态碎片化。

参考卡片　[`node-bff-insurer`](../../knowledge/cards/node-bff-insurer.md)

### Q499 为什么保司接口返回 HTTP 200 时在业务上仍可能是投保失败，中间层应如何处理？

Why can an insurer response with HTTP 200 still represent an underwriting failure, and how should the middleware handle it?

许多外部保司网关仅把 HTTP 200 表示为网络报文已送达网关，真正的核保拒绝或要素错误写在响应体的嵌套状态字段或自定义错误码中。因此适配器不能仅判断 HTTP 状态码，必须解析业务状态字段与回包结构，将其统一映射为明确的业务失败状态和可读提示再交给前端。

参考卡片　[`node-bff-insurer`](../../knowledge/cards/node-bff-insurer.md)

### Q500 力码前端与 Node.js 中间层如何通过 TypeScript 契约与运行时校验防止数据模型漂移？

How do TypeScript contracts and runtime assertions prevent schema drift between Lima's frontend and Node.js middleware?

团队用 TypeScript 定义统一的投保请求载荷、核保状态枚举与标准错误模型，使前端页面与中间层在编译期共享严格类型约束；由于第三方保司接口位于编译边界之外，中间层同时在适配器出入口叠加运行时结构校验，一旦外部字段缺失或类型异常即及时捕获并触发兜底转换。

参考卡片　[`node-bff-insurer`](../../knowledge/cards/node-bff-insurer.md)

### Q501 在中间层统一转换保司异常错误码时，为什么必须区分可重试系统故障、业务拒绝和契约异常？

Why must middleware error normalization distinguish retryable system faults, underwriting rejections, and contract mismatches?

三类异常对应的处置策略截然不同：网络超时或保司限流属于可重试系统故障，适合提示稍后重试或有限重试；核保规则不通过或资料有误属于业务拒绝，需把明确原因透传页面引导用户修改；而未知字段结构属于契约漂移异常，必须立即告警排查同时向用户返回安全兜底提示。

参考卡片　[`node-bff-insurer`](../../knowledge/cards/node-bff-insurer.md)

### Q502 当已接入的保司微调字段层级或编码表时，为什么力码的 React 投保页面通常无需改动？

Why can Lima's React application forms usually remain untouched when an insurer adjusts field nesting or code tables?

因为 React 表单只面向中间层暴露的统一内部模型工作，并不直接消费各家保司的原始字段名或内部编码字典。只要在 Node.js 适配层更新该保司的字段映射与编码转换逻辑，保持输出给上层的标准化数据结构不变，前端页面与动态校验规则就能继续稳定运行。

参考卡片　[`node-bff-insurer`](../../knowledge/cards/node-bff-insurer.md)

### Q503 评审新保司接入质量时，如何用两组对照样例验证中间层的出站映射与异常转换？

How can two test cases verify outbound mapping and error normalization when onboarding a new insurer?

第一组给不同保司适配器输入相同的标准投保意图，分别比对生成的出站报文结构与字典编码是否准确无误；第二组模拟网络送达但被保司核保拒绝的回包，检查适配器是否能准确提取拒保语义、转换为统一错误模型并在前端页面正确呈现用户反馈。

参考卡片　[`node-bff-insurer`](../../knowledge/cards/node-bff-insurer.md)

### Q504 如果某款新保险产品要求投保人页面新增一个业务选项，纯靠 Node.js 适配层能彻底吸收这个差异吗？

If a new insurance product requires an additional policyholder selection, can the Node.js adapter layer absorb that difference alone?

不能完全由适配层替代。纯字段命名或编码映射差异可以在 Node.js 适配层内部收敛；但如果业务本身新增了需要投保人感知和选择的交互要素，则必须在产品配置及上层 React 表单交互与动态校验中同步表达该差异，再由适配层将用户选择映射为保司所需参数。

参考卡片　[`node-bff-insurer`](../../knowledge/cards/node-bff-insurer.md)

## AI 构建 SSE 流式代理、断开清理与 Playwright/Fixtures 回归体系

### Q505 嘉诚 AI 构建的 SSE 代理接口为什么需要设置 X-Accel-Buffering: no 等特定响应头？

Why does the SSE proxy endpoint for Jiacheng's AI builder need headers like X-Accel-Buffering: no?

除了常规的 Content-Type: text/event-stream、Cache-Control: no-cache 与 Connection: keep-alive 外，Nginx 等反向代理默认会对上游响应开启缓冲，导致流式事件被攒批延迟甚至等生成结束才一次性下发。设置 X-Accel-Buffering: no 可禁用代理缓冲，确保每个增量事件实时推达编辑器。

参考卡片　[`node-sse-e2e`](../../knowledge/cards/node-sse-e2e.md)

### Q506 SSE 长连接在经过网关空闲超时或偶发断网后，服务端如何维持连接并支持增量续读？

How does the SSE server keep connections alive across gateway idle timeouts and support resuming missed events after a disconnect?

服务端一方面周期性发送 SSE 注释心跳帧（保持连接活跃而不触发前端业务数据解析），避免被中间代理因空闲超时切断；另一方面为推送事件附带递增游标或事件编号，使客户端断线重连后能够携带游标继续读取未消费的执行进度事件。

参考卡片　[`node-sse-e2e`](../../knowledge/cards/node-sse-e2e.md)

### Q507 当用户在前端点取消、关闭页面或服务端触发超时时，SSE 代理怎样终止上游模型调用？

How does the SSE proxy abort the upstream model stream when a user cancels, closes the tab, or hits a server timeout?

运行管理器通过同一个 AbortController 统一关联前端主动取消、HTTP 请求对象的 close 断开监听以及执行超时定时器。任一条件触发都会立即调用 abort()，将取消信号传播到上游模型流式请求以中止生成、避免空耗 Token，并释放相关定时器和流资源。

参考卡片　[`node-sse-e2e`](../../knowledge/cards/node-sse-e2e.md)

### Q508 任务收尾 close 清理用户互斥索引时，为什么要先核对 activeRunByUser 是否仍指向当前 runId？

Why must the close cleanup verify that activeRunByUser still points to the current runId before removing the user lock?

如果旧任务被取消后其异步流收尾略微延迟，而用户在此期间已经发起了新任务并覆盖了 activeRunByUser 中的映射，此时旧任务若无条件删除 userId 键，就会误删新任务的并发互斥保护。先比对当前索引值是否等于本 runId 再删除，可彻底避免竞态误删。

参考卡片　[`node-sse-e2e`](../../knowledge/cards/node-sse-e2e.md)

### Q509 目前用进程内 Map 维护单用户活动任务索引有哪些局限，多实例部署时应如何调整？

What are the limitations of tracking active user runs with an in-process Map, and what changes for multi-instance deployment?

进程内 Map 只能在单 Node.js 实例内保证同一用户的并发互斥与运行查询，若服务水平扩展为多实例且请求被负载均衡打到不同节点，另一实例无法感知已有活动任务，进程重启也会丢失内存状态。多实例部署时需将互斥锁与运行状态索引外置到 Redis 等共享协调存储中。

参考卡片　[`node-sse-e2e`](../../knowledge/cards/node-sse-e2e.md)

### Q510 嘉诚的 Playwright 多视口 E2E 回归脚本主要针对低代码页面验证哪些核心质量指标？

What core layout and runtime checks do Jiacheng's multi-viewport Playwright E2E scripts verify on low-code pages?

脚本在桌面端与移动端等多组真实浏览器视口下加载低代码页面与生成产物，重点校验容器是否存在横向溢出（内容宽度超出视口）、核心交互控件是否可见且未被遮挡、关键流程操作是否可正常触发，同时捕获页面运行期间未处理的控制台错误与异常。

参考卡片　[`node-sse-e2e`](../../knowledge/cards/node-sse-e2e.md)

### Q511 AI 变更渲染验收与 Playwright 多视口回归之间在设计思路上有什么共同关注点？

What shared concern connects AI change render verification and Playwright multi-viewport regression checks?

两者都强调不能脱离真实渲染视口尺寸凭静态 JSON 断言布局正确：多视口 Playwright 检查直接暴露不同宽度下的溢出与遮挡问题，而 AI 渲染检查则在视口变化或报告摘要不匹配时主动重测（最多尝试三轮），防止用过时视口下的测量结果批准新画布。

参考卡片　[`node-sse-e2e`](../../knowledge/cards/node-sse-e2e.md)

### Q512 为什么在低代码后端工程中要专门维护 fixtures 测试语料库来支撑回归脚本？

Why maintain a dedicated fixtures corpus alongside automated consistency scripts in the low-code backend?

fixtures 语料库固化了覆盖合法页面配置、越界嵌套结构、格式修复样例、边界特殊字符及权限异常场景的标准化输入输出样本。配合自动化脚本执行时，每次修改协议解析、代码生成或代理逻辑都能用同一组可控语料快速重放断言，把高成本人工点检转为可重复的命令验收。

参考卡片　[`node-sse-e2e`](../../knowledge/cards/node-sse-e2e.md)

### Q513 嘉诚低代码后端的一组一致性检查脚本主要覆盖哪四个关键工程边界？

Which four engineering boundaries are covered by the consistency check scripts in Jiacheng's low-code backend?

该组一致性脚本聚焦四个维度：一是 AI 协议结构与组件白名单校验（含单次修复规则），二是 SSE 代理事件帧格式、缓冲控制与中止清理行为，三是会话及检查点记录的 Schema 完整性，四是接口鉴权与越权注入等安全边界，确保页面或协议改动后能立即定位失败检查项。

参考卡片　[`node-sse-e2e`](../../knowledge/cards/node-sse-e2e.md)

### Q514 线上遇到 SSE 流式推送提前终止时，如何依据服务日志与状态区分是超时、客户端断开还是上游报错？

When an SSE stream terminates early in production, how can logs and runtime state distinguish timeout, client disconnect, and upstream error?

排查时应对照三个信号源：请求 close 事件触发时间与 AbortController 中止来源标记（区分客户端主动关闭连接还是服务端定时器触发超时）、上游模型 HTTP 状态码与流读取异常日志，以及运行审计记录中的最终结果码和已推送事件游标，从而精确定位中断归因。

参考卡片　[`node-sse-e2e`](../../knowledge/cards/node-sse-e2e.md)
