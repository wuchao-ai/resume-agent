import React, { useEffect, useState } from "react";
import {
  APP_BADGES,
  APP_CARDS,
  APP_TABS,
  FRONTEND_CARDS,
  FRONTEND_DSL_STEPS,
  FRONTEND_FLAGSHIP,
  FRONTEND_TAGS,
  FULLSTACK_CARDS,
  FULLSTACK_FLAGSHIPS,
  FULLSTACK_PIPES,
  JAVA_PILLARS,
  JAVA_PROJECTS,
  JAVA_SPECS,
  TRACK_CONFIGS,
  type Track,
} from "./tracks";

function ContactBar({
  en,
  dark = false,
}: {
  en: boolean;
  dark?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  function copyWeChat() {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText("wuchao440").catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function jumpToChat() {
    if (typeof document === "undefined") return;
    document.getElementById("resume-chat")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className={dark ? "contact-row contact-row-dark" : "contact-row"}>
      <a className="contact-btn" href="mailto:wcc_chao@163.com">
        {en ? "Contact me" : "联系我"} ↗
      </a>
      <a className="contact-meta" href="mailto:wcc_chao@163.com">
        wcc_chao@163.com
      </a>
      <a className="contact-meta" href="tel:13671353491">
        136 7135 3491
      </a>
      <button
        type="button"
        className={copied ? "contact-meta contact-wechat copied" : "contact-meta contact-wechat"}
        onClick={copyWeChat}
        title={en ? "Copy WeChat ID" : "点击复制微信号"}
      >
        {copied
          ? en
            ? "Copied: wuchao440 ✓"
            : "已复制：wuchao440 ✓"
          : en
            ? "WeChat: wuchao440"
            : "微信：wuchao440"}
      </button>
      <button type="button" className="contact-jump" onClick={jumpToChat}>
        {en ? "Ask AI assistant" : "向 AI 助手提问"} ↓
      </button>
    </div>
  );
}

export function Profile({
  en,
  track,
  onQuestion,
}: {
  en: boolean;
  track: Track;
  onQuestion: (text: string) => void;
}) {
  const lang = Number(en);
  const cfg = TRACK_CONFIGS[track];
  const [pipeIdx, setPipeIdx] = useState(0);
  const [appTab, setAppTab] = useState(0);
  const [dslStep, setDslStep] = useState(0);

  useEffect(() => {
    setPipeIdx(0);
    setAppTab(0);
    setDslStep(0);
  }, [track]);

  if (track === "app") {
    const activeTab = APP_TABS[appTab];
    return (
      <section className="profile-stage" aria-labelledby="profile-name">
        <div className="app-hero">
          <div>
            <div className="badge-row">
              {APP_BADGES.map((b) => (
                <span key={b} className="app-platform-badge">
                  {b}
                </span>
              ))}
            </div>
            <h1 id="profile-name" className="hero-title-light">
              {en ? "Wu Chao · Mobile & Flutter Architect" : "吴超 · 高级 Flutter / App 架构"}
            </h1>
            <p className="hero-lead-sky">{cfg.headline[lang]}</p>
            <p className="hero-desc-slate">{cfg.summary[lang]}</p>
            <ContactBar en={en} dark />
          </div>

          <div className="device-inspector">
            <div className="inspector-head">
              <strong>
                {en ? "Client Architecture Inspector" : "终端架构运行态检视舱（点击切换）"}
              </strong>
              <span>{en ? "100 App Q&As ready" : "100 问知识库已就绪"}</span>
            </div>
            <div className="inspector-tabs" role="tablist">
              {APP_TABS.map((tb, idx) => (
                <button
                  key={tb.label[0]}
                  type="button"
                  role="tab"
                  aria-selected={appTab === idx}
                  className={appTab === idx ? "inspector-tab active" : "inspector-tab"}
                  onClick={() => setAppTab(idx)}
                >
                  {tb.label[lang]}
                </button>
              ))}
            </div>
            <div className="inspector-screen">
              <div className="inspector-screen-title">{activeTab.title[lang]}</div>
              <p>{activeTab.detail[lang]}</p>
              <button
                type="button"
                className="ask-chip"
                onClick={() => onQuestion(activeTab.question[lang])}
              >
                {en ? "Ask assistant about this" : "向助手追问这一机制"} ↗
              </button>
            </div>
          </div>
        </div>

        <div className="app-grid">
          {APP_CARDS.map((card) => (
            <article key={card.badge} className="stage-card app-card">
              <div className="app-card-head">
                <div className="app-icon" aria-hidden="true">
                  {card.badge}
                </div>
                <div>
                  <h3>{card.name[lang]}</h3>
                  <small>{card.meta[lang]}</small>
                </div>
              </div>
              <p>{card.desc[lang]}</p>
              <div className="card-actions">
                <button
                  type="button"
                  className="ask-chip"
                  onClick={() => onQuestion(card.ask.question[lang])}
                >
                  {card.ask.label[lang]} ↗
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (track === "frontend") {
    const curStep = FRONTEND_DSL_STEPS[dslStep];
    return (
      <section className="profile-stage" aria-labelledby="profile-name">
        <div className="fe-hero">
          <div>
            <span className="track-tag">{cfg.role[lang]}</span>
            <h1 id="profile-name" className="hero-title-dark">
              {en ? "Wu Chao" : "吴超"}
            </h1>
            <p className="hero-lead-indigo">{cfg.headline[lang]}</p>
            <div className="badge-row">
              {FRONTEND_TAGS.map((tg) => (
                <span key={tg[0]} className="track-tag">
                  {tg[lang]}
                </span>
              ))}
            </div>
            <ContactBar en={en} />
          </div>

          <div className="dsl-box">
            <div className="dsl-head">
              <strong>
                {en ? "Frontend Architecture Inspector" : "前端工程链路检视器（点击切换阶段）"}
              </strong>
              <div className="dsl-steps">
                {FRONTEND_DSL_STEPS.map((s, idx) => (
                  <button
                    key={s.label[0]}
                    type="button"
                    className={dslStep === idx ? "dsl-step-btn active" : "dsl-step-btn"}
                    onClick={() => setDslStep(idx)}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            </div>
            <div className="dsl-label">{curStep.label[lang]}</div>
            <pre className="dsl-code">{curStep.code}</pre>
            <p className="dsl-note">{curStep.note[lang]}</p>
            <div>
              <button
                type="button"
                className="ask-chip ask-chip-on-dark"
                onClick={() => onQuestion(curStep.question[lang])}
              >
                {en ? "Ask about this pattern" : "追问这一前端细节"} ↗
              </button>
            </div>
          </div>
        </div>

        <div className="fe-asymmetric">
          <article className="stage-card fe-flagship">
            <div className="card-head-row">
              <h3>{FRONTEND_FLAGSHIP.title[lang]}</h3>
              <span className="track-tag">{FRONTEND_FLAGSHIP.period}</span>
            </div>
            <p>{FRONTEND_FLAGSHIP.summary[lang]}</p>
            <div className="chip-group">
              {FRONTEND_FLAGSHIP.asks.map((a) => (
                <button
                  key={a.label[0]}
                  type="button"
                  className="ask-chip"
                  onClick={() => onQuestion(a.question[lang])}
                >
                  {a.label[lang]} ↗
                </button>
              ))}
            </div>
          </article>

          <div className="fe-stack">
            {FRONTEND_CARDS.map((card) => (
              <article key={card.title[0]} className="stage-card stage-card-compact">
                <h4>{card.title[lang]}</h4>
                <small className="card-stack-line">{card.stack}</small>
                <button
                  type="button"
                  className="ask-chip"
                  onClick={() => onQuestion(card.ask.question[lang])}
                >
                  {card.ask.label[lang]} ↗
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (track === "java") {
    return (
      <section className="profile-stage" aria-labelledby="profile-name">
        <div className="java-hero">
          <div className="java-hero-top">
            <div>
              <span className="track-tag track-tag-amber">{cfg.role[lang]}</span>
              <h1 id="profile-name" className="hero-title-light">
                {cfg.headline[lang]}
              </h1>
              <p className="hero-desc-slate">{cfg.summary[lang]}</p>
              <ContactBar en={en} dark />
            </div>
          </div>

          <div className="java-specs">
            {JAVA_SPECS.map((sp) => (
              <div key={sp.kicker[0]} className="java-spec-cell">
                <div className="spec-kicker">{sp.kicker[lang]}</div>
                <div className="spec-val">{sp.value[lang]}</div>
                <div className="spec-sub">{sp.sub[lang]}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="java-pillars">
          {JAVA_PILLARS.map((pl) => (
            <article key={pl.title[0]} className="pillar-card">
              <h3>{pl.title[lang]}</h3>
              <div className="pillar-tags">{pl.tags}</div>
              <p>{pl.desc[lang]}</p>
              <button
                type="button"
                className="ask-chip"
                onClick={() => onQuestion(pl.question[lang])}
              >
                {en ? "Inspect implementation" : "深挖实现"} ↗
              </button>
            </article>
          ))}
        </div>

        <div className="java-projects">
          {JAVA_PROJECTS.map((pr) => (
            <article key={pr.title[0]} className="stage-card">
              <div className="card-head-row">
                <h3>{pr.title[lang]}</h3>
                <span className="track-tag">{pr.badge}</span>
              </div>
              <p>{pr.summary[lang]}</p>
              <button
                type="button"
                className="ask-chip"
                onClick={() => onQuestion(pr.ask.question[lang])}
              >
                {pr.ask.label[lang]} ↗
              </button>
            </article>
          ))}
        </div>
      </section>
    );
  }

  // 默认 fullstack 视角
  const activePipe = FULLSTACK_PIPES[pipeIdx];
  return (
    <section className="profile-stage" aria-labelledby="profile-name">
      <div className="fs-hero">
        <div>
          <span className="track-tag">{cfg.role[lang]}</span>
          <h1 id="profile-name" className="hero-title-dark">
            {en ? "Wu Chao" : "吴超"}
          </h1>
          <p className="hero-lead-dark">{cfg.headline[lang]}</p>
          <p className="hero-desc-muted">{cfg.summary[lang]}</p>
          <ContactBar en={en} />
        </div>

        <div className="stage-card pipe-panel">
          <div className="pipe-panel-head">
            <strong>
              {en
                ? "End-to-End Delivery Blueprint (Click a layer)"
                : "端到端全栈交付链路（点击切面联动提问）"}
            </strong>
            <span>4 Layers</span>
          </div>
          <div className="fs-pipeline">
            {FULLSTACK_PIPES.map((p, idx) => (
              <button
                key={p.step}
                type="button"
                className={pipeIdx === idx ? "pipe-node selected" : "pipe-node"}
                onClick={() => setPipeIdx(idx)}
              >
                <div className="pipe-step">{p.step}</div>
                <div className="pipe-title">{p.title[lang]}</div>
                <div className="pipe-sub">{p.sub}</div>
              </button>
            ))}
          </div>
          <div className="pipe-panel-foot">
            <span>
              {en ? "Selected: " : "选中切面："}
              <strong>{activePipe.title[lang]}</strong>
            </span>
            <button
              type="button"
              className="ask-chip"
              onClick={() => onQuestion(activePipe.question[lang])}
            >
              {en ? "Ask about this layer" : "深问这一层"} ↗
            </button>
          </div>
        </div>
      </div>

      <div className="bento-top">
        {FULLSTACK_FLAGSHIPS.map((fg) => (
          <article
            key={fg.title[0]}
            className="stage-card"
            style={{ borderTop: `3px solid ${fg.accent}` }}
          >
            <div className="card-head-row">
              <h3>{fg.title[lang]}</h3>
              <span className="track-tag">{fg.period}</span>
            </div>
            <p>{fg.summary[lang]}</p>
            <div className="chip-group">
              {fg.asks.map((a) => (
                <button
                  key={a.label[0]}
                  type="button"
                  className="ask-chip"
                  onClick={() => onQuestion(a.question[lang])}
                >
                  {a.label[lang]} ↗
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>

      <div className="bento-bottom">
        {FULLSTACK_CARDS.map((card) => (
          <article key={card.title[0]} className="stage-card stage-card-compact">
            <h4>{card.title[lang]}</h4>
            <p>{card.summary[lang]}</p>
            <button
              type="button"
              className="ask-chip"
              onClick={() => onQuestion(card.ask.question[lang])}
            >
              {card.ask.label[lang]} ↗
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
