import {balance} from "./ledger.mjs";
import {identify, sessionCookie} from "./session.mjs";

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/health") {
      await env.DB.prepare("SELECT 1 FROM month_budget LIMIT 1").first();
      return Response.json({status:"ok"});
    }
    if (path === "/api/session" && env.RESUME_SECRET) {
      const sid = await identify(request, env.RESUME_SECRET) ?? crypto.randomUUID().replaceAll("-","");
      return Response.json(await balance(env.DB, sid), {
        headers: {"cache-control":"no-store", "set-cookie":await sessionCookie(sid, env.RESUME_SECRET)}
      });
    }
    return new Response(null,{status:404});
  }
};
