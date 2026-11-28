# 北汽 BQMS · 质量业务与审批

Vue 2 业务页面处理录入、附件和审批操作。Java 服务使用 Spring Boot、MyBatis-Plus 与 MySQL 持久化业务记录；流程类业务另有 Flowable 运行时。不同模块对同一个“提交”有不同的落库语义。

吴超确认承担过该项目的前端和后端开发。以下按当前代码解释业务实现；单个模块的独立负责人和线上效果需另有记录。

已有资料可从 baic-docs/docs/README.md 及其 NPS、技术支援单、质量改进 AI 索引 查阅。以下路径均相对于该业务仓库。

## 质量改进 QIR 制定措施时，附件和时间线怎么保存？

Vue 页面将措施内容和两类附件一起提交。QirMeasureController 将参数交给服务，在传入立项 ID 时先核对管理协议。服务按措施 ID 是否存在选择更新或新增，记录当前操作人。得到措施 ID 后，按措施分组及关联 ID 删除旧附件关系，再分别批量保存临时、永久措施附件。最后按关联反馈和立项更新各自时间线。

只存一张措施表会丢掉两个信息：附件对应哪类措施，以及反馈、立项页面应该展示哪个阶段。回查时要沿立项、措施、附件分组核对。业务提交和辅助 AI 提示的职责分别说明。

源码定位

- `src/views/modules/review/buildpro-processingQIR.vue`
- `bqms-admin/src/main/java/baic/data/modules/bqms/controller/qir/QirMeasureController.java`
- `bqms-admin/src/main/java/baic/data/modules/bqms/service/qir/impl/QirMeasureServiceImpl.java`

## 反索赔批量导入中，部分行有问题怎么反馈？

前端支持从来源数据页生成账单。后端将 Excel 导入和手工录入汇入同一保存方法，指定批次、来源和行号偏移。逐行校验索赔单号，在金额缺失且数据足够时用 BigDecimal 补算，返回成功数、失败数及行级错误。生成账单时检查过滤零件规则，用来源 ID 派生记录号，查找或创建账单，补充基础数据并回写来源记录。

命中过滤规则的来源保留原因；符合自动不下发条件的账单仍会落库，进入相应状态。批处理入口有 Spring 事务，循环中捕获行级异常并继续，因此调用方需要读取响应明细。下游还有责任分解、下发、供应商确认、申诉及审批。

源码定位

- `src/views/modules/claim/sourceData.vue`
- `bqms-admin/src/main/java/baic/data/modules/claim/service/biz/impl/ClaimBizServiceImpl.java`

## NPS 案例发起后，重复点击审批怎么处理？

案例从草稿发起时，服务检查当前状态，通过 Redis 按天递增生成案例号，设置办理人变量，再启动 Flowable 流程，回写流程实例 ID、节点和案例状态。首个待办由发起者另行办理。审批接口以 taskId 为粒度用 Redis 递增做重复提交检查，办理逻辑查询待办、校验流程定义和办理人，再定位业务案例并按节点落库。

案例 ID 定位业务数据，processInstanceId 串起流程，taskId 定位一次办理机会。并发检查成功后在 finally 释放键。按案例查询时可结合业务状态、运行时任务和历史活动解释待办与已办。

源码定位

- `bqms-admin/src/main/java/baic/data/modules/bqms/service/nps/impl/NpsClosedLoopServiceImpl.java`
- `bqms-admin/src/main/java/baic/data/modules/job/task/GfNpsDataCleanTask.java`

## 技术支援单怎样追溯谁认领或驳回？

支援单处理服务从 Shiro 会话取得当前用户，在服务端填响应人、实际响应人和时间，按认领或驳回分支写处理意见与状态。在同一个带事务的 handle 方法中先保存历史，再按 ID 更新主单。详情通过单号、附件类别和主记录 ID 获取对应附件。

主单用于查当前状态，历史表按单号保留过程。源码为驳回后通知外部系统留有待办标记，面试举例可讲清本地记录写入及跨系统回执的证据边界。

源码定位

- `bqms-admin/src/main/java/baic/data/modules/bqms/service/support/bjev/impl/TechSupportOrderServiceImpl.java`

## 从页面上的一次点击追到后台记录

来源数据页复用 BizPage 的列表、导入和批量操作。选中来源行后，页面提取 ID 列表调用生成账单接口。排查“点了生成却查不到”时，先对照请求选中的来源，再看响应里的过滤数及逐行错误，最后按来源关联查账单状态。手工新增接口也复用来源落库逻辑，页面源码保留了对入口适用范围的说明。

NPS 的数据清洗与案例审批各有入口。定时任务 `GfNpsDataCleanTask` 可调用增量清洗，也可根据输入的模板和时间范围调用重算。清洗结果的口径问题应先追数据任务；案例一直挂在待办时，则按流程实例找运行时任务、办理人和业务节点。技术支援单历史、质量改进时间线和 NPS 流程任务分别服务于不同业务。

## 一张反索赔账单怎样拆给多个责任单位？

服务先检查所选账单都处于责任待分解状态，且主损供应商一致。每一行必须有责任单位和正的分担比例，所有比例合计为 100% 后才能写入。事务中按账单替换原责任行，逐行计算“账单总额 × 分担比例”，保留两位小数，设置待确认状态，最后将账单更新为已分解。核对金额差异时，应同时看分担比例和逐行的舍入结果。实现见 `ClaimBizServiceImpl.oneKeyDecompose`。
