# Cloudflare 简历助手

[生产入口](https://resume-agent.wuchao441.workers.dev/)通过 Workers Static Assets 返回简历，同源 API 由 Worker 执行。会话、访客用量、历史原问和复核保存在 D1。普通访客的默认限额为 20 次，已有特殊限额随原账本迁移。模型密钥、会话签名密钥和作者令牌分别使用 Worker Secrets 中的 OPENAI_API_KEY、RESUME_SECRET 和 RESUME_ADMIN。

## 发布与验证

在仓库根目录运行以下命令。生产分支 main 的 Git 推送也会运行 Wrangler 自定义前端构建。数据库结构变更应先应用兼容的增量迁移。

```sh
npx wrangler@4 d1 migrations apply resume-agent-ledger --remote
npx wrangler@4 deploy
curl -fsS https://resume-agent.wuchao441.workers.dev/api/health
curl -fsS https://resume-agent.wuchao441.workers.dev/api/session
```

健康接口应返回 chat_enabled 为 true。用浏览器发送实际问题并确认收到正文、终态及余额。刷新后仍应看到同一余额。/api/author/stats 需要作者令牌。

## 公开知识与额度

公开卡片或审核面试题变更后，使用项目 Python 环境运行 ops/cloudflare/build-knowledge.py，再运行 ops/cloudflare/build-vectors.py。后者读取 CLOUDFLARE_ACCOUNT_ID 和具有 Workers AI 推理权限的登录凭据，生成公开资料的量化向量。核对两份 JSON 产物后随源资料提交。线上自由提问使用 Workers AI 的多语言嵌入，审核题直接命中资料；嵌入不可用时回退到词项检索。

D1 在同一写事务中检查月份累计金额和访客余额。每次调用模型前预留 0.2109 美元；可信用量返回后结算，未知用量保留预留。每个 UTC 自然月累计上限为 20 美元。静态资源、Workers 请求、D1 行数和 Workers AI 神经元分别计算免费用量。

## 切换及恢复

2026-11-28 停用腾讯云原问答服务后，核对并迁移 77 个访客、407 个问题、1 条复核和 403 次已计数提问，当月入账含预留共 0.8952506 美元。旧站仅提供书签跳转和有时效的一次性访客身份交接。新站问答直接访问模型 API。

回滚 Worker 代码时保留 D1 及三个 Secrets。若要恢复旧数据库写入，应先将 D1 的 cutover.active 设为 0，等待在途问答完成，将新增问题、复核、余额和费用同步并对账。原数据库快照只覆盖切换前记录。
