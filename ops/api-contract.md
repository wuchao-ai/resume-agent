# 同源 API 契约
GET api/session 返回签名 HttpOnly Cookie 及当前访客的 limit、remaining。所有 POST 聊天请求复用此 Cookie。页面支持 `/resume/`（默认全栈）、`/resume/fullstack`、`/resume/app`、`/resume/frontend`、`/resume/java` 子路径入口（兼容可选尾斜杠）。

POST api/chat 接收 UUID id、text、lang（zh/en）、history、mode（chat/jd）及可选 track（fullstack/frontend/app/java，缺省 fullstack）。请求进入事务后同一 UUID 不可再次调用模型。成功响应采用 text/event-stream：
```
data: {"type":"delta","text":"任务由 Worker 领取。"}

data: {"type":"done","limit":100,"remaining":99,"sources":["质量 AI 平台 · 任务执行"],"projects":["quality-ai"]}
```
上游未完成时终态为 truncated 或 error。请求尚未受理时返回 JSON error；未登录会话为 401，非法参数（含未定义 track）为 422，次数或月预算耗尽为 429，相同请求已受理为 409。客户端重新拉取服务端余额。模型不可用时展示故障状态。

作者统计使用独立 Bearer 令牌，页面入口为站点 URL 加 #author。GET api/author/stats 支持起止 UTC 秒、project、track 和 topic；POST api/author/review 保存复核记录。访客无权访问。完整 JD 不写入问题明细。
