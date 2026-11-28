import assert from "node:assert/strict";
import { chat } from "../ops/cloudflare/chat.mjs";
const writes = [];
const db = {
  prepare(sql) {
    return {
      bind(...args) {
        this.args = args;
        return this;
      },
      async first() {
        if (sql.includes("SELECT visitor,state")) return null;
        return sql.includes("cutover")
          ? { active: 1 }
          : { question_limit: 100, used: 1 };
      },
      async run() {
        writes.push(this.args);
        return {};
      },
    };
  },
  async batch() {
    return [];
  },
};
const q = {
  id: crypto.randomUUID(),
  text: "质量 AI 平台如何执行任务？",
  mode: "chat",
  lang: "zh",
  history: [],
};
for (const [lines, terminal] of [
  [
    ['data: {"choices":[{"delta":{"content":"已有部分回答"}}]}', ""],
    "truncated",
  ],
  [
    ['data: {"choices":[{"delta":{"content":"已完成"}}]}', "data: [DONE]", ""],
    "done",
  ],
]) {
  globalThis.fetch = async () => new Response(lines.join("\n"));
  const work = [];
  const r = await chat(
    new Request("https://dummy.test/api/chat", {
      method: "POST",
      body: JSON.stringify(q),
    }),
    { DB: db, OPENAI_API_KEY: "mock" },
    { waitUntil: (p) => work.push(p) },
    "mock",
  );
  const body = await r.text();
  await Promise.all(work);
  assert(body.includes('"type":"' + terminal + '"'));
  assert.equal(writes.at(-1)[0], terminal);
}
console.log("完整结束及上游中断已验证");
