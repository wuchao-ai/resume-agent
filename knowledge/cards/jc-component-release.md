+++
id = "jc-component-release"
project = "low-code"
title = "嘉诚 · 自定义组件入库与版本发布"
kind = "project"
status = "public"
source = "嘉诚页面装配平台 · backend/src/service/component/utils.ts、backend/src/service/component/component.service.ts、backend/src/ai-builder/catalog/custom-component-review.ts"
reviewed = 2026-11-25
+++

后端检查解压后的实际文件列表，根目录需有 bundle.mjs、componentSchema.js、attrPanelSchema.js，还要有 Component 目录及其中的内容。发布包外多套一层文件夹，就可能使这些相对路径对不上。检查交付件应直接列出压缩包目录，而不仅是运行开发服务器。

上传检查并行查询当前用户名下是否有该 type、全局是否已注册，以及当前用户的组件是否已废弃。已废弃需先恢复；全局存在但不归当前用户时拒绝。正常更新沿已有用户与类型继续走版本发布，组件的显示名称不会替代 type 参与这些判断。

首次发布使用 1.0.0，更新取已有版本并递增补丁位。服务同时把新版本写入 componentSchema，按 type 和版本形成文件路径，再更新数据库元数据。核对一次升级应对比包内声明、对象存储前缀、本地版本目录及数据库版本，四处共同确定实际加载的资源。

服务递归列出临时文件，等待各上传任务完成，然后移动临时目录至版本目录，最后创建或更新组件记录并标为已发布。上传一部分失败时可能有对象已写入，数据库仍是旧记录。用相同 type 与版本依次核对对象、目录和数据库，再决定清理或重发。

快照要求组件已经审批、未废弃，并具备类型和明确版本。它还把 componentSchema 和 attrPanelSchema 的序列化内容计算 SHA-256 摘要，便于对照审核时的配置。可用状态来自审批与版本条件，摘要用于识别内容变化，单有一个摘要无法证明已获批准。
