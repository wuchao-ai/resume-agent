+++
id = "ai-proposal-repair"
project = "low-code"
title = "嘉诚低代码 · AI 运行适配、提案校验修复与幂等回滚"
kind = "contribution"
status = "public"
source = "嘉诚页面装配平台 backend/src/ai-builder/runtime/、validation/ai-proposal-parser.service.ts、ai-proposal-business-validator.service.ts、agent/ai-recovery-controller.service.ts 与 frontend/src/services/ai-page-change-transaction.ts"
reviewed = 2026-12-07
+++

吴超参与嘉诚页面装配平台 AI 页面搭建模块的前后端核心链路开发，负责统一多模型运行适配层、`PageChangeProposal` 分层校验与定向修复闭环，以及前端画布事务级幂等提交与回滚。

在模型运行适配与灰度隔离上，后端定义统一的 `AIPageAgentRuntime` 接口与 `AgentRuntimeEvent` 事件流（涵盖 `message.delta`、`activity`、`status`、`candidate.check`、`proposal.ready` 与 `completed`）。`CodexAIPageAgentRuntime` 对接本地/应用服务 `CodexAppServerClient` 与协调器 `AIPageAgentCoordinatorService`；`DeepSeekHarnessAIPageAgentRuntime` 通过 `DeepSeekHarnessSidecarManagerService` 驱动 DeepSeek Sidecar 会话，并在 `validateCandidate` 回调与 `bridge.completed` 事件中把原始结果与用量收敛为统一协议事件。选择器 `AIPageAgentRuntimeSelectorService` 支持 `native`、`deepseek-harness`、`codex` 切换及 `off`/`shadow`/`enabled` 三态控制：在 `shadow` 模式下以独立上下文异步空跑旁路并丢弃所有候选与写副作用，确保不影响用户真实结果；在 `enabled` 模式下仅当未产生候选（`!candidateProduced`）、未超时超预算且报错属于握手、版本不匹配或服务不可用时，才允许在非生产环境安全降级到 `native`。

在结构化输出与业务语义校验上，所有 AI 输出不直接生成源码或写入画布，而是收敛为强约束的 `PageChangeProposal`。第一道由 `AIProposalDecoder` 与 `Ajv2020` 编译校验器（`page-change-proposal.validator.ts`，含自定义 `x-maxTotalComponents` 关键字限制组件树节点总数）完成 JSON 提取与 Schema 检查；第二道由 `AIProposalBusinessValidatorService`（以及前端 `validateAIPageProposal`）执行深度校验：核对 `protocolVersion`、`catalogVersion` 与画布基准修订号 `baseRevision === pageRevision`；调用 `simulateAIPageOperations` 模拟执行操作序列，校验临时组件引用 `ref` 唯一性与跨操作引用的拓扑可达性；逐节点核查组件类型是否存在于目录白名单且 `status === 'enabled'`、父子容器嵌套约束 `assertChildrenAllowed`、以及所有 `props`/`styles` 字段名与值类型（严格匹配 `boolean`/`number`/`enum`/`url`/`color`/`length`/`string`/`array`/`object` 并拦截脚本、事件处理器与鉴权词等危险内容），随后执行确定性视觉规则检查 `AIDesignVisualLintService`。

在定向触发修复步上，当格式解码失败时，`AIProposalParserService.parseWithSingleRepair` 区分不可重试错误与可修复结构问题，把校验器产出的具体 `validationIssues` 连同 `originalOutput` 喂给 `ModelProposalFormatRepairer`（零工具且绑定 `responseSchema`），仅执行单次定向格式修复并记录 `repaired` 与 `repairUsage`，避免无限循环修复或偏移原业务意图。而在 DeepSeek Harness 等 Agent 运行时内，若候选在解析或业务/设计策略阶段失败，运行时会构造结构化 `RepairIssue` 与去重指纹 `createRepairFingerprint(issue)`，交由 `AIRecoveryControllerService` 结合已消耗修复次数、重复指纹、剩余 Token 与截止时间决策：允许继续时将具体错因返回给模型触发下一轮定向修复，若触发重复错误或修复次数耗尽则转为确定性简化方案（`use_simplified`）、输出 `ask_user` 选项交由用户确认，或立即终止（`stop`）。

在提交前渲染检查、幂等登记与整轮回滚上，前端 `commitAIPageChangeTransaction` 在通过校验与编译后，针对 `replace_page_children` 整页替换且存在视口尺寸时自适应收口超界根容器像素宽高为 `100%`，再执行静态视觉 Lint 与可选的实际渲染回归检查 `checkRenderQuality`（期间复核 `getCurrentRevision()` 是否仍等于 `baseRevision`）。真正应用画布变更时，事务先保存旧 `children` 与 `config` 引用，在 `beginTransaction()` 内替换画布数据、调用 `synchronizeDerivedState()` 同步派生状态、等待 `flushChanges()` 渲染刷新并执行 `recordHistory(...)`。任一步抛出异常即进入 `catch` 将 `children` 与 `config` 恢复为旧引用、重建派生状态并再次刷新实现整轮回滚；**只有整条事务正常退出后**，才向 `processedOperationIds` 登记该 `operationId` 并调用 `incrementRevision()` 递增修订号，从而同时保障同一操作不会重复应用且失败时画布零污染。
