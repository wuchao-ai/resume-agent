# 北汽 BQMS 后端（`bqms-admin`）· 100 道深度技术问答

面向全栈与 Java 后端深度面试及日常系统复习整理。每道题均基于 `bqms-admin`（Spring Boot `2.3.5.RELEASE` + MyBatis-Plus `3.4.0` + MySQL / ClickHouse / Oracle + Redis + Elasticsearch `7.6.2` + Flowable `6.4.2` + Shiro + Quartz + EasyExcel + FastDFS / 华为云 OBS）真实源码提炼，提供中英文双语题面、原理与边界拆解及源码精确行号定位。已完整接入 `resume-agent` 知识库（题号 `Q175`–`Q274`）。

| 题号范围 | 核心技术专题 | 对应公开知识卡 |
| --- | --- | --- |
| Q175–Q184 | 动态多数据源与连接池治理 | `bqms-datasource` |
| Q185–Q194 | ClickHouse 列式 OLAP 与 ORM 扩展 | `bqms-clickhouse` |
| Q195–Q204 | Shiro 令牌鉴权、滑动续期与 Web 安全 | `bqms-shiro-auth` |
| Q205–Q214 | Spring AOP 暴露代理、字典切面与 Redis 缓存 | `bqms-aop-dict` |
| Q215–Q224 | Flowable 6.4 工作流引擎与节点召回 | `bqms-workflow` |
| Q225–Q234 | 异步线程池背压与 EasyExcel 海量导入 | `bqms-async-excel` |
| Q235–Q244 | FastDFS 分片上传、华为云 OBS 与文档转换 | `bqms-storage-doc` |
| Q245–Q254 | 开放网关防重放签名、CXF 与对接日志 | `bqms-gateway-sign` |
| Q255–Q264 | Elasticsearch 集群埋点与 Quartz 分布式调度 | `bqms-es-job` |
| Q265–Q274 | 全局异常契约、领域分层与车企生态协同 | `bqms-domain-arch` |

## 四条高频连续追问路线（建议复习串联顺序）

- **异构存储与高并发OLAP线**：从 `Q175` 双端队列多数据源讲到 `Q177` 切面与 `@Transactional` 优先级冲突，顺接 `Q180` 三库动态分页方言，再深入 `Q186`–`Q191` ClickHouse 自定义 `SqlInjector` 与异步 Mutation 最终一致性边界。
- **企业级鉴权、AOP 与缓存治理线**：从 `Q195` Shiro 过滤链顺序讲到 `Q197` Redis Token 临期滑动续期，再切入 `Q205` `exposeProxy` 解决自调用失效、`Q206`–`Q209` `@Dict` 切面减少多表 JOIN 的序列化技巧与循环优化点。
- **复杂工作流与大吞吐批处理线**：从 `Q216` Flowable `ChangeActivityStateBuilder` 无连线召回讲到 `Q220`–`Q221` 飞书知会节点与主事务异常隔离，再转入 `Q226` `CallerRunsPolicy` 背压限流与 `Q228`–`Q231` EasyExcel 3000 行分批并发导入的跨线程事务取舍。
- **大文件存储与车企工业网关线**：从 `Q235`–`Q237` FastDFS 分片上传的多实例扩容改造讲到 `Q239` 华为云 OBS 跨企协同，最后落脚到 `Q245`–`Q254` 开放网关防重放签名加固、对接日志写 ClickHouse 与 Quartz 失败补偿闭环。

## 动态多数据源与连接池治理

### Q175 北汽 BQMS 服务层嵌套调用跨库方法时，为什么多数据源上下文要用双端队列而不是单个字符串？

In BQMS nested cross-database service calls, why does the datasource context use a deque instead of a single string?

如果 ThreadLocal 只存单个字符串，外层 MySQL 服务调用内层 ClickHouse 或 Oracle 方法后，内层退出清空上下文会把外层后续 SQL 错误打回默认行为甚至丢掉上层指定库。DynamicContextHolder 使用 ThreadLocal<Deque<String>>（ArrayDeque），进入切面 push 压栈、读取栈顶 peek，退出在 finally 执行 poll 弹出当前层，从而安全恢复外层数据源。

源码定位　`bqms-admin/src/main/java/baic/data/datasource/config/DynamicContextHolder.java:26`

### Q176 Tomcat 线程池复用请求线程时，DynamicContextHolder 怎样避免残留脏数据源和 ThreadLocal 内存泄漏？

When Tomcat reuses worker threads, how does DynamicContextHolder prevent stale datasource keys and ThreadLocal leaks?

DataSourceAspect 将 point.proceed() 包裹在 try 块中，无论业务正常返回还是抛出异常都会在 finally 调用 DynamicContextHolder.poll()。poll 弹出栈顶元素后立即检查 deque.isEmpty()，一旦栈变空就显式调用 CONTEXT_HOLDER.remove() 彻底移除当前线程的 ThreadLocal 条目，避免线程归还连接池后污染下一次请求。

源码定位　`bqms-admin/src/main/java/baic/data/datasource/config/DynamicContextHolder.java:54`

### Q177 为什么 DataSourceAspect 必须标注 HIGHEST_PRECEDENCE？若去掉它会和 @Transactional 产生什么冲突？

Why must DataSourceAspect use HIGHEST_PRECEDENCE, and what breaks with @Transactional if that order is omitted?

Spring 声明式事务拦截器 TransactionInterceptor 在进入方法时会立即从 DataSource 获取物理连接并绑定到 TransactionSynchronizationManager。若数据源切面优先级低于事务切面，Spring 会先拿到默认 MySQL 连接开启事务，随后再压入目标数据源键也无法改变已绑定的连接。标注 Ordered.HIGHEST_PRECEDENCE 可保证先压栈选库、再开事务拿连接。

源码定位　`bqms-admin/src/main/java/baic/data/datasource/aspect/DataSourceAspect.java:34`

### Q178 类上标注了 Oracle 数据源、某个方法上又标注了 ClickHouse 数据源，切面最终按哪个路由？

If a class is annotated with an Oracle datasource and one method specifies ClickHouse, which datasource wins?

DataSourceAspect 的切点同时匹配 @annotation 和 @within。环绕通知内分别读取类上的 targetDataSource 与方法上的 methodDataSource，判断分支优先取 methodDataSource.value()，仅当方法未标注时才回退取类注解值。因此方法级 ClickHouse 配置会覆盖类级 Oracle 配置，退出方法后栈顶自动恢复。

源码定位　`bqms-admin/src/main/java/baic/data/datasource/aspect/DataSourceAspect.java:50`

### Q179 在一个已开启 @Transactional 的主库方法里直接调用跨库方法，为什么切面执行了仍可能查错库？

Why can calling a cross-database method inside an active @Transactional method still hit the wrong database even if the aspect runs?

外层 @Transactional 启动时，Spring 已将主库 MySQL 连接缓存进当前线程的事务资源映射中；默认 REQUIRED 传播行为下，内层方法会直接复用当前事务已持有的连接，而不会再次触发 AbstractRoutingDataSource.determineCurrentLookupKey()。跨异构库调用应拆出事务边界，或结合 REQUIRES_NEW / NOT_SUPPORTED 隔离连接获取。

源码定位　`bqms-admin/src/main/java/baic/data/datasource/aspect/DataSourceAspect.java:45`

### Q180 同一套 MyBatis-Plus 分页代码同时查 MySQL、Oracle 和 ClickHouse，怎样自动切换 LIMIT 和 ROWNUM？

How does a single MyBatis-Plus pagination setup switch dialect syntax across MySQL, Oracle, and ClickHouse?

MybatisPlusConfig 注册 MybatisPlusInterceptor 时创建了匿名子类重写 PaginationInnerInterceptor.getDbType()：每次生成分页 SQL 时动态读取当前线程数据源标识，匹配研究院 Oracle 库返回 DbType.ORACLE，匹配 click 分析库返回 DbType.CLICK_HOUSE，其余返回 DbType.MYSQL，由拦截器按实时方言拼装分页语句。

源码定位　`bqms-admin/src/main/java/baic/data/config/MybatisPlusConfig.java:35`

### Q181 跨库查询不分页时正常、一加 IPage 分页就报 SQL 语法错，结合源码应先排查哪两个上下文类？

If a cross-database query works without pagination but fails with a SQL syntax error when IPage is added, which two context classes should you check?

工程中并存 DynamicContextHolder（由 @DataSource 切面压栈供路由数据源选库）与 DataSourceContextHolder（被 MybatisPlusConfig.getDbType() 读取用来判断分页方言）。若切库只写入了前者而未同步设置后者，连接虽然切到了 Oracle，分页插件却仍按默认 DbType.MYSQL 拼接 LIMIT，导致 Oracle 报语法错误。

源码定位　`bqms-admin/src/main/java/baic/data/config/MybatisPlusConfig.java:39`

### Q182 DynamicDataSource 启动时怎样把 YAML 里的多个异构库装配成独立 Druid 连接池？

How does DynamicDataSourceConfig turn multiple YAML datasource entries into isolated Druid connection pools at startup?

DynamicDataSourceProperties 通过 @ConfigurationProperties(prefix = "dynamic") 将 dynamic.datasource 下的键值对绑定为 Map<String, DataSourceProperties>。DynamicDataSourceConfig 遍历该 Map 逐一调用 DynamicDataSourceFactory.buildDruidDataSource 构建独立连接池放入 targetDataSources，再将 spring.datasource.druid 构建的主池设为 defaultTargetDataSource。

源码定位　`bqms-admin/src/main/java/baic/data/datasource/config/DynamicDataSourceConfig.java:41`

### Q183 主库 MySQL 连接串开启 rewriteBatchedStatements=true 与 Druid multi-statement-allow 各解决什么性能或批量问题？

What do rewriteBatchedStatements=true on MySQL and multi-statement-allow in Druid WallFilter each enable?

MySQL JDBC 默认逐条发送批处理语句，开启 rewriteBatchedStatements=true 后驱动会将 saveBatch 的多条 INSERT 合并重写为单条多值 INSERT 语句，显著降低网络往返开销；而 MyBatis XML 中用分号拼接多条更新语句时会被 Druid 防火墙默认拦截，配置 multi-statement-allow=true 可在保留注入检查的同时放行合法批处理。

源码定位　`bqms-admin/src/main/resources/application-dev.yml:6`

### Q184 DruidConfig 是如何利用 Spring Boot 条件装配机制无侵入去除监控页底部脚本的？

How does DruidConfig use Spring Boot conditional auto-configuration to strip the footer script from the Druid console?

DruidConfig 标注 @AutoConfigureAfter(DruidDataSourceAutoConfigure.class)，方法叠加 @ConditionalOnWebApplication 与 @ConditionalOnProperty 检查 stat-view-servlet.enabled=true。仅当监控开启时才注册 FilterRegistrationBean 拦截 /druid/js/common.js，读取类路径原脚本并将 this.buildFooter() 替换为注释后输出到响应缓冲区。

源码定位　`bqms-admin/src/main/java/baic/data/config/DruidConfig.java:48`

## ClickHouse 列式 OLAP 与 ORM 扩展

### Q185 北汽 BQMS 已经有了 MySQL 主库，为什么还要额外引入 ClickHouse 存储索赔分析与接口对接日志？

With MySQL already serving as the primary database, why did BQMS introduce ClickHouse for claims analytics and docking logs?

全集团售后索赔明细、整车门店统计及十余套外部系统的全量对接日志写入频繁、数据体量大，报表端常需跨时间段和多维度聚合扫描。放在核心 MySQL 会造成大表膨胀、缓冲池污染并拖慢在线审批事务；迁移至列式存储、支持向量化执行与 LZ4 压缩的 ClickHouse 后，可实现高吞吐日志归档与OLAP分析隔离。

源码定位　`bqms-admin/src/main/java/baic/data/config/clickhouse/ClickHouseSqlInjector.java:15`

### Q186 为什么直接调用 MyBatis-Plus 自带的 updateById 和 deleteById 操作 ClickHouse 表会报错？

Why do MyBatis-Plus's built-in updateById and deleteById fail directly against ClickHouse tables?

MyBatis-Plus 默认按关系型 SQL 标准生成 UPDATE table SET ... WHERE 和 DELETE FROM table WHERE 语句；而 ClickHouse MergeTree 引擎家族不支持标准 OLTP 行级更新删除语法，要求使用 ALTER TABLE table UPDATE ... WHERE 和 ALTER TABLE table DELETE WHERE 异步突变语法，直接调用原生方法会触发 ClickHouse 语法解析异常。

源码定位　`bqms-admin/src/main/java/baic/data/config/clickhouse/SqlMethodDiv.java:11`

### Q187 编写 ClickHouseSqlInjector 重写 getMethodList 时，如果漏调 super.getMethodList 会引发什么严重后果？

In ClickHouseSqlInjector.getMethodList, what breaks across the application if super.getMethodList(mapperClass) is omitted?

Spring 容器中的 ISqlInjector 是全局替换生效的。如果只返回新增的四个 ClickHouse 方法而不先调用 super.getMethodList(mapperClass) 获取默认方法集合，全工程几百个普通 MySQL Mapper 继承自 BaseMapper 的 selectList、insert、updateById 等内置 MappedStatement 都会丢失，导致启动或调用时全面报绑定异常。

源码定位　`bqms-admin/src/main/java/baic/data/config/clickhouse/ClickHouseSqlInjector.java:22`

### Q188 UpdateClickHouse 在生成更新 SQL 片段时，为什么要专门重写 sqlSet 和 convertSet 去掉 SET 关键字？

Why does UpdateClickHouse override sqlSet and convertSet to strip the SET keyword when building update SQL?

标准 SQL 语法是 UPDATE table SET col1=v1, col2=v2，MyBatis-Plus 原生 sqlSet 会自动外包 <set> 标签输出 SET 关键字；但 ClickHouse 的语法是 ALTER TABLE table UPDATE col1=v1, col2=v2 WHERE ...，中间不能出现 SET。因此重写为 <trim prefix="" suffixOverrides=","> 仅保留赋值列并安全剔除末尾多余逗号。

源码定位　`bqms-admin/src/main/java/baic/data/config/clickhouse/UpdateClickHouse.java:46`

### Q189 ClickHouse 表的逻辑删除在 SqlMethodDiv 中是如何映射 SQL 模板的？与物理删除有何不同？

How does SqlMethodDiv map logical deletion versus physical deletion for ClickHouse tables?

物理删除 DELETE_BY_ID 映射为 ALTER TABLE %s DELETE WHERE %s=#{%s}；而逻辑删除 LOGIC_DELETE_BY_ID 复用方法名但将模板切换为 ALTER TABLE %s UPDATE %s where %s=#{%s} %s，把删除动作转化为更新逻辑删除标记位字段并附带未删除前置条件，保持与 MyBatis-Plus 全局 logic-delete-value=1 语义对齐。

源码定位　`bqms-admin/src/main/java/baic/data/config/clickhouse/SqlMethodDiv.java:16`

### Q190 SuperMapper 为什么要单独扩展一个 getOneClickHouse 方法并强制拼接 limit 1？

Why does SuperMapper add a dedicated getOneClickHouse method that appends limit 1?

MyBatis-Plus 原生的 selectOne 底层不自动加 LIMIT 1，当 ClickHouse 宽表因异步去重尚未合并（如 ReplacingMergeTree 合并前）或条件命中多条记录时，selectOne 会直接抛出 TooManyResultsException 中断业务。getOneClickHouse 在 SQL 尾部固定追加 limit 1，既减少列块扫描又避免多行异常。

源码定位　`bqms-admin/src/main/java/baic/data/config/clickhouse/SqlMethodDiv.java:27`

### Q191 刚调用完 updateByIdClickHouse 修改记录，紧接着下一行代码查询该记录，为什么可能还是旧值？

After calling updateByIdClickHouse, why might an immediate subsequent SELECT still return the old column values?

ClickHouse 的 ALTER TABLE ... UPDATE / DELETE 属于重量级异步 Mutation 操作，服务端受理请求后会在后台异步重写数据分区文件，默认不阻塞等待所有分片重写完成，也不具备 MySQL InnoDB 的行锁与写后即读事务隔离。因此它适合低频订正或批处理任务，不能用于高频并发扣减或强一致状态机流转。

源码定位　`bqms-admin/src/main/java/baic/data/config/clickhouse/UpdateClickHouse.java:30`

### Q192 工程配置 ClickHouse JDBC URL 时为什么把 socket_timeout 拉长到 3000000 毫秒并引入 lz4-java？

Why is ClickHouse configured with a 3,000,000 ms socket_timeout alongside the lz4-java dependency?

ClickHouse 在执行跨年度索赔大宽表聚合或由定时任务批量灌入数万条车辆维修记录时，单次查询或大块写入耗时远超普通 OLTP 的几秒阈值，默认短超时会导致客户端提前断开连接；同时引入 lz4-java 支持 HTTP/JDBC 传输层的高速低 CPU 块压缩，降低大结果集跨网段传输带宽占用。

源码定位　`bqms-admin/src/main/resources/application-dev.yml:115`

### Q193 业务模块里的 ClickHouse DAO 与普通 MySQL DAO 在继承层次和数据源注解上如何区分使用？

How do ClickHouse DAOs differ from ordinary MySQL DAOs in mapper inheritance and datasource annotations?

普通 MySQL DAO 直接继承 MyBatis-Plus 的 BaseMapper<T> 使用默认数据源；而操作 ClickHouse 的 DAO 继承自定义的 SuperMapper<T>（其自身扩展自 BaseMapper<T>），并在对应 Service 或 DAO 方法上标注 @DataSource("click")，由切面将连接路由至 ClickHouse 连接池后调用专用扩展方法。

源码定位　`bqms-admin/src/main/java/baic/data/config/clickhouse/SuperMapper.java:12`

### Q194 高频更新的业务主表同步到 ClickHouse 分析表时，为什么定时任务常采用清空重灌或批量追加而非逐条 UPDATE？

When syncing frequently updated business tables to ClickHouse, why do scheduled jobs prefer truncate-and-reload or batch inserts over row-by-row updates?

逐条执行 ALTER TABLE UPDATE 会在 ClickHouse 中产生大量 Mutation 队列任务，严重消耗磁盘 I/O 和后台合并线程甚至拖垮集群。因此工程中的 CarStoreClickTruncateTask、ClaimClickTask 等任务采用周期性整表/分区级清理后大批量顺序 INSERT 的方式，顺应列式引擎顺序写吞吐高、单行改代价大的物理特性。

源码定位　`bqms-admin/src/main/java/baic/data/modules/job/task/CarStoreClickTruncateTask.java:1`

## Shiro 令牌鉴权、滑动续期与 Web 安全

### Q195 ShiroConfig 配置 URL 过滤规则时，为什么必须用 LinkedHashMap 而不能用普通 HashMap？

Why must ShiroConfig use a LinkedHashMap rather than a plain HashMap for its URL filter chain definitions?

Shiro 的路径匹配器按过滤表迭代顺序采用“先匹配先命中（First-Match-Wins）”原则，兜底规则 /** -> oauth2 必须放在最后一行。如果改用无序的 HashMap，/** 可能排在 /sys/login、/feishu/login 或外部对接 anon 路径之前被优先命中，导致登录接口和开放回调全部被拦截报未授权。

源码定位　`bqms-admin/src/main/java/baic/data/config/ShiroConfig.java:52`

### Q196 前后端分离跨域调用时，浏览器先发出的 OPTIONS 预检请求不带 token，OAuth2Filter 怎样避免误拦截？

During cross-origin preflight requests where browsers omit the token header on OPTIONS calls, how does OAuth2Filter avoid blocking them?

OAuth2Filter 在 isAccessAllowed 中专门检查 HttpServletRequest 的方法类型：若匹配 RequestMethod.OPTIONS.name() 则直接返回 true 放行，不进入 onAccessDenied 的令牌提取与认证流程，配合 CorsConfig 返回允许的跨域头后，浏览器才会发出携带真实 token 头的正式业务请求。

源码定位　`bqms-admin/src/main/java/baic/data/modules/sys/oauth2/OAuth2Filter.java:42`

### Q197 用户在页面长耗时填写 8D 质量报告时，OAuth2Realm 是怎样实现登录态静默滑动续期的？

While a user spends a long time filling out an 8D quality report, how does OAuth2Realm implement sliding token renewal?

OAuth2Realm.doGetAuthenticationInfo 解析出用户标识后拼出 Redis 键 AUDIT_LOGIN_TOKEN，调用 redisUtils.getExpire(LoginCode) 读取剩余秒数：若等于 -2 说明键已过期清除，抛出 IncorrectCredentialsException；若存活但 loginTime < 1000 秒，则立即调用 redisUtils.set 重置为完整有效期，实现活跃期间无感续期。

源码定位　`bqms-admin/src/main/java/baic/data/modules/sys/oauth2/OAuth2Realm.java:77`

### Q198 查看 OAuth2Realm 源码中 accessToken.split(",") 取用户 ID 的逻辑，如果单独依赖客户端传串会有什么风险，Redis 校验如何补齐安全性？

In OAuth2Realm where accessToken is split to extract userId, what would be the risk of trusting the string alone and how does Redis validation close it?

若仅按逗号切分出的 userId 直接查库构造登录态，攻击者即可伪造任意用户 ID 越权。安全性依赖后续 Redis 校验闭环：服务端必须验证该用户在 Redis 中的登录键存在且保存的值与传入令牌匹配（或未过期）；若进一步加固，应在服务端比对 Redis 内存储的完整随机 token 值与传入值完全相等，防止仅凭已知存活 userId 撞库。

源码定位　`bqms-admin/src/main/java/baic/data/modules/sys/oauth2/OAuth2Realm.java:68`

### Q199 控制器方法上的 @RequiresPermissions("bqms:qir:save") 在运行时经过哪几个 Shiro 组件完成权限判定？

Which Shiro components collaborate at runtime to evaluate a @RequiresPermissions annotation on a controller method?

ShiroConfig 注册的 AuthorizationAttributeSourceAdvisor 通过 Spring AOP 拦截带权限注解的方法，委派给 SecurityManager 调用 OAuth2Realm.doGetAuthorizationInfo。Realm 根据当前主体 userId 查询 shiroService.getUserPermissions 与 queryUserRoles 组装 SimpleAuthorizationInfo，未包含目标权限串时抛出 AuthorizationException 由全局异常处理器转为无权限提示。

源码定位　`bqms-admin/src/main/java/baic/data/modules/sys/oauth2/OAuth2Realm.java:48`

### Q200 FilterConfig 注册 shiroFilter 与 xssFilter 时为什么要显式设置 Integer.MAX_VALUE - 1 和 Integer.MAX_VALUE 的顺序？

Why does FilterConfig explicitly order shiroFilter at Integer.MAX_VALUE - 1 and xssFilter at Integer.MAX_VALUE?

通过 FilterRegistrationBean 显式设定 Order，确保 DelegatingFilterProxy("shiroFilter") 先于 XssFilter 执行：未通过身份认证或非法匿名的请求在鉴权层即被直接短路拦截，无需浪费 CPU 读取并重写包装大体积 JSON 请求体流；只有通过鉴权放行的合法请求才会进入 XssFilter 做脚本净化。

源码定位　`bqms-admin/src/main/java/baic/data/config/FilterConfig.java:28`

### Q201 Spring MVC 中 HttpServletRequest.getInputStream 只能读一次，XssFilter 清洗 JSON 请求体后为什么 Controller 的 @RequestBody 不会读空？

Since ServletInputStream can normally be read only once, why doesn't @RequestBody read an empty stream after XssFilter sanitizes a JSON body?

XssFilter 使用自定义的 XssHttpServletRequestWrapper 装饰原始请求对象：重写 getInputStream() 时先将原始输入流完整读出为字符串并完成 HTML/脚本字符过滤转义，再把净化后的字节数组重新封装成新的 ByteArrayInputStream 构造 ServletInputStream 返回，从而让下游 Jackson 反序列化正常读取净化后的内容。

源码定位　`bqms-admin/src/main/java/baic/data/common/xss/XssFilter.java:24`

### Q202 MyBatis 已经用了 #{} 预编译，为什么分页查询工具 Query.java 还要专门调用 SQLFilter.sqlInject？

When MyBatis already uses #{} prepared statements, why does the pagination utility Query still invoke SQLFilter.sqlInject?

业务值条件可以用 #{} 占位预编译，但前端传入的动态排序列名（sidx / orderField）和排序方向无法使用 ? 占位符，只能拼接到 ORDER BY 子句中。SQLFilter.sqlInject 先剥离单引号、双引号、分号和反斜杠，再转小写匹配 truncate、drop、alter、update、delete 等非法词，拦截通过排序参数发起的 SQL 注入。

源码定位　`bqms-admin/src/main/java/baic/data/common/xss/SQLFilter.java:22`

### Q203 工程中同时存在 Shiro Redis Token 与 JwtUtils（jjwt），两套令牌机制各自的职责边界和优缺点是什么？

With both Shiro Redis tokens and JwtUtils (jjwt) present in the codebase, how do their roles and trade-offs differ?

PC 端与后台管理主链路走 Shiro OAuth2Realm + Redis 有状态令牌，优势是管理员锁定账号（status 校验）或强制下线可实时生效，且支持临期滑动续期；JwtUtils 使用 HS512 签发 7 天自包含令牌服务于移动端 APP 模块，优势是无需每次查库验签，但签发后在过期前无法仅靠令牌本身主动吊销。

源码定位　`bqms-admin/src/main/java/baic/data/common/utils/JwtUtils.java:26`

### Q204 ShiroConfig 将 /mes/**、/XDMSDocking/** 等十余个外部推送路径设为 anon 匿名放行，是否意味着这些接口裸奔？

ShiroConfig marks external docking paths like /mes/** and /XDMSDocking/** as anon. Does that leave those endpoints unprotected?

设为 anon 只是为了跳过面向浏览器登录态的 OAuth2Filter，因为外部工业系统没有前端交互式用户会话。跨系统接口的访问控制由第二道防线承接，例如 SignAuthConfiguration 挂载的 SignAuthInterceptor（校验 AppId、5 分钟时间戳与签名摘要）或网关层双向凭证校验；审计时应逐条核对 anon 路径是否均已绑定对应拦截器。

源码定位　`bqms-admin/src/main/java/baic/data/config/ShiroConfig.java:77`

## Spring AOP 暴露代理、字典切面与 Redis 缓存

### Q205 启动类 BqmsApplication 开启 exposeProxy = true 和 proxyTargetClass = true 解决了 Spring 开发中的哪两个经典坑？

Which two classic Spring pitfalls are addressed by setting exposeProxy = true and proxyTargetClass = true on BqmsApplication?

proxyTargetClass = true 强制全部使用 CGLIB 子类继承生成动态代理，避免未实现接口的类或按具体实现类注入时发生 BeanNotOfRequiredTypeException；exposeProxy = true 将代理实例暴露到 AopContext ThreadLocal，解决同一个 Service 内部 this.methodB() 自调用绕过代理对象导致 @Transactional、@Async 或 @DataSource 失效的问题。

源码定位　`bqms-admin/src/main/java/baic/data/BqmsApplication.java:18`

### Q206 为什么某个实体字段加了 @Dict 注解，在分页列表 list 接口能返回 _dictText，在详情 info 接口却没有？

Why does a @Dict field produce a _dictText property on a paginated list endpoint, yet omit it on a detail info endpoint?

DictAspect 的切点表达式限定为 execution(public * baic.data.modules..*.*Controller.list(..))，且 parseDictText 内部显式判断返回值为 R 且 R.get("page") instanceof PageUtils 才遍历列表注入翻译字段。因此非 list 命名的查询方法或返回单对象的 info 接口不会触发该切面，需显式调用 DictTranslateUtil 或扩展切点。

源码定位　`bqms-admin/src/main/java/baic/data/common/aspect/DictAspect.java:49`

### Q207 @Dict 注解支持普通字典与跨表字典（dictTable）两种写法，它在数据库架构上替代了什么操作？有什么潜在代价？

How do @Dict's standard dictionary mode and dictTable mode simplify SQL queries, and what runtime trade-off do they introduce?

普通模式只传 dicCode 查系统字典缓存，跨表模式传 dictTable、dicCode、dicText 按键值查目标业务表（如用户表、部门表），从而省去了主查询 SQL 中多张维表的 LEFT JOIN。代价是若一页 50 条记录包含多个未命中 Redis 缓存的跨表 @Dict 字段，切面逐行逐字段翻译会退化为多次小查询，必须配合字典缓存命中率保障性能。

源码定位　`bqms-admin/src/main/java/baic/data/common/aspect/DictAspect.java:70`

### Q208 DictAspect 在把实体对象转成 JSONObject 时，为什么先用 Jackson ObjectMapper 序列化成字符串，再用 Fastjson 解析？

In DictAspect, why serialize each entity with Jackson ObjectMapper first and then parse that string into a Fastjson JSONObject?

实体类上的日期格式等序列化规则使用的是 Jackson 注解（如 @JsonFormat(pattern = ...)），如果直接交给 Fastjson 的 JSON.toJSON(record) 转换，Fastjson 识别不到 @JsonFormat 会导致日期变成毫秒时间戳。先经 Jackson ObjectMapper 序列化可完整保留原有注解格式，再转成 Fastjson JSONObject 动态塞入 _dictText 键值。

源码定位　`bqms-admin/src/main/java/baic/data/common/aspect/DictAspect.java:86`

### Q209 如果一个列表页单次返回 500 条记录，观察 DictAspect 循环内的 new ObjectMapper() 会发现什么性能优化点？

If a list endpoint returns 500 rows at once, what performance bottleneck stands out inside DictAspect's row loop?

DictAspect.parseDictText 目前在遍历每条记录的 for 循环内部执行 ObjectMapper mapper = new ObjectMapper()。ObjectMapper 实例初始化与类内省缓存开销较大，且本身是线程安全的；500 行会重复创建 500 个实例并反复执行反射扫描字段。优化时应复用 Spring 容器全局注入的 ObjectMapper 并对 Class 字段注解元数据做本地缓存。

源码定位　`bqms-admin/src/main/java/baic/data/common/aspect/DictAspect.java:86`

### Q210 查看 RedisConfig 源码里的两个 redisTemplate Bean 定义，实际运行时哪个会生效？序列化器有何差异？

RedisConfig declares two redisTemplate @Bean methods. Which one actually takes effect at runtime, and how do their serializers differ?

第一个无参 redisTemplate() 将 Key 和 Value 全部设为 StringRedisSerializer；第二个带参 redisTemplate(RedisConnectionFactory) 将 Value 设为 GenericJackson2JsonRedisSerializer，但标注了 @ConditionalOnMissingBean(name = "redisTemplate")。由于同一配置类中前者已先注册同名 Bean，后者条件不满足被跳过，仅 CacheManager 使用了 Jackson JSON 序列化。

源码定位　`bqms-admin/src/main/java/baic/data/config/RedisConfig.java:44`

### Q211 为什么 RedisCacheManager 要把默认的 JDK 序列化替换为 StringRedisSerializer + GenericJackson2JsonRedisSerializer？

Why does RedisCacheManager replace default JDK serialization with StringRedisSerializer and GenericJackson2JsonRedisSerializer?

Spring Cache 默认使用 JdkSerializationRedisSerializer，不仅要求所有被缓存实体强制实现 Serializable 接口，还会写入冗长的二进制字节头导致运维在 Redis 客户端中看到乱码且占用更多内存。换成 String 键加 GenericJackson2Json 值后，Redis 内直接存储带 @class 类型信息的可读 JSON，支持跨对象自动反序列化。

源码定位　`bqms-admin/src/main/java/baic/data/config/RedisConfig.java:81`

### Q212 RedisAspect 拦截 RedisUtils 的设计初衷是什么？当 Redis 宕机时它是做静默降级还是快速失败？

What is the purpose of RedisAspect around RedisUtils, and does it degrade silently or fail fast when Redis goes down?

它通过配置项 spring.redis.open 提供统一开关：当本地开发设为 false 时，切面不执行 point.proceed() 直接返回 null，使依赖 RedisUtils 的旁路缓存自动退化查库；但当生产环境设为 true 且 Redis 抛出连接异常时，catch 块会记录错误并主动抛出 RRException("Redis服务异常") 快速失败，因为此时登录 Token 校验也依赖 Redis，静默放行会破坏鉴权。

源码定位　`bqms-admin/src/main/java/baic/data/common/aspect/RedisAspect.java:30`

### Q213 索赔类型等基础配置修改接口使用 @CacheEvict(allEntries = true) 保证一致性，高并发下还有哪种极端脏读窗口？

Base config endpoints like SpTypeController use @CacheEvict(allEntries = true). What edge-case stale-read window can still occur under concurrency?

@CacheEvict 默认 beforeInvocation = false，即在方法执行完提交后批量清空该命名空间下的全部缓存键。在读多写少的配置表场景已足够可靠；但在极端并发下若线程 A 缓存未命中刚查出旧值尚未回填，线程 B 完成更新并执行完 Evict，随后线程 A 才把旧值写入缓存会产生短暂脏数据，可通过设置合理 TTL 兜底或延迟双删进一步收敛。

源码定位　`bqms-admin/src/main/java/baic/data/modules/bqms/controller/base/SpTypeController.java:59`

### Q214 组织部门缓存为什么要同时设计全量树缓存（alldata）与二级部门树缓存（twolevel）两个键？

Why does CacheConstant define separate keys for the full department tree (alldata) and the two-level department tree (twolevel)?

集团全量组织架构层级深、节点多，若所有页面筛选框初始化都拉取并序列化完整部门树，网络载荷与前端树组件渲染开销都很大。拆分出 twolevel 二级树缓存后，高频列表页的公司/一级事业部筛选可直接命中轻量级二级缓存，仅在人员精细选择弹窗时按需读取全量树。

源码定位　`bqms-admin/src/main/java/baic/data/common/constant/CacheConstant.java:34`

## Flowable 6.4 工作流引擎与节点召回

### Q215 pom.xml 引入 flowable-spring-boot-starter-basic 时为什么要显式 exclusion 排除 org.mybatis:mybatis？

Why does pom.xml explicitly exclude org.mybatis:mybatis when importing flowable-spring-boot-starter-basic?

Flowable 6.4.2 内部传递依赖了特定版本的原生 MyBatis，而工程核心 ORM 使用的是 MyBatis-Plus 3.4.0（自带匹配的 MyBatis 核心包）。如果不排除 Flowable 传递进来的旧版 MyBatis，类加载时可能因 Configuration 或 MappedStatement 方法签名不一致触发 NoSuchMethodError 导致启动失败。

源码定位　`bqms-admin/src/main/pom.xml:299`

### Q216 审批流没有画退回连线时，WorkFlowImpl.sendBack 怎样把正在运行的流程强制退回或召回到指定历史节点？

Without explicit return sequence flows in BPMN XML, how does WorkFlowImpl.sendBack move an active process back to a target node?

sendBack 先通过 HistoryService 校验流程实例未结束，查出当前活动 Task 并写入撤回批注；随后不走常规 taskService.complete，而是调用 Flowable 运行时状态迁移 API：runtimeService.createChangeActivityStateBuilder().processInstanceId(pid).moveActivityIdTo(currentTaskKey, taskNodeId).changeState()，直接将执行指针从当前节点移至目标节点定义键。

源码定位　`bqms-admin/src/main/java/baic/data/workflow/impl/WorkFlowImpl.java:53`

### Q217 查看 WorkFlowImpl.sendBack 源码，为什么要在调用前校验流程未结束？被注释掉的历史节点检查会留下什么边界风险？

In WorkFlowImpl.sendBack, why check that the process is unfinished first, and what risk comes from the commented-out historic node check?

已完结（finished）的流程实例在运行时表 ACT_RU_EXECUTION 中已被清理，直接调用 moveActivityIdTo 会报空指针或找不到执行实例，故先查历史表拦截抛 WorkFlowException("流程已结束")。而源码中校验 taskNodeId 曾出现在 HistoricTaskInstance 列表的断言被注释掉了，若前端误传尚未流转过的下游节点 ID，引擎会形成向前跳步越权审批，需由业务层白名单约束。

源码定位　`bqms-admin/src/main/java/baic/data/workflow/impl/WorkFlowImpl.java:65`

### Q218 sendBack 连续写两条批注时中间有一句 Thread.sleep(2000)，原作者意图是什么？你会怎样重构它？

Why did the author put Thread.sleep(2000) between two taskService.addComment calls in sendBack, and how would you refactor it?

原作者希望先后写入“未处理被召回”状态标签与用户填写的召回原因两条 Comment，因担心数据库秒级时间戳相同导致审批记录列表按时间排序顺序颠倒，硬加了 2 秒休眠。但这会白白占用 Tomcat 工作线程与数据库连接锁 2 秒；重构时可将状态前缀与原因合并为结构化单条批注，或改按自增主键/毫秒字段排序彻底移除 sleep。

源码定位　`bqms-admin/src/main/java/baic/data/workflow/impl/WorkFlowImpl.java:77`

### Q219 遇到多部门并行会签节点时，普通单任务 sendBack 为什么不够用，sendBackBatch 多做了什么处理？

Why does single-task sendBack fail on multi-instance parallel approval nodes, and how does sendBackBatch handle them?

多实例并行节点在运行时存在多个子 Execution 与多个活动 Task，调用 singleResult() 会因结果多于一条直接抛异常，且回退至多实例节点时引擎需要重新读取会签人员集合变量。sendBackBatch 接收 listName 与 userIdList，处理多活动任务批注并在状态迁移时绑定多实例集合变量，确保目标并行节点正确派发给对应责任人。

源码定位　`bqms-admin/src/main/java/baic/data/workflow/impl/WorkFlowImpl.java:93`

### Q220 TaskCreateListener 处理销服 NPS 流程时，“普通待办节点”和“知会节点”在事务完成与飞书推送上有何本质区别？

In TaskCreateListener for the NPS process, how do ordinary approval tasks differ from notification-only tasks in completion and Feishu delivery?

普通节点触发 TASK_CREATED 后停留在 ACT_RU_TASK 等待办理人操作，监听器推送飞书“待处理”提醒作为辅助催办；而“知会”节点仅作抄送告知、无需人工审批，由 approve 方法在同一事务内自动调用 complete 完结，页面待办列表不会留存，因此监听器发出的飞书“知会”消息是触达相关人的唯一渠道。

源码定位　`bqms-admin/src/main/java/baic/data/config/listener/TaskCreateListener.java:68`

### Q221 如果飞书接口抖动或办理人未配邮箱，TaskCreateListener 怎样避免导致主业务审批事务跟着回滚？

If Feishu is unreachable or an assignee lacks an email address, how does TaskCreateListener prevent rolling back the main approval transaction?

Flowable 事件监听器若在同步事务内抛出未捕获异常会中断引擎命令执行并回滚业务落库。TaskCreateListener 一方面将 isFailOnException 设为 false，另一方面在推送方法最外层用 try-catch 兜底全部异常、缺邮箱时仅打印 log.error 直接返回，保证消息通知与核心流程状态落库故障隔离。

源码定位　`bqms-admin/src/main/java/baic/data/config/listener/TaskCreateListener.java:71`

### Q222 前端审批详情页展示的“当前节点高亮、已走连线变色”流程图，后端是如何基于 BPMN 模型动态绘制的？

How does the backend dynamically render a process diagram with highlighted active nodes and traversed sequence flows?

后端从 RepositoryService 获取 BpmnModel（内含各节点与连线的 GraphicInfo 坐标宽高），从 RuntimeService 和 HistoryService 查出当前活动节点 ID 集合与历史经过的顺序流 ID 集合，交由自定义的 CustomProcessDiagramGenerator 与 CustomProcessDiagramCanvas 遍历元素绘图，对命中的活动框和历史轨迹叠加高亮画笔输出图像流。

源码定位　`bqms-admin/src/main/java/baic/data/workflow/utils/CustomProcessDiagramGenerator.java:20`

### Q223 工程既有内嵌 Flowable 又有 lib/aws-api-client.jar，为什么打包插件必须配 includeSystemScope=true？

Why does the project carry both Flowable and lib/aws-api-client.jar, and why must spring-boot-maven-plugin set includeSystemScope=true?

集团内部业务流跑在内嵌 Flowable 上，但对接北汽研究院外部流程门户需使用炎黄盈动私有 SDK aws-api-client.jar。由于该私有包不在公共 Maven 仓库，pom.xml 用 <scope>system</scope> 指向本地 lib 目录；Spring Boot 打包插件默认忽略 system 作用域依赖，开启 includeSystemScope=true 才能将其打入 BOOT-INF/lib 避免线上报 ClassNotFoundException。

源码定位　`bqms-admin/pom.xml:389`

### Q224 配置中将 spring.flowable.aysnc-executor-activate 设为 false 有什么影响？什么场景下才需要开启它？

What is the effect of disabling Flowable's async executor in configuration, and when would you need to turn it on?

关闭异步执行器意味着 Flowable 不会启动后台轮询 ACT_RU_TIMER_JOB 和 ACT_RU_JOB 表的作业线程池，减少无用数据库轮询开销，普通人工审批任务不受影响；但若 BPMN 流程中使用了定时器边界事件（TimerEventDefinition，如超时自动升级）或异步服务任务（flowable:async="true"），则必须开启该执行器否则定时触发器不会点火。

源码定位　`bqms-admin/src/main/resources/application-dev.yml:38`

## 异步线程池背压与 EasyExcel 海量导入

### Q225 TaskExecutePool 配置的核心线程 10、最大 20、队列 10000 在任务突增时，线程创建的先后顺序是怎样的？

With corePoolSize=10, maxPoolSize=20, and queueCapacity=10000 in TaskExecutePool, in what order are threads and the queue utilized under load?

标准 ThreadPoolTaskExecutor 收到任务时：并发未满 10 先创建核心线程；超过 10 个核心线程繁忙后，新任务并不会立即扩容到 20，而是先进入容量 10000 的阻塞队列排队；只有当 10000 队列也被塞满后，才会创建第 11 至第 20 个非核心线程；若 20 个线程全忙且队列已满，才触发拒绝策略。

源码定位　`bqms-admin/src/main/java/baic/data/config/TaskExecutePool.java:24`

### Q226 异步线程池为什么选用 CallerRunsPolicy 而不是默认的 AbortPolicy 或 DiscardPolicy？有什么潜在副作用？

Why does taskAsyncPool use CallerRunsPolicy instead of AbortPolicy or DiscardPolicy, and what side effect should you watch for?

索赔明细导入与流程通知不允许静默丢弃（排除 DiscardPolicy），直接抛 RejectedExecutionException 也会中断整批业务（排除 AbortPolicy）。CallerRunsPolicy 让满载溢出的任务退回提交任务的调用线程（如 EasyExcel 解析主线程）同步执行，天然减缓上游读取速度形成背压；副作用是若在高频 HTTP 请求线程直接提交耗时任务且下游卡死，可能反向占满 Tomcat 主工作线程。

源码定位　`bqms-admin/src/main/java/baic/data/config/TaskExecutePool.java:41`

### Q227 发版重启服务时，TaskExecutePool 怎样避免正在异步入库的批次被直接强杀丢数据？

During a deployment restart, how does TaskExecutePool avoid abruptly killing in-flight async import batches?

TaskExecutePool 显式设置了 setWaitForTasksToCompleteOnShutdown(true) 和 setAwaitTerminationSeconds(60)。当 Spring 容器收到 SIGTERM 触发销毁生命周期时，线程池先拒绝新任务，最多等待 60 秒让队列及运行中的在途异步任务执行完毕再关闭；若使用 kill -9 强制终止则该优雅停机钩子无法生效。

源码定位　`bqms-admin/src/main/java/baic/data/config/TaskExecutePool.java:36`

### Q228 同样导入几万行售后索赔或销售数据，为什么改用 EasyExcel 流式监听不会像传统 Apache POI 那样 OOM？

When importing tens of thousands of claims or sales rows, why does EasyExcel's listener avoid the OOM crashes common with Apache POI?

传统 POI 的 XSSFWorkbook 会将整个 xlsx 压缩包解压并在内存中构建完整的 XML DOM 对象树，几万行数据的对象开销可放大数十倍直接撑爆堆内存。EasyExcel 采用 SAX 事件驱动模式逐行流式解析 XML，内存中仅驻留当前批次（如 3000 行）的业务对象，落库后立即 clear 释放引用，内存曲线保持平稳。

源码定位　`bqms-admin/src/main/java/baic/data/common/excel/ExcelListenerThread.java:45`

### Q229 ExcelListenerThread 在攒够 3000 行调用 saveData(new ArrayList<>(list)) 时，为什么必须拷贝新列表而不能直接传 list？

In ExcelListenerThread, why must saveData receive new ArrayList<>(list) before list.clear() rather than passing list directly?

saveData 内部将列表交给线程池异步执行入库，主解析线程提交任务后会立刻执行下一行 list.clear() 继续接收第 3001 行数据。如果不做浅拷贝 new ArrayList<>(list) 隔离引用，子线程刚开始遍历入库就会发现列表被主线程清空甚至并发写入触发 ConcurrentModificationException，导致严重丢数。

源码定位　`bqms-admin/src/main/java/baic/data/common/excel/ExcelListenerThread.java:79`

### Q230 为什么 EasyExcel 的监听器不能注册成 Spring 单例 Bean（@Component），而是在每次请求里 new 出来？

Why must an EasyExcel AnalysisEventListener be instantiated with new per upload request instead of being a Spring singleton @Component?

ExcelListenerThread 内部维护了当前导入文件的缓冲行 list、动态表头 headList、错误数据 dataList 和异步句柄 futureList 等可变成员状态。如果交给 Spring 作为默认单例共享，两个用户同时上传 Excel 会相互覆盖缓冲列表与错误回执；因此必须在 Controller 每次请求中 new 实例并通过构造函数注入所需的 Service 与线程池。

源码定位　`bqms-admin/src/main/java/baic/data/common/excel/ExcelListenerThread.java:97`

### Q231 多线程分批导入时，第 1 批 3000 行异步落库成功、第 2 批报异常，Spring 的 @Transactional 能自动把第 1 批回滚吗？

In multi-threaded batch imports, if batch 1 commits in a worker thread and batch 2 fails, will Spring's @Transactional automatically roll back batch 1?

不能。Spring 声明式事务的资源绑定在当前线程的 ThreadLocal 上，跨线程不传播数据库连接与事务上下文；每个子线程批次各自提交独立本地事务。工程采用的务实做法是在 doAfterAllAnalysed 中通过 future.get(7000ms) 汇合结果，收集失败行写入回执 Excel（或上传 FastDFS 返回下载路径）引导用户修正补导；若强求全表原子回滚则需改用两阶段预检或编程式栅栏。

源码定位　`bqms-admin/src/main/java/baic/data/common/excel/ExcelListenerThread.java:101`

### Q232 为什么 CarInfoImportVo 源码注释特别警告“千万不要把此类的属性顺序搞乱”？怎样写法更稳妥？

Why does CarInfoImportVo warn never to reorder its fields, and what EasyExcel configuration makes column mapping safer?

当导入 VO 字段未显式指定 @ExcelProperty(index = n) 或列名 value 时，EasyExcel 默认按照 Java 类中声明成员变量的先后顺序依次映射 Excel 的第 0、1、2 列。一旦后续需求在中间插入或重排属性就会造成全表错列脏写；更稳妥的做法是在每个字段上显式绑定 @ExcelProperty("列标题") 配合 ExcelTemplateValidator 先校验表头。

源码定位　`bqms-admin/src/main/java/baic/data/modules/bqms/result/vo/CarInfoImportVo.java:24`

### Q233 ExcelDownLoadFileUtils 导出文件流时设置 autoCloseStream(Boolean.FALSE) 有什么实际工程意义？

What is the practical benefit of setting autoCloseStream(Boolean.FALSE) in ExcelDownLoadFileUtils during streaming exports?

如果由 EasyExcel 自动提前关闭 HttpServletResponse.getOutputStream()，一旦写出中途发生数据查询或转换异常，catch 块想要调用 response.reset() 重置响应头为 application/json 并输出结构化错误提示时，会因底层流已关闭而抛出 IllegalStateException，导致前端收到损坏的空白 xlsx 文件而非可读报错。

源码定位　`bqms-admin/src/main/java/baic/data/common/utils/ExcelDownLoadFileUtils.java:44`

### Q234 工程为什么同时保留了 EasyExcel 2.1.6 和 EasyPOI 4.2.0 两套表格库，各自承担哪类业务场景？

Why does the project retain both EasyExcel 2.1.6 and EasyPOI 4.2.0, and which scenarios is each responsible for?

两者按长板分工：大数据量扁平台账（如索赔明细、整车信息、NPS 闭环导出）统一使用 EasyExcel 保障低内存流式读写；而质量体系复杂多级合并表头、带一对多嵌套集合的模板填充导出、Word 质量报告模板渲染及基于 @Excel 注解的 ClassExcelVerifyHandler 校验则沿用表达能力更丰富的 EasyPOI。

源码定位　`bqms-admin/pom.xml:284`

## FastDFS 分片上传、华为云 OBS 与文档转换

### Q235 质量现场上传上百兆视频或改善 PPT 时，FileDfsUtils.uploadChunk 是怎样实现分片暂存与齐片判定的？

When uploading large field videos or improvement decks, how does FileDfsUtils.uploadChunk stage chunks and detect completion?

uploadChunk 接收分片流、fileName、chunkIndex 与 totalChunks，先确保本地 tempPath 目录存在，在 synchronized(lock) 同步块内将分片转存为“文件名_chunk_序号”；随后从 0 循环至 totalChunks - 1 逐个检查对应分片文件是否已全部存在：只要缺任一分片就返回 null 等待其余并发分片，全部就绪后返回标识进入按序流式合并并转传 FastDFS。

源码定位　`bqms-admin/src/main/java/baic/data/common/utils/FileDfsUtils.java:138`

### Q236 如果把后端水平扩容成两台实例挂在 Nginx 负载均衡后面，现有的 uploadChunk 分片上传会出现什么故障？怎么改？

If the backend is scaled horizontally behind Nginx load balancing, why will the current uploadChunk design fail and how would you fix it?

现有实现把临时分片写在单机本地磁盘 /tmp/chunks/ 且使用进程内对象锁 synchronized(lock)。多实例轮询转发时，分片 0 落在节点 A、分片 1 落在节点 B，两边本地目录都凑不齐 totalChunks，永远返回 null 无法合并。改进方案是改为共享存储卷/FastDFS AppendFile，或直接采用对象存储（OBS/MinIO）原生的 Multipart Upload 分段上传协议并用 Redis 位图记录进度。

源码定位　`bqms-admin/src/main/java/baic/data/common/utils/FileDfsUtils.java:146`

### Q237 两个人同时上传名字都叫“问题照片.zip”的不同大文件，uploadChunk 按 fileName 拼分片路径会有什么隐患？

If two users simultaneously upload different large files both named issue.zip, what happens in uploadChunk when paths are keyed by fileName?

直接用原始 fileName 拼接 _chunk_i 会导致两个并发上传的临时分片在同一个 tempPath 下互相覆盖污染，合成损坏的混合文件，甚至存在路径穿越隐患（若文件名含 ../）。生产级加固应由前端计算文件整体哈希（MD5/SHA-256）或由服务端预签发唯一 uploadId 作为独立子目录名，并对文件名做白名单清洗。

源码定位　`bqms-admin/src/main/java/baic/data/common/utils/FileDfsUtils.java:147`

### Q238 为了让 100MB 以上的质量附件能顺利抵达 Controller，application.yml 在 Tomcat 和 Spring 层调了哪四个参数？

Which four Tomcat and Spring parameters in application.yml are tuned so 100MB+ attachments can reach the controller without rejection?

一是 spring.servlet.multipart.max-file-size=150MB 放开单文件限制；二是 max-request-size=150MB 放开单次多文件总请求体限制；三是 server.tomcat.max-http-post-size=100m 与 max-swallow-size=100000000 防止容器层直接重置大请求连接；四是将 connection-timeout 与 spring.mvc.async.request-timeout 放宽至 600000ms（10 分钟）容忍慢速网络传输。

源码定位　`bqms-admin/src/main/resources/application.yml:6`

### Q239 既然集团内网已经部署了 FastDFS，为什么还要额外集成华为云 OBS（esdk-obs-java）？

With FastDFS already deployed on the intranet, why did the system also integrate Huawei Cloud OBS?

FastDFS Tracker 和 Storage 节点部署在集团内网网段，服务于内部各基地页面附件读写；而在智能汽车跨企业缺陷协同（对接华为/引望外部 APIG 网关）场景下，双方网络相互隔离，无法让外部伙伴直连内网 FastDFS，因此通过 XConfig 配置华为云公有/专属 OBS 桶作为中立安全的数据交换区。

源码定位　`bqms-admin/pom.xml:401`

### Q240 现场质量问题单列表经常要展示几十张缺陷缩略图，后端在存储和图像处理层做了哪两层支持？

When quality issue lists display dozens of defect thumbnails, which two backend mechanisms reduce image payload size?

第一层是 FastDFS 客户端全局配置了 fdfs.thumb-image（150x150），支持调用 uploadImageAndCrtThumbImage 在原图旁自动生成固定规格从属缩略图；第二层是引入 net.coobird:thumbnailator 0.4.14 库，支持在服务端按指定缩放比例与图片质量对大图流进行轻量压缩后再下发或归档，避免列表页直接拉取数兆原图阻塞带宽。

源码定位　`bqms-admin/src/main/resources/application-dev.yml:75`

### Q241 工程里能看到 documents4j、jodconverter-local 和 xdocreport 三种 Word 转 PDF 依赖，它们在 Linux 部署时有何巨大差异？

The POM includes documents4j, jodconverter-local, and xdocreport for Word-to-PDF conversion. How do their OS and deployment constraints differ on Linux?

documents4j-transformer-msoffice-word 底层通过脚本桥接本机安装的 Microsoft Word，还原度最高但仅限 Windows 服务器运行；Linux 生产环境（如 TencentOS / CentOS）无法运行 MS Office，必须依赖 jodconverter-local 驱动宿主机预装的 LibreOffice / OpenOffice 无头进程池（且需额外安装中文字体库防方块乱码）；xdocreport 纯 Java 无需外部进程但复杂表格样式易失真。

源码定位　`bqms-admin/pom.xml:357`

### Q242 用户上传大文件到一半直接关掉了浏览器标签页，本地 /tmp/chunks/ 留下的半截分片会带来什么运维风险？如何治理？

If a user closes the browser mid-upload, what operational issue arises from orphaned chunks in /tmp/chunks/, and how should it be governed?

由于未凑齐 totalChunks 不会触发合并与清理分支，中断上传产生的残余 _chunk_ 文件会永久滞留在宿主机 /tmp/chunks/ 目录，长期积累有打满系统根分区磁盘导致服务不可用的风险。治理上应结合项目现有的 Quartz 调度器增加每日凌晨清理任务，扫描并删除最后修改时间超过 24 小时的过期临时分片。

源码定位　`bqms-admin/src/main/java/baic/data/common/utils/FileDfsUtils.java:155`

### Q243 ShiroConfig 将 /sys/file/downLoadFile 等下载接口设为 anon 放行方便浏览器直接打开，敏感质量报告应如何防越权下载？

File download endpoints like /sys/file/downLoadFile are marked anon in ShiroConfig for direct browser links. How would you prevent unauthorized downloads of sensitive reports?

直接放行 anon 且若仅凭可猜测路径或自增 ID 下载，会导致知道链接即可未授权访问。针对涉密召回或研发质量附件，应改为两步法：先走带 OAuth2 鉴权与业务数据权限校验的接口换取短时效（如 60 秒）一次性签名下载票据，或由前端通过 Axios 携带 token 请求二进制 Blob 流在本地触发保存。

源码定位　`bqms-admin/src/main/java/baic/data/config/ShiroConfig.java:98`

### Q244 为什么系统里既有 EasyExcel 导出和 ECharts 图表，还要在工程内维护一套 FineReport（帆软）报表模板？

Why maintain FineReport templates alongside Vue ECharts dashboards and EasyExcel exports?

ECharts 适合前端交互式趋势图，EasyExcel 适合扁平明细表下载；而质量体系年度评审、满意度交叉矩阵等典型的“中国式复杂报表”包含大量动态斜线表头、跨行跨列分组汇总、套打排版与钻取打印，用纯前端或代码硬画维护成本极高，交由帆软报表引擎加载 .cpt/.frm 模板并提供数据集接口效率更高。

源码定位　`bqms-admin/FineReport/帆软报表服务升级报告.docx`

## 开放网关防重放签名、CXF 与对接日志

### Q245 外部系统调用 BQMS 开放接口时，SignAuthInterceptor 要求必传哪四个请求头？各自起什么安全作用？

Which four request headers does SignAuthInterceptor require on external API calls, and what security role does each serve?

必传 appid、occurtime、nonce 和 sign 四个头：appid 用于标识调用方身份并在 sysConfigService 中检索预分配的密钥 appkey；occurtime 为客户端毫秒时间戳，限制报文仅在 5 分钟窗口内有效；nonce 为随机串增加签名熵值；sign 为基于密钥与上述参数计算的摘要，防止未授权伪造请求。

源码定位　`bqms-admin/src/main/java/baic/data/config/sign/interceptor/SignAuthInterceptor.java:51`

### Q246 仔细审视 SignAuthInterceptor 第 90 行的校验逻辑，攻击者在 5 分钟内重放同一请求或传未来时间戳能通过吗？怎样补齐？

Looking closely at line 90 of SignAuthInterceptor, could an attacker replay a captured request within 5 minutes or pass a future timestamp, and how would you harden it?

源码当前判断 (now - clientTimestamp) > 5分钟 且仅检查了 nonce 非空：第一，若攻击者伪造一个未来的 occurtime，差值为负数小于 5 分钟会绕过过期判断，应改为 Math.abs(now - clientTimestamp) > MAX_EXPIRE；第二，5 分钟窗口内未对 nonce 去重，应把 sign:nonce:{appid}:{nonce} 写入 Redis SETNX（TTL 300秒），重复命中立即拒绝才能彻底防重放；第三，签名串宜纳入请求体摘要防篡改 Body。

源码定位　`bqms-admin/src/main/java/baic/data/config/sign/interceptor/SignAuthInterceptor.java:90`

### Q247 SignAuthInterceptor 为什么要从 sysConfigService 动态读取 appid 与 appkey 映射，而不写死在代码常量里？

Why does SignAuthInterceptor load the appid-to-appkey map from sysConfigService instead of hardcoding credentials in Java constants?

BQMS 陆续接入 CMS、TIS、MES、XDMS 等多个周边系统，通过 sys_config 系统参数表（配合 Redis 配置缓存）集中管理 appid -> appkey 映射，新增合作方接入或发现某个外部系统密钥泄露需要轮换吊销时，管理员直接在后台修改配置即可生效，无需修改源码重新打包停机发布。

源码定位　`bqms-admin/src/main/java/baic/data/config/sign/interceptor/SignAuthInterceptor.java:73`

### Q248 在 Spring Boot REST 项目里，CxfConfig 是如何同时对外暴露 SOAP WebService 接口并做入站鉴权的？

How does CxfConfig expose a SOAP WebService alongside Spring MVC REST controllers and enforce inbound validation?

CxfConfig 通过 ServletRegistrationBean 将 Apache CXF 的 CXFServlet 独立挂载到 /ws/* 路径下（与 Spring DispatcherServlet 互不干扰），注入 SpringBus 并将 TransportServiceImpl 发布在 /ws/transport 端点；同时调用 endpoint.getInInterceptors().add(new ValidateInterceptor())，在 SOAP XML 报文反序列化进入业务方法前统一校验头部合法性。

源码定位　`bqms-admin/src/main/java/baic/data/config/CxfConfig.java:19`

### Q249 外部系统说“推送数据给 BQMS 失败了”，研发人员怎样利用 @SysDockingLog 切面快速还原现场？

When an external system claims a push to BQMS failed, how does @SysDockingLog help engineers reconstruct what happened?

所有标注 @SysDockingLog 的对接入口都受 SysDockingLogAspect 环绕监控：切面在方法执行前用 Gson 序列化原始入参，捕获执行期异常并通过 ByteArrayOutputStream + PrintStream 提取完整堆栈文本，计算毫秒耗时后调用 saveSysDockingLogToClick 写入 ClickHouse 对接日志表。排查时按接口路径或时间窗口查表即可同时看到对方传参、本方返回码及异常根因。

源码定位　`bqms-admin/src/main/java/baic/data/common/aspect/SysDockingLogAspect.java:66`

### Q250 注意看 SysDockingLogAspect 的 catch 块捕获异常后返回了 R.error 而没有重新 throw，这对内部事务有什么关键影响？

SysDockingLogAspect catches exceptions and returns R.error instead of rethrowing. How can that affect @Transactional rollback on the target method?

如果 @SysDockingLog 和 @Transactional 标在同一个方法上，且日志切面包裹在事务切面内层，catch 吞掉异常返回正常对象 R.error 会让外层 TransactionInterceptor 误以为方法执行成功而提交半截脏数据！因此必须确保事务切面在内层先捕获回滚（或手动标记 setRollbackOnly），日志切面仅在最外层转换 HTTP 响应并记日志。

源码定位　`bqms-admin/src/main/java/baic/data/common/aspect/SysDockingLogAspect.java:82`

### Q251 源码第 95 行把原先存 MySQL 的 saveSysDockingLog 注释掉、改调 saveSysDockingLogToClick，背后是什么架构演进思考？

Line 95 of SysDockingLogAspect switches from MySQL saveSysDockingLog to saveSysDockingLogToClick. What architectural problem prompted that migration?

跨系统报文（如整车 BOM 同步、批量索赔推送）单条入参和响应 JSON 往往长达数万字符，且全天候高频调用。早期直接写 MySQL 大文本字段会迅速撑大 ibd 表空间、产生大量 Undo/Redo 日志并竞争主库连接池；切入 ClickHouse 后利用列式高倍压缩存储大报文且无需事务锁开销，查询统计耗时也更快。

源码定位　`bqms-admin/src/main/java/baic/data/common/aspect/SysDockingLogAspect.java:95`

### Q252 BQMS 主动调华为/引望 APIG 网关或 XDMS 网关时，pom.xml 里的 BouncyCastle 和 SkipHttpsUtil 分别处理什么问题？

When BQMS calls external gateways like Yinwang APIG or XDMS, what roles do BouncyCastle and custom X509 utilities play?

对接外部企业级 API 网关（如引望 ywAppKey PKCS#8 私钥签名、XDMS 网关鉴权）需要标准 JDK 之外的非对称加密、国密或特定 PEM/PKCS 密钥解析能力，由 BouncyCastle（bcprov/bcpkix-jdk15on）提供密码学算法支撑；而测试环境部分内网网关使用自签名 HTTPS 证书，HttpClients 借助自定义 X509TrustManager 处理证书信任链握手。

源码定位　`bqms-admin/pom.xml:341`

### Q253 BQMS 调外部网关接口时，如果对方响应慢，怎样防止拖垮本方数据库连接池与主事务？

When calling a slow external gateway from BQMS, how should you prevent exhausting local database connections and holding long transactions?

严禁在大 @Transactional 方法内部同步发起长耗时远程 HTTP 请求，否则在等待对方响应的几秒至几十秒内当前线程会一直占着 Druid 数据库连接与 InnoDB 行锁。正确做法是先在短事务内落库本地状态并记录待推送流水，提交事务后通过 CompletableFuture.runAsync / taskAsyncPool 异步推送，失败交由定时补偿任务重试。

源码定位　`bqms-admin/src/main/java/baic/data/common/utils/HttpClients.java:80`

### Q254 跨系统异步推送（如索赔审核结果回传 XDMS）如果遇网络闪断失败，系统靠什么机制保障最终一致性？

If an outbound cross-system push (such as returning claim audit results to XDMS) fails due to a transient network glitch, how is eventual consistency achieved?

工程采用“本地接口异常表 + Quartz 定时扫描补偿”的本地消息表变体模式：出站调用失败时捕获异常保存失败报文、目标地址与状态，后台定时任务 InterfaceErrTask 按周期捞取未成功的异常记录重新发起调用，成功后更新状态，超过重试上限则留存错误日志供人工介入核对。

源码定位　`bqms-admin/src/main/java/baic/data/modules/job/task/InterfaceErrTask.java:1`

## Elasticsearch 集群埋点与 Quartz 分布式调度

### Q255 pom.xml 配置 Elasticsearch 7.6.2 依赖时，为什么要显式声明高低阶两个 RestClient 并处理 exclusions？

In pom.xml for Elasticsearch 7.6.2, why are both high-level and low-level REST clients explicitly versioned with exclusions?

Spring Boot 2.3.5 父 POM 默认托管的 Elasticsearch 版本与项目目标集群 7.6.2 存在小版本差异，若只声明 elasticsearch-rest-high-level-client 7.6.2，底层传递的 elasticsearch-rest-client 可能被 Spring Boot 仲裁成其他版本导致初始化 RestClientBuilder 时报方法签名不兼容，因此显式锁定三者同为 7.6.2。

源码定位　`bqms-admin/pom.xml:88`

### Q256 ElasticSearchConfig 是如何连接 3 节点 ES 集群的？被注释掉的 keepESAlive 定时探活反映出什么网络现象？

How does ElasticSearchConfig initialize the 3-node ES client, and what network issue motivated the commented-out keepESAlive task?

ElasticSearchConfig 将 cluster-nodes 按逗号拆分为多个 host:port，构造 HttpHost[] 数组传入 RestClient.builder(httpHostArr) 实现客户端侧轮询负载均衡与故障节点自动切换。源码中保留的每 2 分钟调用 info() 探活逻辑，是因为跨网段防火墙或内网 NAT 设备常会静默掐断长时间空闲的 HTTP 长连接导致偶发 Connection reset，优雅解法是在 HttpClientConfigCallback 中开启 TCP KeepAlive。

源码定位　`bqms-admin/src/main/java/baic/data/modules/es/config/ElasticSearchConfig.java:60`

### Q257 BuriedPointAspect 采集用户操作埋点写入 ES 时，针对普通业务接口和 login 登录接口是如何分别获取用户身份的？

When BuriedPointAspect records user behavior into Elasticsearch, how does user identification differ between ordinary endpoints and the login endpoint?

普通已认证接口直接从 Shiro SecurityUtils.getSubject().getPrincipal() 取出 SysUserEntity，读取用户名、组织编码 orgCode 与职级 userGrade；但拦截 login 方法时用户刚提交表单或会话尚未绑定到切面预期位置，当 principal 为空且方法名含 login 时，切面降级从 joinPoint.getArgs()[0] 强转 SysLoginForm 提取账号反查数据库补齐组织与职级信息。

源码定位　`bqms-admin/src/main/java/baic/data/common/aspect/BuriedPointAspect.java:99`

### Q258 北汽 BQMS 的 Elasticsearch 埋点切面 BuriedPointAspect 在主线程同步写 ES 有什么阻塞风险，如何改造为异步批量写入？

If BuriedPointAspect is re-enabled in high-traffic production, what risk comes from calling saveBuriedPoint synchronously in the aspect, and how would you improve it?

当前 around 通知在业务方法 point.proceed() 后直接同步写 ES：一旦 ES 集群 GC 变慢或网络抖动，所有挂载埋点的核心业务接口响应时间都会被同步拖慢甚至因埋点报错影响主流程。改造时应捕获全部异常隔离故障，并将 BuriedPointBean 投递到内存环形队列或 taskAsyncPool 凑批调用 ES Bulk API 异步批量写入。

源码定位　`bqms-admin/src/main/java/baic/data/common/aspect/BuriedPointAspect.java:67`

### Q259 BQMS 生产环境如果部署两个后端节点，Quartz 的 61 个定时任务怎样避免在同一时刻被两台机器重复执行两遍？

When two BQMS backend instances run in production, how does Quartz prevent its 61 scheduled jobs from firing twice at the same time?

ScheduleConfig 没有使用默认的内存 RAMJobStore，而是配置了基于共享 MySQL 数据库的 JobStoreTX（QRTZ_ 表族），并开启 org.quartz.jobStore.isClustered=true、instanceId=AUTO 与 15 秒心跳检入间隔。触发时间到达时，各节点通过数据库悲观行锁（QRTZ_LOCKS 表 SELECT ... FOR UPDATE / UPDLOCK）竞争触发权，抢到锁的唯一节点执行本次任务。

源码定位　`bqms-admin/src/main/java/baic/data/modules/job/config/ScheduleConfig.java:54`

### Q260 ScheduleConfig 为什么要设置 startupDelay=30 秒以及 schedule-config.autoStartup 开关？

Why does ScheduleConfig set startupDelay=30 seconds and expose a schedule-config.autoStartup toggle?

设置 30 秒延迟启动是为了确保 Spring Boot 容器内所有业务 Service、多数据源和外部客户端完全初始化就绪后，Quartz 才开始拉起到期任务，避免启动瞬间因依赖 Bean 未就绪报空指针；而 autoStartup 开关至关重要——本地开发连公共测试库调试时设为 false，可防止开发者的本机进程误把测试环境的集群定时任务抢过来跑在自己电脑上。

源码定位　`bqms-admin/src/main/java/baic/data/modules/job/config/ScheduleConfig.java:70`

### Q261 管理员在后台页面动态修改 Cron 表达式或点击“立即执行”，ScheduleJob 底层是怎样调到具体业务代码的？

When an admin edits a cron expression or clicks Run Once in the UI, how does ScheduleJob invoke the target business task?

数据库表 schedule_job 保存了目标任务的 Spring Bean 名称（beanName，如 gfNpsDataCleanTask）、参数字符串 params 和 cron。Quartz 触发统一的桥接类 ScheduleJob.executeInternal，从 MergedJobDataMap 取出配置实体，通过 SpringContextUtils.getBean(beanName) 拿到容器中的业务实例，再用反射获取 run(String.class) 方法传入参数执行。

源码定位　`bqms-admin/src/main/java/baic/data/modules/job/utils/ScheduleJob.java:56`

### Q262 ScheduleJob 记录定时任务失败日志时，为什么要写 StringUtils.substring(e.toString(), 0, 2000)？

In ScheduleJob's catch block, why truncate the error string to 2000 characters before saving ScheduleJobLogEntity?

Java 异常堆栈或批量 SQL 报错信息动辄上万字符，而日志表 schedule_job_log 的 error 列有固定长度限制。如果不截断直接调用 scheduleJobLogService.save(log)，finally 块保存失败日志本身又会抛出 MysqlDataTruncation 字段超长异常，导致管理员在后台既看不到失败记录也丢失了真正的报错提示。

源码定位　`bqms-admin/src/main/java/baic/data/modules/job/utils/ScheduleJob.java:76`

### Q263 Quartz 配置中 misfireThreshold=12000 和 maxMisfiresToHandleAtATime=1 处理的是什么极端场景？

What operational scenario do misfireThreshold=12000 and maxMisfiresToHandleAtATime=1 govern in Quartz?

当 20 个调度工作线程全部被慢任务占满，或应用停机发布导致某个任务错过了预定触发时刻超过 12000ms（12 秒），即判定为一次错失触发（Misfire）。限制每次最多补偿处理 1 个 Misfire 任务，可以防止服务恢复瞬间积压的大批历史错过任务同时并发引爆线程池与数据库连接。

源码定位　`bqms-admin/src/main/java/baic/data/modules/job/config/ScheduleConfig.java:58`

### Q264 像 GfNpsDataCleanTask 或 ClaimAutoGenerateBillTask 这类每日跑批任务，设计时如何保证重跑幂等性？

For daily batch jobs like GfNpsDataCleanTask or ClaimAutoGenerateBillTask, how do you ensure idempotency when a job is re-run?

后台支持带 params 手动触发指定时间窗口重跑。幂等性依靠三层约束：一是来源记录维护明确的处理状态位或关联目标单号，已生成账单的来源跳过重复创建或走查找更新分支；二是派生业务唯一单号加数据库唯一索引（由 DuplicateKeyException 兜底防并发双写）；三是增量清洗支持按传入日期区间先清理旧派生快照再重算。

源码定位　`bqms-admin/src/main/java/baic/data/modules/job/task/GfNpsDataCleanTask.java:1`

## 全局异常契约、领域分层与车企生态协同

### Q265 同样是参数校验报错，RRExceptionHandler 为什么要分别拦截 MethodArgumentNotValidException、BindException 和 ConstraintViolationException？

Why does RRExceptionHandler separately handle MethodArgumentNotValidException, BindException, and ConstraintViolationException for validation errors?

Spring MVC 在不同参数绑定方式下抛出的异常类型不同：POST 请求使用 @RequestBody + @Valid 校验 JSON 对象失败抛出 MethodArgumentNotValidException；GET 查询或表单对象绑定（无 @RequestBody）校验失败抛出 BindException；而在类上加 @Validated 直接校验方法单个标量参数（如 @NotBlank String id）失败则抛出 javax.validation 的 ConstraintViolationException，三者全覆盖才能保证返回格式一致。

源码定位　`bqms-admin/src/main/java/baic/data/common/exception/RRExceptionHandler.java:74`

### Q266 新增和修改接口共用同一个实体类接收参数，新增时要求 id 为空、修改时要求 id 必填，JSR-303 分组校验怎么实现？

When create and update endpoints share the same entity class, how do JSR-303 validation groups enforce a null ID on create and a required ID on update?

工程在 common.validator.group 下定义了 AddGroup、UpdateGroup 等空标记接口。实体类的 id 字段标注 @NotNull(groups = UpdateGroup.class)，其他业务必填字段标注 groups = {AddGroup.class, UpdateGroup.class}；Controller 的 save 接口调用 ValidatorUtils.validateEntity(entity, AddGroup.class)（或 @Validated(AddGroup.class)），update 接口指定 UpdateGroup.class，从而一套实体按场景差异化校验。

源码定位　`bqms-admin/src/main/java/baic/data/common/validator/group/AddGroup.java:1`

### Q267 为什么要在 application.yml 开启 throw-exception-if-no-handler-found=true，否则 RRExceptionHandler 里的 404 处理器会发生什么？

Why set throw-exception-if-no-handler-found=true in application.yml, and what happens to the 404 @ExceptionHandler without it?

Spring Boot 默认在找不到匹配的 Controller 路由时不会抛出异常，而是由 DispatcherServlet 内部转发到 /error（BasicErrorController）返回默认的 Whitelabel HTML 或标准错误结构，导致 RRExceptionHandler 中针对 NoHandlerFoundException 的 @ExceptionHandler 形同虚设；开启该配置并配合静态资源映射控制后，未知 API 路径才会统一返回 R.error(404, ...) JSON。

源码定位　`bqms-admin/src/main/resources/application.yml:28`

### Q268 高并发防重提交中，前端防抖和 Redis 锁之外，RRExceptionHandler 对 DuplicateKeyException 的拦截承担什么兜底角色？

Beyond frontend debouncing and Redis locks, what safety-net role does DuplicateKeyException handling play against concurrent duplicate submissions?

前端按钮防抖可被绕过，Redis 锁在极端超时或锁释放瞬间仍存在理论竞争窗口。数据库表的业务唯一索引（如案例号、单据编号、联合业务键）是最后一道强一致物理防线；一旦并发双写撞上唯一索引，Spring DAO 层将其转换为 DuplicateKeyException，全局异常处理器捕获后转为可读的“数据库中已存在该记录”，避免把底层表名和 SQL 暴露给用户。

源码定位　`bqms-admin/src/main/java/baic/data/common/exception/RRExceptionHandler.java:57`

### Q269 统一返回类 R 继承自 HashMap<String, Object>，前端在判断接口成功与登录失效时有哪些硬性契约？

The unified response wrapper R extends HashMap<String, Object>. What strict response contracts must the Vue frontend follow for success and auth expiry?

HTTP 状态码 200 仅代表网络传输层成功，绝不等于业务成功。R.ok() 默认写入 code = 0，R.error() 默认写入 code = 500，登录失效返回 code = 302/401：前端 Axios 响应拦截器先识别 302 清空本地会话跳转登录页，业务代码则必须严格判断 data.code === 0 才视为成功，并在 finally 中关闭表格或弹窗 loading 状态。

源码定位　`bqms-admin/src/main/java/baic/data/common/utils/R.java:18`

### Q270 logback-spring.xml 的日志格式配置了 %X{REQUEST_ID}，怎样配合拦截器把一次请求的所有 SQL 和业务日志串起来？

logback-spring.xml includes %X{REQUEST_ID} in LOG_PATTERN. How does SLF4J MDC tie together all SQL and service logs for a single request?

%X{REQUEST_ID} 读取当前线程的 SLF4J MDC（Mapped Diagnostic Context）字典。在入口 Filter 或 HandlerInterceptor 中读取上游传入的请求头（或生成 UUID）执行 MDC.put("REQUEST_ID", id)，该线程后续经过 Controller、Service、MyBatis 执行的所有日志都会自动带上同一追踪号，请求结束在 finally 执行 MDC.remove；跨 @Async 线程池时则需配置 TaskDecorator 传递 MDC 副本。

源码定位　`bqms-admin/src/main/resources/logback-spring.xml:8`

### Q271 重大质量问题（如 QIR 快速反应）立项后，后端是如何利用飞书开放平台 SDK 把“人找事”变成“事找人”的？

When a major quality issue (such as a QIR case) is initiated, how does the backend use the Feishu Open Platform SDK to drive cross-team collaboration?

工程封装了 FeishuClientConfig、FeishuGroupUtil、FeishuRobotUtil 与 FeishuGroupTask（基于 larksuite oapi-sdk 2.6.1）：立项确定跨部门责任人后，服务端可调用飞书 API 自动创建专项质量攻坚群并拉入对应人员，推送包含单号与直达链接（配合飞书 SSO 免登跳入详情页）的卡片消息及群待办任务，缩短跨部门沟通链路。

源码定位　`bqms-admin/src/main/java/baic/data/common/utils/FeishuGroupUtil.java:1`

### Q272 BQMS 与售后 XDMS 系统之间交互多达十几个网关接口，在索赔、旧件快返与召回业务上形成了怎样的闭环？

BQMS integrates over a dozen gateway endpoints with the after-sales XDMS system. How do claims, fast part returns, and recalls form a closed loop across them?

XDMS 负责全国 4S 店端接车维修与索赔提报，BQMS 负责主机厂质量分析与定责：经销商提报的技术支援单、索赔单进入 BQMS 后，质量工程师在 BQMS 发起旧件前置快返通知并跟踪发运签收，完成技术回复、工厂索赔审核、供应商扣款（反索赔）与结算发票核验后再经 iuap 网关回传 XDMS；发生质量召回时 BQMS 同步召回主信息与涉事 VIN 清单至售后终端执行。

源码定位　`bqms-admin/src/main/resources/application-dev.yml:163`

### Q273 面对拥有 3668 个 Java 类、477 个 Controller 的大型单体工程，日常迭代新功能（如质量改进 AI 校验或 NPS 标签库）如何控制代码腐化？

In a large monolith with 3,668 Java classes and 477 controllers, how do you add new capabilities like AI quality checks or NPS tagging without worsening coupling?

坚持“按业务子域垂直分包 + 横切能力下沉底座 + 最小侵入扩展”原则：新需求在 modules/bqms 下建立独立子包（如 nps/closeloop、support/bjev）隔离 Controller/Service/DAO/VO，不往历史大上帝类里硬塞分支；外部 AI 平台或第三方网关交互封装成独立 Adapter/Config 并复用全局线程池、Redis 缓存与 @SysDockingLog 切面，降低多人并行开发的合并冲突与回归面。

源码定位　`bqms-admin/src/main/java/baic/data/modules/bqms/controller/`

### Q274 如果面试官问“北汽 BQMS 日均并发 QPS 是多少、线上故障率降低了百分之几”，结合本知识库证据边界应该怎么得体作答？

If an interviewer asks for exact production QPS or percentage drops in failure rates for BQMS, how should you answer truthfully within documented boundaries?

实事求是区分“源码可验证的工程规模与机制”和“未公开的生产运营统计”：可准确给出工程包含 3668 个 Java 类、477 个控制器、40+ 条 BPMN 审批流、61 个 Quartz 任务、Tomcat 1000 最大线程、EasyExcel 3000 行分批异步导入及 ClickHouse OLAP 隔离等硬核架构事实，说明自己在前后端业务模块中的实际交付，同时坦诚企业内网生产吞吐数字未随公开简历导出，并给出基于 ClickHouse 对接日志表与 Druid 慢 SQL 监控的测算口径。

源码定位　`bqms-admin/pom.xml:1`
