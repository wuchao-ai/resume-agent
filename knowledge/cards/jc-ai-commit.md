+++
id = "jc-ai-commit"
project = "low-code"
title = "嘉诚 · AI 候选编译、渲染与提交"
kind = "project"
status = "public"
source = "嘉诚页面装配平台 · backend/src/ai-builder/validation/ai-proposal-parser.service.ts、frontend/src/services/ai-page-change-transaction.ts、frontend/src/store/modules/editor.ts"
reviewed = 2026-11-25
+++

解析器先解码，得到合法候选就直接返回。不可重试的问题立即报错；可修复的问题会连同结构错误交给修复器，再对修复输出重新解码。第二次仍不符合协议就结束，成功则记录 repaired 及可用的修复用量。一次格式修复成功仅说明候选能进入后续业务检查。

仅在提案包含 replace_page_children 且有视口尺寸时，才检查草稿中新页面的 Flex 根节点。仅对超过可用尺寸的固定像素宽或高改为 100%，分别判断两个方向。局部编辑保留原几何配置。可用同尺寸的整页替换和局部修改做对照。

对触发模板渲染检查的页面，编辑器先测候选。若属于局部修改，再以相同视口测原页面，把两份报告交给 retainRenderRegressions 筛选回归。整页替换直接使用候选报告。这样可以解释为什么同一个旧布局问题在两类编辑中的判定可能不同。

编辑器记录测量时的视口，并在结果返回后重新取尺寸，还会核对报告里的候选摘要。尺寸变化或摘要不匹配就重测，局部修改还要在基线测量后再次检查。最多尝试三轮，尺寸持续变化则要求停止调整并重试，避免旧视口的报告批准新画布。

提交前保留旧 children 与 config。事务内替换为草稿，同步派生状态并等待界面刷新，再记录前后快照。记录失败进入 catch，恢复两个旧引用、重建派生状态并再次刷新。只有成功退出这一流程才登记操作 ID 并递增修订号。
