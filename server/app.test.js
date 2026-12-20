import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { handle, forget } from "./app.js";
import { openDb } from "./db.js";
import { zipFolder } from "./zip.js";
import { onlineZip } from "../cloudflare/build.js";
import { parsePostId, fromOembed, checkText, fetchPost, timeOf } from "./x.js";

const ID = "1234567890123456789", URL1 = "https://x.com/a/status/" + ID;
const oembed = (html, name = "A") => ({ html: `<blockquote><p lang="ja">${html}</p></blockquote>`, author_url: "https://x.com/a", author_name: name });
const link = u => `<a href="https://${u}">${/^pic/.test(u) ? "" : "https://"}${u}</a>`;
function setup(html = "本文") {
  forget();   // 每次测试换了新数据库，内存里的列表也要清掉
  const env = { DB: openDb(":memory:"), ADMIN_KEY: "k", IP: "1", html,
    fetchPost: async (id, avatar) => ({ ...fromOembed(id, oembed(env.html)), created_at: timeOf(id), ...(avatar && { avatar: btoa("x"), avatar_type: "image/png" }) }) };
  const call = async (path, data, headers = {}) => {
    const r = await handle(new Request("http://t/api/" + path, data === undefined ? { headers } : { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(data) }), env);
    return { status: r.status, ...(await r.json().catch(() => ({}))) };
  };
  const auth = { authorization: "Bearer k" };
  return { env, call, auth, send: more => call("submit", { url: URL1, via: "extension", text: "本文", ...more }),
    act: action => call("admin/posts/" + ID, { action }, auth), list: async () => (await call("admin/posts", undefined, auth)).posts };
}

test("链接解析", () => {
  for (const u of [URL1, URL1 + "?s=20", URL1 + "/photo/1", "https://twitter.com/a/status/1234567890123456789", "https://x.com/i/web/status/1234567890123456789"])
    assert.equal(parsePostId(u), "1234567890123456789");
  for (const u of ["", "abc", "https://x.com/a", "https://evil.com/a/status/1234567890123456789", "https://x.com.evil.com/a/status/1234567890123456789", "javascript:alert(1)"])
    assert.throws(() => parsePostId(u));
  assert.equal(timeOf("1234567890123456789"), "2020-03-02T19:54:56.824Z");
});

test("投稿、审核、上墙、移除", async () => {
  const { call, auth, send, act, list } = setup();
  assert.equal((await send({ avatar: "x", stats: { views: 5, reposts: -1, bookmarks: "9", likes: 1 } })).result, "pending");
  assert.equal((await call("posts")).posts.length, 0, "未审核的不能公开");
  assert.equal((await call("admin/posts")).status, 401);
  assert.equal((await call("admin/posts", undefined, { authorization: "Bearer x" })).status, 401);
  assert.equal((await list()).length, 1);
  assert.equal((await call("report", { url: URL1, reason: "r" })).status, 404);
  await act("approved");
  const find = url => call("admin/posts?url=" + encodeURIComponent(url), undefined, auth);
  assert.equal((await find(URL1.replace("x.com/a", "twitter.com/b") + "?s=20")).posts[0].status, "approved", "按链接搜索不分状态");
  assert.equal((await find("https://x.com/a/status/99999")).posts.length, 0);
  assert.equal((await find("")).status, 400);
  const [p] = (await call("posts")).posts;
  assert.deepEqual([p.text, p.handle, p.views, p.reposts, p.bookmarks, p.likes, p.avatar], ["本文", "@a", 5, null, null, 1, "/api/avatar/" + ID]);
  const faces = async ids => (await call("avatars?ids=" + ids))[ID];
  assert.equal(await faces("99999,x'," + ID), "data:image/png;base64," + btoa("x"));
  assert.deepEqual(await call("avatars"), { status: 200 });
  assert.equal((await call("report", { url: URL1, reason: "误收" })).result, "reported");
  assert.equal((await call("admin/reports", undefined, auth)).reports[0].reason, "误收");
  await act("rejected");
  assert.equal((await call("posts")).posts.length, 0);
  assert.equal(await faces(ID), undefined, "没上墙的头像不给");
  assert.equal((await call("admin/reports", undefined, auth)).reports.length, 0);
});

test("只有链接不能收录；伪造的正文不收", async () => {
  const { call, send, list } = setup();
  assert.match((await call("submit", { url: URL1 })).error, /旧版/);
  assert.match((await send({ text: " " })).error, /没读到正文/);
  assert.match((await send({ text: "伪造" })).error, /对不上/);
  assert.equal((await call("preview", { url: URL1 })).status, 404);
  assert.equal((await list()).length, 0);
});

test("待审核和被拒绝的可以重新收录，已上墙的不能改", async () => {
  const { env, call, send, act, list } = setup();
  await send({ avatar: "x" });
  assert.deepEqual([(await list())[0].views, (await list())[0].via], [null, "extension"]);   // 缺数字照样收录
  await send({ stats: { views: 7, reposts: 1, bookmarks: 0 } });
  await send();                                             // 这次没读到的，不会抹掉已有的
  let [p] = await list();
  assert.deepEqual([p.views, p.reposts, p.bookmarks, p.via, !!p.avatar], [7, 1, 0, "extension-stats", true]);
  await act("approved");
  assert.equal((await send({ stats: { views: 99 } })).result, "duplicate");
  assert.equal((await call("posts")).posts[0].views, 7);
  await act("rejected");
  assert.equal((await send({ stats: { views: 99 } })).result, "pending");
  [p] = await list();
  assert.deepEqual([p.views, p.reposts], [99, 1]);
  await env.DB.prepare("UPDATE posts SET views = 0").run();   // 旧版插件误记的 0
  await send();
  assert.equal((await list())[0].views, null);
});

test("限流和格式", async () => {
  const { env, call, send } = setup();
  assert.equal((await call("submit", { url: URL1 }, { "content-type": "text/plain" })).status, 415);
  for (let i = 0; i < 30; i++) assert.equal((await send()).status, 200);
  assert.equal((await send()).status, 429);
  env.IP = "2";
  assert.equal((await send()).status, 200);
});

test("普通帖子：正文要全部一致，链接和空白除外", () => {
  const ok = (html, ...texts) => { for (const s of texts) assert.equal(checkText(fromOembed("1", oembed(html)), s), s.trim()); };
  const bad = (html, ...texts) => { for (const s of texts) assert.throws(() => checkText(fromOembed("1", oembed(html)), s), /对不上/, s); };
  ok('一<br>二 &amp; &#39;x&#39; <a href="#">#三</a>', "一\n二 & 'x' #三", "一 二 & 'x'\n\n#三 ");
  bad("本文", "本文后面加的", "前面加的本文", "本", "本文 e.com/x");
  ok("看 " + link("t.co/x") + " 后面 " + link("pic.twitter.com/y"), "看 e.com/abc 后面", "看 https://e.com/abc?d=1 后面");
  bad("看 " + link("t.co/x") + " 后面", "看 后来加的 后面", "看 e.com/abc 后面 e.com/abc");
  ok("看 " + link("t.co/x"), "看 e.com/abc", "看");            // 末尾的链接在页面上可能显示成卡片
  bad("看 " + link("t.co/x"), "看 加的");
  ok('<a href="#">@b</a> <a href="#">@c</a> 回复', "回复", "@b @c 回复");   // 回复别人时，页面上不显示 @对方
  ok("短的……", "短的……");
  assert.equal(fromOembed("1", oembed(link("pic.twitter.com/y"))).parts.length, 0);
  assert.equal(fromOembed("1", {}), null);
});

test("长帖：核对开头后收录全文，只有开头的不收", async () => {
  const head = "开头 &amp; " + link("t.co/x") + " 中段" + "长".repeat(130), all = "开头 &\nhttps://e.com/abc 中段" + "长".repeat(130) + "，后面还有很多";
  for (const end of ["…", "… " + link("t.co/z")]) {
    const { env, send, list } = setup(head + end);
    for (const s of [all.slice(0, -7), all.slice(0, -7) + "…"]) assert.match((await send({ text: s })).error, /没读到全文/);
    for (const s of ["伪造", "前缀" + all, "开头 & 别的", "中段 开头 &"]) assert.match((await send({ text: s })).error, /对不上/);
    assert.equal((await list()).length, 0, "缺全文不能入库");
    assert.equal((await send({ text: all })).result, "pending");
    const [p] = await list();
    assert.deepEqual([p.text, p.via], [all, "extension-text"]);
    env.html = "别的";
    assert.equal((await send({ text: all })).status, 400);
    assert.equal((await list())[0].text, all, "再投失败，旧记录不变");
  }
});

test("官方接口失败会重试；头像只从 X 的图片网站取", async t => {
  const real = globalThis.fetch, warn = console.warn;
  t.after(() => { globalThis.fetch = real; console.warn = warn; });
  console.warn = () => {};
  let replies, asked;
  globalThis.fetch = async url => {
    asked.push(String(url));
    if (new URL(url).hostname === "pbs.twimg.com") return new Response("x", { headers: { "content-type": "image/jpeg" } });
    const r = replies.shift();
    if (r === "断网") throw new Error(r);
    return typeof r === "number" ? new Response("", { status: r }) : Response.json(r);
  };
  const run = (avatar, ...r) => { replies = r; asked = []; return fetchPost(ID, avatar); };
  const pic = "https://pbs.twimg.com/profile_images/1/a";
  const p = await run(pic + "_normal.jpg", "断网", oembed("本文"));
  assert.deepEqual([p.handle, p.name, p.avatar, p.avatar_type, p.created_at], ["a", "A", btoa("x"), "image/jpeg", timeOf(ID)]);
  assert.ok(asked.includes(pic + "_bigger.jpg"));
  for (const u of ["https://evil.com/profile_images/1/a.jpg", "https://pbs.twimg.com/media/a.jpg", "http://127.0.0.1/", "x", 5]) {
    assert.equal((await run(u, oembed("本文"))).avatar, undefined);
    assert.equal(asked.length, 1, String(u));
  }
  await assert.rejects(run(null, 404), /找不到/);
  await assert.rejects(run(null, 429, "断网"), /连不上/);
  await assert.rejects(run(null, oembed(link("pic.twitter.com/y"))), /没有文字/);
});

test("网页会看到的服务器提示都有译文", async () => {
  const read = f => readFile(new URL(f, import.meta.url), "utf8");
  const [words, ...code] = await Promise.all(["../site/i18n.js", "./app.js", "./x.js"].map(read));
  const skip = ["管理密钥不对", "密钥输错太多次，请 10 分钟后再试", "找不到这条帖子", "插件是旧版，请下载新版", "没读到正文，没有收录，请稍后再试", "没读到全文，没有收录，请点进原帖再试", "正文和原文对不上，请关掉翻译再试",
    "找不到这条帖子，可能已删除，或账号不公开", "暂时连不上 X，请稍后再试", "这条帖子没有文字，无法收录"];   // 只有审核页或插件会看到
  for (const [, zh] of code.join("\n").matchAll(/UserError\("([^"]+)"/g)) {
    if (!skip.includes(zh)) assert.ok(words.includes(`["${zh}",`), "缺译文：" + zh);
  }
  // 每行都要有八种语言
  const rows = [...words.matchAll(/^    (\[".*\]),?$/gm)].map(m => JSON.parse(m[1]));
  assert.ok(rows.length > 40);
  for (const row of rows) assert.ok(row.length === 8 && row.every(w => w.trim()), "译文不全：" + row[0]);
});

test("插件压缩包能解开，且不含测试文件", async () => {
  const z = await zipFolder(fileURLToPath(new URL("../extension", import.meta.url)), "archive-extension");
  assert.equal(z.readUInt32LE(z.length - 22), 0x06054b50);
  assert.ok(z.includes("archive-extension/manifest.json") && z.includes("archive-extension/icons/128.png"));
  assert.ok(!z.includes(".test.js"));
  // 正式网站提供的插件，要投到正式网址，不能还是本机
  const out = await onlineZip("https://a.example");
  assert.ok(!out.includes("localhost"));
  assert.ok(out.includes('href="https://a.example/"'));
  const store = await onlineZip("https://a.example", "");   // 商店要求 manifest.json 在最外层
  assert.equal(store.toString("latin1", 30, 30 + store.readUInt16LE(26)), "background.js");
  assert.ok(!store.includes("archive-extension/"));
  assert.ok(out.includes('SITE = "https://a.example"') && out.includes('"https://a.example/*"'));
});

test("首页列表缓存 1 分钟，审核后立刻更新", async t => {
  const { env, call, send, act } = setup();
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  await send({});
  await act("approved");
  assert.equal((await call("posts")).posts[0].text, "本文");
  env.DB.prepare("UPDATE posts SET text = '改过'").run();
  assert.equal((await call("posts")).posts[0].text, "本文", "1 分钟内不再读数据库");
  now += 61_000;
  assert.equal((await call("posts")).posts[0].text, "改过", "过了 1 分钟重新读");
  await act("rejected");
  assert.equal((await call("posts")).posts.length, 0, "审核改动后马上生效");
});

test("管理密钥输错 10 次，停 10 分钟", async t => {
  const { env, call, auth } = setup();
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const bad = { authorization: "Bearer x" }, get = h => call("admin/posts", undefined, h);
  for (let i = 0; i < 3; i++) assert.equal((await get(auth)).status, 200, "输对不计数");
  for (let i = 0; i < 10; i++) assert.equal((await get(bad)).status, 401);
  assert.equal((await get(bad)).status, 429);
  assert.equal((await get(auth)).status, 429, "停用期间输对也不放行");
  env.IP = "2";
  assert.equal((await get(auth)).status, 200, "别人不受影响");
  assert.equal((await call("submit", { url: URL1, via: "extension", text: "本文" })).result, "pending", "投稿另算");
  env.IP = "1";
  now += 10 * 60_000 + 1;
  assert.equal((await get(auth)).status, 200, "10 分钟后恢复");
});
