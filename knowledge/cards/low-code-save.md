+++
id = "low-code-save"
project = "low-code"
title = "嘉诚 · 页面编辑与配置保存"
kind = "contribution"
status = "public"
source = "吴超全栈开发工程师投递简历 · 嘉诚页面装配平台"
reviewed = 2026-11-25
+++

吴超负责 Vue 3、Pinia 可视化设计器与 NestJS 配置接口。设计器用 JSON DSL 表达组件、属性、布局及事件，配置通过服务端接口与 TypeORM 持久化，重新加载后用于预览及 Vue 源码生成。AI 产生的修改还需校验组件、属性和修订号。
普通配置更新按页面 ID 提交 pageData。NestJS 控制器用 DTO 和 ValidationPipe 接收更新，PageService 处理页面内容及项目关联，TypeORM 数据访问层完成读写。详情接口按 ID 查询保存内容，支持预览或继续编辑。AI 修改额外核对组件、属性和修订号。

模型提案通过组件和属性校验后，还要核对提案所依赖的页面修订号。若提案生成期间设计器已有人工编辑，旧提案即使结构正确也可能覆盖新属性。执行进度经 SSE 回到编辑器，便于区分提案校验失败、变更尚未应用和已应用后预览有误。
