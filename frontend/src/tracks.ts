export type Track = "fullstack" | "frontend" | "app" | "java";

export const TRACKS: readonly Track[] = ["fullstack", "frontend", "app", "java"];

export type Bi = readonly [string, string];

export type QuickAsk = {
  label: Bi;
  question: Bi;
};

export type TrackConfig = {
  id: Track;
  pageTitle: Bi;
  brandTitle: Bi;
  brandSub: Bi;
  welcome: Bi;
  placeholder: Bi;
  role: Bi;
  headline: Bi;
  summary: Bi;
  follow: [string[], string[]];
  promptPatterns: RegExp[];
};

export function parseTrack(pathname: string): Track {
  const clean = pathname.replace(/\/+$/, "");
  const last = clean.split("/").pop() || "";
  if (last === "app" || last === "frontend" || last === "java" || last === "fullstack") {
    return last;
  }
  return "fullstack";
}

export function apiUrl(
  path: string,
  pathname = typeof location !== "undefined" ? location.pathname : "/resume/",
): string {
  const prefix = pathname === "/resume" || pathname.startsWith("/resume/") ? "/resume/api/" : "/api/";
  return prefix + path.replace(/^\/+/, "");
}

export const TRACK_CONFIGS: Record<Track, TrackConfig> = {
  fullstack: {
    id: "fullstack",
    pageTitle: ["吴超 · 全栈与 AI 架构交互式简历", "Wu Chao · Full-Stack & AI Interactive résumé"],
    brandTitle: ["吴超 · 全栈与 AI 架构交互式简历", "Wu Chao · Full-Stack & AI Architecture"],
    brandSub: [
      "14 年端到端交付 · 从界面流式交互到后台异步执行与成本治理",
      "14 yrs end-to-end delivery · UI streaming to worker orchestration",
    ],
    welcome: [
      "想了解我的哪段全栈架构、AI Agent 或跨端项目？点击上方链路层或下方题目直接提问。",
      "Which full-stack architecture or AI Agent project would you like to explore?",
    ],
    placeholder: [
      "输入你想了解的问题，或点击上方卡片追问…",
      "Ask about a project, technical decision, or layer above…",
    ],
    role: ["14 年全栈研发 · AI Agent 与应用架构", "14 Yrs Full-Stack · AI Agents & Architecture"],
    headline: [
      "把大模型接进复杂业务，让系统接得住中断的任务，也管得住每次调用的成本。",
      "Building AI applications that recover interrupted work and control every dollar of model spend.",
    ],
    summary: [
      "从界面流式交互、Spring Boot / NestJS / Go Wails 后端服务，到 PostgreSQL 租约队列与混合检索，能够独立把整条工程链路贯通落地。",
      "Across React/Vue UIs, Java/NestJS/Go backends, PostgreSQL lease queues, and hybrid RAG pipelines.",
    ],
    follow: [
      ["这里面他本人负责哪部分？", "能再讲讲技术取舍吗？", "有哪些可核实的成果？"],
      ["What was his own contribution?", "What were the technical trade-offs?", "Which outcomes are documented?"],
    ],
    promptPatterns: [],
  },
  app: {
    id: "app",
    pageTitle: ["吴超 · 移动端 / App 开发交互式简历", "Wu Chao · Mobile & App Interactive résumé"],
    brandTitle: ["吴超 · 高级 Flutter / App 开发工程师", "Wu Chao · Senior Flutter & Mobile Engineer"],
    brandSub: [
      "14 年研发 · iOS / Android / HarmonyOS 跨端、实时音视频与客户端稳定性治理",
      "14 yrs R&D · Cross-platform Flutter, native bridges, WebRTC & stability",
    ],
    welcome: [
      "欢迎体验移动端专属视图。可切换上方终端底座面板，或直接追问 Flutter、LiveKit 防串房、断点续传与 Hybrid 容器。",
      "Welcome to the Mobile/App view. Inspect the runtime tabs above or ask about Flutter, LiveKit, offline sync, or Hybrid bridges.",
    ],
    placeholder: [
      "输入关于 Flutter、原生桥接、LiveKit、离线续传或 Hybrid 的问题…",
      "Ask about Flutter architecture, native bridges, WebRTC/LiveKit, or offline sync…",
    ],
    role: ["高级 Flutter / App 开发工程师 · 跨端与原生架构", "Senior Flutter / App Engineer · Cross-Platform & Native"],
    headline: [
      "14 年客户端与跨端研发经历，专注把高并发音视频、离线弱网续传与端侧稳定性做扎实。",
      "14 years in mobile & cross-platform R&D, focused on reliable WebRTC, offline sync, and runtime stability.",
    ],
    summary: [
      "所有优化均以可追溯的工程机制落盘（状态机、互斥锁、断点游标、采样解码与生命周期 lint），不拼凑无统计口径的百分比。",
      "Every improvement is backed by verifiable mechanisms (state machines, mutexes, persistent cursors, sampling), with zero fabricated percentages.",
    ],
    follow: [
      ["这一块的底层状态机和防重机制是什么？", "端侧异常处理和资源释放怎么做？", "这里他本人主导了哪些部分？"],
      ["What are the underlying state machine and deduplication details?", "How are client-side errors and resource disposal handled?", "What did he personally lead here?"],
    ],
    promptPatterns: [
      /flutter|riverpod|bloc|melos|isolate|livekit|webrtc|串房|methodchannel|eventchannel|platformview|texture|dio|401|completer|sqlite|wal|断点|分片|jsbridge|webview|react native|codepush|hybrid|移动端|抢单|tts|seqid|收银|定位|功耗|内存|oom|掉帧|冷启动|首帧|repaintboundary|sliver/i,
    ],
  },
  frontend: {
    id: "frontend",
    pageTitle: ["吴超 · 高级前端与全栈开发交互式简历", "Wu Chao · Senior Frontend & Full-Stack résumé"],
    brandTitle: ["吴超 · 高级前端与全栈交付工程师", "Wu Chao · Senior Frontend & Full-Stack"],
    brandSub: [
      "Vue 3 / React / TypeScript · 可视化设计器、动态 Schema 引擎与 SSE 流式工作台",
      "Vue 3 / React / TypeScript · Visual editors, schema engines & SSE UIs",
    ],
    welcome: [
      "欢迎来到前端架构视角。可点选上方 DSL 编译流水线步骤，或直接询问 Vue 3 设计器、React 性能与 Node BFF。",
      "Welcome to the Frontend view. Inspect the DSL pipeline above or ask about Vue 3, React, or Node BFF.",
    ],
    placeholder: [
      "输入关于 Vue 3 设计器、React 性能优化、JSON Schema 或 SSE 交互的问题…",
      "Ask about Vue 3 editors, React performance, JSON Schema forms, or SSE UIs…",
    ],
    role: ["高级前端与全栈交付 · Vue 3 / React / TypeScript", "Senior Frontend & Full-Stack · Vue 3 / React / TS"],
    headline: [
      "专治复杂编辑器、大规模动态 Schema 表单与 AI 流式工作台的状态与渲染难题。",
      "Solving complex visual editor state, large-scale schema forms, and streaming AI workbench UIs.",
    ],
    summary: [
      "覆盖复杂中后台与可视化设计器交付，从组件树响应式隔离、single-spa 拆包优化直通 NestJS / Node BFF 接口联调。",
      "Covering visual editors, dynamic schema tables, single-spa micro-frontends, and full-stack NestJS/BFF delivery.",
    ],
    follow: [
      ["这里的响应式状态与性能优化怎么做的？", "前后端契约和联调边界如何划分？", "他本人负责哪些具体模块？"],
      ["How are reactive state and rendering performance managed?", "How are frontend-backend contracts structured?", "Which modules did he own personally?"],
    ],
    promptPatterns: [
      /vue|react|pinia|设计器|画布|组件树|撤销|重做|脚本|联动|markdown|sse|single-spa|表单|table|轨迹|antd|typescript|前端|懒加载|memo|usecallback|响应/i,
    ],
  },
  java: {
    id: "java",
    pageTitle: ["吴超 · Java 全栈开发工程师交互式简历", "Wu Chao · Java Full-Stack Engineer résumé"],
    brandTitle: ["吴超 · 高级 Java 全栈开发工程师", "Wu Chao · Senior Java Full-Stack Engineer"],
    brandSub: [
      "Spring Boot / MyBatis-Plus / ClickHouse / Flowable / PostgreSQL 租约队列",
      "Spring Boot / MyBatis-Plus / ClickHouse / Flowable / PG Lease Queues",
    ],
    welcome: [
      "欢迎进入 Java 后端与企业中台视角。可点击上方四大架构支柱，或直接深挖 BQMS 源码与 Spring Boot 3 任务引擎。",
      "Welcome to the Java Backend view. Click any architectural pillar above or ask about BQMS and Spring Boot 3.",
    ],
    placeholder: [
      "输入关于 Spring Boot、多数据源、ClickHouse、Flowable、高并发导入或 AI 平台的问题…",
      "Ask about Spring Boot, multi-datasource routing, ClickHouse, Flowable, or AI task queues…",
    ],
    role: ["14 年 Java 全栈与企业中台研发", "14 Yrs Java & Enterprise Architecture"],
    headline: [
      "吴超 · Java 后端与全栈架构",
      "Wu Chao · Java Backend & Full-Stack",
    ],
    summary: [
      "深耕 Spring Boot 企业中台、异构多数据源、BPMN 工作流深度改造、高吞吐批处理与分布式任务租约队列，具备前端联调到底层 SQL 优化的完整交付能力。",
      "Specializing in Spring Boot middle-platforms, multi-datasource routing, BPMN workflows, high-throughput batch pipelines, and durable PostgreSQL task queues.",
    ],
    follow: [
      ["这个设计背后的并发或事务边界怎么控制？", "遇到异常失败时怎么保证数据一致性？", "这一段他本人独立负责了哪些核心类？"],
      ["How are concurrency and transaction boundaries controlled here?", "How is data consistency preserved on failures?", "Which core classes/modules did he personally own?"],
    ],
    promptPatterns: [
      /java|spring|mybatis|clickhouse|flowable|activiti|shiro|quartz|easyexcel|fastdfs|obs|cxf|防重放|多数据源|双端队列|aop|字典|elasticsearch|埋点|反索赔|nps|支援单|用友|erp|财务|skip locked|租约|代次|快照|事务/i,
    ],
  },
};

export const FULLSTACK_PIPES: readonly {
  step: string;
  title: Bi;
  sub: string;
  question: Bi;
}[] = [
  {
    step: "01 / INTERFACE",
    title: ["流式交互与可视化前端", "Streaming & Visual UI"],
    sub: "React 19 · Vue 3 · TypeScript · JSON Schema · SSE",
    question: [
      "React 流式输出中文 Markdown 加粗跨分片截断时，前端如何避免星号闪烁？",
      "How does React avoid broken Markdown markers across SSE chunks?",
    ],
  },
  {
    step: "02 / SERVICE & GATEWAY",
    title: ["多语言业务与工具网关", "Polyglot Services & MCP"],
    sub: "Java Spring Boot · NestJS · Go Wails · MCP",
    question: [
      "在质量 AI 平台中，Spring Boot 和 Python 怎样协作？",
      "How do Spring Boot and Python work together in the quality AI platform?",
    ],
  },
  {
    step: "03 / DURABLE WORKER",
    title: ["租约队列与故障接管", "Lease Queue & Failover"],
    sub: "PostgreSQL SKIP LOCKED · lease_epoch · Checkpoint",
    question: [
      "质量 AI 平台如何执行任务并防止旧 Worker 覆盖新结果？",
      "How does Quality AI run tasks and prevent stale worker overwrites?",
    ],
  },
  {
    step: "04 / COST & RETRIEVAL",
    title: ["预算治理与混合检索", "Budget Guard & Hybrid RAG"],
    sub: "Atomic Hold · BGE-M3 · BM25 · EvidenceTail",
    question: [
      "模型调用前为什么要事务预留费用，断流后如何结算？",
      "Why reserve funds before calling a model, and how are disconnects settled?",
    ],
  },
];

export const FULLSTACK_FLAGSHIPS: readonly {
  title: Bi;
  period: string;
  accent: string;
  summary: Bi;
  asks: readonly QuickAsk[];
}[] = [
  {
    title: ["质量 AI 工作台与任务编排平台", "Quality AI Workbench & Task Platform"],
    period: "2026",
    accent: "#1836dd",
    summary: [
      "负责平台架构、Spring Boot 3 模块化单体、Python Worker 持久执行、MCP 工具权限网关与多方共用费用预留结算。",
      "Owned platform architecture, Spring Boot 3 modular monolith, Python durable workers, MCP gateway & atomic fee reservation.",
    ],
    asks: [
      {
        label: ["租约代次如何防覆盖？", "How do leases fence stale workers?"],
        question: [
          "质量 AI 平台如何执行任务并防止旧 Worker 覆盖新结果？",
          "How does Quality AI run tasks and prevent stale worker overwrites?",
        ],
      },
      {
        label: ["预算预留与断流结算？", "Budget hold & settlement?"],
        question: [
          "模型调用前为什么要事务预留费用，断流后如何结算？",
          "Why reserve funds before calling a model, and how are disconnects settled?",
        ],
      },
    ],
  },
  {
    title: ["低代码页面设计器与 AI 装配平台", "Low-Code Visual Editor & AI Assembly"],
    period: "2022.10 — 2026.11",
    accent: "#4f46e5",
    summary: [
      "Vue 3 + Pinia 设计器配合 NestJS 配置接口与 Vue SFC 源码生成；通过 PageChangeProposal 结构化校验与整轮原子撤销落地 AI 改页。",
      "Vue 3 + Pinia visual editor paired with NestJS persistence, Vue SFC codegen, schema-validated AI proposals & atomic undo.",
    ],
    asks: [
      {
        label: ["AI 提案校验与修复？", "Proposal validation & repair?"],
        question: [
          "嘉诚 AI 搭建页面时，结构化变更校验失败怎么定向修复？",
          "How does Jiacheng repair failed PageChangeProposal validations?",
        ],
      },
      {
        label: ["DSL 生成 Vue 工程？", "DSL to Vue codegen?"],
        question: [
          "服务端如何从页面 JSON DSL 生成可二次开发的 Vue 工程？",
          "How does the backend generate editable Vue projects from JSON DSL?",
        ],
      },
    ],
  },
];

export const FULLSTACK_CARDS: readonly {
  title: Bi;
  summary: Bi;
  ask: QuickAsk;
}[] = [
  {
    title: ["Yansu Desktop · Go", "Yansu Desktop · Go"],
    summary: [
      "编写桌面 AI 工作台本地 Go 后端，Wails 协同 React 与 SQLite 会话压缩边界恢复。",
      "Built local Go backend with Wails IPC, AgentEvent streaming, and SQLite compaction recovery.",
    ],
    ask: {
      label: ["Wails 与会话恢复", "Wails & recovery"],
      question: [
        "Yansu Desktop 本地 Go 后端如何与 React 通过 Wails 协同？",
        "How does Yansu Desktop coordinate React and Go via Wails?",
      ],
    },
  },
  {
    title: ["狮桥物流数字化 · 200+ 列表", "Shiqiao Logistics · 200+ Pages"],
    summary: [
      "JSON Schema 驱动 200+ 标准化列表与百度地图轨迹，配合 TMS Java 与私域 NestJS 服务。",
      "Schema-driven React lists, map playback, Java TMS APIs & NestJS mobile services.",
    ],
    ask: {
      label: ["前后端与轨迹联调", "TMS & mobile split"],
      question: [
        "狮桥 TMS 和私域移动应用的 Java / NestJS 后端如何分工？",
        "How did Java and NestJS split work at Shiqiao?",
      ],
    },
  },
  {
    title: ["力码保险 SaaS · 200+ 校验", "Lima Insurance · 200+ Rules"],
    summary: [
      "React 动态投保校验与 single-spa 拆包，Node.js BFF 聚合多保司异构报文。",
      "React dynamic validation, single-spa splitting, and Node.js BFF insurer normalization.",
    ],
    ask: {
      label: ["BFF 适配与动态校验", "BFF & rule validation"],
      question: [
        "力码保险 SaaS 如何处理多保司差异化字段与动态校验？",
        "How did Lima normalize multi-insurer APIs and validation rules?",
      ],
    },
  },
];

export const APP_BADGES = [
  "Flutter 3 / Dart",
  "iOS · Android · HarmonyOS",
  "LiveKit / WebRTC",
  "Hybrid JSBridge",
] as const;

export const APP_TABS: readonly {
  label: Bi;
  title: Bi;
  detail: Bi;
  question: Bi;
}[] = [
  {
    label: ["LiveKit 防串房", "LiveKit Room Isolation"],
    title: [
      "roomId + sessionEpoch 房间状态机与串行退房队列",
      "roomId + sessionEpoch Room State Machine & Serial Leave Queue",
    ],
    detail: [
      "以服务端签发 roomId + 单调递增 sessionEpoch 绑定每次媒体连接与事件订阅；快速切换工单时强制按“停止本地采集 -> 离开房间 -> 销毁远端轨道”串行退房，过期回调直接丢弃，同时采用原生 TextureRegistry 直出视频帧替代 PlatformView 叠层。",
      "Binds every media connection and event subscription to roomId + monotonic sessionEpoch; serializes leave-room cleanup on rapid ticket switching while discarding stale callbacks and rendering video frames via TextureRegistry.",
    ],
    question: [
      "LiveKit 远程视频帮办中，如何用 roomId 和 sessionEpoch 防止快速切换工单串房？",
      "How does LiveKit prevent room cross-talk with roomId and sessionEpoch during rapid switches?",
    ],
  },
  {
    label: ["原生桥接与 Texture", "Native Bridge & Texture"],
    title: [
      "Pigeon 强类型契约 + PlatformView 手势仲裁 + 外接纹理",
      "Pigeon Contracts + PlatformView Arbitration + Texture",
    ],
    detail: [
      "Android (Kotlin) / iOS (Swift) / HarmonyOS (ArkTS) 统一接口契约；卫星影像地图采用 Hybrid Composition 并对嵌套滚动做触摸手势仲裁，实时视频流则由原生解码后通过 TextureRegistry 零拷贝渲染到 Flutter 图层树。",
      "Unified typed contracts across Kotlin, Swift, and ArkTS; Hybrid Composition gesture arbitration for offline GIS maps and TextureRegistry rendering for real-time video streams.",
    ],
    question: [
      "Flutter 混合开发中何时选择 PlatformView，何时切到 Texture 外接纹理直出？",
      "When should Flutter hybrid apps choose PlatformView versus TextureRegistry?",
    ],
  },
  {
    label: ["SQLite WAL 与续传", "SQLite WAL & Resume"],
    title: [
      "离线任务状态机 + 切片 MD5 校验 + 断点游标持久化",
      "Offline State Machine + Chunk MD5 + Persistent Resume",
    ],
    detail: [
      "外业核查在无网山区开启 SQLite WAL 模式保障读写并发与崩溃安全；高清照片与录像先本地切片并计算 MD5 秒传校验，分片进度实时落盘，弱网恢复后由后台唤醒队列按游标自动断点续传。",
      "Enables SQLite WAL mode for concurrent offline inspection tasks; splits large photos/videos with MD5 preflight and persistent chunk cursors for automatic resumable uploads on network recovery.",
    ],
    question: [
      "外业核查在山区断网环境下，如何基于 SQLite WAL 与分片游标保障数据零丢失？",
      "How do SQLite WAL and chunk cursors protect offline field inspection uploads?",
    ],
  },
  {
    label: ["Isolate 与功耗治理", "Isolate & Power"],
    title: [
      "常驻工作 Isolate 池 + 运动状态自适应定位降频",
      "Persistent Worker Isolates + Adaptive Location Sampling",
    ],
    detail: [
      "将超大 JSON Schema 解析、空间多边形围栏计算与批量图像水印压缩放入常驻工作 Isolate（大字节数组采用 TransferableTypedData 零拷贝传递），结合加速度传感器与速度动态调节 GPS 采样间隔及图片 cacheWidth 采样解码。",
      "Offloads heavy JSON Schema parsing, geofence geometry, and batch image watermarking to persistent worker Isolates using TransferableTypedData, paired with sensor-adaptive GPS throttling and cacheWidth decoding.",
    ],
    question: [
      "Flutter 中如何利用常驻工作 Isolate 卸载重计算，并防止主线程掉帧与大图 OOM？",
      "How do persistent worker Isolates and cacheWidth sampling prevent frame drops and OOM?",
    ],
  },
];

export const APP_CARDS: readonly {
  badge: string;
  name: Bi;
  meta: Bi;
  desc: Bi;
  ask: QuickAsk;
}[] = [
  {
    badge: "GOV",
    name: ["便民政务服务与远程视频帮办 App", "Government Service & Remote Video App"],
    meta: [
      "2023.08 — 2026.11 · Flutter 3 · iOS / Android / HarmonyOS",
      "2023.08 — 2026.11 · Flutter 3 · iOS / Android / HarmonyOS",
    ],
    desc: [
      "基于 Melos 多包分层与 Riverpod + Bloc 状态机；整合 LiveKit 实时视频帮办防串房、100ms 互动消息批刷、Dio 并发 401 互斥刷新与三端原生桥接。",
      "Melos modular architecture with Riverpod + Bloc; LiveKit room isolation, 100ms batched IM, queued 401 refresh, and tri-platform bridges.",
    ],
    ask: {
      label: ["聊聊这个 App 的细节", "Explore App internals"],
      question: [
        "并发请求同时收到 401 时，Dio 拦截器怎样保证只刷新一次 Token？",
        "How does Dio ensure single-flight Token refresh on concurrent 401s?",
      ],
    },
  },
  {
    badge: "GIS",
    name: ["云南自然资源外业核查与远程踏勘 App", "Field Survey & Remote GIS Inspection App"],
    meta: [
      "2022.11 — 2024.06 · Flutter + Android 原生混合",
      "2022.11 — 2024.06 · Flutter + Android Hybrid",
    ],
    desc: [
      "PlatformView 内嵌离线卫星图斑地图、SQLite WAL 离线任务状态机、切片 MD5 秒传与断点续传队列、工作 Isolate 池及传感器自适应功耗治理。",
      "Hybrid PlatformView GIS maps, SQLite WAL state machines, chunked MD5 resumable uploads, Isolate pools, and adaptive location power control.",
    ],
    ask: {
      label: ["离线续传与功耗细节", "Offline sync & power"],
      question: [
        "外业核查在山区断网环境下，如何基于 SQLite WAL 与分片游标保障数据零丢失？",
        "How do SQLite WAL and chunk cursors ensure zero data loss offline?",
      ],
    },
  },
  {
    badge: "TMS",
    name: ["狮桥货主端 & 司机端物流协同 App", "Shiqiao Shipper & Driver Dual Flutter Apps"],
    meta: [
      "2020.06 — 2022.10 · Flutter 双端 · 8 人团队负责人",
      "2020.06 — 2022.10 · Dual Flutter Apps · 8-Person Team Lead",
    ],
    desc: [
      "WebSocket 与厂商推送双通道引擎、seqId 断线补齐、TTS 语音串行播报调度、原生收银台（微信/支付宝/银联）防抖对账与定位防作弊。",
      "Dual WebSocket + push channels, seqId gap sync, serial TTS dispatch, idempotent native payment checkout, and anti-spoofing geofencing.",
    ],
    ask: {
      label: ["抢单推送与收银风控", "Dispatch push & payment"],
      question: [
        "司机端 WebSocket 抢单推送断线重连后，seqId 如何做增量补齐？",
        "How does seqId gap recovery work on driver WebSocket reconnects?",
      ],
    },
  },
  {
    badge: "INS",
    name: ["力码 React Native & 泰康 Hybrid 容器基建", "Insurance RN & Taikang Android Hybrid"],
    meta: [
      "2014.07 — 2020.06 · React Native / Android Java",
      "2014.07 — 2020.06 · React Native / Android Java",
    ],
    desc: [
      "负责 JSON 驱动动态核保表单与 CodePush 异常回滚，以及泰康全局 WebView 实例池预热、离线包拦截直返与白名单校验双向 JSBridge。",
      "JSON-driven React Native underwriting forms with CodePush rollback, plus Android WebView pooling, offline interceptors & safe JSBridge.",
    ],
    ask: {
      label: ["Hybrid 容器与安全机制", "Hybrid pool & JSBridge"],
      question: [
        "泰康 Hybrid 容器如何通过实例池与白名单 JSBridge 兼顾秒开与安全？",
        "How did the Hybrid container balance instant open and JSBridge security?",
      ],
    },
  },
];

export const FRONTEND_TAGS: readonly Bi[] = [
  ["14 年研发", "14 Yrs R&D"],
  ["200+ Schema 列表页", "200+ Schema List Pages"],
  ["200+ 动态校验规则", "200+ Validation Rules"],
  ["NestJS / Node BFF 联调", "NestJS / Node BFF"],
];

export const FRONTEND_DSL_STEPS: readonly {
  label: Bi;
  code: string;
  note: Bi;
  question: Bi;
}[] = [
  {
    label: ["1. JSON 组件树与脚本沙箱", "1. JSON Tree & Script Sandbox"],
    code: "{\n  type: 'FormGrid',\n  bindings: { status: 'ctx.pageVars.orderState' },\n  onAction: [{ kind: 'request' }, { kind: 'toast', on: 'success' }]\n}",
    note: [
      "Vue 3 + Pinia 维护组件 ID 到字段与字段到值双映射；脚本动作通过 getter/setter 代理读写，实现非侵入式响应式联动与整轮 AI 变更原子撤销。",
      "Vue 3 + Pinia maintains dual ID-to-field and field-to-value maps; scripts access reactive state through getter/setter proxies with atomic undo.",
    ],
    question: [
      "嘉诚设计器为什么同时维护字段名到值、组件 ID 到字段名两张映射？",
      "Why does Jiacheng's editor maintain both field-value and ID-to-model maps?",
    ],
  },
  {
    label: ["2. JSON Schema 驱动与地图协同", "2. Schema Lists & Map Sync"],
    code: "SchemaTable(columns: dynamicCols, cascade: formRules)\n  .pipe(WebSocket.telemetry$)\n  .renderMap(BaiduMap.polylineLayer)",
    note: [
      "狮桥 TMS 用统一 JSON Schema 驱动 200+ 标准化列表页与级联表单，结合 Storybook 沉淀组件规范，并用 WebSocket 增量刷新调度看板与车辆轨迹。",
      "Shiqiao TMS drives 200+ list pages and cascading forms from JSON Schema, with Storybook specs and real-time WebSocket map telemetry.",
    ],
    question: [
      "狮桥如何用 JSON Schema 驱动 200+ 标准化列表页并排查上级筛选置空问题？",
      "How did JSON Schema drive 200+ lists and cascading filters at Shiqiao?",
    ],
  },
  {
    label: ["3. SSE 流式状态与 CJK 渲染", "3. SSE Stream & CJK Markdown"],
    code: "reader.read() -> chunkBuffer('\\n\\n')\n  -> remarkCjkFriendly(partialMd)\n  -> stripTrailingMarker('[[SOURCES]]')",
    note: [
      "React 19 控制台自研分片解码缓冲与中文标点跨分片强调修复，配合自动增高输入区、IME 组合键防误触与请求 UUID 幂等防重发。",
      "React 19 workbench implements chunked SSE decoding, CJK-safe incremental Markdown rendering, IME-safe enter guards, and UUID idempotency.",
    ],
    question: [
      "React 流式输出中文 Markdown 加粗跨分片截断时，前端如何避免星号闪烁？",
      "How does React avoid broken bold markers when CJK Markdown splits across SSE chunks?",
    ],
  },
];

export const FRONTEND_FLAGSHIP = {
  title: ["旗舰项目：嘉诚低代码可视化页面设计器", "Flagship: Jiacheng Low-Code Visual Editor"],
  period: "Vue 3 · Pinia · NestJS · 2022—2026",
  summary: [
    "构建 JSON 组件树拖拽画布、字段/组件双映射响应式联动、JavaScript 脚本 getter/setter 沙箱注入、事件总线与整轮 AI 变更原子撤销，并直通 NestJS 持久化与 Vue SFC 源码导出。",
    "Built JSON component-tree drag-and-drop, dual state maps, getter/setter script sandboxing, event-bus actions, atomic AI undo, and Vue SFC source export.",
  ] as Bi,
  asks: [
    {
      label: ["双映射与脚本响应式", "Dual maps & reactivity"],
      question: [
        "编辑器为何同时维护字段名到值、组件 ID 到字段名两张映射？",
        "Why does the editor maintain both field-value and ID-to-model maps?",
      ],
    },
    {
      label: ["整轮撤销与快照", "Atomic undo & snapshots"],
      question: [
        "嘉诚页面设计器如何保证 AI 一次新增多个控件可以单步原子撤销？",
        "How does atomic undo revert multi-control AI edits in a single step?",
      ],
    },
    {
      label: ["保存载荷防污染", "Clean persistence payload"],
      question: [
        "为什么页面保存前要深拷贝数据，再把 API 的 response 清空？",
        "Why clone the page and strip API responses before persisting?",
      ],
    },
  ] as readonly QuickAsk[],
};

export const FRONTEND_CARDS: readonly {
  title: Bi;
  stack: string;
  ask: QuickAsk;
}[] = [
  {
    title: ["狮桥物流 TMS 调度与轨迹视图", "Shiqiao TMS & Trajectory UI"],
    stack: "React · Ant Design · JSON Schema · WebSocket",
    ask: {
      label: ["动态列与级联排查", "Dynamic lists & debugging"],
      question: [
        "狮桥如何用 JSON Schema 驱动 200+ 标准化列表页并排查上级筛选置空问题？",
        "How did JSON Schema drive 200+ lists at Shiqiao?",
      ],
    },
  },
  {
    title: ["力码保险动态表单与 single-spa", "Lima Dynamic Forms & Micro-Frontend"],
    stack: "React · Context · single-spa · Node.js BFF",
    ask: {
      label: ["渲染隔离与拆包加载", "Memoization & micro-FE"],
      question: [
        "力码如何通过观察者模式、React.memo 与 single-spa 治理复杂投保页？",
        "How did Lima optimize forms with memoization and single-spa?",
      ],
    },
  },
  {
    title: ["AI 流式交互工作台前端", "AI Streaming Workbench UI"],
    stack: "React 19 · SSE · Remark CJK",
    ask: {
      label: ["SSE 缓冲与 CJK 渲染", "SSE buffer & CJK MD"],
      question: [
        "React 流式输出中文 Markdown 加粗跨分片截断时，前端如何避免星号闪烁？",
        "How does React avoid broken Markdown across SSE chunks?",
      ],
    },
  },
];

export const JAVA_SPECS: readonly {
  kicker: Bi;
  value: Bi;
  sub: Bi;
}[] = [
  {
    kicker: ["BQMS 车企质量中台", "BQMS Quality Platform"],
    value: ["3600+ 类 · 20 子域", "3600+ Classes · 20 Domains"],
    sub: ["MySQL · Oracle · ClickHouse · ES · Redis", "MySQL · Oracle · ClickHouse · ES · Redis"],
  },
  {
    kicker: ["Flowable 工作流 & 调度", "Flowable & Quartz"],
    value: ["40+ BPMN · 60+ Job", "40+ BPMN · 60+ Jobs"],
    sub: ["任意节点召回 · 悲观锁集群调度", "Arbitrary rollback · JobStoreTX"],
  },
  {
    kicker: ["Spring Boot 3 AI 任务平台", "Spring Boot 3 AI Platform"],
    value: ["FOR UPDATE SKIP LOCKED", "FOR UPDATE SKIP LOCKED"],
    sub: ["租约代次防覆盖 · 不可变发布快照", "Epoch fencing · Immutable snapshots"],
  },
];

export const JAVA_PILLARS: readonly {
  title: Bi;
  tags: string;
  desc: Bi;
  question: Bi;
}[] = [
  {
    title: ["异构多数据源与 ClickHouse", "Multi-DB & ClickHouse"],
    tags: "@DataSource · ThreadLocal Deque · SqlInjector",
    desc: [
      "最高优先级切面栈式路由 MySQL/Oracle/ClickHouse，重写分页方言拦截器并扩展 ClickHouse 专属变更注入器。",
      "Stack-based routing across MySQL/Oracle/ClickHouse with dynamic pagination dialects and custom ClickHouse mutation injectors.",
    ],
    question: [
      "北汽 BQMS 服务层嵌套调用跨库方法时，为什么多数据源上下文要用双端队列而不是单个字符串？",
      "In BQMS nested cross-database service calls, why does the datasource context use a deque instead of a single string?",
    ],
  },
  {
    title: ["Flowable 召回与集群调度", "Flowable & Quartz"],
    tags: "ChangeActivityStateBuilder · JobStoreTX",
    desc: [
      "支撑 40+ BPMN 2.0 质量审批流，实现无连线任意节点驳回、会签批量召回、飞书异步知会与 Quartz 悲观锁调度。",
      "Supports 40+ BPMN workflows with arbitrary rollback, multi-instance recall, async Feishu notifications, and Quartz pessimistic locks.",
    ],
    question: [
      "Flowable 流程图没画退回连线时，怎么把活动任务强制撤回到指定节点？",
      "How does Flowable force-recall active tasks to a target node without a drawn sequence flow?",
    ],
  },
  {
    title: ["高吞吐导入与异构安全网关", "EasyExcel & Sign Gateway"],
    tags: "CallerRunsPolicy · FastDFS · Shiro · Nonce",
    desc: [
      "EasyExcel 三千行分批 + 背压线程池防 OOM；FastDFS 分片与 OBS 存储；Shiro 滑动续期及 5 分钟时间戳防重放签名。",
      "Batched EasyExcel imports with bounded CallerRunsPolicy pool, FastDFS chunking, Shiro sliding renewal, and anti-replay gateway.",
    ],
    question: [
      "几万条索赔 Excel 导入怎么用 EasyExcel 和线程池防止内存溢出？",
      "How do EasyExcel and a bounded thread pool prevent OOM during large claim imports?",
    ],
  },
  {
    title: ["AI 租约队列与不可变快照", "PG Leases & Snapshots"],
    tags: "SKIP LOCKED · lease_epoch · snapshot_jsonb",
    desc: [
      "Spring Boot 3 + PostgreSQL 受理即持久化，以代次与时钟租约防旧进程覆盖，不可变快照隔离测试与生产运行。",
      "Spring Boot 3 + PostgreSQL persists runs on admission, fences stale workers by lease_epoch, and freezes immutable snapshots.",
    ],
    question: [
      "Spring Boot 3 平台如何利用 SKIP LOCKED 和 lease_epoch 防止旧 Worker 晚到覆盖？",
      "How does Spring Boot 3 use SKIP LOCKED and lease_epoch to prevent stale worker overwrites?",
    ],
  },
];

export const JAVA_PROJECTS: readonly {
  title: Bi;
  badge: string;
  summary: Bi;
  ask: QuickAsk;
}[] = [
  {
    title: ["北汽集团质量管理系统（BQMS）", "BAIC Quality Management (BQMS)"],
    badge: "2026.07 — 2026.11",
    summary: [
      "核心参与售后索赔与反索赔分摊、QIR 措施与 NPS 审批、多数据源栈、ClickHouse SQL 注入器、EasyExcel 线程池导入、FastDFS/OBS 与十余套异构系统防重放对接。",
      "Core Java backend developer across claims allocation, QIR/NPS, multi-DB stack, ClickHouse injector, EasyExcel pool imports, FastDFS/OBS & anti-replay gateways.",
    ],
    ask: {
      label: ["深挖网关防重放与日志", "Explore gateway & ClickHouse logs"],
      question: [
        "开放给外部系统的回调接口怎么用时间戳和 nonce 防重放攻击？",
        "How does the external callback gateway prevent replay attacks with timestamps and nonces?",
      ],
    },
  },
  {
    title: ["企业级 AI 编排 · 狮桥 TMS · 用友 ERP", "AI Platform · Shiqiao TMS · Yonyou ERP"],
    badge: "Java 8 / 17",
    summary: [
      "从用友 ERP 财务凭证事务接口、力码统一保司领域模型、狮桥 TMS 调车与高频轨迹缓冲，到 Spring Boot 3 模块化单体 AI 持久任务平台。",
      "Spanning Yonyou ERP finance transactions, Lima insurer domain adapters, Shiqiao TMS dispatch/GPS buffering, and Spring Boot 3 AI task queues.",
    ],
    ask: {
      label: ["追问事务与幂等设计", "Ask about transactions & idempotency"],
      question: [
        "企业 AI 工作台如何将业务幂等键与请求指纹结合拦截同键不同参冲突？",
        "How does the AI workbench combine idempotency keys and request fingerprints?",
      ],
    },
  },
];

export function promptsForTrack(
  track: Track,
  all: readonly (readonly string[])[],
): (readonly string[])[] {
  if (track === "fullstack") return [...all];
  const patterns = TRACK_CONFIGS[track].promptPatterns;
  const preferred: (readonly string[])[] = [];
  const rest: (readonly string[])[] = [];
  for (const pair of all) {
    const joined = pair[0] + " " + pair[1];
    if (patterns.some((p) => p.test(joined))) preferred.push(pair);
    else rest.push(pair);
  }
  return [...preferred, ...rest];
}
