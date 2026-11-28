const skills = [
  { label: ["前端开发", "Frontend"], value: ["TypeScript、React、Vue 3", "TypeScript, React, Vue 3"] },
  { label: ["后端开发", "Backend"], value: ["Node.js（NestJS）、Java（Spring Boot）、Python、Go", "Node.js (NestJS), Java (Spring Boot), Python, Go"] },
  { label: ["数据存储", "Data storage"], value: ["PostgreSQL、MySQL、Redis", "PostgreSQL, MySQL, Redis"] },
  { label: ["AI 应用开发", "AI applications"], value: ["模型 API 接入、工具调用、SSE 流式响应", "Model API integration, tool calling, SSE streaming"] },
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

export function Profile({ en }: { en: boolean }) {
  const lang = Number(en);
  return (
    <section className="profile" aria-labelledby="profile-name">
      <div className="profile-intro">
        <p className="profile-tenure">{en ? "14 years in software engineering" : "14 年软件研发经验"}</p>
        <h1 id="profile-name">{en ? "Wu Chao" : "吴超"}</h1>
        <p className="profile-role">{en ? "Full-stack Engineer" : "全栈开发工程师"}</p>
        <dl className="profile-summary">
          {skills.map(({ label, value }) => (
            <div key={label[0]}>
              <dt>{label[lang]}</dt>
              <dd>{value[lang]}</dd>
            </div>
          ))}
        </dl>
        <div className="profile-actions">
          <a className="profile-ask" href="#resume-chat">{en ? "Ask about my work" : "聊聊我的项目"} ↑</a>
          <details className="contact">
            <summary>{en ? "Contact" : "联系方式"}</summary>
            <div><a href="mailto:wcc_chao@163.com">wcc_chao@163.com</a><a href="tel:13671353491">136 7135 3491</a></div>
          </details>
        </div>
      </div>
      <div className="project-index">
        <h2>{en ? "Selected projects" : "代表项目"}</h2>
        {projects.map(project => (
          <article key={project.source} data-source={project.source}>
            <header><h3>{project.name[lang]}</h3>{project.period && <small>{project.period}</small>}</header>
            <p>{project.detail[lang]}</p>
            <span>{project.stack}</span>
          </article>
        ))}
      </div>
    </section>
  );
}
