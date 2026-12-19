// 把一条帖子画成 X 截图的样子
(() => {
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const GROK = svg("M17.500 6.500A7.500 7.500 0 0 0 5.500 15.500M6.500 17.500A7.500 7.500 0 0 0 18.500 8.500M2.500 21.500L21.500 2.500");
  const DOTS = svg("M5 12h.01M12 12h.01M19 12h.01").replace("<path", '<path stroke-width="3.600"');
  const GEAR = svg("M12 2.800l2.300 2.400 3.300-.6.6 3.300 2.900 1.600L19.600 12l1.500 2.500-2.900 1.600-.6 3.300-3.300-.6L12 21.200l-2.300-2.400-3.300.6-.6-3.300-2.900-1.600L4.400 12 2.900 9.500l2.900-1.600.6-3.300 3.300.6zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z");
  const SHARE = svg("M12 15V3.500M7.500 8L12 3.500 16.500 8M4 14v6h16v-6");
  const ICONS = {
    replies: svg("M10 4h4a7.500 7.500 0 0 1 1.500 14.800L10 21.500V19a7.500 7.500 0 0 1 0-15z"),
    reposts: svg("M2 9l4-4 4 4M6 5v12.500h7M22 15l-4 4-4-4M18 19V6.500h-7"),
    likes: svg("M12 20.500S3 15.500 3 9.300C3 6.300 5.200 4.500 7.600 4.500c1.900 0 3.500 1.100 4.400 2.800.9-1.700 2.500-2.800 4.400-2.800C18.800 4.500 21 6.300 21 9.300c0 6.200-9 11.200-9 11.200z"),
    bookmarks: svg("M5.500 3.500h13v17.500L12 16.300 5.500 21z")
  };
  // 审核页没有载入 i18n.js，固定用中文
  const t = (zh, x) => window.i18n ? i18n.t(zh, x) : zh.replace("{x}", x), locale = () => window.i18n?.locale ?? "zh-CN";
  const num = n => n.toLocaleString(locale(), n >= 10000 ? { notation: "compact", maximumFractionDigits: 1 } : {});

  // 按看网页的人所在的时区显示，和 X 一样
  const when = iso => {
    const d = new Date(iso);
    return d.toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit", hour12: /^(zh|en|ja|ko)/.test(locale()) }) + " · "
      + d.toLocaleDateString(locale(), { year: "numeric", month: "long", day: "numeric" });
  };

  // 卡片上除正文以外的文字，换语言时重写
  function label(n) {
    const p = n.post, $ = s => n.querySelector(s);
    $(".trans b").textContent = t("显示翻译");
    $(".time span").textContent = when(p.createdAt);
    $(".time").title = t("数据记录于 {x}", new Date(p.recordedAt).toLocaleDateString(locale()));
    if (p.views != null) { $(".views b").textContent = num(p.views); $(".views i").textContent = t("查看"); }
    for (const s of n.querySelectorAll("[data-n]")) s.lastChild.data = num(p[s.dataset.n]);
  }
  addEventListener("langchange", () => document.querySelectorAll(".post").forEach(label));

  // 固定文字标上 translate="no"，浏览器翻译时只翻帖子
  window.makeCard = p => {
    const n = document.createElement("article");
    n.className = "post";
    n.innerHTML = `<div class="sheet"><div class="who"><div class="face"></div><div class="id"><div class="name"></div><div class="handle" translate="no"></div></div><div class="tools">${GROK}${DOTS}</div></div>
      <div class="trans" translate="no">${GROK}<b></b>${GEAR}</div><p class="text" lang="ja"></p>
      <p class="time" translate="no"><span></span><span class="views"> · <b></b> <i></i></span></p><div class="stats" translate="no"></div></div><i class="dot"></i>`;
    const $ = s => n.querySelector(s);
    // 头像可以是地址，也可以是稍后才到的地址；没到之前是灰色圆
    Promise.resolve(p.avatar).then(src => {
      if (!src) return;
      const img = new Image();
      img.className = "face"; img.alt = ""; img.src = src;
      $(".face").replaceWith(img);
    });
    $(".name").textContent = p.name;
    $(".handle").textContent = p.handle;
    $(".text").textContent = p.text;
    if (p.views == null) $(".views").remove();
    for (const k in ICONS) {
      if (p[k] == null) continue;      // 没拿到的数字不显示
      const s = document.createElement("span");
      s.innerHTML = ICONS[k];
      s.dataset.n = k;
      s.append("");
      $(".stats").append(s);
    }
    $(".stats").insertAdjacentHTML("beforeend", `<span>${SHARE}</span>`);
    n.post = p;
    label(n);
    return n;
  };
})();
