# 吴超的 AI 简历助手

面向招聘方和面试官的交互式简历。访客可以直接阅读项目经历，也可以从“低代码平台里你负责哪一段？”开始，继续追问设计取舍、异常处理和实际成果。

## 正式简历位置

维护本机简历时，从父工程的 [output/pdf](../output/pdf/) 选择投递版，默认使用 [吴超-全栈开发工程师-简历.pdf](../output/pdf/吴超-全栈开发工程师-简历.pdf)。对应的可编辑稿位于 [源稿](../output/pdf/源稿/)。更新项目经历时，同步核对相关岗位版和此仓库的公开知识卡。部署简历助手只使用仓库内经过审核的公开资料。

## 当前进度

简历助手有两个独立入口：[腾讯云简历助手](https://118.195.213.239/resume/)和[Cloudflare 简历助手](https://resume-agent.wuchao441.workers.dev/resume/)。作者可以在[提问统计](https://resume-agent.wuchao441.workers.dev/resume/#author)查看长期保留的访客原问、分类和知识缺口。作者令牌另存在维护 Mac 的仓库忽略目录 `.local/author-token`，请仅在作者页面使用。

[云端截图与测试结果](docs/云端验收.md)

## 已部署功能

| 部分 | 实现 |
| --- | --- |
| 简历与聊天页面 | 使用 React 和 TypeScript 展示个人定位、代表项目、提问入口、流式回答和相关追问。 |
| 问答服务 | 由各站同源服务接收近期对话，根据项目名和关键词选取资料，调用固定模型 `gpt-6-luna` 并流式返回结果。 |
| 公开知识资料 | 将简历事实、项目记录和技术笔记按用途整理为仓库内的文本文件。对缺少依据的指标明确说明资料中没有记录。 |
| 访客额度 | 同一浏览器访客可直接累计提问 100 次，由腾讯云 PostgreSQL 或 Cloudflare D1 分站持久化余额。 |
| GPT 费用 | 所有访客、服务进程和付费评测共用项目每个 UTC 自然月 20 美元的硬上限。余额不足即暂停 GPT 问答，简历仍可阅读。 |
| 独立部署 | 站点、服务和公开资料随同一仓库发布。两个站点分别配置模型、会话和数据库。 |

首个验收场景围绕低代码 AI 应用装配平台展开。依次提问“平台解决什么问题？”“其中你负责哪部分？”“Schema 校验失败后怎么处理，成功率是多少？”，检查助手能否接续上下文、讲清个人贡献，并准确说明可核实的数据。

## 部署目标

腾讯云 CVM 使用 Nginx、FastAPI 和 PostgreSQL，按[腾讯云部署说明](docs/腾讯云部署.md)独立发布。Cloudflare Workers Free 提供前端、问答 API 和模型直连，D1 持久化账本。发布、知识更新与验收见[Cloudflare 部署说明](docs/Cloudflare部署.md)。

## 使用 OpenSpec

在 Codex 中以本仓库为项目目录，使用 `$openspec-propose` 发起变更。例如：

```text
$openspec-propose 为低代码项目设计首版连续问答，定义资料选择、流式回答和缺少事实依据时的验收场景。
```

变更提案保存在 [openspec/changes](openspec/changes/)，现行规格保存在 [openspec/specs](openspec/specs/)。运行 `openspec list` 可查看在办变更。开发约定见 [AGENTS.md](AGENTS.md)。

### 自由提问的知识检索

公开清单在 `knowledge/public.json`，正文在 `knowledge/cards/`。推荐题按双语题面和审核版本取得指定证据。Cloudflare 自由提问结合多语言 BGE-M3 向量、项目名及词项检索公开卡片。岗位分析使用完整公开资料集。腾讯云使用 Python 和本地 MiniLM 检索模型。

项目源码解读与面试追问见[三个全栈项目技术分析](docs/项目技术分析/README.md)。
