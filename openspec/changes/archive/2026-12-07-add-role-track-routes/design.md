# Design

## Context

详见 [proposal.md](proposal.md) 的背景说明。当前 `resume-agent` 采用“前端 React SPA + 同源问答接口 + 公开知识卡与审核题库”的架构，并在 Cloudflare（Workers + D1 + Workers AI）和腾讯云 CVM（Nginx + FastAPI + PostgreSQL）双端独立部署。

现行工程存在四方面关键制约与知识库基线现状：

1. **构建基路径与接口路径相对化**：`frontend/package.json` 使用 `vite build --base=./`，`frontend/src/main.tsx` 使用 `new URL("api/" + path, document.baseURI).href` 拼接接口，在 `/resume/app/`（带尾斜杠）下会把静态资源解析为 `/resume/app/assets/...`、接口解析为 `/resume/app/api/...`，触发 404。
2. **双端路由仅拦截根路径与 `/resume`**：`wrangler.jsonc` 的 `run_worker_first` 为 `["/", "/resume", "/resume/api/*", "/api/*"]`，`backend/app.py` 仅通过 `StaticFiles` 挂载根目录静态文件，访问 `/resume/app` 会直接返回 404。
3. **《吴超-App开发工程师-简历.md》含无计算依据的精确数字**：全量扫描 `../output/pdf/源稿/` 14 份简历发现，其余 13 份已无虚高数字，唯独 APP 简历存在 `92%`、`1.9s 降至 780ms`、`99.9%`、`81% 提升至 99.6%`、`38%`、`42%`、`45%`、`99.7%`、`99.98%`、`300 万+`、`2.3s 缩短至 800ms` 等缺乏统计计算依据的精确数字，需先做模糊化与工程机制化修订。
4. **各技术方向知识卡与题库现状盘点**（基线 `public.json` 49 卡、`interviews.json` 274 题）：

| 技术方向 | 现有关联卡片数 | 现有关联题数 | 纯本方向题数 | 距“每方向 ≥ 100 题”缺口与补齐规划 |
| --- | --- | --- | --- | --- |
| Java 后端 (`java`) | 17 | 138 | 115 | **已达标**（无需补题） |
| APP / 移动端 (`app`) | 5 | 20 | 12 | **缺口较大**：新增 10 张深度专题卡 + 100 问（补后 112~120 题） |
| Go 后端 (`go`) | 1 (`yansu-go`) | 19 | 10 | **缺口最大**：新增 9 张专题卡 + 90 问（补后 100+ 题） |
| Node.js 后端 (`node`) | 11 | 72 | 49 | 新增 5 张专题卡 + 50 问（补后关联 122 题 / 纯 ~100 题） |
| 前端 (`frontend`) | 12 | 80 | 59 | 新增 4 张专题卡 + 40 问（补后关联 120 题 / 纯 ~100 题） |
| AI / Agent (`ai_agent`) | 12 | 65 | 52 | 新增 4 张专题卡 + 40 问（补后关联 105 题 / 纯 ~92+ 题） |

## Goals / Non-Goals

**Goals:**
- 以干净子路径（`/resume/` 默认全栈、`/resume/fullstack`、`/resume/app`、`/resume/frontend`、`/resume/java`）提供一打开即契合该简历定位的首屏展示与对话焦点，避免 URL 参数带来的拼装感。
- 保持单一套前端产物与同源 API 架构，保持访客会话、100 次额度与每月 20 美元共享预算账本完全统一。
- 先清理 APP 简历中无法自圆其说的精确百分比与耗时数字，再建成六大方向均达 100+ 题的深度公开知识库，并在问答时严守事实归属与零虚构边界。

**Non-Goals:**
- 不为每个视角单独部署独立的 Worker、独立数据库或独立域名。
- 不改变访客 100 次免费上限及两站每月 20 美元硬上限结算规则。
- 不为凑满 100 题而编造未经确认的项目职责或生产数字；Go 等专项中未覆盖真实线上集群的部分一律通过 `kind = "technical"` 卡明确标注为通用工程原理。

## Decisions

### 1. URL 规范与路由白名单
定义统一视角标识集合 `TRACKS = ("fullstack", "frontend", "app", "java")`：
- `/`、`/resume` → `308` 重定向到 `/resume/`（保留 Query 参数与 `#author` 等 hash），对应 `fullstack` 默认视角。
- `/resume/`、`/resume/fullstack`、`/resume/fullstack/` → `fullstack`（不从 `/resume/fullstack` 强制跳回 `/resume/`，保留用户访问 URL）。
- `/resume/app`、`/resume/app/` → `app`。
- `/resume/frontend`、`/resume/frontend/` → `frontend`。
- `/resume/java`、`/resume/java/` → `java`。
- 不在白名单内的子路径（如 `/resume/unknown`）返回 `404`。
- **备选方案权衡**：曾考虑 `/resume/?track=app` 查询参数或拆分 4 套静态 HTML 目录；查询参数被排除，多套目录会增加 Vite 构建与双端 Nginx/Cloudflare 维护成本，因此采用“单 SPA + 显式子路径白名单重写到 `/resume/index.html`”。

### 2. 修复静态资源与同源 API 基址
- 将 `frontend/package.json` 中的构建命令由 `vite build --base=./` 改为 `vite build --base=/resume/`，确保打包后的 JS/CSS 均从 `/resume/assets/...` 加载，无论页面停留在 `/resume/`、`/resume/app` 还是 `/resume/app/`。
- 在 `frontend/src/main.tsx` 与 `frontend/src/Extra.tsx` 中抽取统一 `apiUrl(path)` helper：当 `location.pathname` 以 `/resume` 开头时固定解析为 `/resume/api/${path}`，本地开发位于根路径时解析为 `/api/${path}`，解除对 `document.baseURI` 尾斜杠的依赖。

### 3. Cloudflare 与腾讯云双端路由适配
- **Cloudflare Workers**：
  - 在 `wrangler.jsonc` 的 `assets.run_worker_first` 中显式列出 8 条白名单子路径：`"/resume/fullstack"`, `"/resume/fullstack/"`, `"/resume/app"`, `"/resume/app/"`, `"/resume/frontend"`, `"/resume/frontend/"`, `"/resume/java"`, `"/resume/java/"`（保留原有 `"/"`, `"/resume"`, `"/resume/api/*"`, `"/api/*"`）。避免使用 `"/resume/*"` 通配，防止 `/resume/assets/*` 静态文件徒增 Workers Free 每日请求配额。
  - 在 `ops/cloudflare/api.mjs` 中，命中白名单子路径时，改写请求路径为 `/resume/index.html` 后交由 `env.ASSETS.fetch(...)` 返回 SPA 页面（响应状态保持 200）。
  - `ops/cloudflare/session.mjs` 已设置 `Path=/`，跨子路径共享 `resume_sid`。
- **腾讯云 CVM**：
  - 现有 `ops/resume-location.conf` 已将 `/resume/` 代理至 `127.0.0.1:4189/`，FastAPI 侧实际收到 `/app`、`/app/` 等路径，无需修改 Nginx 规则。
  - 在 `backend/app.py` 的 `StaticFiles` 挂载之前注册白名单路由 `@app.get("/{track}")` 与 `@app.get("/{track}/")`（仅当 `track in TRACKS` 时返回 `FileResponse(ROOT / "frontend/dist/index.html")`，否则返回 404）。
  - `backend/app.py` 的 `COOKIE_PATH` 默认为 `/resume/`，覆盖全部子路径。

### 4. 前端视角配置与页脚低调全栈入口
- 新增 `frontend/src/tracks.ts`：
  - `parseTrack(pathname)`：从 `location.pathname` 解析当前视角（忽略尾斜杠，默认 `fullstack`）。
  - 按 `track` 维护双语 `TrackConfig`：页面 `<title>`、顶部副标、Hero 标题与职业定位、经验摘要、核心指标卡（3 项）、技术标签、代表项目卡片列表（含专属项目摘要与栈标签）、欢迎语、输入框占位、回答后默认追问按钮。
- **克制隔离 + 页脚低调入口**：在 `/resume/app`、`/resume/frontend`、`/resume/java` 页面首屏与页头不放任何多方向 Tab，保持招聘方专注体验；同时在页面最底部 `<footer>` 说明文字旁低调提供一条次级文字链（例如中文“查看完整全栈版简历 ↗” / 英文“View full-stack résumé ↗”，链接至 `/resume/`），满足希望进一步了解全栈背景的面试官。
- **推荐题集按视角优先展示**：为 `frontend/src/interviewPrompts.ts` 中的题目关联所属视角列表，非 `fullstack` 视角进入时优先展示匹配当前视角的题目批（按每批 4 题轮换）；`fullstack` 视角保持现有轮换顺序完全不变。

### 5. 问答契约、视角软偏置检索与 Prompt 注入
- **接口契约扩展**：`backend/app.py`（`Ask` 模型）与 `ops/cloudflare/chat.mjs`（`validAsk`）新增可选字段 `track`（允许值 `fullstack` / `frontend` / `app` / `java`，缺省 `fullstack`）。前端在每次 `POST /resume/api/chat` 时自动携带当前页面的 `track`。
- **检索偏置（软加权而非硬过滤）**：
  - 在 `backend/search.py` 与 `ops/cloudflare/search.mjs` 中维护 `TRACK_PROJECTS` 映射：
    - `app`：核心为新增 `app-*` 移动端专题卡 + `mining` + `logistics`（移动/私域）
    - `frontend`：核心为新增 `fe-*` 前端专题卡 + `low-code`、`logistics`、`insurance`、`quality-ai`
    - `java`：核心为 `bqms`、`quality-ai`、`erp`、`logistics`、`insurance`、`low-code`
    - `fullstack`：空偏置，完全沿用现有检索排序
  - **优先级**：① 精确命中 `interviews.json` 审核题 → 原样返回指定证据；② 用户显式提及特定项目名或技术栈 → 按显式项目召回；③ 宽泛提问或未指名项目 → 在现有混合排序分上对当前 `track` 核心项目施加适度加权，并在兜底选卡时优先覆盖当前视角核心项目。
- **System Prompt 角色定位注入**：根据 `track` 调整开篇角色侧重说明，但事实边界、个人贡献归属约束、禁止编造未记录数字与 `[[SOURCES]]` 尾标协议保持完全一致。

### 6. APP 简历去虚高数字规范与 10 卡 100 问体系
- **去精确数字改写规范**（修订 `../output/pdf/源稿/吴超-App开发工程师-简历.md`）：
  - 剔除全部无计算依据的百分比、毫秒级前后对比数值与未统计调用量（如 `92%`、`1.9s→780ms`、`99.9%`、`81%→99.6%`、`38%`、`42%`、`45%`、`99.7%`、`99.98%`、`300 万+`、`2.3s→800ms`、`85%`、`60%`、`40%`、`43→58+ FPS`）。
  - 改写为可由源码机制或日常工程实践解释的定性/区间描述，并在原简历文件内直接以红字 `<span style="color:#b52128">...</span>` 标注改写处（不另行复制副本文件）：例如“三端复用率 92% 以上”改为“核心网络、原生桥接与通用 UI 组件实现跨三端复用”；“TTFD 由 1.9s 降至 780ms”改为“通过延后非必要 SDK 初始化、原生闪屏并行预热引擎与 SQLite 快照首帧直出，显著缩短冷启动首屏可交互等待”；“弱网上传成功率由 81% 提升至 99.6%”改为“通过分片校验、断点游标持久化与网络恢复自动续传，避免弱网下重复整包上传失败”；“续航提升 38% / 内存降 42%”改为“通过依据运动状态自适应降频采样与采样解码大图缓存回收，缓解长时间野外作业发热掉电并避免大图 OOM”。
  - 对外公开知识卡同步采用上述去虚高口径，绝不在卡内写入无法说明来源的百分比。
- **APP 10 张深度专题卡 + 100 问规划**（每卡 10 问，对标北汽 BQMS 100 问结构，并配套生成 `docs/项目技术分析/移动端App架构100问.md`）：
  1. `app-flutter-arch`：Melos 多 Package 模块化、Riverpod 与 Bloc 边界及生命周期资源释放（10 问）
  2. `app-flutter-render`：Widget/Element/RenderObject 三棵树更新、`RepaintBoundary` 隔离、Sliver 长列表与帧耗时探针（10 问）
  3. `app-native-bridge`：MethodChannel/EventChannel/Pigeon 强类型契约、PlatformView 手势竞争调优与 Texture 外接纹理直出（10 问）
  4. `app-rtc-livekit`：LiveKit/WebRTC 房间状态机、`roomId + sessionEpoch` 防串房隔离、前后台保活、音频路由与弱网纯语音降级（10 问）
  5. `app-im-sse-stream`：高并发互动 100ms 环形缓冲合并刷新、串行通知队列与端侧 SSE 流式气泡局部重绘（10 问）
  6. `app-network-auth`：Dio 拦截器链、`QueuedInterceptorsWrapper + Completer` 并发 401 互斥无感刷新重放与硬件加密存储（10 问）
  7. `app-offline-upload`：SQLite WAL 离线任务状态机、版本迁移与大文件切片秒传、持久化断点续传队列（10 问）
  8. `app-isolate-power`：常驻工作 Isolate 卸载大 JSON 解析、几何围栏与批量水印压缩，自适应定位降频与大图采样内存治理（10 问）
  9. `app-ws-payment`：物流双端 WebSocket 心跳重连与 `seqId` 增量补齐去重、TTS 串行播报队列、原生收银台幂等对账与定位风控（10 问）
  10. `app-rn-hybrid`：React Native 动态核保表单与 CodePush 回滚，Android WebView 实例池预热、离线包 `shouldInterceptRequest` 拦截与 `@JavascriptInterface` 白名单 JSBridge（10 问）

### 7. Go / Node.js / 前端 / AI 各方向补齐至 100+ 题方案
- **Go 方向（+9 卡 +90 问，合计 100+ 题）**：
  - 严守事实边界：所有与真实业务交付相关的描述限定于 `yansu`（Yansu Desktop 本地 Go 桌面后端）；其余 Go 服务端并发与工程设计主题统一标记为 `kind = "technical"`，并在卡内明确“用于解释 Go 工程原理，Yansu 之外暂未列入线上生产 Go 集群交付”。
  - 9 张专题卡（每卡 10 问）：`go-wails-ipc`（Wails 绑定与双向事件分发）、`go-sqlite-history`（SQLite `stream_items`、压缩边界摘要与尾部加载）、`go-agent-tool-loop`（工具参数校验、权限边界与多轮回传）、`go-concurrency-pool`（goroutine 有界 worker pool、channel 背压与泄漏防护）、`go-context-lifecycle`（`context.Context` 级联超时取消与优雅退出）、`go-http-idempotency`（Go HTTP 服务分层、幂等键与防重复提交）、`go-stream-sse`（Go 流式分片推送、心跳与断线重连处理）、`go-error-observability`（显式错误包装、哨兵错误与结构化追踪）、`go-testing-race`（表驱动单测、`-race` 竞态检测与 `pprof` 排查）。配套生成 `docs/项目技术分析/Go后端与桌面运行时90问.md`。
- **Node.js 方向（+5 卡 +50 问，补后关联 122 题 / 纯 Node ~100 题）**：
  - 基于嘉诚 NestJS、狮桥移动 NestJS 与力码 Node BFF 真实项目素材，新增 5 卡（每卡 10 问）：`node-nestjs-pipeline`、`node-typeorm-tx`、`node-openapi-resource`、`node-bff-insurer`、`node-sse-e2e`。配套生成 `docs/项目技术分析/Nodejs与NestJS后端50问.md`。
- **前端方向（+4 卡 +40 问，补后关联 120 题 / 纯前端 ~100 题）**：
  - 新增 4 卡（每卡 10 问）：`fe-editor-reactivity`（Vue 3 设计器复杂状态与局部响应隔离）、`fe-schema-list-map`（React 动态列表与地图轨迹性能治理）、`fe-dynamic-form-mfe`（动态规则表单校验与 single-spa 拆包加载）、`fe-sse-markdown-ui`（React SSE 流式状态同步与中文 Markdown 增量渲染）。配套生成 `docs/项目技术分析/前端架构深挖40问.md`。
- **AI / Agent 方向（+4 卡 +40 问，补后关联 105 题）**：
  - 新增 4 卡（每卡 10 问）：`ai-lease-snapshot`（PostgreSQL 租约代次与不可变发布快照）、`ai-mcp-budget-guard`（MCP 工具网关权限交集与预算预留结算）、`ai-proposal-repair`（`PageChangeProposal` 结构化约束校验与失败修复）、`ai-hybrid-rag-tail`（BGE-M3 + BM25 混合检索与流式 `[[SOURCES]]` 尾标协议）。配套生成 `docs/项目技术分析/Agent工程化40问.md`。

### 8. 数据库迁移与作者后台统计
- **Cloudflare D1**：新增 `ops/cloudflare/migrations/0007_question_track.sql`，执行 `ALTER TABLE question ADD COLUMN track TEXT NOT NULL DEFAULT 'fullstack';`（先执行远程 D1 迁移再发布新 Worker）。
- **腾讯云 PostgreSQL**：在 `backend/store.py` 的 `initialize()` 中幂等执行 `ALTER TABLE question ADD COLUMN IF NOT EXISTS track TEXT NOT NULL DEFAULT 'fullstack';`。
- **作者后台 `#author`**：`GET /api/author/stats` 增加可选过滤参数 `track` 及汇总字段 `tracks`，`frontend/src/Extra.tsx` 增加视角筛选与分布展示。

### 9. 简历顶部双入口链接原地红字嵌入与覆盖导出
- 不新建任何副本文件，直接在 `../output/pdf/源稿/` 原文件头部联系方式正下方以红字 `<span style="color:#b52128">...</span>` 同时嵌入 **Cloudflare 与腾讯云双入口**对应子路径的可点击链接（并重新导出覆盖 `../output/pdf/` 下同名 PDF）：
  - 核心 4 份中文简历：
    - `吴超-全栈开发工程师-简历.md` → `https://resume-agent.wuchao441.workers.dev/resume/` 与 `https://118.195.213.239/resume/`
    - `吴超-App开发工程师-简历.md` → `https://resume-agent.wuchao441.workers.dev/resume/app` 与 `https://118.195.213.239/resume/app`
    - `吴超-高级前端与全栈开发-简历.md` → `https://resume-agent.wuchao441.workers.dev/resume/frontend` 与 `https://118.195.213.239/resume/frontend`
    - `吴超-Java全栈开发工程师-简历.md` → `https://resume-agent.wuchao441.workers.dev/resume/java` 与 `https://118.195.213.239/resume/java`
  - 其余 `../output/pdf/源稿/` 投递简历（Go、Node、AI、14年经验全栈、远程版、Wu Chao 版及 4 份英文简历）：头部联系方式下方以红字嵌入默认全栈双入口 `/resume/`（英文版配英文提示文案），全部覆盖导出至 `../output/pdf/` 同名 PDF。

### 10. 四路由差异化视觉版式与微信联系方式设计
- **主题作用域隔离**：通过 `<main data-track={track}>` 为四条路由注入各自主题变量（`fullstack` 靛蓝 `#1836dd`、`app` 深海青蓝 `#0284c7`/`#0f172a`、`frontend` 点阵紫 `#6d28d9`、`java` 钢灰琥珀 `#b45309`/`#1e293b`），驱动 Hero 风格、问答区图标、发送按钮与推荐题悬停状态同步变色。
- **四套独立版式结构**：
  - `fullstack`：左个人简介与联系方式 + 右“端到端全栈交付 4 层链路”可点击交互面板；下方 2 张旗舰双栏卡 + 3 张精炼横卡的 Bento 项目网格。
  - `app`：深色客户端工作室头卡（含 Flutter/iOS/Android/HarmonyOS/LiveKit/JSBridge 平台徽章）+ 右侧“终端架构运行态检视舱”（4 个技术切面 Tab）；下方 2×2 应用图标矩阵卡片（严守零虚构百分比）。
  - `frontend`：点阵画布 Hero + 右侧“JSON 组件树 → Schema 列表与地图 → React 19 SSE 与 CJK 渲染”三步 DSL 检视卡；下方左旗舰大卡 + 右三小卡非对称布局。
  - `java`：深灰工程规格卡（3600+ 类/20 子域、40+ BPMN/60+ Job、Spring Boot 3 `FOR UPDATE SKIP LOCKED`）+ 4 列技术支柱网格 + 2 张企业级项目深度卡。
- **首屏顺序与闭环联动（模式 A）**：`<Profile />` 置于 `#resume-chat` 之前，使 HR 点开链接首屏即看清差异化定位与代表作；点击任何架构切面或项目追问胶囊后，填充问题并平滑滚动聚焦 `#resume-chat` 输入框。
- **微信 `wuchao440` 一键复制**：可复用 `ContactBar` 在全路由提供邮件、电话、`微信：wuchao440` / `WeChat: wuchao440` 一键复制按钮（调用 `navigator.clipboard?.writeText("wuchao440")` 并在 2 秒内显示已复制反馈）与“向 AI 助手提问 ↓”锚点。

## Risks / Trade-offs

- **[大规模题库扩充后 Cloudflare 包体积与检索性能]** → 全部补齐后公开卡约 81 张、审核题约 594 道（BGE-M3 Int8 量化向量约 600~1200 条），在构建产物任务中需实测 `knowledge.json` + `vectors.json` 体积是否仍远低于 Workers Free 限制（1 MB / 压缩后上限）以及检索耗时。
- **[新增 32 张卡片后污染既有全栈/Java 自由检索召回]** → 严格区分 `project` 归属与 `kind = "technical"` 标签，在 `PROJECTS` 词表中保持强区分词项，并以现有 `Q001`–`Q274` 与 `retrieval-*.json` 作为零退化门禁。
- **[Cloudflare D1 迁移与代码发布顺序错配]** → 上线时必须先执行 `npx wrangler@4 d1 migrations apply resume-agent-ledger --remote`，再部署读写 `track` 字段的 Worker 代码。
- **[静态资源基址切换影响本地开发预览]** → 调整 `--base=/resume/` 后需核验 `vite build` 产物与本地/线上预览路径一致性。
