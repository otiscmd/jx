// 网站地址。这里写本机的；发布时 cloudflare/build.js 会把它和 manifest.json 里的换成正式网址
const SITE = "http://localhost:4173";

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type !== "submit") return;
  (async () => {
    try {
      const r = await fetch(SITE + "/api/submit", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: msg.url, stats: msg.stats, text: msg.text, avatar: msg.avatar, via: "extension" })
      });
      const d = await r.json();
      reply(r.ok ? { result: d.result } : { error: d.error });
    } catch { reply({ error: "连不上存档网站" }); }
  })();
  return true;   // 稍后再回复
});
