import { search } from "./search.mjs";

export async function author(request, env, path) {
  if (
    !env.RESUME_ADMIN ||
    request.headers.get("authorization") !== "Bearer " + env.RESUME_ADMIN
  )
    return Response.json({ error: "forbidden" }, { status: 403 });
  const db = env.DB;
  if (path === "/api/author/review" && request.method === "POST") {
    const { id, verdict, note = "" } = await request.json();
    if (
      !["reviewing", "resolved", "partial", "insufficient"].includes(verdict) ||
      typeof note !== "string" ||
      note.length > 700
    )
      return Response.json({ error: "invalid_review" }, { status: 422 });
    const row = await db
      .prepare("SELECT original,projects FROM question WHERE id=?")
      .bind(id)
      .first();
    if (!row?.original)
      return Response.json({ error: "not_found" }, { status: 404 });
    const e = await search(
      { text: row.original, mode: "chat", history: [{}] },
      row.projects?.split(",") ?? [],
      env.AI,
    );
    const sources = e.cards.map((c) => c.id).join(",");
    const [, history] = await db.batch([
      db
        .prepare(
          "INSERT INTO review(question_id,at,version,sources,verdict,note) VALUES(?,unixepoch(),?,?,?,?)",
        )
        .bind(id, e.version, sources, verdict, note),
      db
        .prepare(
          "SELECT at,version,sources,verdict,note FROM review WHERE question_id=? ORDER BY id",
        )
        .bind(id),
    ]);
    return Response.json({
      version: e.version,
      sources,
      history: history.results,
    });
  }
  if (path !== "/api/author/stats" || request.method !== "GET")
    return new Response(null, { status: 404 });
  const params = new URL(request.url).searchParams;
  const values = [
    Number(params.get("start") || 0),
    Number(params.get("end") || 4102444800),
  ];
  let filters =
    " FROM question q JOIN visitor v ON q.visitor=v.id WHERE v.is_evaluation=0 AND q.at>=? AND q.at<?";
  if (params.get("project")) {
    filters += " AND instr(','||projects||',', ','||?||',')>0";
    values.push(params.get("project"));
  }
  if (params.get("track")) {
    filters += " AND COALESCE(track,'fullstack')=?";
    values.push(params.get("track"));
  }
  if (params.get("topic")) {
    filters += " AND category=?";
    values.push(params.get("topic"));
  }
  const [groups, page] = await db.batch([
    db
      .prepare(
        "SELECT category,state,projects,COALESCE(track,'fullstack') track,count(*) n" +
          filters +
          " GROUP BY category,state,projects,COALESCE(track,'fullstack')",
      )
      .bind(...values),
    db
      .prepare(
        `SELECT q.id,q.at,q.original,q.projects,q.category,COALESCE(q.track,'fullstack') track,q.state,q.coverage,q.version,q.sources,
      (SELECT verdict FROM review WHERE question_id=q.id ORDER BY id DESC LIMIT 1) latest_review` +
          filters +
          " ORDER BY q.at DESC,q.id LIMIT 100 OFFSET ?",
      )
      .bind(...values, Math.max(0, Number(params.get("page")) || 0) * 100),
  ]);
  const topics = {},
    states = {},
    projects = {},
    tracks = {};
  let total = 0;
  for (const g of groups.results) {
    total += g.n;
    topics[g.category] = (topics[g.category] ?? 0) + g.n;
    states[g.state] = (states[g.state] ?? 0) + g.n;
    tracks[g.track] = (tracks[g.track] ?? 0) + g.n;
    for (const p of (g.projects ?? "").split(",").filter(Boolean))
      projects[p] = (projects[p] ?? 0) + g.n;
  }
  return Response.json(
    { total, topics, states, projects, tracks, rows: page.results },
    { headers: { "cache-control": "no-store" } },
  );
}
