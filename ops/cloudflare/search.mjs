import data from "./knowledge.json" with { type: "json" };

const normalize = text => text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const reviewed = new Map(data.entries.flatMap(e => [[normalize(e.zh),e],[normalize(e.en),e]]));
const byId = new Map(data.cards.map(c => [c.id,c]));
const stop = new Set("what how the to of is are he his and in for on a did does".split(" "));
function terms(text) {
  const result = new Set();
  for (const [word] of text.toLowerCase().matchAll(/[\p{Script=Han}]+|[a-z0-9]+/gu)) {
    if (stop.has(word)) continue;
    if (/^[a-z0-9]/.test(word)) result.add(word);
    else for (let i=1; i<word.length; i++) result.add(word.slice(i-1,i+1));
  }
  return result;
}
const weights = new Map();
const vectors = new Map();
for (const c of data.cards) {
  const examples = data.entries.filter(e => e.sources.length <= 2 && e.sources.includes(c.id));
  const vec = terms([c.title,c.body,...examples.map(e=>e.zh+" "+e.en)].join(" "));
  vectors.set(c.id,vec);
  for (const t of vec) weights.set(t,(weights.get(t) ?? 0)+1);
}
export function retrieve(ask, previous=[]) {
  const entry = reviewed.get(normalize(ask.text));
  const text = ask.text.toLowerCase();
  let cards;
  if (ask.mode === "jd") cards = data.cards;
  else if (entry) cards = entry.sources.map(s=>byId.get(s));
  else {
    let named = Object.entries(data.PROJECTS).filter(([,aliases])=>aliases.some(a=>text.includes(a))).map(([p])=>p);
    if (!named.length && ask.history?.length) named = previous;
    const words = terms(text);
    const ranks = data.cards.map(c => {
      let score=0;
      for (const w of words) if (vectors.get(c.id).has(w))
        score += Math.log((data.cards.length+1)/(weights.get(w)+0.5));
      for (const alias of data.TOPICS[c.id] ?? []) if (text.includes(alias)) score+=4;
      return {c,score};
    }).sort((a,b)=>b.score-a.score);
    cards = named.length ? named.flatMap(p=>ranks.filter(r=>r.c.project===p).slice(0,named.length>1?2:4).map(r=>r.c))
      : ranks.filter(r=>r.score>2).slice(0,4).map(r=>r.c);
  }
  return {cards,entry:ask.mode==="jd"?null:entry,projects:[...new Set(cards.map(c=>c.project))],
    coverage:ask.mode==="jd"?"not_applicable":cards.length?"matched":"insufficient",version:data.version,
    category:ask.mode==="jd"?"岗位分析":/负责|分工|role/.test(text)?"个人贡献":/多少|效果|成功率/.test(text)?"项目成果":/设计|技术|为什么|how|why/.test(text)?"技术决策":"项目介绍"};
}
