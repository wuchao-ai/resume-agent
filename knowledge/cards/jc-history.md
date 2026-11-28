+++
id = "jc-history"
project = "low-code"
title = "嘉诚 · 撤销、重做与保存快照"
kind = "project"
status = "public"
source = "嘉诚页面装配平台 · frontend/src/utils/Snapshot.ts、frontend/src/utils/snapshotHistory.ts、frontend/src/utils/savePageData.ts"
reviewed = 2026-11-25
+++

普通快照用时间窗口合并密集编辑。距上次入栈不足 100 毫秒时，只替换 currentRecord 的序列化内容；超过窗口才把上一份当前记录压入历史。可用同一段文字做连续输入和停顿输入两组对照，观察撤销的粒度。该窗口作用在编辑快照层。

撤销从 recordList 弹出前一状态，并把现有 currentRecord 放进 redoList；重做则从 redoList 读回。正常生成新的历史分支时，Snapshot.push 会清空重做栈。可用 A 到 B、退回 A、再改为 C 的序列检验，继续重做不应把已经放弃的 B 接回新分支。

AI 路径把整份修改前页面和修改后页面作为一次事务交给快照层。它去重后保存前态，以后态作为当前记录，清空重做栈并重置合并时间。这样紧接着的人工编辑能单独形成历史。可在应用一组修改后先手改一个值，再逐次撤销检查两个边界。

需要分别看两个分支。普通 push 超过 30 条时调用无参数 unshift，JavaScript 不会因此移除最旧记录；AI 事务快照分支使用 shift。验证普通分支要让三十多次编辑跨过合并窗口，再检查长度；改进时可在两条路径复用裁剪逻辑，并保留撤销顺序测试。

自动保存入口检查页面 ID、配置校验、距上次保存的时间和 pending。三秒内或已有请求时，本次调用直接返回，该判断没有为这次跳过的内容安排尾部补发。排查应观察最后一次网络请求的载荷与保存状态；需要保证最后一笔时，可以设计待保存标记和请求完成后的补写。
