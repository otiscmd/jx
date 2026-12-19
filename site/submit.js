// 弹框：添加帖子（安装插件）、说明、申请移除
(() => {
  const $ = id => document.getElementById(id), { t } = i18n;
  const say = (text, bad) => { $("msg").textContent = text; $("msg").classList.toggle("bad", !!bad); };

  $("add").addEventListener("click", () => $("plug").showModal());
  $("info").addEventListener("click", () => $("about").showModal());
  $("remove").addEventListener("click", () => { $("about").close(); say(""); $("box").showModal(); });   // 误关了再打开，填过的还在

  // 点 × 或弹框外面都能关。按下和松开都在外面才算，免得在框里选文字时拖出来误关
  for (const box of document.querySelectorAll("dialog")) {
    const outside = e => {
      const r = box.getBoundingClientRect();
      return e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    };
    let began = false;
    box.addEventListener("pointerdown", e => { began = outside(e); });
    box.addEventListener("click", e => { if (e.target.closest(".x") || (began && outside(e))) box.close(); });
  }

  $("form").addEventListener("submit", async e => {
    e.preventDefault();
    $("go").disabled = true;
    say(t("请稍候…"));
    try {
      const r = await fetch("/api/report", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: $("url").value.trim(), reason: $("reason").value }) })
        .catch(() => { throw new Error("连不上服务器，请稍后再试"); });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "服务器出错了，请稍后再试");
      $("url").value = $("reason").value = "";
      say(t("已收到申请，站长会处理。"));
    } catch (err) { say(t(err.message), true); }
    $("go").disabled = false;
  });
})();
