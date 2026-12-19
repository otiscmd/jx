// 用 X 的官方嵌入接口核对插件交来的帖子：确有其帖，作者和正文对得上
export class UserError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export function parsePostId(input) {
  let u;
  try { u = new URL(String(input).trim()); } catch { throw new UserError("这不是有效的链接"); }
  const host = u.hostname.replace(/^(www|mobile)\./, "");
  const m = u.pathname.match(/^\/(?:\w{1,15}|i\/web)\/status\/(\d{5,20})(?:\/|$)/);
  if (!/^https?:$/.test(u.protocol) || !["x.com", "twitter.com"].includes(host) || !m)
    throw new UserError("请粘贴 X 的帖子链接，例如 https://x.com/用户名/status/数字");
  return m[1];
}

// 帖子编号里含有发帖时间
export const timeOf = id => new Date(Number((BigInt(id) >> 22n) + 1288834974657n)).toISOString();

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', mdash: "—", nbsp: " " };
const decode = s => s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (all, dec, hex, k) =>
  dec || hex ? String.fromCodePoint(Math.min(dec ? Number(dec) : parseInt(hex, 16), 0x10ffff)) : NAMED[k] ?? all);
const squash = s => s.normalize("NFC").replace(/[\s\uFE0F]+/g, "");   // 比较时不计空白
const LINK = /https?:\/\/t\.co\/\w*|pic\.twitter\.com\/\w+/;
const SITE = /^(https?:\/\/)?[\p{L}\p{N}_-]+(\.[\p{L}\p{N}_-]+)+/u;

// parts：链接以外的各段原文。X 页面上显示的是真实网址，接口给的是 t.co 短链接，所以链接不比较
export function fromOembed(id, o) {
  const p = o?.html?.match(/<p[^>]*>([\s\S]*?)<\/p>/);
  const handle = o?.author_url?.match(/\/(\w{1,15})$/)?.[1];
  if (!p || !handle) return null;
  const text = decode(p[1].replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "")).trim();
  // 长帖接口只给开头，以省略号结尾，后面可能还有链接。太短的不可能被截断，是作者自己写的省略号
  const cut = text.length >= 130 && /…(\s*(https?:\/\/t\.co\/\w*|pic\.twitter\.com\/\w+))*$/.test(text);
  const split = s => (cut ? s.replace(/…[^…]*$/, "") : s).split(LINK).map(squash).filter(Boolean);
  // 回复别人时，接口会在开头带上 @对方，X 页面上不算在正文里
  return { id, handle, name: o.author_name, cut, parts: split(text), bare: split(text.replace(/^(@\w+\s+)+/, "")), linkEnd: new RegExp(`(${LINK.source})$`).test(text) };
}

// 核对插件读到的正文。普通帖子要全部一致；长帖只能核对开头。返回整理好的正文
export function checkText(post, given) {
  const text = String(given).replace(/\r\n?/g, "\n").trim(), s = squash(text);
  const isLink = t => t.length <= 2100 && SITE.test(t);
  for (const parts of text.length <= 30_000 ? [post.parts, post.bare] : []) {
    let at = 0;
    const ok = parts.length > 0 && parts.every(part => {
      const k = s.indexOf(part, at), gap = s.slice(at, k);
      at = k + part.length;
      return k >= 0 && (!gap || isLink(gap));
    });
    if (!ok) continue;
    const rest = s.slice(at);
    if (post.cut) {
      if (!rest.replace(/…/g, "")) throw new UserError("没读到全文，没有收录，请点进原帖再试", 422);
      return text;
    }
    if (!rest || (post.linkEnd && isLink(rest))) return text;
  }
  throw new UserError("正文和原文对不上，请关掉翻译再试");
}

// 头像地址由插件给，但图片由服务器自己去 X 的图片网站取
async function getAvatar(url) {
  try {
    const u = new URL(url);
    if (u.origin !== "https://pbs.twimg.com" || !u.pathname.startsWith("/profile_images/")) return {};
    const r = await fetch(u.origin + u.pathname.replace(/_(?:normal|bigger|mini|x96|200x200|400x400)(\.\w+)$/, "_bigger$1"), { signal: AbortSignal.timeout(8000) });
    const type = r.headers.get("content-type")?.split(";")[0];
    if (!r.ok || !/^image\/(jpeg|png|webp|gif)$/.test(type)) throw new Error("返回 " + r.status);
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > 100_000) return {};
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    return { avatar: btoa(s), avatar_type: type };
  } catch (e) { console.warn("没取到头像：", e.message); return {}; }   // 没有头像也可以收录
}

async function getPost(id) {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(`https://publish.x.com/oembed?omit_script=1&url=https://x.com/i/status/${id}`, { signal: AbortSignal.timeout(10000) });
      if (r.status === 404 || r.status === 403) throw new UserError("找不到这条帖子，可能已删除，或账号不公开", 404);
      if (!r.ok) throw new Error("返回 " + r.status);
      const post = fromOembed(id, await r.json());
      if (post) return post;
      throw new Error("内容认不出，可能是 X 改版了");
    } catch (e) {
      if (e instanceof UserError) throw e;
      console.warn("官方嵌入接口失败：", id, e.message, e.cause?.code ?? "");
    }
  }
  throw new UserError("暂时连不上 X，请稍后再试", 502);
}

export async function fetchPost(id, avatarUrl) {
  const [post, avatar] = await Promise.all([getPost(id), avatarUrl ? getAvatar(avatarUrl) : {}]);
  if (!post.parts.length) throw new UserError("这条帖子没有文字，无法收录");
  return { ...post, ...avatar, created_at: timeOf(id) };
}
