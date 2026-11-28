## Why
现有 Git 构建在根目录执行 Wrangler，缺少前端产物与发布入口。
## What Changes
- 配置前端构建、静态资源发布及同源 API 转发。
## Capabilities
### Modified Capabilities
- `resume-page` 增加 Cloudflare 入口。
## Impact
影响 Worker 和前端构建，模型和账本仍由腾讯云服务管理。
