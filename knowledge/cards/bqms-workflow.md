+++
id = "bqms-workflow"
project = "bqms"
title = "北汽 BQMS · Flowable 6.4 工作流封装、任意节点召回与高亮流程图"
kind = "project"
status = "public"
source = "北汽 BQMS · bqms-admin/src/main/java/baic/data/workflow/ProcessServiceFactory.java、impl/WorkFlowImpl.java、utils/CustomProcessDiagramGenerator.java、baic/data/config/listener/FlowableGlobalListenerConfig.java、TaskCreateListener.java"
reviewed = 2026-12-06
+++

吴超参与该项目前端与后端开发；以下按后端源码说明工作流引擎集成与定制扩展。工程内嵌 Flowable 6.4.2（排除自带 MyBatis 避免与 MyBatis-Plus 版本冲突），在 `resources/processes/` 下维护了 QIR 立项与发布、制造/市场/新车质量改进、APQP、PPAP、客诉、召回筛查及风险管控等 40 余份 `.bpmn20.xml` 流程定义；配置关闭异步执行器并扫描自动部署。同时工程通过 Maven `system` 作用域（配合 `includeSystemScope=true` 打入可执行包）引入炎黄盈动 `aws-api-client.jar`，用于跨系统对接研究院外部 AWS BPM 门户。

`ProcessServiceFactory` 集中注入 `RepositoryService`、`RuntimeService`、`IdentityService`、`TaskService`、`HistoryService` 与 `ProcessEngine`，上层封装 `WorkFlowImpl`、`WorkFlowQueryImpl`、`TaskImpl` 等门面服务。针对车企审批高频出现的“驳回指定节点”与“下一节点未办理前发起人主动撤回（召回）”场景，`WorkFlowImpl.sendBack` 先查询 `HistoricProcessInstanceQuery().finished()` 校验流程尚未结束（已结束则抛 `WorkFlowException`），获取当前活动任务并通过 `Authentication.setAuthenticatedUserId` 绑定当前 Shiro 登录人，调用 `taskService.addComment` 写入撤回原因批注，最后调用 `runtimeService.createChangeActivityStateBuilder().processInstanceId(pid).moveActivityIdTo(currentTaskKey, taskNodeId).changeState()` 动态迁移执行流指针。

针对多实例会签或并行分配场景，`WorkFlowImpl.sendBackBatch` 进一步支持传入多实例集合变量名与办理人列表，在状态迁移时注入局部变量重建目标节点任务。阅读源码时可注意一处实现细节：`sendBack` 在两条批注写入之间留有 `Thread.sleep(2000)` 以拉开历史批注时间戳排序，高并发下属于可优化的阻塞点；且历史流转节点存在性校验处于注释状态，调用方需在业务层约束合法目标节点。

任务触达由 `FlowableGlobalListenerConfig` 注册全局事件监听器 `TaskCreateListener`（监听 `TASK_CREATED` 事件）实现。以销服 NPS 闭环流为例，监听器区分普通待办节点与“知会”节点：主任务推送飞书待处理卡片，而知会任务在审批同事务内自动 `complete`，飞书消息成为唯一触达渠道；监听器捕获全部推送异常仅记录 `log.error` 不向外抛出，确保外部IM抖动绝不回滚核心审批落库事务。

流程可视化方面，工程定制了 `CustomProcessDiagramGenerator` 与 `CustomProcessDiagramCanvas` 实现 `ProcessDiagramGenerator` 接口，按 `BpmnModel` 的坐标信息（`GraphicInfo`）绘制开始/中间/边界事件、网关、用户任务与顺序流，并对当前活动节点及已走过的历史连线进行着色高亮，输出流供前端审批详情页实时展示进度。
