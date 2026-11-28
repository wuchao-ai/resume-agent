+++
id = "jc-assembly-graph"
project = "low-code"
title = "嘉诚 · X6 装配图与跨页跳转"
kind = "project"
status = "public"
source = "嘉诚页面装配平台 · frontend/src/views/sceneAssemble/FlowChartPanel.vue、frontend/src/views/sceneAssemble/index.vue、backend/src/projectGenerator/utils/changeLinkDataByPageLinkDataMap.js"
reviewed = 2026-11-25
+++

X6 连接配置关闭 allowBlank 和 allowLoop，validateConnection 还要求目标存在可连接端口。这些约束分别覆盖悬空和节点自连。A 连 B、B 再连 A 属于跨节点环，单靠这些条件无法断言全图无环。若业务要求无环，应单独验证图的可达关系。

连线能确定源页和目标页，却没有携带用户希望修改哪一个按钮。连接回调从源页取出内部跳转动作，只有一个候选时直接把目标 path 写入 internalURL，多个候选时提示手工设置。用一页两个按钮分别跳向不同页面就能复现这种歧义。

删除节点的分支会清理节点到页面、页面 ID 到数据的映射，移除按路径保存的跳转信息，再从 children 和当前路径列表剔除页面，最后移除节点并通知选择变化。只删除图形可能在下次保存时仍带上旧页。可以检查重新加载的节点和保存载荷中的 pageIds。

pageIds 表示此次选入了哪些页面，flowChartData 保留 X6 图形信息。页面复制进应用后 ID 会重设，所以 pageLinkDataMap 按页面 path 关联每页的跳转动作。排查图能恢复而导出跳转错误时，应检查保存图形以外的路径键和动作配置。

跳转修正函数先识别内部链接，再遍历其他页面，查找 referencePages 同时含当前页与目的页的容器。命中后把容器路径加在目标 URL 前并结束查找。若导出后少一级路径，可沿目的 URL、源页面 path、容器引用数组逐项对照。
