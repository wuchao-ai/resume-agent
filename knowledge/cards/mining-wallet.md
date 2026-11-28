+++
id = "mining-wallet"
project = "mining"
title = "copy-mining-app · 调用领取接口后，余额和流水怎么对应"
kind = "project"
status = "public"
source = "copy-mining-app · apps/api/src/service/claim.service.ts、wallet.service.ts（transferReferralRewardsOnKyc、updateWalletBalance）、transaction.service.ts"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。领取服务验证用户 KYC，按 userId 读取钱包并检查可领余额。它创建 PENDING 的领取单，把本次领取作为负增量交给钱包服务。钱包服务分别计算可领、待认证与合计余额，先写包含变动前后金额的待处理流水，再保存钱包并完成流水。上层随后把领取单标记为 SUCCESS，更新异常时进入失败处理。

一次领取有业务单和账务流水两个观察点。排查时按领取单关联的计算轮次核对前后余额和各自状态。分步写入和重试有部分成功窗口，仅凭状态日志无法承诺并发领取恰好扣一次。历史页目前合并领取与奖励明细，再按时间排序。

邀请人奖励转换由 transferReferralRewardsOnKyc 处理。它按推荐人找任务，分页读取奖励明细，按被邀请人 ID 找尚未标为已认证的邀请记录，累加该记录的推荐奖励。接着逐条保存认证标记和时间，再调用钱包服务记 KYC_REWARD_TRANSFER 类型的流水。演算示例：待认证 40、可领 60，转换 15 后两栏应为 25 和 75，总额仍为 100。

如果明细已经标记而钱包更新失败，再次扫描会跳过已标记的那部分。排查时按被邀请人、推荐人及关联任务复核明细金额，再查转换流水的状态、变更前后值和钱包实际余额。两栏需要一增一减、金额相等。只有查清哪一步已落库，才能决定后续处理。
