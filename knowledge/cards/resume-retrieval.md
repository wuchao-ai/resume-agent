+++
id = "resume-retrieval"
project = "resume-agent"
title = "简历助手 · RAG 与混合检索"
kind = "project"
status = "public"
source = "简历助手公开实现 · backend/search.py、backend/hybrid.py、ops/cloudflare/search.mjs"
reviewed = 2026-11-28
+++

简历助手的两端检索都从已审核公开资料取证。已有面试题按中英文题面匹配；自由问法结合项目别名、词项和多语言向量找资料，再将命中的证据交给模型。腾讯云把句向量、BM25 和主题信号按排名融合；Cloudflare 使用 Workers AI 生成查询向量，向量不可用时仍可按词项召回。项目切换时要检查引用是否来自新项目。

给同一故障换三种说法，可以观察同一份证据是否仍出现在前几个结果里，再检查回答是否准确引用。只测预设题会绕过自由检索。这里的实现属于简历助手；嘉诚低代码项目的 RAG 在其公开记录中是设计预留。具体检索质量要按测试题、版本和平台核对。
