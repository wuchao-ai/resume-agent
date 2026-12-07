+++
id = "node-openapi-resource"
project = "low-code"
title = "嘉诚 · 第三方 API 资源中心、OpenAPI 鉴权边界与可观测性接入"
kind = "contribution"
status = "public"
source = "吴超 Node.js 后端投递简历 · 嘉诚低代码页面装配平台；knowledge/cards/jc-permissions.md"
reviewed = 2026-12-07
+++

在嘉诚低代码平台后端，吴超设计并实现了第三方 HTTP API 资源中心与对外开放应用管理（OpenAPI）模块，并接入 `Prometheus`（`prom-client`）与 `SkyWalking` 提升线上问题定位能力。

第三方 API 资源中心旨在把地图、地理编码等异构外部 HTTP 接口注册为平台内标准化的可复用数据资源。资源元数据中统一维护目标地址、请求方法、超时配置、鉴权方式（如 API Key、Bearer Token 或签名规则）、动态参数映射模板、响应字段提取规则与错误语义映射。低代码页面与前端设计器只需引用平台分配的资源标识（`resourceId`）并绑定业务参数，由服务端代理完成敏感凭证注入、出站请求拼装、响应结构裁剪与异常归一化，既避免了前端直连暴露第三方密钥，也在外部接口结构微调时把改动收敛在资源配置层；同时服务端代理需对目标协议、域名白名单及内网 IP 段做校验以防范 SSRF 风险。

对外开放应用管理模块（OpenAPI）面向外部系统提供应用注册、凭证管理与接口调用能力。应用凭证采用 `appKey` 与 `appSecret`（仅在签发或重置时明文展示一次，服务端保存不可逆摘要或加密密文）结合短期访问令牌或时间戳加随机数（Nonce）请求签名，防止凭证泄露与重放攻击。权限边界上，平台内部用户登录态沿用基于项目、角色、菜单与按钮的 RBAC 模型（如 `ProjectAuthService` 按用户和项目解析角色权限，与组件使用申请审批互为独立链路），而 OpenAPI 入口则通过独立守卫校验应用状态、允许调用的接口 Scope 以及应用所绑定的项目范围，严格阻止跨项目越权读取或写入。

可观测性方面，服务通过 `prom-client` 注册默认运行时指标（监控 Event Loop 延迟、内存与 GC 波动）以及自定义 `Counter` 和 `Histogram`（采集接口请求量、HTTP 状态码分布、核心业务动作及第三方资源调用耗时分桶），暴露 `/metrics` 端点供内网拉取；埋点标签严格限定为低基数维度（如路由模板、方法、状态码、资源类型），避免把 `userId` 或 `pageId` 等高基数标识写入标签引发时序膨胀。结合 `SkyWalking` 自动或手动埋点传播追踪上下文，串联入站控制器、TypeORM SQL 执行与出站 HTTP 请求，并与日志中的 `requestId` 关联，从而快速定位慢查询或第三方超时瓶颈。
