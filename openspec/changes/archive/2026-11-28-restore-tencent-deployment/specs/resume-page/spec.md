## ADDED Requirements
### Requirement: 腾讯云独立入口
腾讯云 SHALL 在 /resume/ 提供简历、静态资源和同源问答 API，使用本机 PostgreSQL 保存访客和提问，支持独立发布和重启。
#### Scenario: 访问腾讯云
- **WHEN** 访客直接打开腾讯云简历并提问
- **THEN** 腾讯云返回页面并处理会话与问答，余额由腾讯云持久化。
#### Scenario: 腾讯云使用 GPT
- **WHEN** 腾讯云受理问答
- **THEN** 服务先在项目共用账本预留费用，再经 SSH 隧道调用 GPT，两站每个 UTC 自然月合计最多 20 美元。
