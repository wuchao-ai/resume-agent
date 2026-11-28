const topics = [
  ["Agent 工具编排", "Agent tool orchestration"],
  ["上下文工程", "Context engineering"],
  ["RAG 混合检索", "Hybrid retrieval for RAG"],
  ["结构化生成", "Structured generation"],
  ["异步任务调度", "Asynchronous scheduling"],
  ["LLM 成本治理", "LLM cost control"],
];

const metrics = [
  ["14 年", "14 years", "软件研发经验", "Software engineering"],
  ["200+", "200+", "物流标准化列表页", "Logistics list pages"],
  ["200+", "200+", "保险业务校验场景", "Insurance validation scenarios"],
];

const projects = [
  {
    source: "yansu-go",
    name: ["Yansu Desktop 桌面 AI 工作台", "Yansu Desktop AI workspace"],
    detail: ["开发桌面应用的 Go 后端。React 界面通过 Wails 提交任务并接收执行事件，会话记录保存在本地。", "Developed the Go backend for a desktop AI workspace. The React interface submits tasks through Wails and receives execution events; sessions are stored locally."],
    stack: "Go · Wails · React · SQLite",
  },
  {
    source: "quality-architecture",
    name: ["质量 AI 平台", "Quality AI platform"],
    detail: ["负责平台架构、Python Worker 任务执行、GPT 接入与调用预算控制。", "Owned the platform architecture, Python task workers, GPT integration and spending controls."],
    stack: "Python · PostgreSQL · GPT",
  },
  {
    source: "low-code-schema",
    name: ["低代码 AI 应用装配平台", "AI low-code platform"],
    detail: ["模型生成的配置经过 Schema 校验与修复，再用于页面渲染和代码生成。", "Model-generated configurations pass through schema validation and repair before page rendering and code generation."],
    stack: "JSON Schema",
    period: "2022.10 — 2026.07",
  },
  {
    source: "logistics-lists",
    name: ["物流数字化平台", "Digital logistics platform"],
    detail: ["用 JSON Schema 驱动 200+ 个标准化列表页，支持动态表格、多级联动表单与轨迹回放。", "JSON Schema powered 200+ standardized list pages, with dynamic tables, cascading forms and route playback."],
    stack: "JSON Schema",
    period: "2021.06 — 2022.10",
  },
  {
    source: "insurance-validation",
    name: ["保险中介 SaaS 平台", "Insurance brokerage SaaS"],
    detail: ["动态校验覆盖 200+ 个业务场景；Node.js 中间层聚合微服务接口，前后端共用 TypeScript。", "Dynamic validation covered 200+ scenarios. A Node.js layer aggregated service APIs, with TypeScript on both client and server."],
    stack: "Node.js · TypeScript",
    period: "2018.03 — 2020.06",
  },
];

export function Profile({ en, onQuestion }: { en: boolean; onQuestion: (text: string) => void }) {
  const lang = Number(en);
  return (
    <section className="profile" aria-labelledby="profile-name">
      <div className="profile-intro">
        <header className="profile-heading">
          <h1 id="profile-name">{en ? "Wu Chao" : "吴超"}</h1>
          <p>{en ? "Full-stack Engineer · AI Agents & Application Architecture" : "全栈开发工程师 · AI Agent 与应用架构"}</p>
        </header>
        <div className="profile-body">
          <h2>{en ? "I build AI applications that can recover interrupted work and keep model spending within budget." : "我擅长把大模型接进复杂业务，让系统接得住中断的任务，也管得住每次调用的成本。"}</h2>
          <p>{en ? "In 14 years of software engineering, I’ve designed the Quality AI platform, developed a desktop AI workspace’s Go backend and built a low-code editor. My work connects the user’s first action to background execution and cost settlement." : "14 年软件研发经验。负责过质量 AI 平台架构，也开发过桌面 AI 工作台的 Go 后端和低代码设计器。从页面上的一次操作，到后台任务执行和费用结算，我能把整条链路串起来。"}</p>
          <dl className="profile-metrics">{metrics.map(metric => (
            <div key={metric[2]}><dt>{metric[lang + 2]}</dt><dd>{metric[lang]}</dd></div>
          ))}</dl>
          <ul className="profile-tags">{topics.map(topic => <li key={topic[0]}>{topic[lang]}</li>)}</ul>
          <div className="profile-contact">
            <a href="mailto:wcc_chao@163.com">{en ? "Contact me" : "联系我"} ↗</a>
            <div><a href="mailto:wcc_chao@163.com">wcc_chao@163.com</a><a href="tel:13671353491">136 7135 3491</a></div>
          </div>
        </div>
      </div>
      <div className="project-index">
        <h2>{en ? "Selected projects" : "代表项目"}</h2>
        {projects.map(project => (
          <article key={project.source} data-source={project.source}>
            <header><h3>{project.name[lang]}</h3>{project.period && <small>{project.period}</small>}</header>
            <p>{project.detail[lang]}</p>
            <span>{project.stack}</span>
            <button className="project-question" onClick={() => onQuestion(en
              ? `What engineering decisions shaped ${project.name[1]}, and what did Wu Chao own?`
              : `${project.name[0]}有哪些关键设计取舍，吴超本人负责哪些部分？`)}>
              {en ? "Ask about this project" : "聊聊这个项目"} ↗
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
