// توقيع رفع الصور إلى Cloudinary — للمالك فقط (يتحقق من تسجيل دخول Firebase)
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
  if (event.httpMethod !== "GET") return reply(405, { error: "method" });

  const url = (process.env.CLOUDINARY_URL || "").match(/^cloudinary:\/\/([^:]+):([^@]+)@/) || [];
  const apiKey = process.env.CLOUDINARY_API_KEY || url[1];
  const secret = process.env.CLOUDINARY_API_SECRET || url[2];
  if (!apiKey || !secret) return reply(500, { error: "مفاتيح Cloudinary غير موجودة في Netlify" });

  const idToken = (event.headers.authorization || "").replace(/^Bearer /, "");
  if (!idToken) return reply(401, { error: "unauthorized" });
  const look = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + FIREBASE_WEB_KEY, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken })
  });
  const who = await look.json().catch(() => ({}));
  if (!look.ok || !who.users || who.users[0].email !== ADMIN) return reply(403, { error: "forbidden" });

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = crypto.createHash("sha1").update(`timestamp=${timestamp}${secret}`).digest("hex");
  return reply(200, { apiKey, timestamp, signature });
};
