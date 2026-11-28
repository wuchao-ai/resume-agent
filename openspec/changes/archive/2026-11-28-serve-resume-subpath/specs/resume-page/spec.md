## MODIFIED Requirements
### Requirement: Cloudflare 简历入口
系统 SHALL 从生产分支构建前端并在 /resume/ 提供简历页面和同源 API。
#### Scenario: 访问首页
- **WHEN** 访客访问 / 或 /resume
- **THEN** 跳转至 /resume/ 并保留查询参数，页面在该目录加载静态资源。
#### Scenario: 旧访客继续问答
- **WHEN** 已有访客从新路径提问
- **THEN** 新旧 API 读取相同访客身份和额度。
