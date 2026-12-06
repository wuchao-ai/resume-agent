+++
id = "bqms-shiro-auth"
project = "bqms"
title = "北汽 BQMS · Shiro 与 OAuth2 令牌鉴权、滑动续期及安全过滤器链"
kind = "project"
status = "public"
source = "北汽 BQMS · bqms-admin/src/main/java/baic/data/config/ShiroConfig.java、FilterConfig.java、baic/data/modules/sys/oauth2/OAuth2Filter.java、OAuth2Realm.java、baic/data/common/xss/XssFilter.java、SQLFilter.java"
reviewed = 2026-12-06
+++

吴超参与该项目前端与后端开发；以下按后端源码说明认证授权与 Web 安全过滤机制。工程采用 Apache Shiro 1.4.0 结合自定义 OAuth2/JWT 令牌实现前后端分离的 RBAC 权限控制。`ShiroConfig` 构建 `DefaultWebSecurityManager` 时显式关闭 `RememberMeManager`，通过 `LinkedHashMap` 按顺序声明 URL 过滤链：登录、验证码、飞书与企微免登、Swagger、帆软数据集及挂载独立验签的外部系统对接路径设为 `anon` 匿名放行，其余 `/**` 路径统一交由 `OAuth2Filter` 拦截。

`OAuth2Filter` 从请求头或查询参数提取 `token` 封装为 `OAuth2Token`（同时放行跨域预检 `OPTIONS` 请求），未携带令牌时直接返回业务码 401/302 JSON 响应供前端跳转登录页。`OAuth2Realm` 承担双核心职责：认证阶段（`doGetAuthenticationInfo`）解析令牌中的用户标识，拼装 Redis 登录键 `AUDIT_LOGIN_TOKEN` 并通过 `redisUtils.getExpire` 检查剩余存活时间——返回 `-2` 判定令牌过期失效，当剩余时间小于 `1000` 秒时自动重写 Redis 键完成**临期静默滑动续期**，随后加载用户实体校验账号锁定状态；授权阶段（`doGetAuthorizationInfo`）查询用户的角色集合与菜单按钮权限标识集（如 `sys:user:save`），配合 `AuthorizationAttributeSourceAdvisor` 支撑控制器方法上的 `@RequiresPermissions` 注解鉴权。

移动端或 APP 场景另由 `JwtUtils`（绑定 `renren.jwt` 配置，默认 7 天过期时间 604800 秒，HS512 签名）提供无状态 JWT 生成与过期校验能力；登录入口除账号密码配 `Kaptcha` 图形验证码外，还打通了飞书免登、致远 OA 单点登录与企业微信授权登录。

Servlet 过滤器链由 `FilterConfig` 通过 `FilterRegistrationBean` 显式编排顺序：`DelegatingFilterProxy("shiroFilter")` 设置 `targetFilterLifecycle=true` 且优先级为 `Integer.MAX_VALUE - 1`，自定义 `XssFilter` 优先级为 `Integer.MAX_VALUE` 紧随其后。`XssFilter` 通过 `XssHttpServletRequestWrapper` 包装请求参数、请求头及 JSON 请求体流，过滤恶意 HTML/JS 脚本。

动态排序与条件拼接层另设 `SQLFilter.sqlInject` 防线，在构建 MyBatis-Plus `Page` 分页排序字段前统一剔除单引号、分号、注释符并拦截 `master`、`truncate`、`insert`、`delete`、`update`、`declare`、`alter`、`drop` 等高危关键字，命中即抛 `RRException` 阻断非法参数注入。
