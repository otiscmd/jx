// 统计看板：用已经载入的帖子在浏览器里算，点图就筛选左边空间里的帖子
import { WORDS, prepare, timeline, passes, count, empty, treemap } from "./count.js";

const { t } = i18n, scene = window.scene;
const NARROW = 900, PAGE = 10, LEAST = 2500;   // 窄于多少时铺满；表格每次几行；方块最小面积
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

const rows = prepare(scene.posts), rowOf = new Map(rows.map(r => [r.post, r])), time = timeline(rows);
const pick = { words: new Set(), dates: new Set(), hours: new Set() };
let text = "", shown = PAGE;

const root = el("aside", "board");
root.translate = false;
root.inert = true;
root.innerHTML = `<div class="top"><div><h2 tabindex="-1" data-w="统计"></h2><button type="button" class="close">×</button></div><div class="picks"><div class="chips"></div><span class="hint" data-w="点图可以筛选帖子"></span><button type="button" class="all" data-w="全部清除"></button></div></div>
  <section><dl class="sums"><div><dt data-w="帖子"></dt><dd id="s-posts"></dd></div><div><dt data-w="账号"></dt><dd id="s-people"></dd></div><div><dt data-w="总浏览量"></dt><dd id="s-views"></dd></div></dl></section>
  <section><h3 data-w="帖子里提到的词"></h3><p class="hint" data-w="可以多选，找同时提到的帖子。"></p><div class="map" data-group="words" role="group"></div></section>
  <section><h3 data-w="每条帖子的点赞量"></h3><p class="hint" data-w="一个点是一条帖子，越靠右点赞越多。点一下看帖子。"></p><svg class="dots" data-dots="likes" tabindex="0" role="group"></svg><p class="hint lack"></p></section>
  <section><h3 data-w="每条帖子的浏览量"></h3><p class="hint" data-w="一个点是一条帖子，越靠右看的人越多。点一下看帖子。"></p><svg class="dots" data-dots="views" tabindex="0" role="group"></svg><p class="hint lack"></p></section>
  <section><h3 data-w="发帖日期（日本时间）"></h3><div class="bars" data-group="dates" role="group"></div><div class="scale"></div></section>
  <section><h3 data-w="发帖时段（日本时间）"></h3><div class="bars hours" data-group="hours" role="group"></div><div class="scale"></div></section>
  <section><h3 data-w="每个账号收录的帖子数"></h3><div class="people"><table><thead><tr><th data-w="账号"></th><th class="n" data-w="帖子"></th></tr></thead><tbody></tbody></table></div><button type="button" class="more" data-w="显示更多"></button></section>
  <p class="note" data-w="这是本站收录的帖子的分布，不代表日本社会的比例。点赞量和浏览量是收录时的数字。"></p>`;
const tip = el("div", "tip");
tip.hidden = true;
tip.translate = false;
tip.setAttribute("role", "status");
const $ = s => root.querySelector(s);
const num = n => n.toLocaleString(i18n.locale, n >= 10000 ? { notation: "compact", maximumFractionDigits: 1 } : {});

// ---- 文字 ----
function dateName(key, short) {
  if (key === "earlier") return t("更早");
  const [y, m = 1, d = 1] = key.split("-").map(Number);
  const parts = { day: { month: "short", day: "numeric", ...(!short && { year: "numeric" }) }, month: { year: "numeric", month: "short" }, year: { year: "numeric" } }[time.unit];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(i18n.locale, { timeZone: "UTC", ...parts });
}
const hourName = h => `${h}:00–${h + 1}:00`;
const wordName = w => { const s = t(w.zh); return s === w.ja ? s : `${w.ja} · ${s}`; };
const posts = n => t("{x} 条帖子", num(n));

function showTip(x, y, head, body) {
  tip.replaceChildren(el("b", "", head), ...(body ? [body] : []));
  tip.hidden = false;
  const { offsetWidth: w, offsetHeight: h } = tip;
  tip.style.transform = `translate(${Math.max(6, Math.min(innerWidth - w - 6, x - w / 2))}px, ${y - h - 10 > 6 ? y - h - 10 : y + 18}px)`;
}
const hideTip = () => { tip.hidden = true; };

// ---- 四张图 ----
function button(group, key, name, n) {
  const b = el("button");
  b.type = "button";
  b.dataset.k = key;
  b.dataset.name = name;
  b.dataset.n = posts(n);
  b.setAttribute("aria-label", `${name}, ${posts(n)}`);
  b.setAttribute("aria-pressed", pick[group].has(key));
  return b;
}

// 位置和大小按全部帖子排，筛选时不乱跳；颜色和数字是符合当前条件的
const least = rows.length < 30 ? 1 : 3;
const all = count(rows, { words: new Set(), dates: new Set(), hours: new Set() }, time.keyOf).words;
const tiles = WORDS.map(w => ({ ...w, n: all.get(w.ja) ?? 0 })).filter(w => w.n >= least).sort((a, b) => b.n - a.n);
function drawWords(now) {
  const box = $(".map"), width = box.clientWidth, height = tiles.length ? Math.max(200, Math.min(420, Math.max(width * .5, tiles.length * LEAST * 1.7 / width))) : 0;
  box.style.height = height + "px";
  const most = tiles[0]?.n;
  box.replaceChildren(...treemap(tiles, width, height, LEAST).map(w => {
    const n = now.get(w.ja) ?? 0, b = button("words", w.ja, wordName(w), n), gloss = t(w.zh);
    const letters = [...w.ja].reduce((s, c) => s + (c < "\u0100" ? .6 : 1), 0);
    const size = Math.max(11, Math.min(30, Math.sqrt(w.w * w.h) / 5, (w.w - 8) / letters));
    b.style.cssText = `left:${w.x}px;top:${w.y}px;width:${w.w}px;height:${w.h}px;background:${n ? shade(n / most) : "#6b7984"}`;
    const word = el("b", "", w.ja);
    word.lang = "ja";
    word.style.fontSize = size + "px";
    if (letters * size > w.w - 4) word.className = "long";   // 放不下就折成两行
    b.append(word);
    if (gloss !== w.ja && w.h > size * 1.25 + 38 && w.w > 60) b.append(el("i", "", gloss));
    b.append(el("span", "", num(n)));
    return b;
  }));
}
// 同一种蓝，越多越深；最浅的一级上白字也看得清
const shade = k => `rgb(${[[72, 18], [117, 60], [186, 130]].map(([a, b]) => Math.round(a + (b - a) * Math.sqrt(Math.min(1, k)))).join()})`;

// 点赞和浏览两张圆点图，画法一样
const line = (key, tip, lack) => ({ key, tip, lack, svg: $(`[data-dots=${key}]`), dots: [], hot: null,
  rows: rows.filter(r => r.post[key] != null).sort((a, b) => a.post[key] - b.post[key]) });
const charts = [line("likes", "{x} 次点赞", "没有点赞数据：{x} 条"), line("views", "{x} 次浏览", "没有浏览量数据：{x} 条")];
const log = n => Math.log10(n + 1);
const paint = c => c.svg.querySelectorAll("circle").forEach((n, i) => n.setAttribute("class", c.dots[i].r === c.hot ? "hot" : c.dots[i].on ? "" : "off"));
function drawDots(c, hit) {
  const { svg, key } = c, width = svg.clientWidth || svg.parentNode.clientWidth - 32, pad = 12, top = Math.max(3, Math.ceil(log(c.rows.at(-1)?.post[key] ?? 0) - .01));
  let step = 10, stacks, tall;
  // 点太多就画小一点，直到最高的一摞放得下
  for (; ; step--) {
    const cols = Math.floor((width - pad * 2) / step);
    stacks = new Map();
    for (const r of c.rows) {
      const i = Math.min(cols - 1, Math.floor(log(r.post[key]) / top * cols));
      if (!stacks.has(i)) stacks.set(i, []);
      stacks.get(i).push(r);
    }
    // 太高的一摞（比如点赞为 0 的），旁边有空位就多摞一列
    const cap = Math.floor(190 / step);
    for (const [i, list] of [...stacks]) {
      const n = Math.ceil(list.length / cap);
      if (n < 2 || i + n >= cols || Array.from({ length: n }, (_, k) => i + 1 + k).some(k => stacks.has(k))) continue;
      const each = Math.ceil(list.length / n);
      for (let k = 0; k < n; k++) stacks.set(i + k, list.slice(k * each, (k + 1) * each));
    }
    tall = Math.max(0, ...[...stacks.values()].map(s => s.length));
    if (step <= 3 || tall * step <= 190) break;
  }
  const height = Math.max(60, tall * step + 6), ok = new Set(hit);
  c.dots = [];
  for (const [i, list] of stacks) list.forEach((r, n) => c.dots.push({ r, x: pad + (i + .5) * step, y: height - (n + .5) * step, on: ok.has(r) }));
  c.dots.sort((a, b) => a.r.post[key] - b.r.post[key]);
  if (c.hot && !ok.has(c.hot)) c.hot = null;
  const every = Math.ceil(70 / (width / top));   // 太窄时隔几个写一个刻度
  svg.setAttribute("viewBox", `0 0 ${width} ${height + 22}`);
  svg.style.height = height + 22 + "px";
  svg.setAttribute("aria-label", svg.parentNode.querySelector("h3").textContent);
  svg.innerHTML = `<line x1="0" x2="${width}" y1="${height + .5}" y2="${height + .5}"/>`
    + Array.from({ length: top + 1 }, (_, i) => (top - i) % every ? "" : `<text x="${pad + Math.min(1, log(i ? 10 ** i : 0) / top) * (width - pad * 2)}" y="${height + 17}" text-anchor="${i === 0 ? "start" : i === top ? "end" : "middle"}">${num(i ? 10 ** i : 0)}</text>`).join("")
    + c.dots.map(d => `<circle cx="${d.x}" cy="${d.y}" r="${step * .42}"/>`).join("");
  paint(c);
  const lack = hit.filter(r => r.post[key] == null).length;
  svg.nextElementSibling.hidden = c.rows.length === rows.length;
  svg.nextElementSibling.textContent = lack ? t(c.lack, num(lack)) : "";
}
function warm(c, d) {
  c.hot = d?.r ?? null;
  paint(c);
  if (!d) return hideTip();
  const box = c.svg.getBoundingClientRect();
  showTip(box.left + d.x, box.top + d.y, t(c.tip, num(d.r.post[c.key])));
}
function nearest(c, e) {
  const box = c.svg.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
  let best = null, far = 24;
  for (const d of c.dots) { const l = d.on ? Math.hypot(d.x - x, d.y - y) : far; if (l < far) { far = l; best = d; } }
  return best;
}

function drawBars(group, keys, now, name, marks) {
  const box = $(`[data-group=${group}]`), most = Math.max(1, ...keys.map(k => now.get(k) ?? 0));
  box.classList.toggle("some", pick[group].size > 0);
  box.replaceChildren(...keys.map(k => {
    const n = now.get(k) ?? 0, b = button(group, String(k), name(k), n), bar = el("i");
    b.setAttribute("aria-pressed", pick[group].has(k));
    bar.style.height = n ? `max(3px, ${n / most * 100}%)` : 0;
    b.append(bar);
    return b;
  }));
  box.nextElementSibling.replaceChildren(...marks.map(([i, label, cls]) => {
    const s = el("span", cls, label);
    s.style.left = (cls === "first" ? 0 : cls === "last" ? 100 : (i + .5) / keys.length * 100) + "%";
    return s;
  }));
}
function dateMarks() {
  const { keys } = time, n = keys.length;
  if (n < 3) return keys.map((k, i) => [i, dateName(k, true)]);
  return [[0, dateName(keys[0], true), "first"], ...(n > 6 ? [[Math.floor(n / 2), dateName(keys[Math.floor(n / 2)], true)]] : []), [n - 1, dateName(keys[n - 1], true), "last"]];
}

// ---- 发帖人 ----
function drawPeople(people) {
  $("tbody").replaceChildren(...people.slice(0, shown).map(a => {
    const tr = el("tr"), who = el("td");
    const name = el("b", "", a.name);
    name.lang = "ja";
    who.append(name, el("span", "", a.handle));
    tr.append(who, el("td", "n", num(a.n)));
    return tr;
  }));
  $(".more").style.visibility = people.length > shown ? "" : "hidden";   // 只是看不见，位置还留着
}

function drawChips() {
  const chips = [];
  const chip = (label, off) => {
    const b = el("button", "", label + " ×");
    b.type = "button";
    b.setAttribute("aria-label", t("去掉条件：{x}", label));
    b.onclick = off;
    chips.push(b);
  };
  if (text) chip(`${t("搜索")}: ${text}`, clearText);
  for (const w of tiles) if (pick.words.has(w.ja)) chip(wordName(w), () => toggle("words", w.ja));
  for (const k of time.keys) if (pick.dates.has(k)) chip(dateName(k), () => toggle("dates", k));
  for (const h of [...pick.hours].sort((a, b) => a - b)) chip(hourName(h), () => toggle("hours", h));
  // 这一行总在，高度不变，下面的内容才不会跳；放不下时左右滑动
  const box = $(".chips"), more = chips.length > box.children.length;
  box.replaceChildren(...chips);
  if (more) box.scrollLeft = box.scrollWidth;
  $(".picks .hint").hidden = chips.length > 0;
  $(".picks .all").hidden = !chips.length;
}
function clearText() {
  const q = document.getElementById("q");
  q.value = "";
  q.dispatchEvent(new Event("input"));
}

function draw() {
  if (!root.classList.contains("open")) return;
  hideTip();
  // 重画后，键盘焦点留在原来的那一块上
  const at = document.activeElement, spot = root.contains(at) && at.dataset.k ? [at.parentNode.dataset.group, at.dataset.k] : null;
  root.lang = i18n.locale;
  root.setAttribute("aria-label", t("统计"));
  $(".close").setAttribute("aria-label", t("关闭"));
  for (const n of root.querySelectorAll("[data-w]")) n.textContent = t(n.dataset.w);
  const base = text ? rows.filter(r => scene.matches(r.post)) : rows, c = count(base, pick, time.keyOf);
  $("#s-posts").textContent = num(c.hit.length);
  $("#s-people").textContent = num(c.people.length);
  $("#s-views").textContent = num(c.views);
  drawChips();
  drawWords(c.words);
  for (const d of charts) drawDots(d, c.hit);
  drawBars("dates", time.keys, c.dates, dateName, dateMarks());
  drawBars("hours", Array.from({ length: 24 }, (_, h) => h), c.hours, hourName, [0, 6, 12, 18, 23].map(h => [h, h + ":00", h === 0 ? "first" : h === 23 ? "last" : ""]));
  drawPeople(c.people);
  // 每张图只占一个 Tab 位，图里用方向键移动
  for (const g of root.querySelectorAll("[data-group]")) {
    const list = [...g.children], now = spot?.[0] === g.dataset.group && list.find(b => b.dataset.k === spot[1]);
    for (const b of list) b.tabIndex = -1;
    if (list.length) (now || list[0]).tabIndex = 0;
    if (now) now.focus({ preventScroll: true });
    g.setAttribute("aria-label", g.parentNode.querySelector("h3").textContent);
  }
}

// ---- 筛选 ----
function send() {
  shown = PAGE;
  scene.filter(empty(pick) ? null : p => passes(rowOf.get(p), pick, time.keyOf));   // 随后收到 postsfound，再重画
}
function toggle(group, key) {
  if (!pick[group].delete(key)) pick[group].add(key);
  send();
}
addEventListener("postsfound", e => {
  if (e.detail.text !== text) shown = PAGE;
  text = e.detail.text;
  if (!e.detail.filtered) for (const k in pick) pick[k].clear();   // 可能是在菜单那边清除的
  draw();
});
root.addEventListener("click", e => {
  const b = e.target.closest("[data-k]");
  if (!b) return;
  const group = b.parentNode.dataset.group;
  toggle(group, group === "hours" ? Number(b.dataset.k) : b.dataset.k);
});
root.addEventListener("keydown", e => {
  const b = e.target.closest?.("[data-k]"), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  if (b) {
    const list = [...b.parentNode.children], to = list[list.indexOf(b) + step];
    if (to) { b.tabIndex = -1; to.tabIndex = 0; to.focus(); }
  } else if (e.target.dataset.dots) {
    const c = charts.find(c => c.svg === e.target), on = c.dots.filter(d => d.on), i = on.findIndex(d => d.r === c.hot);
    if (on.length) warm(c, on[i < 0 ? 0 : Math.max(0, Math.min(on.length - 1, i + step))]);
  } else return;
  e.preventDefault();
});
const about = b => { const r = b.getBoundingClientRect(); showTip(r.left + r.width / 2, r.top, b.dataset.name, b.dataset.n); };
root.addEventListener("pointerover", e => { const b = e.target.closest("[data-k]"); if (b && e.pointerType === "mouse") about(b); else if (!e.target.closest(".dots")) hideTip(); });
root.addEventListener("focusin", e => { if (e.target.dataset?.k && e.target.matches(":focus-visible")) about(e.target); });
root.addEventListener("pointerleave", hideTip);
root.addEventListener("scroll", hideTip, { passive: true });
for (const c of charts) {
  c.svg.addEventListener("pointermove", e => warm(c, nearest(c, e)));
  c.svg.addEventListener("pointerleave", () => warm(c, null));
  c.svg.addEventListener("blur", () => warm(c, null));
  c.svg.addEventListener("click", e => { const d = nearest(c, e); if (d) visit(d.r.post); });
  c.svg.addEventListener("keydown", e => { if (e.key === "Enter" && c.hot) visit(c.hot.post); });
}
$(".all").addEventListener("click", () => {
  for (const k in pick) pick[k].clear();
  if (text) clearText();
  send();
  $("h2").focus({ preventScroll: true });
});
$(".more").addEventListener("click", () => { shown += PAGE; draw(); });

// ---- 打开和关闭 ----
const narrow = () => innerWidth < NARROW;
function visit(p) {
  hideTip();
  if (narrow()) close();
  scene.open(p);
}
function fit() {
  if (!root.classList.contains("open")) return;
  scene.aside(narrow() ? 0 : root.offsetWidth);
  scene.pause(narrow());
  draw();
}
const menu = document.getElementById("menu"), sum = document.getElementById("sum");
// 看板开着时，“统计”按钮一直露在外面，再点一次就关
function mark(on) {
  menu.classList.toggle("counting", on);
  sum.setAttribute("aria-expanded", on);
}
export const flip = () => root.classList.contains("open") ? close() : open();
function open() {
  root.inert = false;
  root.classList.add("open");
  mark(true);
  fit();
  $("h2").focus({ preventScroll: true });
}
function close() {
  root.classList.remove("open");
  mark(false);
  root.inert = true;
  hideTip();
  scene.aside(0);
  scene.pause(false);
  (empty(pick) ? document.getElementById("logo") : sum).focus();
}
$(".close").addEventListener("click", close);
// 先放回停在中央的帖子，再按一次才关看板
addEventListener("keydown", e => {
  if (e.key === "Escape" && !e.isComposing && root.classList.contains("open") && !scene.held() && !document.querySelector("dialog[open]")) close();
}, true);
addEventListener("langchange", draw);
let waiting = 0;
addEventListener("resize", () => { waiting ||= requestAnimationFrame(() => { waiting = 0; fit(); }); });

// 样式到了才放进页面，免得闪一下没有样式的内容
await new Promise((done, fail) => {
  const css = Object.assign(el("link"), { rel: "stylesheet", href: new URL("stats.css", import.meta.url).href, onload: done, onerror: fail });
  document.head.append(css);
});
document.body.append(root, tip);
text = document.getElementById("q").value.trim();
$(".people").style.minHeight = 33 + 48 * Math.min(PAGE, new Set(rows.map(r => r.post.handle.toLowerCase())).size) + "px";   // 筛选后不缩短，滚动位置才不会跳
root.offsetWidth;   // 先按关着的样子排一次，滑入动画才会出现
