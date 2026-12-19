// Cloudflare 上的入口，作用和本机的 server/local.js 一样。
// site/ 里的网页由 Cloudflare 直接提供，只有 /api/ 开头的请求会到这里
import { handle } from "../server/app.js";
import { fetchPost } from "../server/x.js";

export default {
  fetch(req, env) {
    if (!new URL(req.url).pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
    return handle(req, { DB: env.DB, ADMIN_KEY: env.ADMIN_KEY, IP: req.headers.get("cf-connecting-ip"), fetchPost });
  }
};
