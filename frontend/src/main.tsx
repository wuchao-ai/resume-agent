import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import { Demo, Admin } from "./Extra";

const questions = [
  [
    "介绍一下核心工作经历和代表项目？",
    "质量 AI 平台的任务是怎么执行的？",
    "最擅长的技术栈是什么？",
    "低代码平台如何校验模型生成的配置？",
  ],
  [
    "What are his main projects?",
    "How does the quality AI worker execute tasks?",
    "What are his core technical skills?",
    "How does the low-code platform validate generated pages?",
  ],
];
const follow = [
  ["这里面他本人负责哪部分？", "能再讲讲技术取舍吗？", "有哪些可核实的成果？"],
  [
    "What was his own contribution?",
    "What were the technical trade-offs?",
    "Which outcomes are documented?",
  ],
];
type Msg = {
  role: "user" | "assistant";
  content: string;
  sources?: string[];
  projects?: string[];
};
type Balance = { remaining: number; verified: boolean; trial: number };
const url = (path: string) => new URL("api/" + path, document.baseURI).href;
function App() {
  const [en, language] = useState(false),
    [input, edit] = useState(""),
    [msgs, messages] = useState<Msg[]>([]),
    [busy, loading] = useState(false),
    [err, error] = useState("");
  const [balance, setBalance] = useState<Balance | null>(null),
    [verify, verification] = useState(false),
    [email, setEmail] = useState(""),
    [code, setCode] = useState(""),
    [sent, codeSent] = useState(false);
  const [jd, setJD] = useState(false);
  const [pending, savePending] = useState(""),
    [mailBusy, mailLoading] = useState(false);
  const list = useRef<HTMLDivElement>(null),
    flight = useRef(false),
    box = useRef<HTMLTextAreaElement>(null);
  const t = (cn: string, eng: string) => (en ? eng : cn);
  const refresh = () =>
    fetch(url("session"), { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(setBalance);
  useEffect(() => {
    refresh().catch(() => error("服务连接失败 / Connection failed"));
  }, []);
  useEffect(() => {
    if (list.current && msgs.length)
      list.current.scrollTop = list.current.scrollHeight;
  }, [msgs]);
  function why(reason: string) {
    return (
      (
        {
          verify_email: t(
            "前 5 次体验已用完，验证邮箱后继续。",
            "Verify your email to continue after five questions.",
          ),
          quota_exhausted: t(
            "20 次提问已用完。",
            "All 20 questions have been used.",
          ),
          monthly_budget: t(
            "本月 GPT 预算已用完。",
            "The monthly GPT budget is exhausted.",
          ),
          mail_unavailable: t(
            "验证码邮件服务尚未配置。",
            "Email delivery is not configured yet.",
          ),
          invalid_code: t("验证码错误或已过期。", "Invalid or expired code."),
          mail_rate_limit: t(
            "发送过于频繁，请稍后再试。",
            "Please wait before requesting another code.",
          ),
          model_unavailable: t(
            "模型服务暂不可用，请稍后再试。",
            "The model is currently unavailable.",
          ),
          truncated: t(
            "回答已中断，已收到的内容保留。",
            "The response was interrupted.",
          ),
          already_accepted: t(
            "该请求已受理，请查看最新余额。",
            "This request was already accepted.",
          ),
        } as Record<string, string>
      )[reason] ||
      t(
        "请求未完成，请稍后重试。",
        "Request incomplete. Please try again later.",
      )
    );
  }
  async function ask(text: string, id = crypto.randomUUID()) {
    text = text.trim();
    if (!text || flight.current) return;
    flight.current = true;
    loading(true);
    error("");
    edit("");
    const original = msgs;
    const next: Msg[] = [
      ...msgs,
      {
        role: "user",
        content: jd ? t("岗位要求对照", "Job requirement match") : text,
      },
    ];
    messages(next);
    try {
      const r = await fetch(url("chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          text,
          mode: jd ? "jd" : "chat",
          lang: en ? "en" : "zh",
          history: original.slice(-6).map(({ role, content }) => ({
            role,
            content: content.slice(-4000),
          })),
        }),
      });
      if (!r.ok) {
        const e = await r.json();
        messages(original);
        edit(text);
        if (e.error === "verify_email") {
          savePending(id);
          verification(true);
        }
        throw Error(e.error);
      }
      const reader = r.body!.getReader(),
        decoder = new TextDecoder();
      let rest = "",
        reply = "",
        ended = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        rest += decoder.decode(value, { stream: true });
        let split;
        while ((split = rest.indexOf("\n\n")) >= 0) {
          const block = rest.slice(0, split);
          rest = rest.slice(split + 2);
          if (!block.startsWith("data:")) continue;
          const e = JSON.parse(block.slice(5));
          if (e.type === "delta") {
            reply += e.text;
            messages([...next, { role: "assistant", content: reply }]);
          } else {
            ended = true;
            setBalance(e);
            if (reply)
              messages([
                ...next,
                {
                  role: "assistant",
                  content: reply,
                  sources: e.sources,
                  projects: e.projects,
                },
              ]);
            if (e.type === "done" && jd) setJD(false);
            if (e.type !== "done")
              error(
                why(e.type === "truncated" ? "truncated" : "model_unavailable"),
              );
          }
        }
      }
      if (!ended) error(why("truncated"));
    } catch (e) {
      error(why(e instanceof Error ? e.message : ""));
    } finally {
      flight.current = false;
      loading(false);
      refresh().catch(() => {});
      box.current?.focus();
    }
  }
  async function mail(action: "send" | "confirm") {
    mailLoading(true);
    error("");
    try {
      const r = await fetch(url("verify/" + action), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      if (action === "send") codeSent(true);
      else {
        setBalance(data);
        verification(false);
        if (pending && input) {
          const id = pending;
          savePending("");
          await ask(input, id as ReturnType<typeof crypto.randomUUID>);
        }
      }
    } catch (e) {
      error(why(e instanceof Error ? e.message : ""));
    } finally {
      mailLoading(false);
    }
  }
  const start = t(
    "你好，我是吴超的 AI 简历助手。我可以根据公开的项目资料，介绍他的经历和技术选择。",
    "Hi, I’m Wu Chao’s résumé assistant. I can walk you through his experience and engineering decisions using his public project notes.",
  );
  return (
    <main>
      <div className="wrap">
        <header className="top">
          <b className="brand">吴</b>
          <div>
            <strong>
              {t("吴超 · 交互式简历", "Wu Chao · Interactive résumé")}
            </strong>
            <small>
              {t(
                "AI 简历助手，回答基于个人知识库",
                "AI assistant grounded in project notes",
              )}
            </small>
          </div>
          <div className="tools">
            <label>
              <i />
              {t("知识库在线", "Knowledge online")}
            </label>
            <button
              aria-label={t("切换到英文", "Switch to Chinese")}
              onClick={() => {
                language(!en);
                document.documentElement.lang = en ? "zh-CN" : "en";
              }}
            >
              {en ? "中文" : "EN"}
            </button>
          </div>
        </header>
        <div className="layout">
          <aside>
            <div className="intro">
              <div className="spread">
                <b className="avatar">吴</b>
                <label>
                  <i />
                  {t("寻找前端 + AI 应用机会", "Open to frontend + AI roles")}
                </label>
              </div>
              <h1>{t("吴超", "Wu Chao")}</h1>
              <strong className="role">
                {t(
                  "前端工程师 · AI 应用开发",
                  "Frontend Engineer · AI Applications",
                )}
              </strong>
              <small>
                ⌖　
                {t(
                  "全栈工程与智能应用",
                  "Full-stack & intelligent applications",
                )}
              </small>
            </div>
            <div className="bio">
              <p>
                {t(
                  "14 年研发经验，专注前端工程化、低代码与 AI 应用落地。参与过物流数字化与保险 SaaS 建设，负责质量 AI 平台的架构、Python 任务执行、GPT 接入及预算控制。",
                  "14 years in software engineering, spanning frontend systems, low-code applications, logistics and insurance SaaS. Responsible for the quality AI platform architecture, Python workers, GPT integration and spend controls.",
                )}
              </p>
              <div className="metrics">
                {[
                  [t("14 年", "14 yrs"), t("研发经验", "Engineering")],
                  ["200+", t("物流列表页", "Logistics pages")],
                  ["200+", t("保险校验场景", "Validation cases")],
                ].map(([v, k]) => (
                  <div key={k}>
                    <b>{v}</b>
                    <small>{k}</small>
                  </div>
                ))}
              </div>
              <div className="tags">
                {[
                  "React / TypeScript",
                  "Python / FastAPI",
                  "LLM / Agent",
                  "JSON Schema",
                  "Node.js",
                  t("低代码平台", "Low-code platforms"),
                  t("质量 AI 平台", "Quality AI platform"),
                ].map((x) => (
                  <span key={x}>{x}</span>
                ))}
              </div>
              <a href="mailto:wcc_chao@163.com">✉　wcc_chao@163.com</a>
              <a href="tel:13671353491">☎　136 7135 3491</a>
              <p className="tip">
                ✦　
                {t(
                  "可以从右侧的项目问题开始，继续追问技术细节。",
                  "Start with a project question and follow up on the details.",
                )}
              </p>
            </div>
          </aside>
          <section className="chat">
            <header className="chathead">
              <b className="avatar mini">
                W<i />
              </b>
              <div>
                <strong>{t("吴超的简历助手", "Résumé assistant")}</strong>
                <small>
                  {t(
                    "在线 · 只依据公开资料回答",
                    "Online · Grounded in project notes",
                  )}
                </small>
              </div>
              <label className="quota">
                {t("剩余", "Left")} {balance?.remaining ?? "—"}/20
              </label>
            </header>
            <div className="scroll" ref={list}>
              <div className="row">
                <b className="badge">W</b>
                <div className="bubble">
                  {start}
                  <br />
                  <br />
                  {t(
                    "想从哪里开始？工作经历、代表项目、技术栈，还是岗位匹配度？",
                    "Where would you like to start — experience, projects, skills or role fit?",
                  )}
                </div>
              </div>
              {!msgs.length && (
                <div className="options">
                  {questions[Number(en)].map((q) => (
                    <button
                      key={q}
                      onClick={() => ask(q)}
                      disabled={!balance || busy}
                    >
                      {q}
                      <em>→</em>
                    </button>
                  ))}
                </div>
              )}
              {msgs.map((m, i) => (
                <div key={i} className={"row " + m.role}>
                  {m.role === "assistant" && <b className="badge">W</b>}
                  <div className="bubble">
                    {m.content
                      .split(/(\*\*[^*]+\*\*)/g)
                      .map((part, i) =>
                        part.startsWith("**") && part.endsWith("**") ? (
                          <strong key={i}>{part.slice(2, -2)}</strong>
                        ) : (
                          part
                        ),
                      )}
                    {m.projects?.includes("quality-ai") && <Demo en={en} />}{" "}
                    {m.sources?.length ? (
                      <small>
                        {t("资料", "Sources")} · {m.sources.join(" / ")}
                      </small>
                    ) : null}
                  </div>
                </div>
              ))}
              {busy && (
                <small className="wait">{t("正在回答…", "Answering…")}</small>
              )}
              {msgs.at(-1)?.role === "assistant" && !busy && (
                <div className="options">
                  {follow[Number(en)].map((q) => (
                    <button key={q} onClick={() => ask(q)}>
                      {q}
                      <em>→</em>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="composer">
              {err && (
                <div role="status" className="notice">
                  {err}
                </div>
              )}
              {verify && (
                <div className="verify">
                  <input
                    aria-label="Email"
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <button disabled={mailBusy} onClick={() => mail("send")}>
                    {t("发送验证码", "Send code")}
                  </button>
                  {sent && (
                    <>
                      <input
                        placeholder="Code"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                      />
                      <button
                        disabled={mailBusy}
                        onClick={() => mail("confirm")}
                      >
                        {t("验证", "Verify")}
                      </button>
                    </>
                  )}
                  <button onClick={() => verification(false)}>×</button>
                </div>
              )}
              <div className="field">
                <textarea
                  ref={box}
                  rows={1}
                  maxLength={3000}
                  value={input}
                  onChange={(e) => edit(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing &&
                      e.keyCode !== 229
                    ) {
                      e.preventDefault();
                      ask(input);
                    }
                  }}
                  placeholder={
                    jd
                      ? t(
                          "粘贴职位描述，与项目经历逐项对照",
                          "Paste a job description",
                        )
                      : t(
                          "向 AI 助手提问，比如：他的核心竞争力是什么？",
                          "Ask about a project or technical decision…",
                        )
                  }
                />
                <button
                  aria-label={t("发送", "Send")}
                  disabled={!input.trim() || busy || !balance}
                  onClick={() => ask(input)}
                >
                  ➤
                </button>
              </div>
              <small>
                <button className="link" onClick={() => setJD(!jd)}>
                  {jd
                    ? t("退出岗位对照", "Exit role match")
                    : t("岗位要求对照", "Match a job")}
                </button>{" "}
                ·{" "}
                {t(
                  "Enter 发送 · Shift + Enter 换行 · 前 5 次免验证",
                  "Enter to send · Shift + Enter for a new line · 5 questions before verification",
                )}{" "}
                {!balance?.verified && (
                  <button className="link" onClick={() => verification(true)}>
                    {t("验证邮箱", "Verify email")}
                  </button>
                )}
              </small>
            </div>
          </section>
        </div>
        <footer>
          {t(
            "AI 助手依据已公开的简历与项目资料生成回答，关键经历和数据请与本人核实。问题将发送给模型服务商；已受理的问题原文将长期保存，供作者分析。",
            "Answers are generated from public résumé and project notes. Confirm key facts with the author. Accepted questions are sent to the model provider and retained long-term for author analytics.",
          )}
        </footer>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  location.hash === "#author" ? <Admin /> : <App />,
);
