// 左上角菜单：点标志展开或收起；搜索时，即使收起也保留搜索框
(() => {
  const $ = id => document.getElementById(id);
  const menu = $("menu"), q = $("q");

  // 同一时间只展开一个："find" 搜索框、"lang" 语言面板，或都不展开
  function show(panel) {
    menu.classList.toggle("finding", panel === "find");
    menu.classList.toggle("talking", panel === "lang");
    $("find").setAttribute("aria-expanded", panel === "find");
    $("lang").setAttribute("aria-expanded", panel === "lang");
  }
  // 收起其他的；正在搜索时回到搜索框，免得不知道为什么只剩几条
  const rest = () => show(q.value.trim() ? "find" : null);
  function toggle(open) {
    menu.classList.toggle("open", open);
    $("logo").setAttribute("aria-expanded", open);
    if (!open) flip(false);
    rest();
  }
  // 标语框翻面：背面是统计
  function flip(on) {
    $("motto").classList.toggle("flipped", on);
    const [front, back] = $("motto").children;
    front.ariaHidden = on;
    back.ariaHidden = !on;
  }
  const search = () => window.searchPosts?.(q.value);
  // 搜索或统计看板改了条件后，float.js 会告诉这里剩几条
  let now = { n: 0, text: "", filtered: false };
  function tell() {
    const found = now.n ? i18n.t("找到 {x} 条", now.n) : i18n.t("没有找到");
    $("count").textContent = now.text ? found : "";
    $("picked").textContent = now.filtered ? found : "";
    menu.classList.toggle("filtering", now.filtered);
  }
  addEventListener("postsfound", e => { now = e.detail; tell(); });

  $("logo").addEventListener("click", () => toggle(!menu.classList.contains("open")));
  $("motto").addEventListener("click", () => flip(!$("motto").classList.contains("flipped")));
  $("find").addEventListener("click", () => {
    if (menu.classList.contains("finding") && !q.value.trim()) return show(null);
    show("find");
    q.focus();
  });
  // 统计看板：页面加载完后，在后台同时取好这几个文件，点了才运行；不然第一次点要等它们一个接一个下载
  function fetchBoard() {
    for (const file of ["stats.js", "count.js", "stats.css"]) {
      const css = file.endsWith(".css");
      document.head.append(Object.assign(document.createElement("link"),
        { rel: css ? "preload" : "modulepreload", as: css ? "style" : "script", fetchPriority: "low", href: file }));
    }
  }
  if (document.readyState === "complete") fetchBoard(); else addEventListener("load", fetchBoard, { once: true });
  let loading = false;
  $("sum").addEventListener("click", async () => {
    if (loading) return;
    loading = true;
    $("sum").ariaBusy = true;   // 还没下载完就点了：图标闪动，表示正在打开
    try { const { flip } = await import("./stats.js"); toggle(false); flip(); } catch (e) { console.error("打不开统计", e); }
    loading = false;
    $("sum").ariaBusy = false;
  });
  $("unpick").addEventListener("click", () => { window.scene.filter(null); $("logo").focus(); });
  for (const id of ["add", "info"]) $(id).addEventListener("click", () => show(null));
  document.addEventListener("close", () => { if (!document.querySelector("dialog[open]")) rest(); }, true);
  q.addEventListener("input", search);
  $("clear").addEventListener("click", () => {
    q.value = "";
    search();
    if (menu.classList.contains("open")) q.focus(); else { toggle(false); $("logo").focus(); }
  });

  // 语言
  const langs = [...document.querySelectorAll("#langs button")];
  const mark = () => { for (const b of langs) b.setAttribute("aria-pressed", b.value === i18n.lang); tell(); };
  $("lang").addEventListener("click", () => { if (menu.classList.contains("talking")) rest(); else show("lang"); });
  for (const b of langs) b.addEventListener("click", () => i18n.set(b.value));
  addEventListener("langchange", mark);

  // 点别处、拖动空间、按 Esc 都会收起
  addEventListener("pointerdown", e => { if (!e.target.closest?.(".menu, dialog")) { q.blur(); toggle(false); } });
  addEventListener("keydown", e => {
    if (e.key !== "Escape" || e.isComposing || document.querySelector("dialog[open]")) return;
    if (menu.contains(document.activeElement)) $("logo").focus();
    toggle(false);
  });
})();
