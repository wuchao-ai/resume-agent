+++
id = "bqms-clickhouse"
project = "bqms"
title = "北汽 BQMS · ClickHouse 列式分析库与 MyBatis-Plus SQL 注入器扩展"
kind = "project"
status = "public"
source = "北汽 BQMS · bqms-admin/src/main/java/baic/data/config/clickhouse/ClickHouseSqlInjector.java、SuperMapper.java、SqlMethodDiv.java、UpdateClickHouse.java、DeleteClickHouse.java、GetOneClickHouse.java"
reviewed = 2026-12-06
+++

吴超参与该项目前端与后端开发；以下按后端源码说明 ClickHouse 接入与 ORM 扩展机制。针对车企海量售后索赔明细、整车门店统计以及跨系统接口调用日志的高频多维聚合需求，工程引入 ClickHouse（`clickhouse-jdbc 0.3.1-patch` 配合 `lz4-java 1.8.0` 块压缩）承担 OLAP 分析与日志归档，将大宽表扫描和长耗时报表聚合从核心 MySQL 事务库剥离，并为 ClickHouse 数据源单独拉长 `socket_timeout` 以容忍大批量聚合计算。

ClickHouse 不支持关系型数据库标准的 `UPDATE table SET` 与 `DELETE FROM` 行级事务语句，而是采用异步 Mutation 语法 `ALTER TABLE ... UPDATE` 与 `ALTER TABLE ... DELETE WHERE`，直接使用 MyBatis-Plus 内置的 `updateById` 或 `delete` 会触发语法报错。为此，工程在 `baic.data.config.clickhouse` 包下继承 `DefaultSqlInjector` 实现了 `ClickHouseSqlInjector`，先调用 `super.getMethodList(mapperClass)` 保留原有全部通用方法以免标准 MySQL Mapper 失效，再追加注册四个自定义 `AbstractMethod`。

`SqlMethodDiv` 枚举集中定义了五类专用 SQL 模板：`DELETE_BY_ID` 生成 `ALTER TABLE %s DELETE WHERE %s=#{%s}`；`LOGIC_DELETE_BY_ID` 与 `UPDATE_BY_ID` 生成 `ALTER TABLE %s UPDATE %s where %s=#{%s} %s`；条件更新 `UPDATE` 生成带自定义 Wrapper 片段的 `ALTER TABLE %s UPDATE`；单条查询 `GET_ONE` 自动拼接 `limit 1` 防止多行结果引发 MyBatis `TooManyResultsException`。

`UpdateClickHouse` 与 `UpdateByIdClickHouse` 在构建 `MappedStatement` 时重写了 `sqlSet` 与 `convertSet`，剔除标准 SQL 中的 `SET` 关键字并用 `<trim suffixOverrides=",">` 处理尾部逗号，同时采用 `NoKeyGenerator` 跳过自增主键回填。业务 DAO 继承扩展后的 `SuperMapper<T>` 即可调用 `updateByIdClickHouse`、`deleteByIdClickHouse`、`getOneClickHouse` 等方法。

排查 ClickHouse 数据读写问题时需注意两点工程边界：一是 ClickHouse 的 `ALTER TABLE UPDATE/DELETE` 属于后台异步重写数据分片，刚提交修改立即查询未必瞬时可见，不能将其当作强一致 OLTP 行锁更新使用；二是批处理定时任务（如 `CarStoreClickTruncateTask`、`ClaimClickTask`）多采用清空重灌或增量批量写入模式，核对报表口径时应结合对应同步任务的执行周期判断数据时效。
