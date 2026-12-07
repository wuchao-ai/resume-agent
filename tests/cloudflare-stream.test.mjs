import assert from "node:assert/strict";
import api from "../ops/cloudflare/api.mjs";
import { chat, validAsk } from "../ops/cloudflare/chat.mjs";

assert.equal(
  validAsk({
    id: crypto.randomUUID(),
    text: "测试",
    mode: "chat",
    lang: "zh",
    track: "app",
    history: [],
  }),
  true,
);
assert.equal(
  validAsk({
    id: crypto.randomUUID(),
    text: "测试",
    mode: "chat",
    lang: "zh",
    track: "invalid-track",
    history: [],
  }),
  false,
);

const rewritten = [];
const assetRes = await api.fetch(
  new Request("https://dummy.test/resume/app/"),
  {
    ASSETS: {
      async fetch(req) {
        rewritten.push(new URL(req.url).pathname);
        return new Response("<html>ok</html>", { status: 200 });
      },
    },
  },
  { waitUntil() {} },
);
assert.equal(assetRes.status, 200);
assert.deepEqual(rewritten, ["/resume/"]);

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
  track: "java",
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
