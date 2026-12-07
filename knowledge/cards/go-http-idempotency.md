+++
id = "go-http-idempotency"
project = "go-engineering"
title = "Go HTTP 服务工程 · net/http 分层、超时限流与幂等事务边界"
kind = "technical"
status = "public"
source = "Go net/http 与 database/sql 事务工程原理；吴超 Go 后端能力框架（仅限技术原理阐述，非公网集群交付证明）"
reviewed = 2026-12-07
+++

本卡片用于解释 Go 服务端与并发工程原理；吴超本人已确认的 Go 项目交付范围为 Yansu Desktop 本地桌面应用后端，本卡片不代表公网 Go 微服务集群生产交付或线上性能指标。Go 标准库 `net/http` 的接口极度克制，通过合理的分层、中间件超时保护与数据层幂等/事务边界控制，可以构建清晰且防重放的 HTTP 业务服务。

在标准库体系下，`http.Handler` 与适配器 `http.HandlerFunc` 构成统一的请求处理契约，中间件本质上是接收并返回一个 `http.Handler` 的高阶函数，自然形成外层切面（日志、Panic 恢复、TraceID 注入、限流、超时、鉴权）逐层包裹内层路由的洋葱模型。业务代码通常划分为三层：Handler 层负责参数绑定校验、上下文提取与状态码/统一响应包装；Service 层封装核心业务状态流转、幂等判定与事务编排；Repository 层专注 `database/sql` 参数化查询与数据映射，避免将 SQL 细节或事务连接泄漏到 HTTP 表达层。

生产级 Go HTTP 服务绝不能直接裸调全局默认的 `http.ListenAndServe` 与 `http.DefaultClient`。默认的 `http.Server` 没有配置任何读写超时，面对慢速攻击（Slowloris）或异常不关闭的客户端连接会长期占满文件描述符与 Goroutine；因此必须显式构造 `http.Server`，分别设置 `ReadHeaderTimeout`（防慢速发送请求头）、`ReadTimeout`、`WriteTimeout`（流式接口需按连接单独管控）和 `IdleTimeout`（Keep-Alive 空闲连接回收）。针对请求体过大的风险，读取 JSON 前应使用 `http.MaxBytesReader(w, r.Body, maxBytes)` 限制最大读取字节数，提前截断恶意或误传的超大 Payload 保护内存。作为客户端发起下游 HTTP 调用时，也必须构造带显式 `Timeout` 与独立 `http.Transport`（合理设定 `MaxIdleConns`、`MaxIdleConnsPerHost` 与 `IdleConnTimeout`）的自定义 `http.Client`，并在拿到响应后无条件执行 `defer resp.Body.Close()`——在需要复用 TCP 长连接的场景中，还应确保 Body 已被读尽（否则底层连接无法放回空闲池而被直接丢弃重建）。

处理业务写入时，工程上必须严格区分“网络层安全重试”与“业务层重复操作”。对于只读查询（幂等 GET）或携带明确幂等键的请求，在超时或瞬断后可做有限重试；而对于扣款、下单、状态推进等有副作用的非幂等操作，盲目开启网关或客户端自动重试会导致重复执行。稳妥的请求幂等设计需将三层防线结合：入口接收客户端传递的 `Idempotency-Key`（或业务操作标识 `operationId`）；Service 层结合目标实体的前置状态机条件做乐观并发控制；最底层的数据库表则必须建立业务唯一约束（Unique Index）或幂等记录表。如果仅依赖进程内 `sync.Map` 甚至单独依赖 Redis 缓存判断防重而不落数据库唯一索引，那么在多副本部署、进程重启或极端并发竞争窗口下，仍可能出现两条请求同时穿过内存检查导致重复落库。

使用 `database/sql` 通过 `db.BeginTx(ctx, opts)` 开启事务时，一条核心纪律是“事务内严禁夹带不可控的外部网络 I/O（如同步调用第三方 HTTP 或模型接口）”。在事务开启到提交/回滚之间，代码一直占用着数据库连接池里的物理连接及数据库行锁/表锁；外部请求一旦抖动超时，就会拖垮连接池并将局部阻塞放大为全库锁等待。此外，不同存储引擎的锁模型决定了编码边界：MySQL（InnoDB）支持高并发下的行级锁、多版本并发控制及基于版本号的乐观锁并发更新；而本地嵌入式 SQLite 受限于单写者架构，同一时间只允许一个写事务推进，Go 侧通常需要配合 WAL 模式、设置 `busy_timeout` 并通过应用层写队列或锁串行化写入请求，避免频发 `SQLITE_BUSY` 报错。在执行“写库后发送异步通知或清理缓存”时，必须等 `tx.Commit()` 真正成功返回后再触发后置动作，切忌在事务内部提前异步派发通知，否则既可能因事务回滚产生幽灵消息，也可能让下游消费者在事务提交前查不到刚写入的数据。本卡片用于解释 Go 服务端与并发工程原理；吴超本人已确认的 Go 项目交付范围为 Yansu Desktop 本地桌面应用后端，本卡片不代表公网 Go 微服务集群生产交付或线上性能指标。
