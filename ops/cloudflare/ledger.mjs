// 账本金额单位为十亿分之一美元。与腾讯云原账本使用相同的单位和预留上限。
const maxInput = 1050000;
const maxOutput = 1200;
export const holdAmount = maxInput * 200 + maxOutput * 750;

export function settledAmount(usage, knownFree) {
  if (knownFree) return 0;
  const input = usage?.prompt_tokens;
  const output = usage?.completion_tokens;
  if (
    !Number.isInteger(input) ||
    input < 0 ||
    input > maxInput ||
    !Number.isInteger(output) ||
    output < 0 ||
    output > maxOutput
  )
    return holdAmount;
  return (
    input * (input <= 272000 ? 100 : 200) +
    output * (input <= 272000 ? 500 : 750)
  );
}

export async function balance(db, sid) {
  const row = await db
    .prepare("SELECT question_limit,used FROM visitor WHERE id=?")
    .bind(sid)
    .first();
  const limit = row?.question_limit ?? 100;
  return { limit, remaining: Math.max(0, limit - (row?.used ?? 0)) };
}

export async function reserve(db, sid, ask, evidence) {
  const sourceIds = evidence.cards.map((card) => card.id).join(",");
  const sql = `INSERT INTO question(id,visitor,at,month,original,lang,projects,category,sources,
      candidate_sources,track,state,charged,amount,coverage,version)
    VALUES(?,?,unixepoch(),strftime('%Y-%m','now'),?,?,?,?,?,?,?,'pending',1,?,?,?)`;
  await db.batch([
    db
      .prepare("INSERT INTO visitor(id) VALUES(?) ON CONFLICT DO NOTHING")
      .bind(sid),
    db
      .prepare(sql)
      .bind(
        ask.id,
        sid,
        ask.mode === "jd" ? "" : ask.text,
        ask.lang,
        evidence.projects.join(","),
        evidence.category,
        sourceIds,
        sourceIds,
        ask.track ?? "fullstack",
        holdAmount,
        evidence.coverage,
        evidence.version,
      ),
  ]);
}

export async function settle(db, rid, result) {
  await db
    .prepare(
      `UPDATE question SET state=?, charged=?, amount=?, sources=?, projects=?,
    first_ms=?,total_ms=?,input_tokens=?,output_tokens=?,failure=? WHERE id=? AND state='pending'`,
    )
    .bind(
      result.state,
      Number(result.visible || result.state === "unknown"),
      settledAmount(result.usage, result.knownFree),
      result.sources.join(","),
      result.projects.join(","),
      result.firstMs,
      result.totalMs,
      result.usage?.prompt_tokens ?? null,
      result.usage?.completion_tokens ?? null,
      result.failure ?? null,
      rid,
    )
    .run();
}
