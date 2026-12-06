+++
id = "bqms-gateway-sign"
project = "bqms"
title = "北汽 BQMS · 跨系统防重放签名拦截器、CXF WebService 与对接日志归档"
kind = "project"
status = "public"
source = "北汽 BQMS · bqms-admin/src/main/java/baic/data/config/sign/interceptor/SignAuthInterceptor.java、SignAuthConfiguration.java、baic/data/config/CxfConfig.java、baic/data/common/aspect/SysDockingLogAspect.java"
reviewed = 2026-12-06
+++

吴超参与该项目前端与后端开发；以下按后端源码说明跨系统开放接口安全网关、多协议通信及全链路审计机制。BQMS 作为集团质量中枢需接收 CMS、MES、XDMS、SRM、SAP、TIS 及华为/引望等多个外部系统主动推送的数据，此类机器对机器（M2M）接口在 `ShiroConfig` 中配置为 `anon` 跳过前端用户 Token 拦截，改由独立的开放网关签名机制保护。

`SignAuthConfiguration` 注册 `SignAuthInterceptor`（实现 Spring MVC `HandlerInterceptor`）拦截开放对接路径。拦截器在 `preHandle` 中强制提取四个请求头：`sign`（签名值）、`occurtime`（客户端毫秒时间戳）、`appid`（调用方应用标识）与 `nonce`（随机串），任一缺失立即拦截并返回 JSON 错误。随后从系统配置表 `sysConfigService` 查找 `appid` 对应的合法 `appkey`（未登记即判定“非法途径”）；接着计算 `now - clientTimestamp`，若超过 `MAX_EXPIRE = 5 * 60 * 1000`（5 分钟窗口）则判定 `TIMESTAMP已过期` 予以拒绝；最后按 `appkey + nonce + occurtime` 拼接并调用 `SignUtil.verifySignForCMS` 校验摘要。

在深入安全复盘时可辨析该验签器的两处演进空间：一是当前仅校验了 `nonce` 非空与 5 分钟时间窗口，若要在 5 分钟窗口内彻底杜绝同一报文被截获重放，还应以 `appid + nonce` 为键写入 Redis `SETNX`（TTL 设为 5 分钟）；二是当前签名原文拼接的是头部元数据而未纳入 HTTP Body 摘要（且对未来时间戳负值情形未做绝对值限制），高敏感写接口可升级为含请求体 SHA-256 的 HMAC 签名；此外出站调用外部网关时另有 `GenerateOASign`、`GenerateXDMSSign` 与 BouncyCastle `1.64` RSA/X509 证书工具处理双向验签。

除 REST JSON 接口外，面向集团早期异构工业系统的集成由 `CxfConfig` 基于 Apache CXF `3.1.6`（JAX-WS）通过 `ServletRegistrationBean` 挂载 `/ws/*` 映射，发布 `/ws/transport`（`TransportServiceImpl`）标准 SOAP WebService 服务端点，并在入站拦截器链挂载 `ValidateInterceptor` 校验 SOAP Header 凭证。

所有跨系统交互的可观测性由 `@SysDockingLog` 注解与环绕切面 `SysDockingLogAspect` 统一兜底：切面记录起始时间，用 Gson 序列化方法入参，捕获目标方法抛出的任何未处理异常并提取完整 `PrintStream` 堆栈字符串封装为错误 `R` 返回，最后在出口调用 `saveSysDockingLogToClick` 将接口名、入参、返回值、异常信息与耗时写入 ClickHouse 对接日志表，既避免异常击穿调用方，又防止高频报文日志撑爆主业务 MySQL。
