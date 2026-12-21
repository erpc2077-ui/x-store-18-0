// حذف صور من Cloudinary — للمالك فقط (يتحقق من تسجيل دخول Firebase)
const crypto = require("crypto");
const CLOUD = "yc68mbzo";
const FIREBASE_WEB_KEY = process.env.FIREBASE_WEB_API_KEY || "AIzaSyDuev8s92WOkMLsEnKO3oDGgaBkAaqMi1U";
const ADMIN = process.env.ADMIN_EMAIL || "admin@xstore18.com";

const reply = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  body: JSON.stringify(body)
});

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return reply(405, { error: "method" });

  const url = (process.env.CLOUDINARY_URL || "").match(/^cloudinary:\/\/([^:]+):([^@]+)@/) || [];
  const key = process.env.CLOUDINARY_API_KEY || url[1];
  const secret = process.env.CLOUDINARY_API_SECRET || url[2];
  if (!key || !secret) return reply(500, { error: "مفاتيح Cloudinary غير موجودة في Netlify" });

  const idToken = (event.headers.authorization || "").replace(/^Bearer /, "");
  if (!idToken) return reply(401, { error: "unauthorized" });
  const look = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + FIREBASE_WEB_KEY, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken })
  });
  const who = await look.json().catch(() => ({}));
  if (!look.ok || !who.users || who.users[0].email !== ADMIN) return reply(403, { error: "forbidden" });

  let ids;
  try { ids = JSON.parse(event.body).ids; } catch (e) { return reply(400, { error: "json" }); }
  if (!Array.isArray(ids) || ids.length > 20 || !ids.every((x) => typeof x === "string" && x)) {
    return reply(400, { error: "ids" });
  }

  const results = await Promise.all(ids.map(async (public_id) => {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = crypto.createHash("sha1")
      .update(`invalidate=true&public_id=${public_id}&timestamp=${timestamp}${secret}`)
      .digest("hex");
    const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD}/image/destroy`, {
      method: "POST",
      body: new URLSearchParams({ public_id, timestamp, signature, api_key: key, invalidate: "true" })
    });
    const out = await res.json().catch(() => ({}));
    return { public_id, result: out.result || "error" };
  }));

  const ok = results.every((r) => r.result === "ok" || r.result === "not found");
  return reply(ok ? 200 : 502, { ok, results, error: ok ? undefined : "cloudinary" });
};
