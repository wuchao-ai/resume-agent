+++
id = "bqms-nps"
project = "bqms"
title = "北汽 BQMS · NPS 案例发起后，重复点击审批怎么处理"
kind = "project"
status = "public"
source = "北汽 BQMS · bqms-admin/src/main/java/baic/data/modules/bqms/service/nps/impl/NpsClosedLoopServiceImpl.java（initiate、approve、doApprove）"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。案例从草稿发起时，服务检查当前状态，通过 Redis 按天递增生成案例号，设置办理人变量，再启动 Flowable 流程，回写流程实例 ID、节点和案例状态。首个待办由发起者另行办理。审批接口以 taskId 为粒度用 Redis 递增做重复提交检查，办理逻辑查询待办、校验流程定义和办理人，再定位业务案例并按节点落库。

案例 ID 定位业务数据，processInstanceId 串起流程，taskId 定位一次办理机会。并发检查成功后在 finally 释放键。按案例查询时可结合业务状态、运行时任务和历史活动解释待办与已办。

发起接口返回 caseNo 和 processId，案例更新至 D1 和首个发布节点。发起者随后在“问题处理”待办填写 D1、选择下一节点办理人。排查“拿到案例号但下一人看不到待办”时，先用案例找到 processId，再核对该实例的当前任务、taskId、节点和 assignee。若仍是首节点，应由发起者办理。提交后服务用 taskId 查 Flowable 当前任务并核对流程定义、当前登录人与 assignee，然后以实例 ID 找回案例。案例号便于业务查询，办理请求使用具体待办的 taskId。
