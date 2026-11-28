+++
id = "jc-save-input"
project = "low-code"
title = "嘉诚 · 保存载荷与页面查询"
kind = "project"
status = "public"
source = "嘉诚页面装配平台 · frontend/src/utils/savePageData.ts、backend/src/service/page/page.sql.service.ts"
reviewed = 2026-11-25
+++

预览用的 API 返回值属于当前调试会话，页面定义只需要数据源配置。保存逻辑克隆 pageData，在副本里将各 API 的 response 设为 null，再提交。这样保存时能剔除临时数据，同时保留编辑器此刻的预览结果。核对时应比较内存对象与发出的请求体。

保存前先收集菜单组件，递归访问每个菜单项的 path 和 children，将路径展开，再用 Set 去重写回 config.referencePages。若嵌套页面在后续装配中缺失，先核对菜单树里的路径，再核对保存请求内的引用数组；同一页被两个菜单引用只应留下一个路径值。

保存参数先携带已有 previewUrl。启用截图时，画布生成图片并上传，成功拿到 URL 才替换它；上传失败的 catch 仍调用 savePageAPI。判断用户内容是否丢失要看页面更新请求和重读结果，旧缩略图只能说明预览资源可能没更新。

PageService 分别从标签关联取得资源 ID、从项目关联取得页面 ID，再交给 SQL 服务。查询构造器将标签集合放入 where，将项目集合通过 andWhere 接上。因此两个条件同时传入时页面必须同时命中。排查空列表应分别核对两组 ID 和它们的交集。

列表根据页码和条数计算 offset，按更新时间倒序执行 getManyAndCount。投影包含 ID、名称、路径、预览地址等摘要字段，未选择完整 pageData。打开编辑器时要按 ID 查详情。调试时先核对列表选择的 ID，再检查详情返回的组件树，避免把摘要当完整页面。
