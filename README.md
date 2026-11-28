# 吴超的 AI 简历助手

面向招聘方和面试官的交互式简历。访客可以直接阅读项目经历，也可以从“低代码平台里你负责哪一段？”开始，继续追问设计取舍、异常处理和实际成果。

## 正式简历位置

维护本机简历时，从父工程的 [output/pdf](../output/pdf/) 选择投递版，默认使用 [吴超-全栈开发工程师-简历.pdf](../output/pdf/吴超-全栈开发工程师-简历.pdf)。对应的可编辑稿位于 [源稿](../output/pdf/源稿/)。更新项目经历时，同步核对相关岗位版和此仓库的公开知识卡。部署简历助手只使用仓库内经过审核的公开资料。

## 当前进度

已上线[腾讯云简历助手](https://118.195.213.239/resume/)。作者可以在[提问统计](https://118.195.213.239/resume/#author)查看长期保留的访客原问、分类和知识缺口。作者令牌另存在维护 Mac 的仓库忽略目录 `.local/author-token`，请仅在作者页面使用。

[云端截图与测试结果](docs/云端验收.md)

## 在 Mac 上启动或关闭 SSH 隧道

腾讯云上的 AI 问答通过维护用 Mac 调用 GPT。当前维护账户登录 macOS 后会自动启动中继和隧道。需要手动启停时，可以在访达中双击下表中的脚本，也可以在项目根目录运行对应命令。

| 操作 | 脚本 | 终端命令 |
| --- | --- | --- |
| 开启 AI 问答 | [启动脚本](ops/start-mac-tunnel.command) | `./ops/start-mac-tunnel.command` |
| 关闭 AI 问答通道 | [关闭脚本](ops/stop-mac-tunnel.command) | `./ops/stop-mac-tunnel.command` |

启动脚本会同时启动本地模型中继和 SSH 反向隧道。关闭后，进行中的问答可能中断，访客仍可打开腾讯云上的简历页面。首次配置或更换 Mac 时，参见 [SSH 反向隧道使用与复用](docs/SSH反向隧道使用与复用.md)。

## 已部署功能

| 部分 | 实现 |
| --- | --- |
| 简历与聊天页面 | 使用 React 和 TypeScript 展示个人定位、代表项目、提问入口、流式回答和相关追问。 |
| 问答服务 | 通过 Python 和 FastAPI 接收近期对话，根据项目名和关键词选取资料，调用固定模型 `gpt-6-luna` 并流式返回结果。 |
| 公开知识资料 | 将简历事实、项目记录和技术笔记按用途整理为仓库内的文本文件。对缺少依据的指标明确说明资料中没有记录。 |
| 访客额度 | 同一浏览器访客可直接累计提问 20 次，使用 PostgreSQL 持久化余额。 |
| GPT 费用 | 所有访客、服务进程和付费评测共用项目每个 UTC 自然月 20 美元的硬上限。余额不足即暂停 GPT 问答，简历仍可阅读。 |
| 独立部署 | 站点、服务和公开资料随同一仓库发布。部署时单独配置模型密钥并持久化 PostgreSQL schema。 |

首个验收场景围绕低代码 AI 应用装配平台展开。依次提问“平台解决什么问题？”“其中你负责哪部分？”“Schema 校验失败后怎么处理，成功率是多少？”，检查助手能否接续上下文、讲清个人贡献，并准确说明可核实的数据。

## 部署目标

前端使用 React 和 TypeScript，后端使用 Python 3.12 和 FastAPI，目标环境为腾讯云 CVM。首版交付包括可访问的公网 HTTPS 链接、桌面与手机首页截图，以及真实问答完成后的截图。登录、发布、日志和回滚步骤见[腾讯云部署手册](docs/腾讯云部署.md)。

## 使用 OpenSpec

在 Codex 中以本仓库为项目目录，使用 `$openspec-propose` 发起变更。例如：

```text
$openspec-propose 为低代码项目设计首版连续问答，定义资料选择、流式回答和缺少事实依据时的验收场景。
```

变更提案保存在 [openspec/changes](openspec/changes/)，现行规格保存在 [openspec/specs](openspec/specs/)。运行 `openspec list` 可查看在办变更。开发约定见 [AGENTS.md](AGENTS.md)。

### 自由提问的知识检索

公开清单在 `knowledge/public.json`，正文在 `knowledge/cards/`。推荐题按双语题面和审核版本取得指定证据。自由提问以整张卡为单位检索，同时比较中文相邻字对、英文词项的 BM25 分数，以及多语言 MiniLM 的句向量。检索用描述和关联题面帮助定位资料；传给问答模型的事实仍取自公开卡。普通自由问题最多选四张，跨项目比较保留各方证据，岗位分析使用完整公开集。

在仓库根目录运行 `uv sync --frozen` 和 `bash ops/prepare-retrieval-model.sh`，再运行 `uv run python -m unittest discover -s tests`。隔离数据库的契约测试需配置项目专用测试库。部署脚本复用校验过的模型文件。服务使用 CPU 在本地生成向量，卡片变更会重建内存索引，检索不调用付费接口。模型使用固定版本的[多语言 MiniLM ONNX 权重](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/tree/2c4055b12046f11709e9df2c122e59ffbdc2f900)。

项目源码解读与面试追问见[三个全栈项目技术分析](docs/项目技术分析/README.md)。
