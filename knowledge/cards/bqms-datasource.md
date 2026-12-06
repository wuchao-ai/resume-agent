+++
id = "bqms-datasource"
project = "bqms"
title = "北汽 BQMS · 动态多数据源栈式路由与跨库分页方言"
kind = "project"
status = "public"
source = "北汽 BQMS · bqms-admin/src/main/java/baic/data/datasource/aspect/DataSourceAspect.java、DynamicContextHolder.java、DynamicDataSourceConfig.java、baic/data/config/MybatisPlusConfig.java、DruidConfig.java"
reviewed = 2026-12-06
+++

吴超参与该项目前端与后端开发；以下按后端工程源码说明多数据源路由与连接池实现。系统基于 Spring Boot 2.3.5 与 Alibaba Druid 1.1.13 构建异构数据访问底座，主数据源连接核心 MySQL 业务库，并通过 `DynamicDataSourceConfig` 读取 `dynamic.datasource` 映射表注册 CC 客诉库、研究院库、Oracle（BOM 与 SRM 库）及 ClickHouse 分析库，全部封装进继承自 `AbstractRoutingDataSource` 的 `DynamicDataSource`。

路由切换由自定义 `@DataSource` 注解与 `DataSourceAspect` 环绕切面驱动。切面同时匹配方法级 `@annotation` 与类级 `@within`，当两者并存时方法级注解优先覆盖类级配置。为避免外层业务服务调用内层跨库服务时发生数据源串库，`DynamicContextHolder` 使用 `ThreadLocal<Deque<String>>`（`ArrayDeque` 双端队列）维护栈式上下文：进入切面执行 `push` 压栈、`peek` 读取栈顶，退出时在 `finally` 块执行 `poll` 弹栈，并在队列为空时主动调用 `CONTEXT_HOLDER.remove()` 防止 Tomcat 工作线程复用引发内存泄漏或脏数据源残留。

切面类显式标注 `@Order(Ordered.HIGHEST_PRECEDENCE)`，确保数据源压栈发生在 Spring `@Transactional` 事务拦截器获取数据库连接之前。若在同一已开启事务的方法内部再去调用另一个标注不同 `@DataSource` 的方法，由于 Spring 事务同步管理器已绑定首个连接，内层切库不会生效，需拆分独立事务或以非事务方式路由。

跨库分页由 MyBatis-Plus 3.4.0 的 `MybatisPlusInterceptor` 统一承接。`MybatisPlusConfig` 重写了 `PaginationInnerInterceptor` 的 `getDbType()` 方法，运行时从 `DataSourceContextHolder` 动态读取当前数据源名称，按数据源分别返回 `DbType.ORACLE`、`DbType.CLICK_HOUSE` 或默认的 `DbType.MYSQL`，使同一套 `IPage` 查询自动生成 `ROWNUM` 或 `LIMIT` 分页语句。需注意工程中并存 `DynamicContextHolder` 与 `DataSourceContextHolder` 两个持有者，排查跨库分页语法不匹配时应同时核对路由切面压栈位置与分页拦截器读取的持有者键名。

连接池层开启 Druid `StatFilter` 记录超过 1000ms 的慢 SQL，启用 `WallFilter` 防御注入并允许 `multi-statement-allow` 批处理，MySQL 连接串开启 `rewriteBatchedStatements=true` 提升批量写入吞吐；`DruidConfig` 利用 `@AutoConfigureAfter` 与 `@ConditionalOnProperty` 注册 `RemoveAdFilter` 拦截替换监控脚本。
