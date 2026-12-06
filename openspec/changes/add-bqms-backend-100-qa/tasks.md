# Tasks

## 1. 公开知识卡与百问题库构建

- [x] 1.1 编写 10 张北汽 BQMS 后端深度技术公开卡片并登记至 `knowledge/public.json`。
- [x] 1.2 编写 `Q175`–`Q274` 共 100 道中英双语深度问答，计算 `evidenceVersion` 并合入 `knowledge/interviews.json` 与 `frontend/src/interviewPrompts.ts`。
- [x] 1.3 生成《北汽 BQMS 后端 100 问》复习手册（同步至 `resume-agent/docs/项目技术分析/` 与 `baic-docs/docs/后端架构分析/`）并更新索引。

## 2. 混合检索、向量构建与本地测试

- [x] 2.1 更新 `backend/search.py` 与 `backend/hybrid.py` 的专题词项和语义描述，扩展 `tests/test_interviews.py` 与 `tests/test_project_knowledge.py`。
- [x] 2.2 运行 `ops/cloudflare/build-knowledge.py` 与 `ops/cloudflare/build-vectors.py` 更新 Cloudflare 知识包与 BGE-M3 量化向量（共 607 条向量，知识版本 `9cf9265edad5`）。
- [x] 2.3 运行全量 Python 单元测试、Node 流式测试与前端生产构建验证。

## 3. 腾讯云与 Cloudflare 双端部署验收

- [x] 3.1 构建前端产物并执行 `ops/publish.sh` 发布至腾讯云 CVM（版本 `20261206T104304Z`），核验 `resume-agent` 服务状态与公网健康/会话接口。
- [x] 3.2 提交代码推送至 GitHub `main` 并通过 `wrangler@4` 确认 Cloudflare Workers 部署生效（Version ID `acfa91bc-3d16-4e43-9a1f-d17d9f6c002e`），核验公网首页、健康接口、会话接口与检索命中。
