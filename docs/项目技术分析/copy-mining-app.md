# copy-mining-app · 移动端奖励与钱包

Expo / React Native 的首页、任务、邀请和钱包共用一套 Node.js API。面试时可以从用户启动任务讲起，沿任务记录解释每小时怎样累积奖励，再讲余额何时可领。

吴超确认承担过该项目的前端和后端开发。以下按当前代码解释业务实现；单个模块的独立负责人和线上效果需另有记录。

已有资料可从 apps/api/README.md、apps/mobile/wallet-controller-api.md 查阅。以下路径均相对于该业务仓库。

## 一次任务怎样从手机落到数据库？

移动端 ApiService 定义了提交 contractIds 的启动接口。Hono 服务取得登录用户，检查是否已有活动任务，校验所选合约并加载用户机器人。startMining 根据合约和机器人计算算力、预计时长与收益，保存开始和结束时间、算力快照及最大可结算轮数。Dynamoose 写入 DynamoDB 任务记录后再更新用户的合约状态；响应向调用方提供 miningId 和 finishAt；首页加载时另取任务状态、合约、机器人和钱包余额。

启动时还会扫描用户数据计算全局算力。讨论规模时，可解释这次读取随用户数增长的成本，以及任务保存和合约更新之间的失败窗口。当前材料能说明操作顺序，生产吞吐需实测。

源码定位

- `apps/api/src/service/mining.service.ts`
- `apps/api/src/service/contract.service.ts`
- `apps/api/src/models/mining.model.ts`

## 为什么预计收益和到账金额要分别存？

SST 把小时 Cron 指向奖励 Lambda。每轮先按 calculationRoundId 查汇总记录，已完成轮次终止，处理中允许重试。服务加载活动任务和用户、机器人数据，按本轮奖励池、分类算力占比用 Decimal 计算可领与待认证奖励。分母为零时对应奖励记零。批量写奖励明细，再更新任务的累计金额及计数；任务结束时把累计奖励转入钱包。

汇总记录解释整轮状态，明细解释个人分配，任务记录解释累计过程。异常路径会标记汇总失败、按记录尝试清理明细和修正任务；钱包回滚调用在这条路径中被注释。轮次查询与后续创建分开执行，并发重复执行仍需考虑。

源码定位

- `infra/scheduled-tasks.ts`
- `apps/api/src/scheduled/reward-distribution.ts`
- `apps/api/src/models/reward-detail.model.ts`

## 调用领取接口后，余额和流水怎么对应？

领取服务验证用户 KYC，按 userId 读取钱包并检查可领余额。它创建 PENDING 的领取单，把本次领取作为负增量交给钱包服务。钱包服务分别计算可领、待认证与合计余额，先写包含变动前后金额的待处理流水，再保存钱包并完成流水。上层随后把领取单标记为 SUCCESS，更新异常时进入失败处理。

一次领取有业务单和账务流水两个观察点。排查时按领取单关联的计算轮次核对前后余额和各自状态。分步写入和重试有部分成功窗口，仅凭状态日志无法承诺并发领取恰好扣一次。历史页目前合并领取与奖励明细，再按时间排序。

源码定位

- `apps/api/src/service/claim.service.ts`
- `apps/api/src/service/wallet.service.ts`
- `apps/api/src/service/transaction.service.ts`

## 多个移动请求同时遇到登录过期怎么办？

React Native 请求层遇到需要认证的请求返回 401，会复用进行中的 refreshPromise，让并发调用等待同一次刷新。成功后携新令牌重试原请求，重试标志控制再次刷新的次数。服务端 Hono 中间件提取访问令牌，用 JWT 服务验证后再加载用户，按密码更新时间检查令牌是否已过期。

移动 API 按登录、合约、机器人、邀请、广告、任务及钱包划分入口。客户端合并刷新的作用域是当前应用进程。SST 定义 API 网关、Lambda 与定时任务，在线请求与批量奖励有独立入口。

源码定位

- `apps/mobile/utils/httpClient.ts`
- `apps/mobile/utils/apiService.ts`
- `apps/api/src/middleware/auth.middleware.ts`
- `apps/api/src/controllers/index.ts`
- `infra/api-gateway.ts`

## 手机界面里的余额从哪里来？

首页并行加载状态、机器人、合约和余额，钱包页单独加载余额与已完成任务。余额接口返回字符串，钱包页按显示单位换算，再计算可领、待认证金额的占比。因此，页面刷新后看到的可领余额应沿钱包查询和任务到期转账排查；当前任务的预计收入要沿启动响应和小时明细排查。前端查询分别见 `apps/mobile/app/(tabs)/dashboard/index.tsx` 和 `apps/mobile/app/(tabs)/wallet/index.tsx`。

### 其他后端入口

第三方登录回调在 `apps/api/src/service/auth.service.ts`，设备端令牌续期由统一请求层处理。广告回调有单独的服务端验证入口，按回调携带的密钥编号取得公钥并验证签名，见 `apps/api/src/service/admob.service.ts`。合约服务按用户查询合约，机器人服务处理邀请带来的属性更新和升级。解释收益时，先明确问题涉及任务启动时的算力快照，还是结算轮次读取的机器人数据。

## 被邀请人完成认证，推荐人的余额如何变化？

`transferReferralRewardsOnKyc` 先查推荐人的任务，再分页扫关联奖励明细，从邀请列表中找出这位用户此前尚待认证的奖励。服务累加金额、记录明细中的认证标记，再为推荐人钱包记一笔转换流水。可领余额增加，待认证余额等额减少。这次操作改变余额构成；核账时先看明细认证状态，再核对钱包两栏和转换流水。实现见 `apps/api/src/service/wallet.service.ts`。
