import { identify, sessionCookie } from "./session.mjs";
import { balance } from "./ledger.mjs";
import { chat } from "./chat.mjs";
import { author } from "./author.mjs";

const TRACK_PATHS = new Set([
  "/resume/fullstack",
  "/resume/fullstack/",
  "/resume/app",
  "/resume/app/",
  "/resume/frontend",
  "/resume/frontend/",
  "/resume/java",
  "/resume/java/",
]);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === "/resume") {
      url.pathname = "/resume/";
      return Response.redirect(url.toString(), 308);
    }
    const path = url.pathname.startsWith("/resume/api/")
      ? url.pathname.slice("/resume".length)
      : url.pathname;
    if (!path.startsWith("/api/")) {
      if (TRACK_PATHS.has(url.pathname)) {
        const assetUrl = new URL("/resume/", url.origin);
        return env.ASSETS.fetch(new Request(assetUrl, request));
      }
      return env.ASSETS.fetch(request);
    }
    if (path === "/api/health") {
      const row = await env.DB.prepare(
        "SELECT active FROM cutover WHERE id=1",
      ).first();
      return Response.json(
        { status: "ok", chat_enabled: row?.active === 1 },
        { headers: { "cache-control": "no-store" } },
      );
    }
    if (path.startsWith("/api/author/")) return author(request, env, path);
    if (!env.RESUME_SECRET)
      return Response.json({ error: "session_unavailable" }, { status: 503 });
    const sid = await identify(request, env.RESUME_SECRET);
    if (path === "/api/session" && request.method === "GET") {
      const id = sid ?? crypto.randomUUID().replaceAll("-", "");
      return Response.json(await balance(env.DB, id), {
        headers: {
          "Cache-Control": "no-store",
          "Set-Cookie": await sessionCookie(id, env.RESUME_SECRET),
        },
      });
    }
    if (path === "/api/quota-reference" && sid) {
      const hash = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(sid),
      );
      const ref = Array.from(new Uint8Array(hash).slice(0, 16), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      const b = await balance(env.DB, sid);
      return new Response(
        "访客核对码 " + ref + " · " + b.remaining + "/" + b.limit,
        {
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "no-store",
          },
        },
      );
    }
    if (path === "/api/chat" && request.method === "POST")
      return chat(request, env, ctx, sid);
    if (path === "/api/transfer" && request.method === "POST") {
      if (request.headers.get("origin") !== "https://118.195.213.239")
        return new Response(null, { status: 403 });
      const token = (await request.formData()).get("transfer");
      const match =
        typeof token === "string" &&
        /^([0-9a-f]{32})\.([0-9]{10})\.([0-9a-f]{32})\.([0-9a-f]{64})$/.exec(
          token,
        );
      if (
        !match ||
        Number(match[2]) < Date.now() / 1000 ||
        Number(match[2]) > Date.now() / 1000 + 180
      )
        return new Response(null, { status: 403 });
      const enc = new TextEncoder();
      const key = await crypto.subtle.importKey(
        "raw",
        enc.encode(env.RESUME_SECRET),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["verify"],
      );
      const sig = Uint8Array.from(match[4].match(/../g), (s) =>
        parseInt(s, 16),
      );
      if (
        !(await crypto.subtle.verify(
          "HMAC",
          key,
          sig,
          enc.encode("transfer:" + match.slice(1, 4).join(".")),
        ))
      )
        return new Response(null, { status: 403 });
      const inserted = await env.DB.prepare(
        "INSERT OR IGNORE INTO redeemed_transfer VALUES(?,?)",
      )
        .bind(match[3], Number(match[2]))
        .run();
      if (!inserted.meta.changes) return new Response(null, { status: 409 });
      return new Response(null, {
        status: 303,
        headers: {
          Location: "/resume/",
          "Set-Cookie": await sessionCookie(match[1], env.RESUME_SECRET),
          "Cache-Control": "no-store",
        },
      });
    }
    return new Response(null, {
      status: !sid && path === "/api/quota-reference" ? 401 : 404,
    });
  },
};
