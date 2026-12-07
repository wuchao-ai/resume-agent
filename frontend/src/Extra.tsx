import React, { useState } from "react";
import { TRACKS, apiUrl } from "./tracks";

type Row = {
  id: string;
  at: number;
  original: string;
  projects: string;
  category: string;
  track?: string;
  coverage: string;
  latest_review?: string;
  state: string;
  version: string;
};
type Stats = {
  total: number;
  topics: Record<string, number>;
  projects: Record<string, number>;
  tracks?: Record<string, number>;
  rows: Row[];
};
export function Admin() {
  const [key, token] = useState(""),
    [data, set] = useState<Stats | null>(null),
    [err, error] = useState(""),
    [project, choose] = useState(""),
    [track, chooseTrack] = useState(""),
    [topic, category] = useState(""),
    [start, from] = useState(""),
    [end, to] = useState(""),
    [gaps, filter] = useState(false),
    [note, review] = useState("");
  const [page, setPage] = useState(0);
  async function load(next = 0) {
    setPage(next);
    const q = new URLSearchParams({ project, track, topic, page: String(next) });
    if (start) q.set("start", String(Date.parse(start) / 1000));
    if (end) q.set("end", String(Date.parse(end) / 1000 + 86400));
    const r = await fetch(apiUrl("author/stats?" + q), {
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
    const r = await fetch(apiUrl("author/review"), {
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
        <select onChange={(e) => chooseTrack(e.target.value)}>
          <option value="">全部视角</option>
          {TRACKS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select onChange={(e) => choose(e.target.value)}>
          <option value="">全部项目</option>
          {["low-code", "quality-ai", "logistics", "insurance", "bqms", "mobile-app", "yansu", "go-engineering"].map((p) => (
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
          {data.tracks && (
            <p>
              视角 ·{" "}
              {Object.entries(data.tracks)
                .sort((a, b) => b[1] - a[1])
                .map((v) => v.join(" "))
                .join(" / ")}
            </p>
          )}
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
                  {new Date(r.at * 1000).toLocaleString()} · {r.track || "fullstack"} · {r.projects} ·{" "}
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
