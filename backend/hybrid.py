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
    "quality-execution": "后台进程失联，另一个执行者恢复任务。Recovering interrupted background jobs.",
    "low-code-save": "编辑器再次打开时读取保存的布局。Persisting and reloading a visual page design.",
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
