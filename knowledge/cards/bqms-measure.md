+++
id = "bqms-measure"
project = "bqms"
title = "北汽 BQMS · 质量改进 QIR 制定措施时，附件和时间线怎么保存"
kind = "project"
status = "public"
source = "北汽 BQMS · buildpro-processingQIR.vue, QirMeasureController.java, QirMeasureServiceImpl.java"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。Vue 页面将措施内容和两类附件一起提交。QirMeasureController 将参数交给服务，在传入立项 ID 时先核对管理协议。服务按措施 ID 是否存在选择更新或新增，记录当前操作人。得到措施 ID 后，按措施分组及关联 ID 删除旧附件关系，再分别批量保存临时、永久措施附件。最后按关联反馈和立项更新各自时间线。

只存一张措施表会丢掉两个信息：附件对应哪类措施，以及反馈、立项页面应该展示哪个阶段。回查时要沿立项、措施、附件分组核对。业务提交和辅助 AI 提示的职责分别说明。
