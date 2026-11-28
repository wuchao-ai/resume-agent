## Why
腾讯云旧入口跳转到 Cloudflare。招聘方需要能直接使用任一站点。
## What Changes
恢复 CVM 的网页、同源 API 和本机数据库，分别维护两套部署说明。腾讯云经 SSH 调用 GPT，两站共用月度费用账本。
## Capabilities
### Modified Capabilities
- `resume-page` 增加腾讯云独立入口和发布验收。
## Impact
涉及腾讯云 systemd、Nginx 和既有 PostgreSQL，Cloudflare 继续独立发布。
