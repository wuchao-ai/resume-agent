+++
id = "jc-permissions"
project = "low-code"
title = "嘉诚页面装配平台 · 项目权限如何下发给前端菜单和按钮"
kind = "project"
status = "public"
source = "嘉诚页面装配平台 · projectAuth.service.ts, projectRoleUser.entity.ts, projectRolePermission.entity.ts"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。ProjectAuthService 按用户和项目查用户角色，按角色列表查角色权限关联，再分别查菜单和按钮权限，返回两组结果。查询角色自己的权限树时，以角色关联的权限 ID 取数并组装为树。项目、用户、角色和权限分别建模，同一用户在不同项目中可以有不同授权范围。

模型中能分别追溯用户拥有哪些角色、每个角色带来哪些能力。界面用返回的菜单和按钮控制展示；若追问某一资源接口的授权，需要继续查看该入口的 Guard 或业务检查。

组件申请服务检查组件可见性；团队申请要求带团队 ID。服务按个人或团队查已有申请，再为每个组件写入申请人、原因和待审批状态。审批更新结果、审批人和时间。这解释了平台如何管理组件的使用申请，与应用自身的菜单按钮授权是两条业务链。源码见 `backend/src/service/componentApply/componentApply.service.ts`。
