+++
id = "node-nestjs-pipeline"
project = "low-code"
title = "嘉诚 · NestJS 请求管线、DTO/Ajv 双层校验与统一异常边界"
kind = "contribution"
status = "public"
source = "吴超 Node.js 后端投递简历 · 嘉诚低代码页面装配平台；knowledge/cards/low-code-save.md、jc-ai-commit.md"
reviewed = 2026-12-07
+++

吴超负责嘉诚低代码应用装配平台 Node.js / NestJS（8.x）后端核心模块设计与开发，按 Module / Controller / Service / DTO / Entity 分层组织页面配置、组件资源、第三方 API 资源、项目权限与 AI 构建等模块，通过依赖注入控制跨模块调用边界，避免业务逻辑散落在控制器中。

在请求生命周期治理上，入站请求依次经过认证与权限守卫（`AuthGuard` / `RbacGuard`）、前置拦截器（请求日志与耗时采集）、校验管道（`ValidationPipe`）、控制器与服务层、后置拦截器（统一响应包装），最后由全局异常过滤器（`ExceptionFilter`）统一兜底错误边界。对于 SSE 流式推送等特殊响应端点，显式跳过通用 JSON 包装拦截器，避免破坏 `text/event-stream` 输出格式。

入参校验采用“静态 DTO + 动态 Schema”双层分工：常规表单与业务接口通过 `ValidationPipe`（开启 `whitelist`、`forbidNonWhitelisted` 与 `transform`）配合 `class-validator`、`class-transformer` 校验字段类型、嵌套对象与必填约束，自动剔除未声明字段；针对动态变化且高度嵌套的页面 JSON DSL、组件属性配置与模型生成候选（`PageChangeProposal`），则引入 `Ajv` 预编译并缓存 JSON Schema 校验器，同时在服务层叠加组件白名单、布局嵌套与页面修订号等语义校验。遇到模型候选结构错误时，可修复的格式问题交给修复流程重新解码验证一次，不可重试的致命错误立即拒绝。

鉴权守卫结合 JWT 校验与基于元数据的 RBAC 权限检查：通过自定义装饰器声明路由所需权限或公开访问标记，守卫利用 `Reflector` 读取路由及控制器元数据完成拦截，明确区分未登录/令牌失效（`401`）与已登录但越权访问（`403`）。全局 `ExceptionFilter` 统一捕获 `HttpException`、管道校验明细、数据库唯一约束冲突及未预期运行时异常，将其映射为包含标准错误码、可读提示与 `requestId` 的稳定错误体，屏蔽内部堆栈与敏感 SQL 信息，并可基于 `Jest` 与 `Supertest` 对管道校验、守卫拦截与异常转换做集成回归验证。
