import React, { useState } from "react";
export function Demo({ en }: { en: boolean }) {
  const [step, setStep] = useState(0);
  const labels = en
    ? ["Submit", "Claim", "Renew", "Complete"]
    : ["提交", "领取", "续租", "完成"];
  const copy = en
    ? [
        "The API accepts a task and stores its initial state.",
        "The Python worker claims the task under a lease.",
        "A heartbeat extends the lease while execution continues.",
        "The worker persists the outcome and final state.",
      ]
    : [
        "控制台发起任务，API 受理并持久化初始状态。",
        "Python Worker 领取任务，取得有期限的执行租约。",
        "执行中的 Worker 发送心跳并续租，便于区分正常执行和失联。",
        "Worker 将结果写入持久存储，记录终态供控制台查询。",
      ];
  return (
    <details className="demo">
      <summary>
        {en ? "Explore a simulated task" : "查看任务执行演示"} →
      </summary>
      <small>
        {en ? "Simulated example · No quota used" : "模拟样例 · 查看不消耗次数"}
      </small>
      <div>
        {labels.map((s, i) => (
          <button key={s} aria-pressed={i === step} onClick={() => setStep(i)}>
            {s}
          </button>
        ))}
      </div>
      <p>{copy[step]}</p>
    </details>
  );
}
type Row = {
  id: string;
  at: number;
  original: string;
  projects: string;
  category: string;
  coverage: string;
  latest_review?: string;
  state: string;
  version: string;
};
type Stats = {
  total: number;
  topics: Record<string, number>;
  projects: Record<string, number>;
  rows: Row[];
};
export function Admin() {
  const [key, token] = useState(""),
    [data, set] = useState<Stats | null>(null),
    [err, error] = useState(""),
    [project, choose] = useState(""),
    [topic, category] = useState(""),
    [start, from] = useState(""),
    [end, to] = useState(""),
    [gaps, filter] = useState(false),
    [note, review] = useState("");
  const [page, setPage] = useState(0);
  async function load(next = 0) {
    setPage(next);
    const q = new URLSearchParams({ project, topic, page: String(next) });
    if (start) q.set("start", String(Date.parse(start) / 1000));
    if (end) q.set("end", String(Date.parse(end) / 1000 + 86400));
    const r = await fetch("api/author/stats?" + q, {
      headers: { Authorization: "Bearer " + key },
    });
    if (!r.ok) {
      set(null);
      error("未获授权或请求失败");
      return;
    }
    error("");
    set(await r.json());
  }
  async function update(id: string, verdict: string) {
    const r = await fetch("api/author/review", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id, verdict, note }),
    });
    if (!r.ok) {
      error("保存失败");
      return;
    }
    const d = await r.json();
    error("已保存 · " + d.version + " · " + d.history.length + " 条处理记录");
  }
  return (
    <main className="admin">
      <h1>提问统计</h1>
      <label>
        作者令牌{" "}
        <input
          type="password"
          value={key}
          onChange={(e) => token(e.target.value)}
        />
      </label>
      <div>
        <input
          type="date"
          aria-label="开始日期"
          onChange={(e) => from(e.target.value)}
        />
        <input
          type="date"
          aria-label="结束日期"
          onChange={(e) => to(e.target.value)}
        />
        <select onChange={(e) => choose(e.target.value)}>
          <option value="">全部项目</option>
          {["low-code", "quality-ai", "logistics", "insurance"].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <input
          placeholder="问题类别"
          onChange={(e) => category(e.target.value)}
        />
        <button onClick={() => load()}>查询</button>
      </div>
      <p>{err}</p>
      {data && (
        <>
          <h2>受理 {data.total} 次</h2>
          <button disabled={page === 0} onClick={() => load(page - 1)}>
            上一页
          </button>
          <button
            disabled={(page + 1) * 100 >= data.total}
            onClick={() => load(page + 1)}
          >
            下一页
          </button>
          <p>
            项目 ·{" "}
            {Object.entries(data.projects)
              .sort((a, b) => b[1] - a[1])
              .map((v) => v.join(" "))
              .join(" / ")}
          </p>
          <p>
            类别 ·{" "}
            {Object.entries(data.topics)
              .map((v) => v.join(" "))
              .join(" / ")}
          </p>
          <label>
            <input
              type="checkbox"
              checked={gaps}
              onChange={(e) => filter(e.target.checked)}
            />
            仅资料缺口
          </label>
          <input
            placeholder="处理备注"
            value={note}
            onChange={(e) => review(e.target.value)}
          />
          {data.rows
            .filter(
              (r) =>
                !gaps ||
                (["partial", "insufficient"].includes(r.coverage) &&
                  r.state === "done"),
            )
            .map((r) => (
              <article key={r.id}>
                <small>
                  {new Date(r.at * 1000).toLocaleString()} · {r.projects} ·{" "}
                  {r.category} · {r.state}
                </small>
                <b>{r.original || "岗位分析（未保存 JD）"}</b>
                <p>
                  {r.coverage || "未评估"} · {r.version} ·{" "}
                  {r.latest_review || "待复核"}
                </p>
                {r.original && (
                  <>
                    <button onClick={() => update(r.id, "reviewing")}>
                      开始处理
                    </button>
                    <button onClick={() => update(r.id, "resolved")}>
                      复核并记录当前来源
                    </button>
                  </>
                )}
              </article>
            ))}
        </>
      )}
    </main>
  );
}
