+++
id = "jc-page-relations"
project = "low-code"
title = "嘉诚页面装配平台 · 同一套编辑器如何保存不同来源的页面"
kind = "project"
status = "public"
source = "嘉诚页面装配平台 · page.service.ts, pageRel.sql.service.ts, pageRel.entity.ts"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。PageService.findDetail 并行查询独立页面、应用页面、模板页面，根据命中结果返回 pageType，独立页面还会从关联项目补出 projectIds。更新时读取 pageData.config 的名称、路径、文件名和项目 ID，先清理该页旧项目关系，再按有效项目重建关联，最后按 pageType 调用对应的数据访问方法并记录修改人。

项目关联与页面配置分步写入。排查“页面内容正确，项目列表里找不到”时，可以分别核对页面类型、配置和关系表。普通保存与 AI 提案使用不同的更新路径。
