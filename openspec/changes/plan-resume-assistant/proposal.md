# Proposal

## Why
用轻量 Python 服务让面试官围绕吴超的项目连续追问。公开资料需要经过核实，模型费用需要在匿名流量和跨浏览器访问下保持可控。

## What Changes
- 以参考站公开页面和交互为首版复刻基准，逐项对照桌面、手机、中英文和聊天状态。
- 使用 React、FastAPI、PostgreSQL 和外部 GPT 服务，在腾讯云 CVM 独立部署。
- 首版固定使用 `gpt-6-luna`，按事实准确性、响应速度和实际费用验收。
- 建设可审核、可引用的中文个人知识库，先整理质量 AI 平台。
- 公开阅读简历，前 5 次免验证，第 6 问前验证邮箱。按已验证身份累计 20 次，跨浏览器复用余额，项目全部 GPT 调用每个 UTC 自然月合计最多 20 美元。

## Capabilities
### New Capabilities
- `resume-page` 规定与参考站对齐的布局、视觉和操作。
- `resume-knowledge` 管理可公开事实、来源、检索与问答评测。
- `question-analytics` 保存访客问题原文，提供仅作者可见的分类统计和明细。
- `visitor-quota` 管理身份验证、额度、重试和预算。
- `resume-chat` 提供流式回答、项目追问和模型选型验收。

### Modified Capabilities

## Impact
仅变更独立简历助手。外部依赖为邮件验证服务和模型 API。质量 AI 平台作为资料来源，公开发布包仅包含审核通过的摘要。
