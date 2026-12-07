+++
id = "node-sse-e2e"
project = "low-code"
title = "嘉诚 · AI 构建 SSE 流式代理、断开清理与 Playwright/Fixtures 回归体系"
kind = "contribution"
status = "public"
source = "吴超 Node.js 后端投递简历 · 嘉诚低代码页面装配平台；knowledge/cards/jc-ai-runtime.md、jc-ai-execution.md、jc-ai-commit.md"
reviewed = 2026-12-07
+++

在嘉诚低代码平台的 AI 页面搭建能力中，吴超负责服务端 SSE（Server-Sent Events）流式推送代理、运行生命周期取消清理，以及以 Playwright 与 fixtures 为核心的自动化回归检查体系。

AI 构建与页面变更任务执行耗时较长且包含流式文本与步骤状态反馈，后端通过 SSE 代理向编辑器持续推送增量事件：响应头配置 `Content-Type: text/event-stream`、`Cache-Control: no-cache`、`Connection: keep-alive` 与 `X-Accel-Buffering: no`（防止 Nginx 等反向代理缓冲攒批导致前端延迟收包），每帧按标准 `id`、`event`、`data` 格式输出，并结合事件游标支持客户端断线重连后按游标续读未消费进度，同时周期性发送注释心跳防止中间网关空闲断连。

运行生命周期管理采用活动任务索引（`runId -> activeRun` 与 `userId -> runId`）约束单用户并发，并通过 `AbortController` 串联前端取消、客户端连接断开（监听请求 `close` 事件）以及执行超时控制：一旦触发中止信号，立即取消上游模型流式请求与计时器，防止后台继续空耗 Token；在任务收尾 `close` 清理时，必须先释放定时器与 `runId` 映射，再核对 `activeRunByUser` 中当前 `userId` 指向的仍为本次 `runId` 才移除用户互斥索引，避免旧任务异步清理误删用户随后发起的新任务。需注意单进程 `Map` 索引仅保证单实例内互斥，跨实例部署需引入共享存储协调。

为保障页面生成与 AI 协议演进后的回归可靠性，吴超搭建了由 Playwright 多视口 E2E 脚本与 fixtures 一致性检查脚本组成的自动化验收体系：Playwright 针对桌面与移动端等多视口尺寸加载渲染页面，自动校验容器横向溢出（内容宽度超出视口）、核心控件可见性与交互可用性以及控制台运行时错误，并与编辑器的多轮视口一致性测量策略配合，避免旧视口评估批准新布局；另一组一致性脚本基于维护好的 fixtures 语料库，对 AI 变更协议解码与单次修复、SSE 代理事件帧与取消语义、会话与检查点 Schema 以及安全权限边界执行批量断言，将依赖人工点检的回归流程收敛为可重复执行的自动化命令。
