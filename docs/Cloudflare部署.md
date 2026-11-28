# 简历助手 CF 部署手册

日常发布只需把已提交的代码推送到 GitHub 的 `main` 分支。Cloudflare（CF）会拉取这次提交，构建 React 前端，再把网页和后端 Worker 一起发布到[简历助手](https://resume-agent.wuchao441.workers.dev/resume/)。生产运行使用 Workers Free、D1 和 Workers AI。腾讯云独立运行，发布方式见[腾讯云部署说明](腾讯云部署.md)。

## 一次发布经过哪些步骤

1. Cloudflare Workers Builds 检测到 `wuchao-ai/resume-agent` 的 `main` 有新提交，在仓库根目录执行 `npx wrangler deploy`。
2. Wrangler 读取[仓库部署配置](../wrangler.jsonc)，先执行 `npm --prefix frontend ci --include=dev && npm --prefix frontend run build -- --outDir ../.wrangler/site/resume --emptyOutDir`。这一步按 npm 锁文件安装依赖、检查 TypeScript，并由 Vite 输出 `.wrangler/site/resume/`。
3. Wrangler 将该目录发布为静态资源，并打包[Worker 入口](../ops/cloudflare-worker.mjs)。访客打开首页时由 CF 返回 HTML、JS 和 CSS；访问同域 `/resume/api/*` 时由 Worker 处理。
4. 问答时，Worker 从公开知识中检索证据，用 D1 事务预留费用，再调用 GPT 并将回答流式返回。会话、额度和作者统计都走这个 Worker。运行时使用的绑定如下。

| 绑定 | 对应资源 | 用途 |
| --- | --- | --- |
| `ASSETS` | `.wrangler/site/` | 提供静态简历页面 |
| `DB` | D1 数据库 `resume-agent-ledger` | 保存访客额度、问题、费用和复核记录 |
| `AI` | Workers AI | 为自由提问生成检索向量 |

## 首次配置

现有生产站点已经完成本节。重建环境时按以下步骤操作。

**1. 配置数据库。** 在仓库根目录登录 Wrangler，确认目标账户。新环境执行以下命令，并把创建结果中的 `database_id` 写入该环境的 Wrangler 配置。维护现有生产库时沿用仓库中的 ID。

```sh
npx wrangler@4 login
npx wrangler@4 whoami
npx wrangler@4 d1 create resume-agent-ledger --location apac
npx wrangler@4 d1 migrations apply resume-agent-ledger --remote
```

**2. 连接 GitHub。** 在 CF 控制台进入 **Workers & Pages**，创建 Worker 并选择 GitHub 仓库。已有 Worker 的配置入口是 **resume-agent → Settings → Build**。[Cloudflare 构建配置说明](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)

| 控制台字段 | 本项目的值 |
| --- | --- |
| Worker 名称 | `resume-agent` |
| 仓库和生产分支 | `wuchao-ai/resume-agent`，`main` |
| Root directory | `/`（仓库根目录） |
| Build command | 留空，前端构建命令已写入 `wrangler.jsonc` |
| Deploy command | `npx wrangler deploy` |

**3. 设置运行时 Secrets。** 在 Worker 的 **Settings → Variables and Secrets** 中选择 Secret 类型，或在根目录逐项执行下列命令，按提示输入值。密钥保存在服务端。迁移已有访客时，沿用原会话签名密钥，以便校验旧身份。

```sh
npx wrangler@4 secret put OPENAI_API_KEY
npx wrangler@4 secret put RESUME_SECRET
npx wrangler@4 secret put RESUME_ADMIN
```

三个值依次用于模型调用、访客会话签名和作者后台鉴权。

**4. 开放问答。** 新数据库迁移完成后，`cutover.active` 初始值为 0。全新独立环境可在配置好 Secrets 后启用；接替旧生产环境时，先停止旧账本接受新写入，核对访客余额、当月费用及在途请求，再执行：

```sh
npx wrangler@4 d1 execute resume-agent-ledger --remote --command "UPDATE cutover SET active=1 WHERE id=1"
```

## 日常更新

代码提交到本地 `main` 后，在仓库根目录运行：

```sh
git push origin main
git rev-parse --short HEAD
```

打开 CF 控制台 **resume-agent → Deployments**，用提交号找到本次构建，确认部署成功。若推送提示 `Everything up-to-date`，说明 GitHub 没有收到新提交，不会因此触发新构建。需要按当前本地代码重新发布时，先确认工作区内容，再手动执行：

```sh
git status --short --branch
npx wrangler@4 deploy
```

普通代码发布会沿用 D1 数据和运行时 Secrets。如果本次新增了数据库迁移，在推送依赖新结构的代码前，先执行 `npx wrangler@4 d1 migrations apply resume-agent-ledger --remote`，确保迁移与当前线上版本兼容。

## 上线后如何验收

```sh
site=https://resume-agent.wuchao441.workers.dev/resume
curl -fsS -o /dev/null -w '首页 HTTP %{http_code}\n' "$site/"
curl -fsS "$site/api/health"
curl -fsS "$site/api/session"
```

| 检查项 | 预期结果 |
| --- | --- |
| 首页 | HTTP 200，浏览器能显示简历并加载样式 |
| 健康接口 | `{"status":"ok","chat_enabled":true}`，说明数据库可读且问答已启用 |
| 会话接口 | 全新访客返回 `{"limit":100,"remaining":100}` |
| 真实问答 | 在浏览器问“质量 AI 平台如何执行任务？”，确认回答逐段显示、余额减 1，刷新后余额一致。这一步会调用模型并计费。 |

若首页打开但显示“服务连接失败”，先看 `/resume/api/session`。返回 `session_unavailable` 时检查 `RESUME_SECRET`；返回 `api_origin_unconfigured` 时说明访问到旧代理版本，应在 Deployments 核对部署提交。若会话正常而提问失败，`migration_in_progress` 表示账本仍处于切换状态，`monthly_budget` 表示本月可用预算不足以预留下一次调用。

## 公开知识与额度

公开卡片或审核面试题变更后，使用项目 Python 环境运行 ops/cloudflare/build-knowledge.py，再运行 ops/cloudflare/build-vectors.py。后者读取 CLOUDFLARE_ACCOUNT_ID 和具有 Workers AI 推理权限的登录凭据，生成公开资料的量化向量。核对两份 JSON 产物后随源资料提交。线上自由提问使用 Workers AI 的多语言嵌入，审核题直接命中资料；嵌入不可用时回退到词项检索。

D1 在同一写事务中检查月份累计金额和访客余额。每次调用模型前预留 0.2109 美元；可信用量返回后结算，未知用量保留预留。两个站点每个 UTC 自然月合计上限为 20 美元，腾讯云由独立费用 Worker 在同一 D1 月份行预留与结算。静态资源、Workers 请求、D1 行数和 Workers AI 神经元分别计算免费用量。

## 切换及恢复

2026-11-28 停用腾讯云原问答服务后，核对并迁移 77 个访客、407 个问题、1 条复核和 403 次已计数提问，当月入账含预留共 0.8952506 美元。当次迁移曾临时启用旧书签跳转和访客身份交接。新站问答直接访问模型 API。

回滚 Worker 代码时保留 D1 及三个 Secrets。仅在计划将 CF 整站迁移到其他数据库时，才应先将 D1 的 cutover.active 设为 0，等待在途问答完成，将新增问题、复核、余额和费用同步并对账。原数据库快照只覆盖切换前记录。
