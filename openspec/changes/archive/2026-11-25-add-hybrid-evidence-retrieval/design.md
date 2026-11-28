## Context
参考 Haystack 的 DocumentJoiner 及 LlamaIndex 的 QueryFusionRetriever，融合排名以避免直接相加不同量纲的分值。对比 FlagEmbedding 的中文检索模型后，选用多语言 MiniLM 同时处理中文和英文。16 张短卡可直接精确比较余弦相似度。

## Decisions
推荐题优先沿既有精确映射。以整张审核卡为证据粒度，分别计算 BM25 和语义相似度。用本机 CPU 执行固定版本的量化 ONNX 模型，限制线程，缓存当前公开资料的向量。限定项目和序号追问沿用业务上下文，跨项目比较保留每一侧。岗位分析继续读取完整资料。

## Risks / Trade-offs
相似度表示主题接近，不能证明候选人职责或量化成果。模型权重单独校验和分发，首次安装需要网络或预置缓存。中文和英文改写均需测量。

## 验收记录

2026-11-25 对照云端 20261125T071618Z 和 20261125T072302Z-retrieval，以同一组问题逐题比较指定来源的排名。

| 自由题组 | 数量 | 原首位命中 | 新首位命中 | 新前三命中 |
| --- | ---: | ---: | ---: | ---: |
| 开发回归 | 10 | 0 | 10 | 10 |
| 补充改写，调试中查看过 | 8 | 1 | 7 | 8 |
| 排序冻结后新增的题 | 6 | 1 | 6 | 6 |

30 道既有面试序列题的必需证据均入选。100 道推荐题的双语精确映射通过本地自动检查。公网四轮依次问流式输出不完整、用量丢失后的预留、狮桥地图轨迹、轨迹库写入吞吐。服务分别记录网关、预算与网关、物流 TMS、空引用；最后一轮说明缺少吞吐数据。四轮均通过既有费用账本并完成。一次 CPU 热检索在补充题组的中位耗时约 8 毫秒；该结果不代表并发负载或用户端响应时间。

上游实现参见 [Haystack DocumentJoiner](https://github.com/deepset-ai/haystack/blob/main/haystack/components/joiners/document_joiner.py)、[LlamaIndex QueryFusionRetriever](https://github.com/run-llama/llama_index/blob/main/llama-index-core/llama_index/core/retrievers/fusion_retriever.py) 和 [FlagEmbedding 模型文档](https://github.com/FlagOpen/FlagEmbedding/blob/master/examples/inference/embedder/README.md)。
