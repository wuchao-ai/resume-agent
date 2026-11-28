+++
id = "mining-session"
project = "mining"
title = "copy-mining-app · 一次任务怎样从手机落到数据库"
kind = "project"
status = "public"
source = "copy-mining-app · mining.service.ts, contract.service.ts, mining.model.ts"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。移动端 ApiService 定义了提交 contractIds 的启动接口。Hono 服务取得登录用户，检查是否已有活动任务，校验所选合约并加载用户机器人。startMining 根据合约和机器人计算算力、预计时长与收益，保存开始和结束时间、算力快照及最大可结算轮数。Dynamoose 写入 DynamoDB 任务记录后再更新用户的合约状态；响应向调用方提供 miningId 和 finishAt；首页加载时另取任务状态、合约、机器人和钱包余额。

启动时还会扫描用户数据计算全局算力。讨论规模时，可解释这次读取随用户数增长的成本，以及任务保存和合约更新之间的失败窗口。当前材料能说明操作顺序，生产吞吐需实测。

首页并行加载状态、机器人、合约和余额，钱包页单独加载余额与已完成任务。余额接口返回字符串，钱包页按显示单位换算，再计算可领、待认证金额的占比。因此，页面刷新后看到的可领余额应沿钱包查询和任务到期转账排查；当前任务的预计收入要沿启动响应和小时明细排查。前端查询分别见 `apps/mobile/app/(tabs)/dashboard/index.tsx` 和 `apps/mobile/app/(tabs)/wallet/index.tsx`。
