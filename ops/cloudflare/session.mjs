const encoder = new TextEncoder();
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
async function key(secret) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}
export async function identify(request, secret) {
  const token = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)resume_sid=([a-f0-9]{32})\.([a-f0-9]{64})(?:;|$)/);
  if (!token) return null;
  const signature = Uint8Array.from(token[2].match(/../g), (byte) =>
    parseInt(byte, 16),
  );
  return (await crypto.subtle.verify(
    "HMAC",
    await key(secret),
    signature,
    encoder.encode(token[1]),
  ))
    ? token[1]
    : null;
}
export async function sessionCookie(sid, secret) {
  const signature = await crypto.subtle.sign(
    "HMAC",
    await key(secret),
    encoder.encode(sid),
  );
  return `resume_sid=${sid}.${hex(signature)}; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Strict`;
}
