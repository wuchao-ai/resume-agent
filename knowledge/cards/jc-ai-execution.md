+++
id = "jc-ai-execution"
project = "low-code"
title = "嘉诚页面装配平台 · AI 改页面时，断线和重复恢复怎么处理"
kind = "project"
status = "public"
source = "嘉诚 · frontend/src/store/modules/editorPageRevision.ts、backend/src/ai-builder/execution/ai-execution.service.ts（resume、acknowledge）、backend/src/service/page/page.service.ts（update、findDetail）"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。AI 页面执行服务先校验工作区会话访问权，创建带活动槽位的执行记录；保存执行状态时按行 ID 和 version 条件更新。事件可按游标续读。恢复已有任务时核对原模型回合是否结束，仍在运行或状态未知时拒绝再启动。客户端确认提案应用到画布后，执行记录与会话才进入对应完成状态；页面持久保存仍有独立入口。

重连后先读执行状态，核对操作 ID、提案基准修订和应用回执。窗口认领后回报 applied，回执须匹配原提案和认领令牌，结果修订号必须大于基准修订号。服务据此标记执行完成，表示已应用到画布。若认领仍待核实或结果未知，恢复路径会阻止再次生成或应用。判断页面是否已持久化，要看独立页面保存请求是否成功，并用详情重新读取 pageData 核对改动。

前端 pageRevision 记录画布内容变化。恢复时发现页面修订或组件目录版本变化，会清除旧候选。服务端执行行 version 用于带旧版本条件的更新，处理两个窗口同时恢复时的写入冲突；恢复请求还会核对执行检查点版本。
