+++
id = "stable-id"
project = "project-id"
title = "公开展示标题"
kind = "project"
status = "draft"
source = "可公开核实的来源名称"
reviewed = 2026-11-24
+++

每条记录只描述有来源支持的事实。kind 可用 project、contribution 或 technical。
审核完成后改为 public，并将 ID 加入 public.json。撤回时从清单移除并重建。
仅分发 python3.12 backend/knowledge.py 成功生成的 JSON，不分发草稿目录。
