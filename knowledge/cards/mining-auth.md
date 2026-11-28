+++
id = "mining-auth"
project = "mining"
title = "copy-mining-app · 多个移动请求同时遇到登录过期怎么办"
kind = "project"
status = "public"
source = "copy-mining-app · httpClient.ts, apiService.ts, auth.middleware.ts"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。React Native 请求层遇到需要认证的请求返回 401，会复用进行中的 refreshPromise，让并发调用等待同一次刷新。成功后携新令牌重试原请求，重试标志控制再次刷新的次数。服务端 Hono 中间件提取访问令牌，用 JWT 服务验证后再加载用户，按密码更新时间检查令牌是否已过期。

移动 API 按登录、合约、机器人、邀请、广告、任务及钱包划分入口。客户端合并刷新的作用域是当前应用进程。SST 定义 API 网关、Lambda 与定时任务，在线请求与批量奖励有独立入口。

第三方登录回调在 `apps/api/src/service/auth.service.ts`，设备端令牌续期由统一请求层处理。广告回调有单独的服务端验证入口，按回调携带的密钥编号取得公钥并验证签名，见 `apps/api/src/service/admob.service.ts`。合约服务按用户查询合约，机器人服务处理邀请带来的属性更新和升级。解释收益时，先明确问题涉及任务启动时的算力快照，还是结算轮次读取的机器人数据。
