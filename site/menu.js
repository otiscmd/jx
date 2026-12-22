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
  function search() {
    const text = q.value.trim(), n = window.searchPosts?.(text);
    $("count").textContent = !text || n === undefined ? "" : n ? i18n.t("找到 {x} 条", n) : i18n.t("没有找到");
  }

  $("logo").addEventListener("click", () => toggle(!menu.classList.contains("open")));
  $("motto").addEventListener("click", () => flip(!$("motto").classList.contains("flipped")));
  $("find").addEventListener("click", () => {
    if (menu.classList.contains("finding") && !q.value.trim()) return show(null);
    show("find");
    q.focus();
  });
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
  const mark = () => { for (const b of langs) b.setAttribute("aria-pressed", b.value === i18n.lang); search(); };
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
