import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { WORDS, prepare, timeline, passes, count, empty, treemap } from "../site/count.js";

const post = (text, createdAt = "2026-12-13T03:00:00.000Z", more) => ({ text, createdAt, handle: "@a", views: 10, ...more });
const none = () => ({ words: new Set(), dates: new Set(), hours: new Set() });

test("提到的词：认得几种写法，一条可以算进几个词", () => {
  const [a, b, c, d] = prepare([post("南京大虐殺はウソ、３０万人の証拠は？"), post("今日はいい天気"), post("130万人"), post("バカナシナリオ")]);
  assert.deepEqual([...a.words].sort(), ["30万", "南京", "嘘", "虐殺", "証拠"].sort());
  for (const r of [b, c, d]) assert.equal(r.words.size, 0);
});

test("日期和钟点按日本时间", () => {
  const [r] = prepare([post("", "2026-12-31T15:30:00.000Z")]);
  assert.deepEqual([r.date, r.hour], ["2027-01-01", 0]);
});

test("日期图：装得下就用日，零星的旧帖子合成“更早”，跨度大改用月、年", () => {
  const on = (...dates) => timeline(prepare(dates.map(d => post("", d + "T00:00:00Z"))));
  const days = on("2026-02-01", ...Array(20).fill("2026-12-01"), "2026-12-03");
  assert.equal(days.unit, "day");
  assert.deepEqual(days.keys, ["earlier", "2026-12-01", "2026-12-02", "2026-12-03"]);
  assert.equal(days.keyOf({ date: "2026-02-01" }), "earlier");
  assert.deepEqual(on("2026-01-31", "2026-03-31", "2026-08-31").keys.length, 8);
  assert.equal(on("2010-01-01", "2026-01-01").unit, "year");
  assert.deepEqual(timeline([]).keys, []);
});

test("筛选：词要同时提到，钟点选几个算几个，钟点图计数不算自己的条件", () => {
  const rows = prepare([post("南京 嘘", "2026-12-13T00:00:00Z"), post("南京", "2026-12-13T01:00:00Z", { handle: "@A", views: null }), post("嘘", "2026-12-14T01:00:00Z", { handle: "@b" })]);
  const { keyOf } = timeline(rows), pick = none();
  assert.ok(empty(pick));
  assert.deepEqual(count(rows, pick, keyOf).people.map(a => a.n), [2, 1]);
  pick.words.add("南京");
  assert.equal(count(rows, pick, keyOf).hit.length, 2);
  pick.hours.add(9);
  let c = count(rows, pick, keyOf);
  assert.deepEqual([c.hit.length, c.views, c.hours.get(9), c.hours.get(10), c.dates.get("2026-12-13")], [1, 10, 1, 1, 1]);
  pick.hours.add(10);
  assert.equal(count(rows, pick, keyOf).hit.length, 2);
  pick.words.add("嘘");
  assert.equal(count(rows, pick, keyOf).hit.length, 1);
  assert.ok(passes(rows[0], pick, keyOf));
  assert.equal(count([], none(), keyOf).hit.length, 0);
});

test("热力图：铺满、不重叠，小块不小于最小面积太多", () => {
  const out = treemap([28, 26, 10, 9, 9, 7, 3, 3, 3].map(n => ({ n })), 600, 300, 2500);
  assert.ok(Math.abs(out.reduce((s, i) => s + i.w * i.h, 0) - 180000) < 1);
  for (const [i, a] of out.entries()) {
    assert.ok(a.x > -.01 && a.y > -.01 && a.x + a.w < 600.01 && a.y + a.h < 300.01 && a.w * a.h > 2200);
    for (const b of out.slice(i + 1)) assert.ok(a.x + a.w < b.x + .01 || b.x + b.w < a.x + .01 || a.y + a.h < b.y + .01 || b.y + b.h < a.y + .01);
  }
  assert.deepEqual(treemap([], 600, 300), []);
});

test("看板和菜单的文字、每个词都有译文", async () => {
  const read = f => readFile(new URL("../site/" + f, import.meta.url), "utf8");
  const [words, stats, menu, html] = await Promise.all(["i18n.js", "stats.js", "menu.js", "index.html"].map(read));
  const used = [...WORDS.map(w => w.zh),
    ...[...(stats + menu).matchAll(/\bt\("([^"]+)"/g)].map(m => m[1]), ...[...stats.matchAll(/"([^"\n]*\{x\}[^"\n]*)"/g)].map(m => m[1]), ...[...stats.matchAll(/data-w="([^"]+)"/g)].map(m => m[1]),
    ...[...html.matchAll(/data-t>([^<]+)</g)].map(m => m[1])];
  assert.ok(used.length > 60);
  for (const zh of used) assert.ok(words.includes(`["${zh}",`), "缺译文：" + zh);
});
