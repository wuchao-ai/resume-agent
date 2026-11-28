+++
id = "mining-rewards"
project = "mining"
title = "copy-mining-app · 为什么预计收益和到账金额要分别存"
kind = "project"
status = "public"
source = "copy-mining-app · apps/api/src/scheduled/reward-distribution.ts（handler、checkForDuplicateProcessing、performRollback）及 infra/scheduled-tasks.ts"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。SST 把小时 Cron 指向奖励 Lambda。每轮先按 calculationRoundId 查汇总记录，已完成轮次终止，处理中允许重试。服务加载活动任务和用户、机器人数据，按本轮奖励池、分类算力占比用 Decimal 计算可领与待认证奖励。分母为零时对应奖励记零。批量写奖励明细，再更新任务的累计金额及计数；任务结束时把累计奖励转入钱包。

同一个小时出现两次执行时，先从任务记录取 calculationRoundId。每次 Lambda 调用都会生成新的 UUID，同一调用内部的重试沿用这个 UUID。查到第一条汇总已完成会抛错，中止本次尝试的计算；处理中允许继续。外层捕获后做补偿、重置本次跟踪状态并退避，总尝试上限为十次。因此要先确定是原调用重试，还是同一小时另一次独立触发，后者会得到另一个轮次号。

失败时按已到达的阶段核账：汇总已创建就标失败，按内存记下的明细 ID 清理已写批次。只有阶段已记为 mining_updated 且存在用户列表时，任务补偿才会尝试把相关活动或待处理任务的累计收益清零；清零无法恢复此前各轮余额。钱包回滚调用在这条路径中被注释。排查时把两次调用的轮次、个人明细、任务累计和钱包流水逐项对应，再判断是否实际重复入账。
