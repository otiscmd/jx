(() => {
  const LABEL = { idle: "收录", busy: "收录中…", pending: "已提交", duplicate: "已在网站上" };

  function set(btn, state, text) {
    btn.dataset.state = state;
    btn.textContent = text || LABEL[state];
    btn.disabled = state === "busy";   // 提交过也可以再点，用来更新
  }

  async function send(btn, article) {
    const p = readPost(article);     // 点击时再读，数字是最新的
    if (!p) return set(btn, "error", "没读到帖子，请刷新");
    set(btn, "busy");
    // 长帖先展开，读到全文再提交
    const more = readPost.more(article);
    if (more?.tagName === "BUTTON") more.click();
    for (let i = 0; i < 30 && more?.tagName === "BUTTON" && readPost.more(article); i++) await new Promise(r => setTimeout(r, 100));
    if (btn.dataset.url !== p.url) return;
    if (readPost.more(article)) return set(btn, "error", "长帖请点进原帖再收录");
    let r;
    try { r = await chrome.runtime.sendMessage({ type: "submit", url: p.url, stats: readPost.stats(article), text: readPost.text(article), avatar: readPost.avatar(article) }); }
    catch { r = { error: "插件已更新，请刷新页面" }; }
    if (btn.dataset.url !== p.url) return;   // 等待期间这个位置换成了别的帖子
    if (r?.error) set(btn, "error", r.error); else set(btn, r.result);
  }

  function scan() {
    for (const article of document.querySelectorAll("article")) {
      const p = readPost(article);
      if (!p) continue;
      let btn = p.bar.querySelector(":scope > .archive-add");
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "archive-add";
        btn.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); send(btn, article); });
        p.bar.append(btn);
      }
      if (btn.dataset.url !== p.url) { btn.dataset.url = p.url; set(btn, "idle"); }
    }
  }

  let timer = 0;
  new MutationObserver(() => { timer ||= setTimeout(() => { timer = 0; scan(); }, 300); })
    .observe(document.body, { childList: true, subtree: true });
  scan();
})();
