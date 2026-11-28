## Context
现有前端已部署。生产服务采用 FastAPI、PostgreSQL 和原生 ONNX 检索；访客 cookie 绑定旧站点。
## Goals / Non-Goals
Cloudflare 承载应用、公开知识和持久数据。默认沿用现有模型 API，调用费用继续纳入项目原账本。
## Decisions
采用作者确认的 A 方案，使用 Workers Free 和 D1，检索在免费 CPU 额度内验收。
## Migration Plan
隔离环境开发，使用模拟账本和既有检索评测题验证。切换前冻结旧服务的付费写入、核对在途请求、导入并核对账本和统计；旧域名的访客需设计一次性身份交接。回滚时保持单写和一致的费用记录。
## Open Questions
不同时启用两套独立预算。腾讯云同机运行其他应用，退役范围限于简历服务。
