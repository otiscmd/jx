// 后台主体。只用标准的 Request / Response 和 D1 风格的数据库接口，
// 本地由 local.js 启动，以后也便于移到 Cloudflare Workers。
// env: { DB, ADMIN_KEY, IP, fetchPost }
import { checkText, parsePostId, UserError } from "./x.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
});
const WINDOW = 10 * 60_000, LIMIT = 30;   // 每人 10 分钟最多 30 次
const WRONG = 10;                          // 管理密钥每人 10 分钟最多输错 10 次

// 首页的帖子列表在内存里记 1 分钟，有人反复刷新也不会每次都读数据库，免费额度不会被刷光。
// Cloudflare 会同时运行好几份程序，各记各的；审核改动后，其他几份最多 1 分钟后跟上
const FRESH = 60_000;
let list = null;
export const forget = () => { list = null; };

const view = r => ({
  id: r.id, url: `https://x.com/${r.handle}/status/${r.id}`, name: r.name, handle: "@" + r.handle, text: r.text,
  createdAt: r.created_at, recordedAt: r.recorded_at,
  views: r.views ?? null, replies: r.replies ?? null, reposts: r.reposts ?? null, likes: r.likes ?? null, bookmarks: r.bookmarks ?? null,
  avatar: r.avatar ? `/api/avatar/${r.id}` : null
});
const COLUMNS = "id, handle, name, text, created_at, recorded_at, likes, replies, views, reposts, bookmarks, via, status, (avatar IS NOT NULL) AS avatar";

async function digest(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}

// 用 IP 算出编码来计数，不保存 IP 原文。kind 区分投稿和输错密钥，两边分开计数
async function count(env, kind = "") {
  const who = (await digest(env.ADMIN_KEY + "|" + kind + env.IP)).slice(0, 24);
  await env.DB.prepare("DELETE FROM hits WHERE at < ?").bind(Date.now() - WINDOW).run();
  const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM hits WHERE who = ?").bind(who).first();
  return { n, add: () => env.DB.prepare("INSERT INTO hits (who, at) VALUES (?, ?)").bind(who, Date.now()).run() };
}

async function limit(env) {
  const { n, add } = await count(env);
  if (n >= LIMIT) throw new UserError("提交太频繁了，请过几分钟再试", 429);
  await add();
}

async function body(req) {
  // 只收 JSON：其他网站的页面因此无法替访问者偷偷投稿
  if (!req.headers.get("content-type")?.startsWith("application/json")) throw new UserError("格式不对", 415);
  const s = await req.text();
  if (s.length > 100_000) throw new UserError("内容太长", 413);
  let d;
  try { d = JSON.parse(s); } catch { throw new UserError("格式不对"); }
  if (!d || typeof d !== "object") throw new UserError("格式不对");
  return d;
}

const STATS = ["views", "replies", "reposts", "likes", "bookmarks"];
const stat = n => Number.isSafeInteger(n) && n >= 0 && n < 1e11 ? n : null;

// 只收插件交来的：正文、数字和头像地址都是插件从 X 页面上读的，作者和正文由服务器核对
async function submit(req, env) {
  const d = await body(req);
  const id = parsePostId(d.url);
  if (typeof d.text !== "string") throw new UserError("插件是旧版，请下载新版", 400);
  if (!d.text.trim()) throw new UserError("没读到正文，没有收录，请稍后再试");
  await limit(env);
  const old = await env.DB.prepare(`SELECT status, ${STATS} FROM posts WHERE id = ?`).bind(id).first();
  if (old?.status === "approved") return json({ result: "duplicate" });   // 已上墙的不让投稿人改动
  const p = await env.fetchPost(id, d.avatar);
  const text = checkText(p, d.text);
  // 数字缺了也收录：先用这次的，再留着上次的，仍没有就空着
  const n = STATS.map(k => stat(d.stats?.[k]) ?? (k === "views" ? old?.views || null : old?.[k]) ?? null);
  // 待审核或被拒绝的可以重新收录：更新内容和数字，重新等待审核
  const r = await env.DB.prepare(`INSERT INTO posts
    (id, handle, name, text, created_at, recorded_at, ${STATS}, avatar, avatar_type, via)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET status = 'pending', handle = excluded.handle, name = excluded.name, text = excluded.text,
      recorded_at = excluded.recorded_at, via = excluded.via, ${STATS.map(k => `${k} = excluded.${k}`)},
      avatar = COALESCE(excluded.avatar, avatar), avatar_type = COALESCE(excluded.avatar_type, avatar_type)
    WHERE posts.status != 'approved'`)
    .bind(id, p.handle, p.name, text, p.created_at, new Date().toISOString(), ...n, p.avatar ?? null, p.avatar_type ?? null,
      "extension" + (p.cut ? "-text" : "") + (n.some(x => x != null) ? "-stats" : "")).run();
  return json({ result: r.meta.changes ? "pending" : "duplicate" });
}

async function report(req, env) {
  const d = await body(req);
  const id = parsePostId(d.url), reason = String(d.reason ?? "").trim().slice(0, 1000);
  if (!reason) throw new UserError("请写明移除理由");
  await limit(env);
  const p = await env.DB.prepare("SELECT id FROM posts WHERE id = ? AND status = 'approved'").bind(id).first();
  if (!p) throw new UserError("网站上没有这条帖子", 404);
  await env.DB.prepare("INSERT INTO reports (post_id, reason, at) VALUES (?, ?, ?)").bind(id, reason, new Date().toISOString()).run();
  return json({ result: "reported" });
}

async function admin(req, env, path) {
  const key = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!env.ADMIN_KEY) throw new UserError("管理密钥不对", 401);
  // 输错太多次，先停 10 分钟，这期间输对也不放行，免得被一直试下去
  const { n, add } = await count(env, "admin|");
  if (n >= WRONG) throw new UserError("密钥输错太多次，请 10 分钟后再试", 429);
  if (await digest(key) !== await digest(env.ADMIN_KEY)) { await add(); throw new UserError("管理密钥不对", 401); }

  if (req.method === "GET" && path === "posts") {
    const q = new URL(req.url).searchParams, link = q.get("url");   // 有 url 就按链接找，不分状态
    const { results } = await env.DB.prepare(`SELECT ${COLUMNS} FROM posts WHERE ${link === null ? "status" : "id"} = ? ORDER BY recorded_at DESC LIMIT 200`)
      .bind(link === null ? q.get("status") ?? "pending" : parsePostId(link)).all();
    const { results: n } = await env.DB.prepare("SELECT status, COUNT(*) AS n FROM posts GROUP BY status").all();
    const reports = (await env.DB.prepare("SELECT COUNT(*) AS n FROM reports").first()).n;
    return json({ posts: results.map(r => ({ ...view(r), via: r.via, status: r.status })), counts: { ...Object.fromEntries(n.map(x => [x.status, x.n])), reports } });
  }
  if (req.method === "GET" && path === "reports") {
    const { results } = await env.DB.prepare("SELECT id, post_id, reason, at FROM reports ORDER BY id DESC LIMIT 200").all();
    const list = [];
    for (const r of results) {
      const p = await env.DB.prepare(`SELECT ${COLUMNS} FROM posts WHERE id = ?`).bind(r.post_id).first();
      if (p) list.push({ reportId: r.id, reason: r.reason, at: r.at, post: view(p) });
    }
    return json({ reports: list });
  }
  const m = path.match(/^(posts|reports)\/(\d+)$/);
  if (req.method === "POST" && m) {
    const { action } = await body(req);
    if (m[1] === "posts" && ["approved", "rejected", "pending"].includes(action)) {
      const r = await env.DB.prepare("UPDATE posts SET status = ? WHERE id = ?").bind(action, m[2]).run();
      if (!r.meta.changes) throw new UserError("找不到这条帖子", 404);
      if (action === "rejected") await env.DB.prepare("DELETE FROM reports WHERE post_id = ?").bind(m[2]).run();
      forget();
      return json({ result: action });
    }
    if (m[1] === "reports" && action === "dismiss") {
      await env.DB.prepare("DELETE FROM reports WHERE id = ?").bind(Number(m[2])).run();
      return json({ result: "dismissed" });
    }
  }
  throw new UserError("没有这个功能", 404);
}

export async function handle(req, env) {
  const path = new URL(req.url).pathname.replace(/^\/api\//, "");
  try {
    if (req.method === "GET" && path === "posts") {
      if (!list || Date.now() - list.at > FRESH) {
        const { results } = await env.DB.prepare(`SELECT ${COLUMNS} FROM posts WHERE status = 'approved' ORDER BY recorded_at DESC LIMIT 2000`).all();
        list = { at: Date.now(), body: JSON.stringify({ posts: results.map(view) }) };
      }
      return new Response(list.body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
    }
    if (req.method === "GET" && path === "avatars") {
      // 首页一次取几十个头像，省下请求次数。只给已上墙的
      const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter(x => /^\d{5,20}$/.test(x)).slice(0, 50);
      const { results } = ids.length ? await env.DB.prepare(`SELECT id, avatar, avatar_type FROM posts
        WHERE id IN (${ids.map(() => "?").join()}) AND status = 'approved' AND avatar IS NOT NULL`).bind(...ids).all() : { results: [] };
      const r = json(Object.fromEntries(results.map(p => [p.id, `data:${p.avatar_type};base64,${p.avatar}`])));
      r.headers.set("cache-control", "public, max-age=86400");
      return r;
    }
    const a = path.match(/^avatar\/(\d+)$/);
    if (req.method === "GET" && a) {
      const r = await env.DB.prepare("SELECT avatar, avatar_type FROM posts WHERE id = ?").bind(a[1]).first();
      if (!r?.avatar) return new Response(null, { status: 404 });
      return new Response(Uint8Array.from(atob(r.avatar), c => c.charCodeAt(0)), {
        headers: { "content-type": r.avatar_type, "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff" }
      });
    }
    if (req.method === "POST" && path === "submit") return await submit(req, env);
    if (req.method === "POST" && path === "report") return await report(req, env);
    if (path.startsWith("admin/")) return await admin(req, env, path.slice(6));
    throw new UserError("没有这个功能", 404);
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "服务器出错了，请稍后再试" }, 500);
  }
}
