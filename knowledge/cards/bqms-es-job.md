+++
id = "bqms-es-job"
project = "bqms"
title = "北汽 BQMS · Elasticsearch 集群检索埋点与 Quartz 分布式持久化调度"
kind = "project"
status = "public"
source = "北汽 BQMS · bqms-admin/src/main/java/baic/data/modules/es/config/ElasticSearchConfig.java、utils/ElasticsearchUtil.java、baic/data/common/aspect/BuriedPointAspect.java、baic/data/modules/job/config/ScheduleConfig.java、utils/ScheduleJob.java"
reviewed = 2026-12-06
+++

吴超参与该项目前端与后端开发；以下按后端源码说明全文检索埋点与后台批处理调度体系。工程引入 Elasticsearch `7.6.2`（`elasticsearch-rest-high-level-client` 配合显式排除版本冲突的低阶 client），在 `ElasticSearchConfig` 中解析逗号分隔的 `spring.elasticsearch.cluster-nodes`（配置为 3 节点集群），构建 `HttpHost` 数组注入 `RestHighLevelClient`，并由 `ElasticsearchUtil` 封装索引创建、文档写入、`BoolQueryBuilder` 复合条件查询、高亮片段提取与分页封装 `EsPage`。

除质量经验知识库检索外，ES 还承接平台级操作行为埋点。`BuriedPointAspect` 环绕拦截 `@BuriedPoint` 注解方法，在业务方法执行完成后采集类名方法名、注解描述与操作类型，并从 Shiro `SecurityUtils.getSubject().getPrincipal()` 提取当前登录用户的姓名、组织机构编码 `orgCode` 与职级 `userGrade`（针对尚未建立会话的 `login` 登录接口，则从首个入参 `SysLoginForm` 反查数据库补全用户组织职级；缺失项填充“无组织机构/无用户职级”兜底常量），组装 `BuriedPointBean` 写入 ES 供运营统计各部门活跃度。当前源码中该切面的 `@Aspect/@Component` 处于按需启停注释态，且 `saveBuriedPoint` 在主请求线程内同步写 ES，高并发开启时宜结合 `@Async` 线程池解耦。

后台定时与跨系统同步任务采用 Quartz `2.3.0` 分布式持久化架构，在 `baic.data.modules.job.task` 下沉淀了 **61 个**实现 `ITask` 接口的定时任务（涵盖售后车辆同步、索赔到期自动确认、账单自动生成、NPS 数据清洗、ClickHouse 宽表刷新、KMS 项目同步及 `InterfaceErrTask` 失败接口补偿重试）。`ScheduleConfig` 配置 `SchedulerFactoryBean` 使用业务数据源与 `JobStoreTX`（表前缀 `QRTZ_`），开启集群模式 `isClustered=true`、`clusterCheckinInterval=15000ms`、悲观行锁 `SELECT * FROM {0}LOCKS UPDLOCK WHERE LOCK_NAME = ?` 及 `SimpleThreadPool`（20 线程），保证多节点部署下同一时刻仅一个实例抢锁触发同一 Cron 任务。

调度器同时设置了 `startupDelay=30` 秒延迟启动（确保 Spring 容器全部业务 Bean 初始化完毕后再拉起任务）、`overwriteExistingJobs=true` 以及受 `schedule-config.autoStartup` 配置控制的自动启停开关（防止本地开发机器连测试库时误抢线上/测试环境定时任务）。

每次触发时，`ScheduleJob`（继承 `QuartzJobBean`）从 `MergedJobDataMap` 取出 `ScheduleJobEntity`，通过 `SpringContextUtils.getBean(beanName)` 获取目标 Spring Bean 并反射调用 `run(String params)`，在 `finally` 块统计毫秒级耗时、记录成功失败状态（异常信息使用 `StringUtils.substring` 截断保留前 2000 字符防越界）并持久化至 `ScheduleJobLogEntity`，支持后台在线新增、暂停、恢复、立即执行一次与审计排查。
