import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import Markdown from "react-markdown";
import { answerPlugins } from "./answerMarkdown";
import "./style.css";
import { Profile } from "./Profile";
import { Admin } from "./Extra";
import { TRACK_CONFIGS, apiUrl, parseTrack, promptsForTrack } from "./tracks";

import { interviewPrompts } from "./interviewPrompts";

const batchSize = 4;
type Msg = {
  role: "user" | "assistant";
  content: string;
  sources?: string[];
};
type Balance = { remaining: number; limit: number };

function App() {
  const track = useMemo(() => parseTrack(location.pathname), []);
  const cfg = TRACK_CONFIGS[track];
  const orderedPrompts = useMemo(() => promptsForTrack(track, interviewPrompts), [track]);
  const [en, language] = useState(false),
    [input, edit] = useState(""),
    [msgs, messages] = useState<Msg[]>([]),
    [busy, loading] = useState(false),
    [err, error] = useState("");
  const [balance, setBalance] = useState<Balance | null>(null);
  const [jd, setJD] = useState(false);
  const [promptStart, setPromptStart] = useState(0);
  const prompts = orderedPrompts.slice(promptStart, promptStart + batchSize);
  const flight = useRef(false),
    box = useRef<HTMLTextAreaElement>(null),
    chatSection = useRef<HTMLElement>(null);
  const t = (cn: string, eng: string) => (en ? eng : cn);
  const refresh = () =>
    fetch(apiUrl("session"), { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(setBalance);
  useEffect(() => {
    document.title = cfg.pageTitle[Number(en)];
  }, [cfg, en]);
  useEffect(() => {
    refresh().catch(() => error("服务连接失败 / Connection failed"));
  }, []);
  useLayoutEffect(() => {
    const field = box.current;
    if (!field) return;
    function fitInput() {
      if (!field) return;
      field.style.height = "auto";
      field.style.height = field.scrollHeight + "px";
    }
    fitInput();
    window.addEventListener("resize", fitInput);
    return () => window.removeEventListener("resize", fitInput);
  }, [input, en, jd]);
  function why(reason: string) {
    return (
      (
        {
          quota_exhausted: t(
            "当前访客的提问次数已用完。",
            "You have used all your questions.",
          ),
          monthly_budget: t(
            "本月 GPT 预算已用完。",
            "The monthly GPT budget is exhausted.",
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
      const r = await fetch(apiUrl("chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          text,
          mode: jd ? "jd" : "chat",
          lang: en ? "en" : "zh",
          track,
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
    }
  }
  return (
    <main data-track={track}>
      <div className="wrap">
        <header className="top">
          <b className="brand" aria-hidden="true">W</b>
          <div className="brand-copy">
            <strong>{cfg.brandTitle[Number(en)]}</strong>
            <span>{cfg.brandSub[Number(en)]}</span>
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
          <Profile
            en={en}
            track={track}
            onQuestion={(text) => {
              setJD(false);
              edit(text);
              chatSection.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
              box.current?.focus();
            }}
          />
          <section className="chat" id="resume-chat" ref={chatSection} tabIndex={-1}>
            <header className="chathead">
              <span className="wave" aria-hidden="true">{[12, 23, 32, 20, 10].map(h => <span key={h} style={{height:h}} />)}</span>
              <h2>{t("问问简历助手", "Ask the résumé assistant")}</h2>
              <label className="quota">
                {t("剩余", "Left")} {balance?.remaining ?? "—"}/{balance?.limit ?? "—"}
              </label>
            </header>
            <div className="messages">
              {!msgs.length && <p className="welcome">{cfg.welcome[Number(en)]}</p>}
              {msgs.map((m, i) => (
                <div key={i} className={"row " + m.role}>
                  {m.role === "assistant" && <b className="badge">W</b>}
                  <div className="bubble">
                    {m.role === "assistant" ? (
                      <div className="answer-body">
                        <Markdown
                          remarkPlugins={answerPlugins}
                          skipHtml
                          components={{
                            img: ({ alt }) => alt || null,
                            table: ({ children }) => (
                              <div className="answer-table"><table>{children}</table></div>
                            ),
                          }}
                        >
                          {m.content}
                        </Markdown>
                      </div>
                    ) : m.content}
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
                  {cfg.follow[Number(en)].map((q) => (
                    <button key={q} onClick={() => ask(q)}>
                      {q}
                      <em aria-hidden="true">↗</em>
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
              <div className="question-limit">
                <span>{t(`当前访客累计可提问 ${balance?.limit ?? "—"} 次`, `This visitor can ask ${balance?.limit ?? "—"} questions in total`)}</span>
                <strong aria-live="polite">
                  {t(`剩余 ${balance?.remaining ?? "—"} 次`, `${balance?.remaining ?? "—"} remaining`)}
                </strong>
              </div>
              <div className="field">
                <textarea
                  ref={box}
                  rows={4}
                  aria-label={t("输入问题", "Your question")}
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
                      : cfg.placeholder[Number(en)]
                  }
                />
                <div className="field-actions">
                  <button className="link" aria-pressed={jd} onClick={() => { setJD(!jd); box.current?.focus(); }}>
                    {jd ? t("退出岗位对照", "Exit role match") : t("岗位要求对照", "Match a job")}
                  </button>
                  <button className="send"
                  aria-label={t("发送", "Send")}
                  disabled={!input.trim() || busy || !balance}
                  onClick={() => ask(input)}
                >
                  {t("发送", "Send")} ↑
                  </button>
                </div>
              </div>
              <small>
                <span>
                {t(
                  "Enter 发送 · Shift + Enter 换行",
                  "Enter to send · Shift + Enter for a new line",
                )}</span>
              </small>
            </div>
            {!jd && !busy && (
              <section className="prompt-bank" aria-labelledby="prompt-heading">
                <header>
                  <h3 id="prompt-heading">{t("推荐问题", "Suggested questions")}</h3>
                  <button type="button" className="prompt-refresh"
                    onClick={() => setPromptStart(start => start + batchSize < orderedPrompts.length ? start + batchSize : 0)}>
                    <svg key={promptStart} aria-hidden="true" viewBox="0 0 24 24" width="16" height="16"
                      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 7v5h-5M4 17v-5h5" />
                      <path d="M5.2 8.1A7.5 7.5 0 0 1 18 6.8l2 2.5M4 14.7l2 2.5a7.5 7.5 0 0 0 12.8-1.3" />
                    </svg>
                    {t("换一组", "Next group")}
                  </button>
                </header>
                <div className="options" aria-live="polite" aria-atomic="true">
                  {prompts.map(pair => (
                    <button key={pair[0]} onClick={() => ask(pair[Number(en)])} disabled={!balance}>
                      {pair[Number(en)]}
                      <em aria-hidden="true">↗</em>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </section>
        </div>
        <footer>
          {t(
            "AI 助手依据已公开的简历与项目资料生成回答，关键经历和数据请与本人核实。问题将发送给模型服务商；已受理的问题原文将长期保存，供作者分析。",
            "Answers are generated from public résumé and project notes. Confirm key facts with the author. Accepted questions are sent to the model provider and retained long-term for author analytics.",
          )}
          {track !== "fullstack" && (
            <a className="footer-link" href="/resume/">
              {t("查看完整全栈简历 ↗", "View full-stack résumé ↗")}
            </a>
          )}
        </footer>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  location.hash === "#author" ? <Admin /> : <App />,
);
