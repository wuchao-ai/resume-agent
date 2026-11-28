## Context
生产分支为 main，控制台在仓库根目录执行 Wrangler。腾讯云目前仅有 IP 证书。
## Goals / Non-Goals
发布前端，复用现有访客账本及流式问答。
## Decisions
以 Wrangler 自定义构建运行 frontend 的锁文件安装及构建。Worker 只将已知 API 路径转发至管理员配置的 HTTPS 源站，调整访客 Cookie 的路径，流式返回响应体。
## Risks / Trade-offs
配置后端 HTTPS 域名前，API 返回服务不可用。浏览器可直接打开现有腾讯云入口使用完整服务。

## 最终部署
前端发布后的全量迁移由 migrate-resume-backend-to-cloudflare 记录。腾讯云代理仅为过渡配置。
