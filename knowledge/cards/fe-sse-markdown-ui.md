+++
id = "fe-sse-markdown-ui"
project = "resume-agent"
title = "简历助手 · React 19 流式 SSE 解析、CJK Markdown 渲染与多轮防重发"
kind = "project"
status = "public"
source = "简历助手前端与边缘接口源码 · frontend/src/main.tsx、frontend/src/answerMarkdown.ts、frontend/src/style.css、frontend/tests/answer-markdown.test.mjs、ops/cloudflare/chat.mjs"
reviewed = 2026-12-07
+++

吴超独立构建了交互式简历助手（`resume-agent`）的 React 19 + TypeScript 流式对话前端，聚焦 SSE 字节流可靠解析、中文标点环境下的流式 Markdown 渲染以及多轮问答的交互幂等性设计。

流式传输链路未使用浏览器原生 `EventSource`，因为问答接口 `POST api/chat` 需在请求体中携带客户端请求 UUID、文本（上限 3000 字符）、`chat`/`jd` 模式、中英文语言标识及裁剪后的近期历史上下文，而 `EventSource` 仅支持 `GET` 请求且无法传递 JSON 请求体。前端采用 `fetch` 获取 `ReadableStream` 后通过 `r.body!.getReader()` 逐块读取字节流，并创建 `TextDecoder` 显式传入 `{ stream: true }` 选项进行解码：该参数会在多字节 UTF-8 中文字符跨越两个网络分片时暂存未闭合字节，避免出现乱码替换符；随后将解码片段拼接至 `rest` 字符串缓冲区，循环按 `"\n\n"` 切分完整 SSE 事件块并解析 `data:` 后的 JSON。

在流式状态与断流兜底处理上，收到 `type === "delta"` 时追加文本并实时更新最后一条助手消息；收到终态事件（如 `done` 或 `truncated`）时置位 `ended = true`、同步更新剩余提问额度 `balance` 并挂载引用卡片标识 `sources`。若底层流读取提前结束但未收到终态事件（`!ended`），前端主动展示中断提示并保留已接收的部分正文，防止静默截断造成“回答已完整”的错觉；若发起请求阶段即返回非 2xx 错误（如额度耗尽或请求冲突），前端立刻将消息列表回滚至提交前的 `original` 快照并将输入内容还原到编辑框。

回答正文渲染使用 `react-markdown`（v10）并禁用原始 HTML（`skipHtml`）以阻断潜在 XSS，同时将 `img` 降级为 `alt` 文本、用横向滚动容器包裹 `table` 适配窄屏。针对 CommonMark 标准解析器在 `**加粗**` 紧邻中文全角标点（如 `**前端交付：**开发过 React。`、`使用**（工具）**调用`）时因定界符判定规则失效而暴露原始星号的痛点，在 `answerMarkdown.ts` 中将 `remark-cjk-friendly` 与 `remark-gfm` 组合传入 `remarkPlugins`，修复中文标点两侧及中英混排加粗，同时在单元测试中验证行内代码、围栏代码块与转义星号 `\*\*` 仍保持字面文本输出。

交互细节方面，输入区通过 `useLayoutEffect` 在文本内容、语言切换、岗位对照模式切换及窗口 `resize` 时先将 `textarea.style.height` 重置为 `"auto"` 再赋值为 `scrollHeight + "px"`，在浏览器绘制前同步完成高度自适应而避免闪烁跳动；键盘提交监听 `onKeyDown` 时显式校验 `!e.nativeEvent.isComposing && e.keyCode !== 229`，防止中文输入法选词按回车时误发送未完成的拼音候选。为解决 React `busy` 状态异步更新无法拦截极速连击的问题，前端在 `ask()` 入口叠加同步引用锁 `flight = useRef(false)`，每次请求生成独立 `crypto.randomUUID()` 作为幂等键发送给后端（服务端据此拦截重复提交并返回 `409 already_accepted`），且仅截取最近 6 条历史记录（单条截断至 4000 字符）控制上下文体积，在 `finally` 块中统一释放锁并刷新访客额度。
