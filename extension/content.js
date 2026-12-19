(() => {
  const SITE = "http://localhost:4173";   // 发布时会换成正式网址
  const LABEL = { idle: "收录", busy: "收录中…", pending: "已提交", duplicate: "已在网站上" };

  function set(btn, state, text) {
    btn.dataset.state = state;
    btn.textContent = text || LABEL[state];
    btn.disabled = state === "busy";   // 提交过也可以再点，用来更新
  }

  // 第一次使用时，先说清楚会发送什么，同意后才发送；只问一次
  async function agreed() {
    if ((await chrome.storage.local.get("agreed")).agreed) return true;
    const box = document.createElement("dialog");
    box.className = "archive-ask";
    box.lang = "zh-CN";
    box.innerHTML = `<h2>收录这条帖子？</h2>
      <p>点“收录”时，插件会把<b>这条帖子</b>的链接、正文、互动数字和头像地址发送到存档网站，审核通过后公开显示。</p>
      <p>除此之外，不发送任何其他信息。</p>
      <p><a href="${SITE}/privacy.html" target="_blank" rel="noopener">隐私说明</a></p>
      <form method="dialog"><button value="no" autofocus>取消</button><button value="yes">同意并收录</button></form>`;
    document.body.append(box);
    box.showModal();
    await new Promise(r => box.addEventListener("close", r, { once: true }));
    box.remove();
    if (box.returnValue !== "yes") return false;
    await chrome.storage.local.set({ agreed: true });
    return true;
  }

  async function send(btn, article) {
    try { if (!await agreed()) return; }
    catch { return set(btn, "error", "插件已更新，请刷新页面"); }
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

  // 小窗口里的开关：关掉后隐藏按钮，也不再读取页面
  let off = true;
  function turn(v) {
    off = v;
    document.documentElement.toggleAttribute("data-archive-off", off);
    scan();
  }

  function scan() {
    if (off) return;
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
  chrome.storage.onChanged.addListener(c => { if (c.off) turn(!!c.off.newValue); });
  chrome.storage.local.get("off").then(r => turn(!!r.off));
})();
