## Why
访客需在现有 workers.dev 入口完成全部交互，项目发布及运行需能脱离腾讯云。
## What Changes
- 迁移问答、检索、岗位分析、作者统计和持久账本。
- 从 Cloudflare 建立模型连接，移除运行时对个人 Mac 中继的依赖。
## Capabilities
### Modified Capabilities
- `resume-chat` 增加独立运行及迁移验收。
## Impact
影响服务端运行时、发布流程、会话和历史数据迁移。旧前端回源方案的剩余任务由本变更取代。
