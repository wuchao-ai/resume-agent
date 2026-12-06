+++
id = "bqms-domain-arch"
project = "bqms"
title = "北汽 BQMS · 全局异常校验体系、主模块 20 子域与车企异构生态协同"
kind = "project"
status = "public"
source = "北汽 BQMS · bqms-admin/src/main/java/baic/data/common/exception/RRExceptionHandler.java、baic/data/common/validator/ValidatorUtil.java、baic/data/common/utils/FeishuGroupUtil.java、logback-spring.xml、FineReport/"
reviewed = 2026-12-06
+++

吴超参与该项目前端与后端开发；以下按后端源码说明工程整体分层、异常校验契约与外部工业生态集成边界。整个后端工程共包含 **3,668 个 Java 类、477 个 REST 控制器与 477 份 MyBatis XML Mapper**，顶层划分为 `common`、`config`、`datasource`、`workflow` 及 `modules` 下的 11 个功能模块（`bqms`、`claim`、`recall`、`risk`、`jinhui`、`es`、`job`、`sys`、`webservice`、`wechat`、`m3`）；其中核心 `bqms` 模块按车企质量条线细分为制造、市场、新车、QIR、QS1000、感知质量、技术支援单、索赔、旧件快返、客诉、NPS、满意度、车联网报警、体系审核、量化评价、知识库等 **20 个业务子域**。

前后端交互统一遵循 `R`（继承 `HashMap<String, Object>`，默认 `code = 0` 表示业务成功，`302/401` 表示令牌失效）响应契约。全局异常处理器 `RRExceptionHandler`（`@RestControllerAdvice`）分层兜底各类运行时错误：自定义 `RRException`、`ParamsException` 与 `WorkFlowException` 原样透传业务错误码；JSR-303 参数校验区分 JSON 请求体（`MethodArgumentNotValidException`）、表单绑定（`BindException`）与单参数约束（`ConstraintViolationException`）提取首条可读错误提示，配合 `AddGroup`、`UpdateGroup` 分组校验接口复用同一实体；数据库唯一索引冲突捕获 `DuplicateKeyException` 转化为“数据库中已存在该记录”；路由缺失（开启 `throw-exception-if-no-handler-found=true`）捕获 `NoHandlerFoundException` 返回 404；Shiro 鉴权失败捕获 `AuthorizationException`。

在协同办公生态层，工程集成飞书开放平台官方 `oapi-sdk 2.6.1`（`FeishuClientConfig`、`FeishuGroupUtil`、`FeishuRobotUtil`、`FeishuEventListener`），不仅支持飞书网页免登与 JSAPI 票据签发，还能在重大质量问题（如 QIR 快速反应）立项时自动拉起跨部门飞书攻坚群、推送富文本/卡片通知与群任务；同时打通致远 OA 统一待办推送、致远 M3 移动端、企业微信及集团 SMTP 邮件提醒，复杂多维中国式统计报表与质量大屏则结合 FineReport（帆软 `.cpt`/`.frm` 模板）交付。

在车企核心工业系统集成层，后端通过配置中心化的网关适配器对接 **XDMS 售后管理系统**（涵盖技术支援回复、旧件前置快返同步与签收、索赔单工厂审核、结算单与发票照片下载、召回 VIN 同步及车辆调研审批回传等十余条链路）、**华为/引望 APIG 网关**（智能汽车缺陷剔除、问题比对与状态推送）、**MES 制造执行系统**、**SRM 供应商协同**与 **KMS 研发管理**。

日志可观测性由 `logback-spring.xml` 按 `DEBUG`、`INFO`、`ERROR` 三级拆分为按天滚动、保留 30 天历史的独立日志文件，日志格式内置 `%X{REQUEST_ID}`（SLF4J MDC 链路追踪占位符）以便串联单次请求的跨层轨迹；线上吞吐量、各外部网关 SLA 可用率等生产指标仓库未内置统计快照，面试中应按源码核实的设计机制与日志表查询口径如实作答。
