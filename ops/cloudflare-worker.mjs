const apiPaths = new Set([
  "/api/health", "/api/session", "/api/chat", "/api/quota-reference",
  "/api/author/stats", "/api/author/review",
]);

function unavailable(error) {
  return Response.json({ error }, { status: 503, headers: { "Cache-Control": "no-store" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (!apiPaths.has(url.pathname)) return new Response(null, { status: 404 });

    // RESUME_API_ORIGIN 只接受源站的 HTTPS origin，接口前缀在此统一设置。
    if (!URL.canParse(env.RESUME_API_ORIGIN)) return unavailable("api_origin_unconfigured");
    const origin = new URL(env.RESUME_API_ORIGIN);
    if (origin.protocol !== "https:" || origin.username || origin.password ||
        origin.pathname !== "/" || origin.search || origin.hash ||
        origin.hostname === url.hostname || /^[\d.]+$/.test(origin.hostname) ||
        origin.hostname.startsWith("[")) return unavailable("invalid_api_origin");

    origin.pathname = "/resume" + url.pathname;
    origin.search = url.search;
    const headers = new Headers();
    for (const name of ["accept", "content-type", "authorization"]) {
      if (request.headers.has(name)) headers.set(name, request.headers.get(name));
    }
    const session = request.headers.get("cookie")?.match(/(?:^|;\s*)(resume_sid=[^;]+)/);
    if (session) headers.set("cookie", session[1]);

    let upstream;
    try {
      upstream = await fetch(origin, {
        method: request.method, headers, body: request.body,
        redirect: "manual", cache: "no-store",
      });
    } catch {
      return unavailable("api_origin_unreachable");
    }
    if (upstream.status >= 300 && upstream.status < 400) return unavailable("unexpected_api_redirect");
    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.set("Cache-Control", "no-store");
    responseHeaders.delete("set-cookie");
    for (const cookie of upstream.headers.getSetCookie()) {
      if (cookie.startsWith("resume_sid=")) {
        responseHeaders.append("set-cookie", cookie.replace(/;\s*Path=\/resume\/(?:;|$)/i, "; Path=/;"));
      }
    }
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  },
};
