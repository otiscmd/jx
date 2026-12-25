// 看板的词表、筛选和计数。不碰页面，方便单独测试
// 每个词：显示的日语原文、i18n.js 里的中文钥匙、算作提到的写法。只表示提到，不判断意思
export const WORDS = [
  ["南京", "南京", /南京/],
  ["虐殺", "屠杀", /虐殺|屠[殺杀]/],
  ["歴史", "历史", /[歴歷历]史/],
  ["侵略", "侵略", /侵略/],
  ["捏造", "捏造", /捏造|でっち(上|あ)げ/],
  ["嘘", "谎言", /嘘|ウソ|うそ/],
  ["証拠", "证据", /証拠|[證证]据/],
  ["慰安婦", "慰安妇", /慰安[婦妇]/],
  ["共産党", "共产党", /共[産产]党/],
  ["国民党", "国民党", /国民党/],
  ["被害", "受害", /被害/],
  ["30万", "30 万（遇难人数）", /(?<!\d)30万|三十万/],
  ["民間人", "平民", /民間人/],
  ["写真", "照片", /写真/],
  ["支那", "支那（对中国的蔑称）", /支那|シナ(?!リ)/],
  ["犯罪", "犯罪", /犯罪/],
  ["靖国", "靖国神社", /靖[国國]/],
  ["便衣兵", "便衣兵", /便衣兵/],
  ["感謝", "感谢", /感[謝谢]/],
  ["原爆", "原子弹爆炸", /原爆/],
  ["強制連行", "强征", /強制連行/],
  ["植民地", "殖民地", /[植殖]民地/],
  ["戦犯", "战犯", /[戦战]犯/],
  ["東京裁判", "东京审判", /東京裁判/],
  ["通州", "通州事件", /通州/],
  ["建国", "建国", /建国/],
  ["反日", "反日", /反日/],
  ["プロパガンダ", "宣传", /プロパガンダ/],
  ["731", "731 部队", /(?<!\d)731(?!\d)|七三一/],
  ["天安門", "天安门", /天安[門门]/],
  ["謝罪", "道歉", /謝罪/],
  ["百人斬り", "百人斩", /百人斬/],
  ["大東亜", "大东亚", /大東亜/]
].map(([ja, zh, re]) => ({ ja, zh, re }));

const HOUR = 3600e3, DAY = 24 * HOUR, BARS = 60;   // 日期图最多几根柱子

// 每条帖子先算好：提到哪些词、日本时间的日期和钟点
export function prepare(posts) {
  return posts.map(post => {
    const text = post.text.normalize("NFKC"), at = new Date(+new Date(post.createdAt) + 9 * HOUR).toISOString();
    return { post, words: new Set(WORDS.filter(w => w.re.test(text)).map(w => w.ja)), date: at.slice(0, 10), hour: Number(at.slice(11, 13)) };
  });
}

// 日期图用日、月还是年：选最细的一种，只要最近 60 格装得下九成帖子；再早的合成一根“更早”
export function timeline(rows) {
  if (!rows.length) return { unit: "day", keys: [], keyOf: () => null };
  const dates = rows.map(r => r.date).sort(), first = dates[0], last = dates.at(-1);
  const back = {
    day: n => new Date(+new Date(last) - n * DAY).toISOString().slice(0, 10),
    month: n => new Date(Date.UTC(+last.slice(0, 4), +last.slice(5, 7) - 1 - n, 1)).toISOString().slice(0, 7),
    year: n => String(+last.slice(0, 4) - n)
  }, size = { day: 10, month: 7, year: 4 };
  for (const unit in back) {
    const from = back[unit](BARS - 1), cut = d => d.slice(0, size[unit]);
    const recent = dates.filter(d => cut(d) >= from);
    if (recent.length < dates.length * .9 && unit !== "year") continue;
    const keys = [], start = cut(recent[0]);
    for (let n = 0; n < BARS; n++) { const k = back[unit](n); if (k < start) break; keys.unshift(k); }
    if (cut(first) < start) keys.unshift("earlier");
    return { unit, keys, keyOf: r => cut(r.date) < start ? "earlier" : cut(r.date) };
  }
}

// pick: { words, dates, hours } 三个 Set。词要同时提到；日期、钟点选几个算几个；三类条件都要满足
export const empty = pick => !pick.words.size && !pick.dates.size && !pick.hours.size;
export function passes(row, pick, keyOf, skip) {
  return [...pick.words].every(w => row.words.has(w))
    && (skip === "dates" || !pick.dates.size || pick.dates.has(keyOf(row)))
    && (skip === "hours" || !pick.hours.size || pick.hours.has(row.hour));
}

// 每个账号收录了几条，从多到少
function authors(rows) {
  const m = new Map();
  for (const { post } of rows) {
    const k = post.handle.toLowerCase();
    if (!m.has(k)) m.set(k, { name: post.name, handle: post.handle, n: 0 });
    m.get(k).n++;
  }
  return [...m.values()].sort((a, b) => b.n - a.n);
}

export function count(rows, pick, keyOf) {
  const hit = rows.filter(r => passes(r, pick, keyOf));
  const tally = (list, keys) => { const m = new Map(); for (const r of list) for (const k of keys(r)) m.set(k, (m.get(k) ?? 0) + 1); return m; };
  return {
    hit,
    people: authors(hit),
    views: hit.reduce((n, r) => n + (r.post.views ?? 0), 0),
    words: tally(hit, r => r.words),
    // 这两张图计数时不算自己的条件，才看得到还能选什么
    dates: tally(rows.filter(r => passes(r, pick, keyOf, "dates")), r => [keyOf(r)]),
    hours: tally(rows.filter(r => passes(r, pick, keyOf, "hours")), r => [r.hour])
  };
}

// 把一块长方形按数量分成小块，尽量接近正方形。items 要从大到小排好，least 是最小面积
export function treemap(items, width, height, least = 0) {
  const area = width * height, sum = items.reduce((n, i) => n + i.n, 0);
  const sized = items.map(i => ({ ...i, a: Math.max(i.n / sum * area, Math.min(least, area / items.length)) }));
  const scale = area / sized.reduce((n, i) => n + i.a, 0), out = [];
  for (const i of sized) i.a *= scale;
  let x = 0, y = 0, w = width, h = height;
  while (sized.length) {
    const side = Math.min(w, h), row = [];
    let total = 0, worst = Infinity;
    while (sized.length) {
      const all = total + sized[0].a, deep = all / side;
      const bad = Math.max(...[...row, sized[0]].map(i => Math.max(deep * deep / i.a, i.a / (deep * deep))));
      if (bad > worst) break;
      worst = bad; total = all;
      row.push(sized.shift());
    }
    const deep = total / side;
    let along = 0;
    for (const i of row) {
      const len = i.a / deep;
      out.push(w >= h ? { ...i, x, y: y + along, w: deep, h: len } : { ...i, x: x + along, y, w: len, h: deep });
      along += len;
    }
    if (w >= h) { x += deep; w -= deep; } else { y += deep; h -= deep; }
  }
  return out;
}
