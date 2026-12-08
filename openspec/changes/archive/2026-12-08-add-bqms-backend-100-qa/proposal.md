# Proposal

## Why

北汽集团质量管理系统（BQMS）后端工程（`bqms-admin`）包含 Spring Boot 2.3.5、动态多数据源（MySQL / Oracle / ClickHouse）、MyBatis-Plus SQL 注入器扩展、Flowable 6.4 工作流召回与自定义绘图、Shiro + OAuth2/JWT + Redis 滑动续期、AOP 动态字典翻译、EasyExcel 多线程背压导入、FastDFS 分片合并与华为云 OBS、防重放签名网关与 CXF WebService、Elasticsearch 集群与 Quartz 分布式调度等深度工程实践。现有公开卡片仅覆盖四个业务局部流程（措施、反索赔、NPS、支援单），缺少系统化的后端底座深度知识库与复习题集。

## What Changes

- 新增 10 张 `bqms` 后端架构与核心基础设施公开知识卡（`bqms-datasource`、`bqms-clickhouse`、`bqms-shiro-auth`、`bqms-aop-dict`、`bqms-workflow`、`bqms-async-excel`、`bqms-storage-doc`、`bqms-gateway-sign`、`bqms-es-job`、`bqms-domain-arch`），严格基于源码事实并剔除内网敏感凭据。
- 新增 100 道中英双语深度技术问答（`Q175`–`Q274`），同步接入 `knowledge/interviews.json`、`frontend/src/interviewPrompts.ts`、双端混合检索词表与完整复习文档 `docs/项目技术分析/北汽BQMS后端100问.md`（同时同步至 `baic-docs` 资料库）。
- 重建 Cloudflare 公开知识包 `knowledge.json` 与 BGE-M3 量化向量 `vectors.json`，通过全部本地单元测试后同步发布至腾讯云 CVM 与 Cloudflare Workers，并在公网入口完成验收。

## Capabilities

### New Capabilities

无。

### Modified Capabilities

- `resume-knowledge` 扩充北汽 BQMS 后端十大技术专题公开证据卡与 100 道审核双语深问（`Q175`–`Q274`）。
- `resume-chat` 增强对 BQMS 后端基础设施自由提问（如 ClickHouse SQL 注入器、多数据源栈、Flowable 召回、分片上传、防重放签名等）的混合检索命中能力。

## Impact

涉及 `knowledge/cards/`、`knowledge/public.json`、`knowledge/interviews.json`、`backend/search.py`、`backend/hybrid.py`、`frontend/src/interviewPrompts.ts`、`ops/cloudflare/knowledge.json`、`ops/cloudflare/vectors.json`、`docs/项目技术分析/` 及单元测试。不改变访客额度、20 美元月度共享预算上限或数据库表结构。
