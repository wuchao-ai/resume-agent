+++
id = "jc-generator"
project = "low-code"
title = "嘉诚页面装配平台 · 服务端如何从 DSL 生成可继续开发的 Vue 工程"
kind = "project"
status = "public"
source = "嘉诚 · backend/src/projectGenerator/index.js、backend/src/projectGenerator/pageCodeGenerator/index.js、backend/src/service/project/deploy.service.ts、backend/src/service/schedule/{projectBuildingSchedule,projectPipelineSchedule}.service.ts"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。生成器先用应用跳转图修正页面跳转关系，再逐页遍历 DSL，得到模板、脚本、样式、依赖与组件引用。每页分别写入 Vue 视图、TypeScript 脚本及 API 文件；项目级生成路由、共享 store 和本地存储初始化，再按目标平台补入所用组件与工程模板，汇总依赖后形成可下载工程。

页面上的数据源进入对应 API 文件，页面跳转还依赖应用级配置，因此只导出单页组件树无法还原整个应用。发布服务另有版本列表、上下线与回滚入口；启用 DevOps 时定时任务轮询构建中的流水线，更新项目构建状态。

createProjectRelease 收到外部应用标识 applyId 后写入项目与流水线记录，按目标环境把项目标为 DEPLOYING。页面此时能说明发布已受理。启用 DevOps 时后台每分钟轮询。核对构建时看项目 pipelineId 对应的外部流水线，SUCCESS、FAILURE 分别映射到项目构建状态 BUILDED、BUILD_FAILED。该轮询分支在两种终态下都会尝试把流水线记录标记为 builded，因此应以同一流水线的外部结果和项目构建状态判读。

核对部署时另按 applyId 查发布日志。部署轮询比较 logId 和结果，成功后更新版本及对应环境的 DEPLOYED 状态，失败写 DEPLOY_FAILED，审核驳回写 UNAUDIT。排查时先问页面展示的是构建结果还是部署结果，再用对应标识查询。
