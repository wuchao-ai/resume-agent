# Tasks

## 1. APP 简历去虚高数字校准

- [x] 1.1 原地修订父工程 `../output/pdf/源稿/吴超-App开发工程师-简历.md`（不复制新文件），剔除无统计计算依据的精确百分比、毫秒耗时与调用量数字（如 92%、780ms、99.6%、38%、42%、45%、99.7%、99.98%、300 万+ 等），改写为基于工程机制与交付结果的定性描述并以红字 `<span style="color:#b52128">...</span>` 标注所有修改处；同步复核其余 13 份简历源稿确保无同类虚高数字。

## 2. APP 方向 10 张深度专题卡与 100 问构建

- [x] 2.1 编写 10 张移动端深度专题卡（`app-flutter-arch`、`app-flutter-render`、`app-native-bridge`、`app-rtc-livekit`、`app-im-sse-stream`、`app-network-auth`、`app-offline-upload`、`app-isolate-power`、`app-ws-payment`、`app-rn-hybrid`）放入 `knowledge/cards/` 并登记至 `knowledge/public.json`，严守去虚高口径并核对来源标注。
- [x] 2.2 编写 100 道 APP 方向中英双语深度问答（每张新卡 10 问），计算 `evidenceVersion` 并合入 `knowledge/interviews.json`，生成配套复习文档 `docs/项目技术分析/移动端App架构100问.md` 并更新索引；运行 `tests/test_knowledge.py` 与 `tests/test_interviews.py` 校验全部通过。

## 3. Go / Node.js / 前端 / AI 方向百题补齐与知识产物重建

- [x] 3.1 新增 9 张 Go 与桌面/Agent 运行时专题卡（`go-wails-ipc`、`go-sqlite-history`、`go-agent-tool-loop`、`go-concurrency-pool`、`go-context-lifecycle`、`go-http-idempotency`、`go-stream-sse`、`go-error-observability`、`go-testing-race`，严守 `yansu` 桌面职责与 `technical` 原理解析边界）及 90 道双语审核题，同步生成 `docs/项目技术分析/Go后端与桌面运行时90问.md`，确保 Go 方向关联题数 ≥ 100 且通过 `test_interviews.py`。
- [x] 3.2 新增 5 张 Node.js / NestJS 专题卡（`node-nestjs-pipeline`、`node-typeorm-tx`、`node-openapi-resource`、`node-bff-insurer`、`node-sse-e2e`）及 50 道双语审核题，同步生成 `docs/项目技术分析/Nodejs与NestJS后端50问.md`，确保 Node.js 方向关联题数 ≥ 100 且通过 `test_interviews.py`。
- [x] 3.3 新增 4 张前端架构专题卡（`fe-editor-reactivity`、`fe-schema-list-map`、`fe-dynamic-form-mfe`、`fe-sse-markdown-ui`）及 40 道双语审核题，同步生成 `docs/项目技术分析/前端架构深挖40问.md`，确保前端方向关联题数 ≥ 100 且通过 `test_interviews.py`。
- [x] 3.4 新增 4 张 AI / Agent 工程专题卡（`ai-lease-snapshot`、`ai-mcp-budget-guard`、`ai-proposal-repair`、`ai-hybrid-rag-tail`）及 40 道双语审核题，同步生成 `docs/项目技术分析/Agent工程化40问.md`，确保 AI / Agent 方向关联题数 ≥ 100 且通过 `test_interviews.py`。
- [x] 3.5 更新 `backend/search.py` 与 `backend/hybrid.py` 的 `PROJECTS`、`TOPICS`、`DESCRIPTIONS` 与 `TRACK_PROJECTS` 偏置映射，扩展 `tests/test_project_knowledge.py`（含六大方向题量 ≥ 100 门禁断言与 `Q001`–`Q274` 零退化检查）；运行 `ops/cloudflare/build-knowledge.py` 与 `ops/cloudflare/build-vectors.py` 重建 `ops/cloudflare/knowledge.json` 与 `ops/cloudflare/vectors.json`，实测构建产物包体积与检索测试全部通过。

## 4. 前端多岗位视角页面、路径基准修复与页脚低调入口

- [x] 4.1 修改 `frontend/package.json` 构建命令为 `tsc --noEmit && vite build --base=/resume/`，在 `frontend/src/main.tsx` 与 `frontend/src/Extra.tsx` 中用统一的 `apiUrl` 解析替换 `document.baseURI` 相对拼接；执行 `npm --prefix frontend run build` 并验证产物资源引用路径均以 `/resume/` 开头。
- [x] 4.2 新增 `frontend/src/tracks.ts` 实现 `parseTrack(pathname)` 与四视角（`fullstack` / `app` / `frontend` / `java`）双语名片、代表项目卡片、欢迎语、默认追问及题目视角标签排序；改造 `frontend/src/Profile.tsx`、`frontend/src/main.tsx` 与 `frontend/src/interviewPrompts.ts`，并在非 `fullstack` 视角页脚 `<footer>` 低调嵌入“查看完整全栈简历 ↗”指向 `/resume/`；编写 `frontend/tests/tracks.test.mjs` 并运行 `npm --prefix frontend test && npm --prefix frontend run build` 通过。

## 5. 后端双端路由、视角偏置检索与留痕统计

- [x] 5.1 更新腾讯云 `backend/app.py`、`backend/store.py` 与 `ops/api-contract.md`：在 `StaticFiles` 挂载前注册白名单视角路由（`/fullstack`、`/app`、`/frontend`、`/java` 及尾斜杠返回 `index.html`，其余未知非 API 子路径返回 404）；`Ask` 增加可选 `track` 字段并注入 System Prompt 定位；`store.initialize()` 幂等新增 `question.track` 列及 `/api/author/stats` 视角聚合与筛选；扩展 `tests/test_contract.py` 验证子路径路由、422 校验、视角统计与跨路径 Cookie 额度共享并通过测试。
- [x] 5.2 更新 Cloudflare `wrangler.jsonc`（在 `run_worker_first` 添加白名单视角路径及尾斜杠）、`ops/cloudflare/api.mjs`（白名单子路径重写至 `/resume/index.html`）、`ops/cloudflare/chat.mjs`、`ops/cloudflare/search.mjs`、`ops/cloudflare/ledger.mjs`、`ops/cloudflare/author.mjs`，新增 D1 迁移 `ops/cloudflare/migrations/0007_question_track.sql`，更新 `frontend/src/Extra.tsx` 支持按视角筛选；扩展 `tests/cloudflare-stream.test.mjs` 并运行全量本地测试通过。

## 6. 双端集成部署验收与全套简历顶部链接导出

- [x] 6.1 先执行 `npx wrangler@4 d1 migrations apply resume-agent-ledger --remote`，再推送代码或执行 `npx wrangler@4 deploy` 发布 Cloudflare Workers；使用 `curl` 与浏览器核验 `/resume/`、`/resume/app`、`/resume/app/`、`/resume/frontend`、`/resume/java`、`/resume/unknown`（404）、页脚全栈入口跳转、跨路径同 Cookie 额度及真实流式问答（严格在 20 美元月预算内）。
- [x] 6.2 构建前端并执行 `bash ops/publish.sh` 发布至腾讯云 CVM，核验 `systemctl status resume-agent`、全部子路径页面加载、`/resume/api/health`、`/resume/api/session` 与问答链路正常。
- [x] 6.3 原地更新父工程 `../output/pdf/源稿/` 全部投递简历（不复制新文件），在头部联系方式下方以红字 `<span style="color:#b52128">...</span>` 同时嵌入 Cloudflare 与腾讯云双入口对应子路径链接（全栈、APP、前端、Java 分别对应各自专属路径，Go、Node、AI、远程与英文版嵌入 `/resume/`），重新覆盖导出 `../output/pdf/` 下同名 PDF，核对链接可点击、红字展示清晰且跳转视角与简历内容一致。

## 7. 四路由差异化首页视觉改版与微信联系方式同步

- [x] 7.1 更新 OpenSpec 规格与设计文档记录四路由差异化版式及微信号 `wuchao440` 联系方式，并通过 `openspec validate --strict` 校验。
- [x] 7.2 改造 `frontend/src/tracks.ts`、`Profile.tsx`、`main.tsx`、`style.css` 实现四路由差异化 Hero、交互式技术检视面板、项目卡片布局、名片置顶顺序及微信 `wuchao440` 一键复制，扩展 `frontend/tests/tracks.test.mjs` 覆盖四视角 SSR 渲染并通过测试与构建。
- [x] 7.3 重新构建并部署至 Cloudflare Workers 与腾讯云 CVM，公网核验四个路由最新前端静态资源与接口正常。

## Workflow follow-up

- 双端公网验收与简历 PDF 同步完成后，执行 `openspec archive add-role-track-routes` 归档本次变更并合并规格增量至 `openspec/specs/`。
