+++
id = "bqms-aop-dict"
project = "bqms"
title = "北汽 BQMS · Spring AOP 暴露代理、动态字典切面与 Redis 缓存治理"
kind = "project"
status = "public"
source = "北汽 BQMS · bqms-admin/src/main/java/baic/data/BqmsApplication.java、baic/data/common/aspect/DictAspect.java、RedisAspect.java、baic/data/config/RedisConfig.java、baic/data/common/constant/CacheConstant.java"
reviewed = 2026-12-06
+++

吴超参与该项目前端与后端开发；以下按后端源码说明 AOP 横切增强与 Redis 缓存设计。启动类 `BqmsApplication` 标注了 `@EnableAspectJAutoProxy(exposeProxy = true, proxyTargetClass = true)`、`@EnableCaching`、`@EnableAsync` 与 `@EnableScheduling`：其中 `proxyTargetClass = true` 统一采用 CGLIB 子类代理避免无接口服务类代理异常，`exposeProxy = true` 将代理对象暴露至 `ThreadLocal`，允许服务层通过 `AopContext.currentProxy()` 解决同类内部方法自调用导致 `@Transactional`、`@Async` 或自定义切面失效的问题。

为消除业务列表查询中大量字典表与用户部门表的重复 `LEFT JOIN`，工程设计了 `@Dict` 注解（含 `dicCode`、`dictTable`、`dicText` 三个属性）与环绕切面 `DictAspect`。切面拦截 `execution(public * baic.data.modules..*.*Controller.list(..))`，在原查询返回 `R` 且包含 `PageUtils` 分页对象后，使用 Jackson `ObjectMapper`（保留实体上的 `@JsonFormat` 注解行为）与 Fastjson 将每条记录转为 `JSONObject`，反射递归扫描本类及父类全部字段：遇到 `@Dict` 注解时翻译对应文本并以 `字段名_dictText` 追加进返回 JSON；遇到未标注 `@JsonFormat` 的 `java.util.Date` 字段则兜底格式化为 `yyyy-MM-dd HH:mm:ss`。该设计以序列化期反射与缓存读取换取 SQL 简化，但仅对方法名为 `list` 且返回 `PageUtils` 的分页接口自动生效，详情接口或自定义导出需单独调用 `DictTranslateUtil`。

缓存底座由 `RedisConfig` 基于 Jedis 连接池与 Spring Cache 构建。配置类定义了 `StringRedisSerializer` 处理 Key，并在 `RedisCacheManager` 中使用 `GenericJackson2JsonRedisSerializer` 序列化 Value 以解决二进制乱码并保留类型元信息。需注意源码中存在两个重载的 `redisTemplate` `@Bean` 定义（一个全 String 序列化，另一个带 `@ConditionalOnMissingBean` 的 Jackson Value 序列化），排查手写 `RedisTemplate` 类型转换问题时应先核对实际注入的序列化器实例。

`CacheConstant` 规范了字典（`sys:cache:dict`）、表字典（`sys:cache:dictTable`）、数据权限规则、组织机构全量树与二级树、索赔类型（`base:sp:type`）及企微凭证等缓存命名空间。读多写少的基础配置采用 Cache-Aside 策略，写接口（如 `SpTypeController` 的新增修改删除）标注 `@CacheEvict(value = CacheConstant.BASE_SP_TYPE, allEntries = true)` 清理旧缓存。

此外，`RedisAspect` 环绕拦截 `RedisUtils.*(..)`，通过 `@Value("${spring.redis.open:false}")` 提供全局缓存开关：关闭时直接跳过 Redis 调用返回空值便于极简环境调试，开启时统一捕获连接与读写异常并包装为业务级 `RRException("Redis服务异常")`。
