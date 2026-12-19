import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const code = readFileSync(new URL("popup.js", import.meta.url), "utf8");
async function open(own, reply, more = {}) {
  const line = { hidden: true }, ver = {}, asked = [], on = { addEventListener: (_, f) => { on.change = f; } }, saved = { off: more.off };
  await runInNewContext(code, {
    URL, chrome: { storage: { local: { get: async () => saved, set: async o => Object.assign(saved, o) } }, runtime: { getManifest: () => ({ version: own, ...more }) } },
    document: { querySelector: s => s === ".new" ? line : s === ".ver" ? ver : s === ".on" ? on : { href: "https://a.example/" } },
    fetch: async u => { asked.push(String(u)); if (!reply) throw new Error("断网"); return { json: async () => reply }; }
  });
  assert.equal(ver.textContent, own);
  return { shown: !line.hidden, href: line.href, asked, on, saved };
}

test("有新版本才提示", async () => {
  const at = version => ({ version, url: "/extension.zip" });
  const r = await open("0.9.0", at("0.10.0"));
  assert.deepEqual([r.shown, r.href, r.asked[0]], [true, "https://a.example/extension.zip", "https://a.example/extension.json"]);
  for (const v of ["0.9.0", "0.8.9", "<b>", undefined]) assert.equal((await open("0.9.0", at(v))).shown, false, String(v));
  assert.equal((await open("0.9.0", null)).shown, false, "连不上时不提示");
  assert.equal((await open("0.9.0", { version: "1.0.0", url: "javascript:alert(1)" })).shown, false);
  assert.equal((await open("0.9.0", at("1.0.0"), { update_url: "https://x" })).asked.length, 0, "商店版不用查");
});

test("开关默认打开，改动会记住", async () => {
  const { on, saved } = await open("0.9.0", null);
  assert.equal(on.checked, true);
  on.checked = false; on.change();
  assert.equal(saved.off, true);
  assert.equal((await open("0.9.0", null, { off: true })).on.checked, false);
});
