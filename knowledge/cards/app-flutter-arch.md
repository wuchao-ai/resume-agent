+++
id = "app-flutter-arch"
project = "mobile-app"
title = "移动端 App · Melos 模块化分层、Riverpod 与 Bloc 选型及生命周期治理"
kind = "contribution"
status = "public"
source = "吴超移动端项目公开材料 · 便民政务服务与远程视频帮办 App、狮桥物流客户端"
reviewed = 2026-12-07
+++

在便民政务服务 App（覆盖 iOS、Android、HarmonyOS 三端）与狮桥物流双端应用中，客户端采用 Melos 管理多 Package Monorepo 工程，按单向依赖规则划分为基础底座（`core_network`、`core_storage`）、跨端桥接（`native_bridge`）、统一组件库（`uikit`）与独立业务模块（`feature_*`）。下层核心包严禁反向依赖上层业务包，业务模块之间不直接引用内部实现，跨模块页面跳转与能力调用通过路由协议与抽象接口契约解耦，使核心网络、存储与桥接能力在多端与多业务线间保持统一复用并支持并行交付。

状态管理确立了 Riverpod 与 Bloc 分层共存的选型边界，而非单一通吃或随意混用。全局认证会话、主题环境配置、轻量表单筛选与异步只读数据查询采用 Riverpod 管理，依托编译期静态依赖检查与 `autoDispose` 机制自动收敛依赖作用域，避免 `BuildContext` 跨层透传与运行时依赖缺失风险；而远程视频帮办通话、多步事项申办及抢单支付等长链路、多并发输入且强依赖状态变迁审计的模块，则严格采用 Bloc 约束单向 `Event -> State` 数据流，通过自由联合状态定义与状态机守卫阻断非法态跃迁。

在异步编排中严格区分 Dart 单线程事件循环的 Microtask Queue 与 Event Queue：高优先级同步收口可使用微任务，但禁止在 Microtask 中递归调度以免饿死帧绘制与手势事件。跨组件订阅统一依托有限生命周期的 `Stream` 与 `BlocProvider` 作用域隔离，严禁将页面级业务状态长驻为全局单例。面对连续快速点击触发的并发事件，在 Bloc 中结合 `droppable`、`restartable` 或 `sequential` 事件转换器控制处理策略，防止旧异步请求回写覆盖新状态。

为根治页面退出后异步回调仍操作已卸载 `Element` 触发 `mounted` 异常或内存泄漏，团队落地自定义 `custom_lint` 规则在静态分析期拦截裸用 `StreamSubscription`、`Timer`、`AnimationController` 与 `TextEditingController` 未登记释放的写法，并强制业务状态类混入统一的生命周期基类 Mixin。该 Mixin 内部维护可释放资源注册表，在 `dispose` 阶段按逆序集中执行 `cancel()`、`close()` 与 `dispose()`，配合 `mounted` 状态门控形成确定性释放闭环。

验证体系涵盖静态分析与自动化测试准入：Bloc 模块借助 `bloc_test` 校验给定初始态与事件序列下的状态输出，Riverpod 模块通过 `ProviderContainer` 覆盖依赖执行无 UI 逻辑单测；日常 Code Review 配合 `melos run analyze` 扫描跨包依赖拓扑违规，并通过 Flutter DevTools Memory 面板验证页面多次进出后控制器与状态实例的引用清零情况。
