## ADDED Requirements
### Requirement: Cloudflare 简历入口
系统 SHALL 从生产分支构建前端并通过 Worker 提供静态页面。
#### Scenario: 访问首页
- **WHEN** 访客访问 Worker 根路径
- **THEN** 返回构建后的简历页面和其引用的静态资源
#### Scenario: 访问问答接口
- **WHEN** 已配置有效的腾讯云 HTTPS 域名
- **THEN** 转发问答并保留会话、响应状态及流式正文
#### Scenario: 尚未配置回源
- **WHEN** 访问需要后端的接口且尚无回源域名
- **THEN** 返回明确的 503 错误
