+++
id = "node-typeorm-tx"
project = "low-code"
title = "嘉诚与狮桥 · TypeORM 事务批量写入、QueryBuilder 调优与并发乐观锁"
kind = "contribution"
status = "public"
source = "吴超 Node.js 后端投递简历 · 嘉诚平台 & 狮桥私域应用；knowledge/cards/jc-save-input.md、jc-page-relations.md、jc-service-relations.md、jc-ai-execution.md、logistics-mobile.md"
reviewed = 2026-12-07
+++

吴超在嘉诚低代码平台（MySQL / PostgreSQL）与狮桥私域小程序/App 后端（NestJS + TypeORM + MySQL）中负责数据实体建模、关联关系写入、复杂检索及并发读写一致性控制。实体设计覆盖页面、项目、标签、角色与权限等多对多关联，以及移动私域业务的查询、提交与状态记录。需注意，狮桥私域应用使用的 MySQL 仅用于移动端业务数据读写，不能据此推断为 TMS 车辆 GPS 轨迹点的存储引擎。

在列表与复合条件检索场景中，利用 TypeORM `QueryBuilder` 组合多维筛选条件（例如 `PageService` 先从标签关联与项目关联分别取得目标 ID 集合，再以 `where` 与 `andWhere` 拼接求交集）并按更新时间倒序执行 `getManyAndCount` 分页。列表投影仅选择 ID、名称、路径、预览地址等摘要字段，刻意排除大体积的 `pageData` 配置 JSON，编辑器打开具体页面时再按 ID 查询详情，减少列表接口带宽与序列化开销；涉及一对多关联分页时注意 TypeORM 先分页主表 ID 再回表关联的两阶段查询行为，避免联表膨胀导致分页条数失真。

在页面与权限关系批量写入方面，更新页面需同步清理并重建标签关系、项目关系及主表记录。既有代码中有部分早期路径采用顺序写入、`Promise.all` 并发删除或成员保存的 `Promise.any` 逻辑，这类写法在部分步骤失败时容易留下孤儿关联或半写入状态；在强一致性要求的批量更新改造中，应通过 `QueryRunner` 或 `dataSource.transaction` 开启单一数据库事务，在事务内统一使用传入的 `EntityManager` 执行删旧、建新与主表更新，确保任意环节异常均可完整回滚，且严禁在事务持锁期间跨网络调用外部 HTTP 服务以免拖长连接占用。

面对并发修改与重复恢复场景，采用分层并发控制：在嘉诚 AI 页面变更与执行恢复中，服务端执行记录通过带旧版本条件更新（`WHERE id = :id AND version = :expectedVersion` 配合受影响行数判定）解决多窗口同时认领或恢复时的写冲突，画布内容则校验基准 `pageRevision` 修订号并结合用户、页面与 `operationId` 的 24 小时幂等去重窗口防止旧提案覆盖最新人工编辑；在狮桥私域移动提交与状态推进接口中，则通过状态机前置条件更新（CAS）或行级悲观锁避免重复请求将业务状态推进两次。
