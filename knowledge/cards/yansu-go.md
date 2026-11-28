+++
id = "yansu-go"
project = "yansu"
title = "Yansu Desktop · Go 桌面后端"
kind = "contribution"
status = "public"
source = "吴超本人确认 Go 后端开发；Yansu Desktop 产品介绍 · 核心运行流程、会话历史与工具调用"
reviewed = 2026-11-25
+++

吴超为 Yansu Desktop 编写 Go 后端。产品是本地运行的桌面 AI 工作台：用户在 React / TypeScript 界面提交任务，界面通过 Wails 调用 Go，运行事件流回前端展示文本、工具调用及结果；会话记录存入 SQLite 供恢复。这里的后端是桌面应用本地进程。资料确认本人做过 Go 后端，尚未说明独立负责哪个子模块、是否承担前端开发或生产服务运维。
交互分为界面发起本地调用和运行时推送事件两条路径；SQLite 保存会话历史供下次继续，运行中显示进度与跨启动恢复是两件事。现有职责确认不涉及公网 Go 服务的集群或性能指标。

产品运行流程中，Go 先检查同一会话有无正在执行的任务，并建立取消上下文。HistoryLoader 从 SQLite 的 stream_items 加载历史；遇到压缩边界时，用摘要和边界之后的记录恢复上下文。模型发出工具请求后，运行时解析参数、检查权限并分派工具，把同一轮的工具结果一起回传给模型。Go 将运行过程转换为 AgentEvent，React 根据事件更新界面。以上是产品实现；本人确认的职责是 Go 后端开发。
