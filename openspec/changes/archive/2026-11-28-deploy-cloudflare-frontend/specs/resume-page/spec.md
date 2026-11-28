## ADDED Requirements
### Requirement: Cloudflare 简历入口
系统 SHALL 从生产分支构建前端并通过 Worker 提供静态页面。
#### Scenario: 访问首页
- **WHEN** 访客访问 Worker 根路径
- **THEN** 返回构建后的简历页面和其引用的静态资源
