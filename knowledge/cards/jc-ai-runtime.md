+++
id = "jc-ai-runtime"
project = "low-code"
title = "嘉诚 · AI 执行生命周期与观测"
kind = "project"
status = "public"
source = "嘉诚页面装配平台 · backend/src/ai-builder/run/ai-page-run-manager.service.ts、backend/src/ai-builder/audit/ai-builder-audit.service.ts"
reviewed = 2026-11-25
+++

open 检查用户标识和 activeRunByUser，再建立 runId 到活动任务、userId 到 runId 两份 Map。第二次发起时若用户已有活动任务就返回冲突。这里的索引位于当前进程内；讨论多实例互斥时，要另找共享存储或协调逻辑的依据。

cancel 对找到的运行触发 AbortController，传入用户时还会核对归属；超时也通过同一控制器传播取消信号。close 清定时器、删除 runId 映射，并确认用户索引仍指向该运行才移除它。这样旧任务收尾时能避免误删用户后来关联的运行。

claimOperation 用用户、页面和操作 ID 拼成组合键，先按时间清理旧记录，再检查当前键。三项都相同且仍被保留才会被判重复。记录保存在进程内的 Map，保留窗口为 24 小时；跨页面、进程重启及多实例要分别判断。

运行审计按 runId 记录模型、总耗时、输入输出 token、结果码，以及操作总数与各类型数量。可先按模型和操作规模比较慢样本，判断值得继续调查的方向。这个运行级记录没有单独给出每个阶段的耗时，无法凭总时长确定慢在生成、校验还是渲染。

审计的可选设计摘要记录模式、配置档标识和版本、设计目录版本、阶段及规则 ID。先按同一版本与阶段比较结果码，再观察具体规则是否反复出现。写入时规则列表只截取前 20 项，所以审计适合定位批次和规则族，完整问题明细还应查对应检查报告。
