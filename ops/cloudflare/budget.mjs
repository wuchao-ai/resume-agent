import { holdAmount, settledAmount } from "./ledger.mjs";

export default {
  async fetch(request, env) {
    if (!env.BUDGET_TOKEN || request.headers.get("authorization") !== "Bearer " + env.BUDGET_TOKEN)
      return new Response(null, { status: 403 });
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const path = new URL(request.url).pathname;
    const { id, usage, knownFree } = await request.json();
    if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id)) return new Response(null, { status: 400 });
    if (path === "/reserve") {
      try {
        await env.DB.prepare("INSERT INTO tencent_gpt_request(id,month,amount) VALUES(?,strftime('%Y-%m','now'),?)")
          .bind(id, holdAmount).run();
      } catch (e) {
        if (String(e).includes("monthly_budget")) return new Response(null, { status: 429 });
        if (String(e).includes("UNIQUE constraint")) return new Response(null, { status: 409 });
        throw e;
      }
    } else if (path === "/settle") {
      await env.DB.prepare("UPDATE tencent_gpt_request SET amount=?,settled=1 WHERE id=? AND settled=0")
        .bind(settledAmount(usage, knownFree === true), id).run();
    } else return new Response(null, { status: 404 });
    return new Response(null, { status: 204 });
  },
};
