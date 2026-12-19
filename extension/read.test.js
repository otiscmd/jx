import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { parseLink, parseLabel, parseViews, parseButton } = new Function(readFileSync(new URL("read.js", import.meta.url), "utf8") + ";return readPost")();

test("读出各种语言的完整数字", () => {
  const all = { replies: 214, reposts: 14, likes: 26, bookmarks: 12, views: 236158 };
  assert.deepEqual(parseLabel("214 条回复、14 转帖、26 次点赞、12 次收藏、236158 次观看"), all);
  assert.deepEqual(parseLabel("214 replies, 14 reposts, 26 likes, 12 bookmarks, 236158 views"), all);
  assert.deepEqual(parseLabel("214 replies, 14 reposts, 26 likes, 12 bookmarks, 236,158 views"), all);
  assert.deepEqual(parseLabel("214 件の返信、14 件のリポスト、26 件のいいね、12 件のブックマーク、236158 件の表示"), all);
});
test("略去的项目是 0，认不出的不猜", () => {
  assert.deepEqual(parseLabel("1 reply, 50 views"), { replies: 1, views: 50, reposts: 0, likes: 0, bookmarks: 0 });
  assert.deepEqual(parseLabel("5 foo, 50 views"), { views: 50 });
  assert.deepEqual(parseLabel(""), {});
});
test("互动栏里没有查看数时不当成 0", () => {
  assert.deepEqual(parseLabel("40 条回复、99 转帖、789 次点赞、589 次收藏"), { replies: 40, reposts: 99, likes: 789, bookmarks: 589 });
});
test("从发帖时间旁边读查看数", () => {
  for (const [t, n] of [["23.9万 查看", 239000], ["23.9万浏览", 239000], ["236.1K Views", 236100], ["1,234 次观看", 1234], ["13197 次观看. 查看帖子分析", 13197], ["1.2M Views", 1200000], ["23.9万 件の表示", 239000], ["1 View", 1]])
    assert.equal(parseViews(t), n, t);
  for (const t of ["查看", "3:42 · 2026年12月14日", "40 条回复。回复", "查看 3 条回复", "12 views of Tokyo tower text".replace("views", "viewpoints")]) assert.equal(parseViews(t), null, t);
});
test("从各个按钮读数字", () => {
  for (const [t, r] of [["0 条回复。回复", { replies: 0 }], ["0 次转帖。转帖", { reposts: 0 }], ["1,234 Likes. Like", { likes: 1234 }], ["0 次加入书签。加入书签", { bookmarks: 0 }], ["回复", {}], ["分享", {}], ["", {}]])
    assert.deepEqual(parseButton(t), r, t);
});
test("认出帖子链接，编辑过的也算", () => {
  for (const [t, r] of [["/a_b/status/123", "/a_b/status/123"], ["/a_b/status/123/history", "/a_b/status/123"], ["/a_b/status/123/photo/1", null], ["/a_b/status/123/analytics", null], ["/a_b", null], [null, null]])
    assert.equal(parseLink(t), r, t);
});
