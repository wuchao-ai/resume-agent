+++
id = "ai-lease-snapshot"
project = "quality-ai"
title = "质量 AI 平台 · 租约队列、接管边界与不可变快照缓存"
kind = "contribution"
status = "public"
source = "质量 AI 平台 worker/execution.py、backend/src/main/java/local/quality/TemplateController.java、RunController.java、SnapshotCache.java 与 V2/V4 SQL 迁移"
reviewed = 2026-12-07
+++

吴超负责质量 AI 平台整体架构与 Python Worker  durable 执行引擎。Spring Boot API 接收业务调用后将任务与冻结快照写入 PostgreSQL，Python Worker 独立拉取并推进执行，跨进程围绕数据库时钟、租约代次（`epoch` / 租约代次）与不可变快照建立并发与故障恢复边界。

在任务领取与防覆盖机制上，`execution.py` 的 `claim` 在单个 PostgreSQL 事务中通过 `SELECT id FROM ai_run WHERE (status='queued' AND least(available_at,deadline)<=now()) OR (status='running' AND lease_until<=now()) ORDER BY available_at,id LIMIT 1 FOR UPDATE SKIP LOCKED` 竞争一条待执行或租约到期任务，立即将其置为 `running`、递增 `attempt` 与 `epoch` 并使用数据库 `clock_timestamp()` 刷新 15 秒租约（`LEASE = 15`）。后台守护线程每 `lease / 3`（5 秒）调用 `renew` 续租，续租、流式事件落库及最终 `finish` 写回均强制带上栅栏条件 `FENCE`（`id=%s AND epoch=%s AND status='running' AND lease_until>clock_timestamp()`，且续租额外要求 `deadline>clock_timestamp()`）。一旦原 Worker 因 GC 停顿或网络抖动超时失联，新接管 Worker 领取任务后 `epoch` 已递增，旧 Worker 恢复后的任何续租或写回都会因影响行数为 0 被数据库直接拒收，彻底杜绝旧实例晚到覆盖新结果；同时使用 `clock_timestamp()` 而非事务开始时间 `now()` 或 Worker 本机时间，避免了长事务时间冻结及多机时钟漂移导致的误判。

在副作用步骤与人工复核边界上，任务内部执行前会调用 `prepare_step` 持 `FOR UPDATE` 检查栅栏与取消标记。当存在不可幂等重试的外部副作用时，`prepare_step(job, side_effect=True)` 在实际调用发出前先向 `run_step` 写入“已派发未决”状态持久化标记（外部模型与工具网关亦向 `gateway_call` 写入对应派发未决态）。若进程在发出外部请求后、记录回执前失联或收到取消请求，接管方与 `prepare_step` 检测到处于该未决状态的记录时，不会把未知结果直接当成失败重试，而是转入 `needs_review`（人工复核）并落盘 `failed` 错误码 `needs_review`。若需扩展为自动恢复，必须由下游网关提供显式回执查询（如 `gateway.py` 中 `callReceipts` 配置）或幂等协议，且保留窗口需覆盖接管延迟。

在模板草稿管理与不可变发布快照上，`TemplateController` 对 `template` 表加行锁 `FOR UPDATE` 后校验请求体 `revision` 与库内当前 `revision` 一致（不一致直接抛出 `409 STALE_REVISION`）才允许保存草稿并递增 `revision`。保存测试或发布前通过 `Catalog.freeze` 将技能、连接器、模型引用全部解析并钉死具体版本，写入不可变的 `config_snapshot` 表（`config` JSONB 列及其规范化 SHA-256 `digest`）。发布接口 `publish` 要求必须存在同一 `template_key`、同一 `revision` 且同一 `digest` 的已完成（`completed`）测试运行记录（`purpose='test'`），通过后才写入 `template_release` 并更新 `template.active` 指向该快照 ID；生产调用 `RunController` 通过 `run_config` 绑定具体的 `snapshot_id`，确保即使后续草稿继续修改或回滚，运行中的任务始终读取冻结时对应的那份配置快照。

在读取热路径与缓存回源上，`SnapshotCache.load(release, digest)` 使用 `quality:snapshot:<release>:<digest>` 作为键访问 Redis（100ms 超时）。命中缓存后先对序列化文本重新计算 SHA-256 并核对是否等于数据库中的 `digest`，防止缓存篡改或内容错配；当未配置 Redis、缓存未命中、摘要不一致或抛出 `JedisException` 时，自动记录 `cacheErrors` 指标并无感知回源 PostgreSQL `config_snapshot` 读取 `config::text`，随后将规范化 JSON 校验摘要后以 `setex(key, 3600, canonical)` 回填 Redis，兼顾高并发低延迟读取与数据库兜底一致性。
