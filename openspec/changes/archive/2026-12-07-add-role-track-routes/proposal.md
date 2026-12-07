# Proposal

## Why

吴超同时投递全栈、前端、APP / 移动端、Java 后端等不同方向的岗位，各版本简历的经历重点差异明显，但现有简历助手仅提供单一的 `/resume/` 全栈视角，招聘方从简历点击进入后无法第一时间看到对应方向的个人定位、代表项目与推荐提问；因此需要以干净的子路径（如 `/resume/app`）区分视角，并在 `/resume` 或 `/resume/` 保持默认全栈视角。

进一步盘点现有简历与公开知识库发现两个核心缺口：
1. 《吴超-App开发工程师-简历.md》中包含多处缺乏统计计算依据的精确百分比、耗时与调用量数字（如 92%、780ms、99.6%、38%、42%、99.7%、99.98%、300 万+ 等），面试追问计算方式时存在风险，需先做模糊化与工程机制化改写，避免编造不可核实的量化指标。
2. 现有 `knowledge/public.json`（49 卡）与 `knowledge/interviews.json`（274 题）各技术方向覆盖严重不均：Java 后端（关联 138 题 / 纯 115 题）已满百题，而 APP / 移动端仅 20 题（《吴超-App开发工程师-简历.md》中的 5 大主力项目均为 0 卡 0 题）、Go 后端仅 19 题（1 张卡）、Node.js 关联 72 题（纯 49 题）、前端关联 80 题（纯 59 题）、AI/Agent 关联 65 题（纯 52 题），均未达到“单方向至少 100 道深度题”的储备标准，需在本变更中系统补齐。

## What Changes

- **简历去虚高数字与全量顶部链接同步**：先修订 `../output/pdf/源稿/吴超-App开发工程师-简历.md`，将无计算依据的精确百分比、耗时与调用量改写为基于技术机制的可解释定性表达；在核心中文简历（全栈、APP、前端、Java）顶部嵌入对应 Cloudflare 子路径链接，并为 `../output/pdf/源稿/` 其余投递简历（Go、Node、AI、远程、英文版）顶部嵌入默认 `/resume/` 入口，全部重新导出 PDF。
- **首批干净子路径 + 页脚低调返回入口**：`/resume`、`/resume/`、`/resume/fullstack` 展示默认全栈视角，`/resume/app`、`/resume/frontend`、`/resume/java` 分别展示对应岗位视角（均兼容可选尾斜杠，不使用查询参数）；非默认视角首屏隐藏其他岗位切换栏，仅在页脚低调位置提供“查看完整全栈简历”链接指向 `/resume/`。
- **四路由差异化首屏视觉与微信联系方式**：打破原版千篇一律的左右分栏模板，按四个路由分别打造专属视觉版式与交互式技术检视面板（采用名片与亮点置顶、问答区紧随其后的首屏顺序），并在全路由联系方式中加入微信号 `wuchao440` 一键复制。
- **修复静态资源与接口基址**：`frontend` 构建基路径由 `--base=./` 调整为 `--base=/resume/`，接口请求统一固定指向 `/resume/api/*`，保证双端在子路径及尾斜杠访问下不出现 404。
- **APP 方向 10 张深度专题卡 + 100 道双语深问**：对标北汽 BQMS 后端 100 问深度，补齐移动端 10 张专题知识卡与 100 道中英双语问答，同步沉淀复习手册，严守零虚构精确指标原则。
- **Go / Node.js / 前端 / AI 各方向补齐至 100+ 题门槛**：分别新增 Go（9 卡 + 90 问，严格区分 `yansu` 桌面职责与 `technical` Go 工程原理）、Node.js（5 卡 + 50 问）、前端（4 卡 + 40 问）、AI/Agent（4 卡 + 40 问）及配套复习文档，重建双端检索词表、Cloudflare `knowledge.json` 与 BGE-M3 量化向量 `vectors.json`。
- **问答视角软偏置与统计留痕**：扩展 `POST /resume/api/chat` 支持可选 `track` 字段（缺省 `fullstack`），对宽泛提问按视角施加软加权与定位引导，同时保留显式跨方向提问的全量召回能力；在 PostgreSQL 与 D1 的 `question` 表记录 `track`，作者统计后台 `#author` 支持按视角汇总与筛选。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `resume-page`: 新增多岗位子路径视角路由、岗位专属首屏/推荐题集及非默认视角页脚低调全栈返回链接，更新 Cloudflare 与腾讯云双端入口路由要求。
- `resume-chat`: 扩展聊天接口可选 `track` 参数契约，增加视角偏置检索与回答聚焦能力。
- `resume-knowledge`: 建立项目与题库视角归属映射，规范零虚构量化指标口径，新增 APP 100 问知识库并补齐 Go、Node.js、前端与 AI/Agent 方向至每方向至少 100 题。
- `question-analytics`: 在提问记录中保存来源视角 `track` 并在作者统计后台支持按视角聚合与筛选。

## Impact

- 前端：`frontend/package.json`、`frontend/src/main.tsx`、`frontend/src/Profile.tsx`、`frontend/src/Extra.tsx`、`frontend/src/interviewPrompts.ts`，新增视角配置模块与前端单元测试。
- 腾讯云后端：`backend/app.py`、`backend/search.py`、`backend/hybrid.py`、`backend/store.py`、`backend/analytics.py`。
- Cloudflare 部署与服务：`wrangler.jsonc`、`ops/cloudflare/api.mjs`、`ops/cloudflare/chat.mjs`、`ops/cloudflare/search.mjs`、`ops/cloudflare/ledger.mjs`、`ops/cloudflare/author.mjs`、`ops/cloudflare/build-knowledge.py`、`ops/cloudflare/build-vectors.py` 及新增 D1 迁移脚本。
- 公开知识、文档与测试：`knowledge/public.json`、`knowledge/cards/*.md`、`knowledge/interviews.json`、`docs/项目技术分析/` 复习文档及 `tests/` 下回归测试。
- 投递简历资产：父工程 `../output/pdf/源稿/` 全部投递简历源稿及 `../output/pdf/` 导出 PDF。
