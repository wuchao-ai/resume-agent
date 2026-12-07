"""针对短证据卡组合双语句向量和 BM25 排名。"""

import math
import os
import re
from collections import Counter
from functools import lru_cache
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

from .interviews import index, supported
from .knowledge import ROOT

# 问题描述仅用于匹配，不作为模型回答的事实来源。
DESCRIPTIONS = {
    "quality-gateway": "上游响应中断，回答到一半就停了，返回内容不完整。Detecting incomplete model streams and distinguishing a normal end signal from an early socket disconnect.",
    "quality-budget": "用量缺失，费用未知，账单结算与余额预留。Missing usage, reserved funds and billing.",
    "quality-execution": "后台进程失联，另一个执行者恢复任务，防止过期任务持有者覆盖新接替者结果。Recovering interrupted background jobs and preventing an expired job owner from writing over its replacement.",
    "low-code-save": "编辑器再次打开或浏览器刷新后读取保存的表单与页面布局。Persisting and reloading a visual page or form designer across browser refreshes.",
    "insurance-validation": "投保页面配置的动态表单校验逻辑。Dynamic form validation rules on application pages.",
    "jc-ai-commit": "判定AI提议比旧页面多出布局问题并原子提交画布。Checking whether an AI proposal introduces new layout issues compared with the existing page.",
    "insurance-api": "各家保险公司、承保方的回包字段格式转换。Mapping insurance provider responses.",
    "yansu-go": "桌面应用的界面和本机服务通信。Desktop UI communication with the local backend.",
    "logistics-tms": "车辆位置与历史行驶路线。Vehicle location and historical route playback.",
    "erp-java": "财务系统画面与数据接口。Accounting application service interfaces.",
    "logistics-mobile": "移动端提交表单与数据库访问。Mobile mini app queries and data submission.",
    "bqms-datasource": "异构多数据源栈式路由切换、事务优先级与跨数据库动态分页方言。Dynamic multi-datasource stack routing, transaction precedence and cross-DB pagination dialects.",
    "bqms-clickhouse": "ClickHouse列式分析库接入与MyBatis-Plus自定义SQL注入器异步更新删除扩展。ClickHouse OLAP integration and custom MyBatis-Plus SQL injector for mutation queries.",
    "bqms-shiro-auth": "Shiro与OAuth2令牌认证、Redis滑动续期、XSS请求体过滤与动态排序防SQL注入。Shiro OAuth2 token authentication, Redis sliding renewal, XSS body wrapper and SQL injection filter.",
    "bqms-aop-dict": "Spring AOP暴露CGLIB代理、分页列表动态字典翻译切面与Redis双序列化缓存开关。Spring AOP exposed proxy, dynamic dictionary translation aspect and Redis cache serialization.",
    "bqms-workflow": "Flowable工作流引擎封装、无连线任意节点召回、飞书知会监听与高亮流程图绘制。Flowable BPMN state migration rollback, Feishu task listeners and highlighted process diagram generation.",
    "bqms-async-excel": "异步线程池CallerRunsPolicy背压限流与EasyExcel三千行分批并发流式导入导出。ThreadPoolTaskExecutor CallerRunsPolicy backpressure and multi-threaded EasyExcel streaming imports.",
    "bqms-storage-doc": "FastDFS大文件分片上传合并、华为云OBS跨企对象存储与Office文档转PDF在线预览。FastDFS chunked file upload, Huawei Cloud OBS storage and LibreOffice Word-to-PDF conversion.",
    "bqms-gateway-sign": "开放API网关五分钟时间戳防重放签名校验、CXF SOAP服务与对接日志写入ClickHouse。Open API anti-replay signature interceptor, Apache CXF SOAP endpoint and ClickHouse docking logs.",
    "bqms-es-job": "Elasticsearch三节点集群检索、用户行为埋点切面与Quartz数据库行锁集群定时调度。Elasticsearch cluster search, AOP behavior tracking and clustered Quartz persistent scheduling.",
    "bqms-domain-arch": "全局异常分层拦截、JSR-303分组参数校验、MDC链路日志与飞书售后XDMS生态协同。Global exception handling, JSR-303 validation groups, MDC request tracing and enterprise system integration.",
    "app-flutter-arch": "Flutter Melos多Package模块化、Riverpod与Bloc边界、custom_lint与dispose生命周期资源释放。Flutter Melos modular architecture, Riverpod vs Bloc state management and deterministic resource disposal.",
    "app-flutter-render": "Flutter三棵树渲染管线、RepaintBoundary图层隔离、Sliver长列表优化与冷启动TTFD帧耗时探针。Flutter three-tree rendering pipeline, RepaintBoundary, Sliver lists and SchedulerBinding frame probes.",
    "app-native-bridge": "MethodChannel与EventChannel及Pigeon强类型契约、PlatformView手势竞争与TextureRegistry外接纹理视频帧直出。Flutter native bridges, Pigeon typed contracts, PlatformView gesture arbitration and TextureRegistry.",
    "app-rtc-livekit": "LiveKit与WebRTC远程视频帮办状态机、roomId+sessionEpoch防串房隔离、前后台保活与弱网降级。LiveKit WebRTC video room state machine, roomId sessionEpoch isolation and poor-network fallback.",
    "app-im-sse-stream": "移动端高并发互动100ms环形缓冲批刷、串行通知队列与Dio流式SSE气泡局部重绘。Mobile high-concurrency 100ms ring-buffer batching, serial banner queue and client SSE bubble rendering.",
    "app-network-auth": "Dio拦截器链、QueuedInterceptorsWrapper结合Completer并发401互斥无感刷新重放与硬件加密存储。Dio interceptors, QueuedInterceptorsWrapper Completer mutex 401 refresh and FlutterSecureStorage.",
    "app-offline-upload": "外业核查SQLite WAL离线任务状态机、版本迁移、大文件切片MD5秒传校验与断点续传队列。SQLite WAL offline task state machine, chunked MD5 preflight and persistent resumable upload queue.",
    "app-isolate-power": "常驻工作Isolate池卸载大JSON与几何围栏水印任务、传感器自适应定位降频与cacheWidth采样防OOM。Persistent Dart Isolate pool, adaptive sensor location throttling and cacheWidth image sampling.",
    "app-ws-payment": "物流双端WebSocket与厂商推送双通道、seqId断线补齐、TTS串行播报、原生收银台对账与风控防作弊。Logistics WebSocket plus push engine, seqId gap sync, TTS serial dispatch and native payment reconciliation.",
    "app-rn-hybrid": "React Native动态核保表单与CodePush回滚、Android WebView实例池预热、离线包拦截与白名单JSBridge。React Native dynamic underwriting form with CodePush and Android WebView pooling plus whitelisted JSBridge.",
    "go-wails-ipc": "Wails绑定方法调用的会话并发互斥占位、runID校验与AgentEvent事件分发。Wails binding per-session concurrency guard, runID fencing and AgentEvent dispatch.",
    "go-sqlite-history": "Yansu SQLite stream_items本地持久化、HistoryLoader压缩边界摘要与尾部增量恢复一致性。Yansu SQLite stream_items persistence, HistoryLoader compaction summary and crash recovery.",
    "go-agent-tool-loop": "Yansu Go运行时工具调用解析校验、权限拦截与同轮工具结果回传及幂等重放判断条件。Yansu Go tool-loop argument validation, permission checks and idempotent replay criteria.",
    "go-concurrency-pool": "Go GMP并发调度、有界Worker Pool、Channel缓冲背压与Goroutine泄漏排查原理。Go GMP scheduling, bounded worker pool, channel backpressure and goroutine leak diagnostics.",
    "go-context-lifecycle": "Go context.Context树形取消传播、超时控制、errgroup协同与服务端优雅退出原理。Go context.Context cancellation propagation, errgroup coordination and graceful shutdown.",
    "go-http-idempotency": "Go net/http服务分层、超时限流中间件、幂等键与数据库唯一约束防重原理。Go net/http layered services, timeout middleware, idempotency keys and database uniqueness.",
    "go-stream-sse": "Go HTTP Flusher实现SSE流式推送、Upstream断流识别、心跳与客户端断开清理原理。Go HTTP Flusher SSE streaming, upstream disconnect detection and client context cancellation.",
    "go-error-observability": "Go显式错误包装与errors.Is/As、Panic恢复边界、结构化日志与链路追踪透传原理。Go error wrapping with %w, panic recovery boundaries and structured trace logging.",
    "go-testing-race": "Go表驱动测试、httptest模拟、-race数据竞态检测原理、锁选型与pprof性能泄漏定位。Go table-driven tests, httptest, race detector, mutex vs atomic and pprof profiling.",
    "node-nestjs-pipeline": "NestJS模块分层、ValidationPipe结合class-validator与Ajv校验、Guard鉴权与全局ExceptionFilter。NestJS modular architecture, ValidationPipe with Ajv, Guards and ExceptionFilter.",
    "node-typeorm-tx": "TypeORM实体建模与QueryBuilder查询、批量关系写入事务、乐观锁修订校验与移动接口并发控制。TypeORM relations, transactional batch writes, optimistic revision locking and mobile APIs.",
    "node-openapi-resource": "第三方HTTP API资源中心鉴权参数抽象、OpenAPI对外应用RBAC权限与Prometheus指标追踪。Third-party API resource abstraction, OpenAPI RBAC permissions and Prometheus metrics.",
    "node-bff-insurer": "多保司投保核保出单接口差异归一、Node.js BFF报文聚合裁剪、TypeScript契约与错误码转换。Multi-insurer API normalization, Node.js BFF aggregation, TypeScript contracts and error mapping.",
    "node-sse-e2e": "嘉诚AI页面变更服务端SSE流式代理与清理、Playwright多视口回归与fixtures协议一致性校验。Server-side SSE proxy cleanup, Playwright multi-viewport E2E and fixture protocol checks.",
    "fe-editor-reactivity": "Vue 3与Pinia低代码设计器组件树渲染、脚本getter/setter响应式注入与事件总线联动优化。Vue 3 Pinia visual editor tree reactivity, script getter/setter binding and event bus linkage.",
    "fe-schema-list-map": "React与Ant Design动态列Table、JSON Schema级联表单、Storybook与百度地图轨迹WebSocket同步。React Ant Design schema-driven tables, cascading forms, Baidu Map playback and WebSocket sync.",
    "fe-dynamic-form-mfe": "保险React迁移、React.memo渲染优化、Context动态规则校验与single-spa微前端拆包懒加载。React memoization, Context dynamic validation rules and single-spa micro-frontend lazy loading.",
    "fe-sse-markdown-ui": "React 19流式SSE缓冲解析、中文标点跨分片Markdown渲染、自适应输入框与并发防重发交互。React 19 SSE chunk parsing, CJK-safe Markdown emphasis, auto-sizing input and submit guards.",
    "ai-lease-snapshot": "质量AI PostgreSQL SKIP LOCKED租约队列、attempt与lease_epoch防晚到覆盖及不可变发布快照。PostgreSQL SKIP LOCKED leases, attempt/epoch fencing, dispatched review and immutable snapshots.",
    "ai-mcp-budget-guard": "AI工作台三种执行模式、MCP工具网关七表权限交集重检、预算逐轮扣减与最坏费用预留结算。AI execution modes, MCP gateway intersection checks, round budgets and worst-case fee holds.",
    "ai-proposal-repair": "嘉诚Codex/DeepSeek运行适配、PageChangeProposal三层校验、错误指纹定向修复与整轮原子回滚。AI runtime adapters, PageChangeProposal validation, targeted repair and atomic canvas rollback.",
    "ai-hybrid-rag-tail": "简历助手双端MiniLM/BGE-M3混合检索、evidenceVersion哈希校验、EvidenceTail流式尾标剥离与JD模式。Dual-stack MiniLM/BGE-M3 hybrid RAG, evidenceVersion hashing, EvidenceTail and JD matching.",
}


STOPWORDS = set("the a an to of and is in for with do did has have what how why are was his can its he it you he where were from by".split())


def terms(text):
    words = re.findall(r"[a-z0-9]+|[\u3400-\u9fff]+", text.casefold())
    return [term for word in words if word not in STOPWORDS for term in (
        [word] if word.isascii() or len(word) == 1
        else [word[i:i + 2] for i in range(len(word) - 1)]
    )]


@lru_cache(maxsize=1)
def encoder():
    folder = Path(os.getenv("RESUME_RETRIEVAL_MODEL", ROOT.parent / ".local/retrieval-model"))
    tokenizer = Tokenizer.from_file(str(folder / "tokenizer.json"))
    tokenizer.enable_truncation(max_length=128)
    tokenizer.enable_padding(pad_id=tokenizer.token_to_id("<pad>"), pad_token="<pad>")
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.inter_op_num_threads = 1
    model = ort.InferenceSession(str(folder / "model_quantized.onnx"), options,
                                 providers=["CPUExecutionProvider"])
    return tokenizer, model


def embed(texts):
    tokenizer, model = encoder()
    encoded = tokenizer.encode_batch(texts)
    mask = np.asarray([e.attention_mask for e in encoded], dtype=np.int64)
    inputs = {"input_ids": np.asarray([e.ids for e in encoded], dtype=np.int64),
              "attention_mask": mask, "token_type_ids": np.zeros_like(mask)}
    hidden = model.run(None, inputs)[0]
    pooled = (hidden * mask[:, :, None]).sum(axis=1) / mask.sum(axis=1, keepdims=True)
    return pooled / np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-12)


@lru_cache(maxsize=1)
def build_index(records, examples):
    # 正文和检索描述分别编码，避免长卡片稀释主题或截掉描述。
    texts = [title + " " + body for _, title, body in records]
    descriptions = [DESCRIPTIONS.get(key, title) for key, title, _ in records]
    counts = [Counter(terms(t + " " + d)) for t, d in zip(texts, descriptions)]
    frequency = Counter(term for row in counts for term in row)
    lengths = [sum(row.values()) for row in counts]
    zh = [d.partition("。")[0] for d in descriptions]
    en = [d.partition("。")[2].strip() or d for d in descriptions]
    questions = [question for _, question in examples]
    question_vectors = embed(questions) if questions else np.empty((0, 384))
    return (embed(texts), embed(zh), embed(en)), counts, frequency, lengths, question_vectors


def rank(question, cards, allowed, topic_scores):
    records = tuple((c["id"], c["title"], c["body"]) for c in cards)
    if not records:
        return []
    # 仅用有效审阅题的双语题面作为检索入口，答稿仍走精确命中路径。
    examples = []
    for entry in {e["id"]: e for e in index().values()}.values():
        if 0 < len(entry["sources"]) <= 2 and supported(entry, cards):
            examples.append((entry["sources"][0], entry["zh"]))
            examples.append((entry["sources"][0], entry["en"]))
    examples = tuple(dict.fromkeys(examples))
    vectors, counts, frequency, lengths, questions = build_index(records, examples)
    query = embed([question])[0]
    dense = np.maximum.reduce([matrix @ query for matrix in vectors])
    by_id = {c["id"]: i for i, c in enumerate(cards)}
    for (key, _), similarity in zip(examples, questions @ query):
        if similarity >= 0.50:
            i = by_id[key]
            dense[i] = max(dense[i], similarity)
    vocabulary = set(terms(question))
    avg_length = sum(lengths) / len(records)
    sparse = []
    for row, length in zip(counts, lengths):
        score = 0.0
        for term in vocabulary.intersection(row):
            idf = math.log1p((len(records) - frequency[term] + 0.5) / (frequency[term] + 0.5))
            score += idf * row[term] * 2.2 / (row[term] + 1.2 * (0.25 + 0.75 * length / avg_length))
        sparse.append(score)
    indices = [i for i, c in enumerate(cards) if not allowed or c["project"] in allowed]
    if not allowed:
        indices = [i for i in indices if dense[i] >= 0.38 or topic_scores[cards[i]["id"]]
                   or (dense[i] >= 0.25 and sparse[i] >= 3.0)]
    fused = Counter()
    for scores, weight, floor in ((dense, 2, 0.25), (sparse, 1, 1.8),
                                  ([topic_scores[c["id"]] for c in cards], 1, 1)):
        ordered = sorted((i for i in indices if scores[i] >= floor), key=lambda i: -scores[i])
        place = 0
        for pos, i in enumerate(ordered):
            if pos and scores[i] < scores[ordered[pos - 1]]:
                place = pos  # 同分共享名次。
            fused[i] += weight / (4 + place)
    return [cards[i] for i in sorted(fused, key=lambda i: (-fused[i], -dense[i]))]
