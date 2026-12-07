import data from "./knowledge.json" with { type: "json" };

import embeddings from "./vectors.json" with { type: "json" };
function unpack(raw) {
  const bin = atob(raw);
  const bytes = new Int8Array(bin.length);
  let square = 0;
  for (let i = 0; i < bin.length; i++) {
    const v = (bin.charCodeAt(i) << 24) >> 24;
    bytes[i] = v;
    square += v * v;
  }
  return { bytes, norm: Math.sqrt(square) };
}
const documents = embeddings.map(([id, raw]) => ({ id, ...unpack(raw) }));
function denseScores(query) {
  const scores = {};
  if (!query) return scores;
  const queryNorm = Math.sqrt(query.reduce((s, x) => s + x * x, 0));
  for (const { id, bytes, norm } of documents) {
    let dot = 0;
    for (let i = 0; i < bytes.length; i++) dot += bytes[i] * query[i];
    scores[id] = Math.max(scores[id] ?? 0, dot / (norm * queryNorm));
  }
  return scores;
}
export async function search(ask, previous, ai) {
  if (ask.mode === "jd" || reviewed.has(normalize(ask.text)) || !ai)
    return retrieve(ask, previous);
  try {
    const result = await ai.run("@cf/baai/bge-m3", { text: [ask.text] });
    return retrieve(ask, previous, result.data[0]);
  } catch {
    // 嵌入服务限流时仍可按项目、题面和公开卡片词项检索。
    return retrieve(ask, previous);
  }
}

const normalize = (text) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
const reviewed = new Map(
  data.entries.flatMap((e) => [
    [normalize(e.zh), e],
    [normalize(e.en), e],
  ]),
);
const byId = new Map(data.cards.map((c) => [c.id, c]));
const stop = new Set(
  "what how the to of is are he his and in for on a did does".split(" "),
);
function terms(text) {
  const result = new Set();
  for (const [word] of text
    .toLowerCase()
    .matchAll(/[\p{Script=Han}]+|[a-z0-9]+/gu)) {
    if (stop.has(word)) continue;
    if (/^[a-z0-9]/.test(word)) result.add(word);
    else
      for (let i = 1; i < word.length; i++)
        result.add(word.slice(i - 1, i + 1));
  }
  return result;
}
const weights = new Map();
const vectors = new Map();
for (const c of data.cards) {
  const examples = data.entries.filter(
    (e) => e.sources.length <= 2 && e.sources.includes(c.id),
  );
  const vec = terms(
    [c.title, c.body, ...examples.map((e) => e.zh + " " + e.en)].join(" "),
  );
  vectors.set(c.id, vec);
  for (const t of vec) weights.set(t, (weights.get(t) ?? 0) + 1);
}
export function retrieve(ask, previous = [], query = null) {
  const entry = reviewed.get(normalize(ask.text));
  const text = ask.text.toLowerCase();
  let cards;
  if (ask.mode === "jd") cards = data.cards;
  else if (entry) cards = entry.sources.map((s) => byId.get(s));
  else {
    let named = Object.entries(data.PROJECTS)
      .filter(([, aliases]) => aliases.some((a) => text.includes(a)))
      .map(([p]) => p);
    if (!named.length && ask.history?.length) named = previous;
    const words = terms(text);
    const semantic = denseScores(query);
    const ranks = data.cards
      .map((c) => {
        let score = 0;
        for (const w of words)
          if (vectors.get(c.id).has(w))
            score += Math.log((data.cards.length + 1) / (weights.get(w) + 0.5));
        for (const alias of data.TOPICS[c.id] ?? [])
          if (text.includes(alias)) score += 4;
        return {
          c,
          sparse: score,
          score: query ? (semantic[c.id] ?? 0) * 100 : score,
        };
      })
      .sort((a, b) => b.score - a.score);
    if (query) {
      const sparse = [...ranks].sort((a, b) => b.sparse - a.sparse);
      for (const [i, r] of ranks.entries()) {
        const lexical = sparse.indexOf(r);
        r.relevance = r.score;
        r.score =
          (i === 0 ? 0.4 : 0) +
          2 / (4 + i) +
          (r.sparse > 2 ? 1 / (4 + lexical) : 0);
        if (
          (data.TOPICS[r.c.id] ?? []).some(
            (t) => text.includes(t) && r.c.title.toLowerCase().includes(t),
          )
        )
          r.score += 0.22;
      }
      ranks.sort((a, b) => b.score - a.score);
    }
    const trackBias = new Set((data.TRACK_PROJECTS ?? {})[ask.track] ?? []);
    const bias = (r) => (trackBias.has(r.c.project) ? 0.35 : 0);
    const broad = /哪些项目|核心项目|代表项目|做过什么|擅长|full-stack|across projects|core projects/i.test(text);
    if (named.length) {
      cards = named.flatMap((p) =>
        ranks
          .filter((r) => r.c.project === p)
          .slice(0, named.length > 1 ? 2 : 4)
          .map((r) => r.c),
      );
    } else if (broad && trackBias.size) {
      cards = ranks
        .filter((r) => trackBias.has(r.c.project))
        .slice(0, 4)
        .map((r) => r.c);
    } else {
      cards = ranks
        .filter((r) => (query ? r.relevance > 42 : r.score > 2))
        .sort((a, b) => b.score + bias(b) - (a.score + bias(a)))
        .slice(0, 4)
        .map((r) => r.c);
    }
  }
  return {
    cards,
    entry: ask.mode === "jd" ? null : entry,
    projects: [...new Set(cards.map((c) => c.project))],
    coverage:
      ask.mode === "jd"
        ? "not_applicable"
        : cards.length
          ? "matched"
          : "insufficient",
    version: data.version,
    category:
      ask.mode === "jd"
        ? "岗位分析"
        : /负责|分工|role/.test(text)
          ? "个人贡献"
          : /多少|效果|成功率/.test(text)
            ? "项目成果"
            : /设计|技术|为什么|how|why/.test(text)
              ? "技术决策"
              : "项目介绍",
  };
}
