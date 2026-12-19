// 从 X 的页面读出帖子链接、正文、数字和头像
var readPost = (() => {
  const WORDS = {
    replies: /repl|回复|回覆|返信|답글/i,
    reposts: /repost|retweet|转帖|转推|转发|轉發|轉推|リポスト|リツイート|재게시|리트윗/i,
    likes: /like|点赞|喜欢|喜歡|讚|いいね|마음/i,
    bookmarks: /bookmark|收藏|书签|書籤|ブックマーク|북마크/i,
    views: /view|观看|查看|浏览|觀看|查看|瀏覽|表示|조회/i
  };
  const own = (article, n) => n.closest("article") === article;

  // 互动栏的无障碍说明里有完整数字，例如“9 条回复、29 转帖、13076 次观看”
  function parseLabel(label) {
    const s = {};
    // 先去掉数字里的千位分隔符，再按“数字 + 它旁边的文字”切开
    const t = (label || "").replace(/(\d)[,.\u00a0\u202f](?=\d{3}(?!\d))/g, "$1");
    for (const part of t.split(/[、,，;]\s*/)) {
      const n = part.match(/\d+/);
      const k = n && Object.keys(WORDS).find(k => WORDS[k].test(part));
      if (k && !(k in s)) s[k] = Number(n[0]);
    }
    // X 会略去为 0 的项目；但只要有一项没认出来，就不猜。查看数有时放在别处，不能当成 0
    const parts = t.split(/[、,，;]\s*/).filter(p => /\d/.test(p)).length;
    if (parts && parts === Object.keys(s).length) for (const k in WORDS) if (k !== "views") s[k] ??= 0;
    return s;
  }

  function bar(article) {
    const groups = [...article.querySelectorAll('[role="group"]')].filter(g => own(article, g));
    return groups.find(g => /\d/.test(g.getAttribute("aria-label") || "")) || groups.find(g => g.querySelector('[data-testid="reply"]')) || null;
  }

  // 编辑过的帖子，时间上的链接末尾多一段 /history
  const parseLink = href => href?.match(/^(\/\w{1,15}\/status\/\d+)(?:\/history)?$/)?.[1] ?? null;
  function link(article) {
    const links = [...article.querySelectorAll('a[href*="/status/"]')].filter(a => own(article, a) && parseLink(a.getAttribute("href")));
    const a = links.find(a => a.querySelector("time")) || links[0];   // 带时间的链接是帖子自己的，不是引用的
    return a ? "https://x.com" + parseLink(a.getAttribute("href")) : null;
  }

  // 引用的帖子不算：它整块是一个 role="link" 的框。登录后的页面上，普通链接 <a> 也带这个标记，要排除在外
  const quoted = n => n.closest(':not(a)[role="link"]');
  // X 同时有新旧两种页面：旧版正文带 tweetText 标记，新版只有 lang 属性
  const body = article => [...article.querySelectorAll('[data-testid="tweetText"], div[lang][dir="auto"]')].find(n => own(article, n) && !quoted(n))
    // 都认不出时，取标了语言或文字方向的元素里最长的一段
    || [...article.querySelectorAll("[lang], [dir=auto]")].filter(n => own(article, n) && !quoted(n) && n.nodeName !== "BUTTON" && !n.closest('[role="group"]'))
      .sort((a, b) => b.textContent.length - a.textContent.length)[0] || null;
  // 长帖折叠时的“显示更多”：旧版在正文旁边，新版在正文里面
  const more = article => [...article.querySelectorAll('[data-testid="tweet-text-show-more-link"]')].find(n => own(article, n) && !quoted(n))
    || body(article)?.querySelector("button") || null;

  // 表情在页面上是图片，文字在 alt 里
  function text(article) {
    const n = body(article);
    const walk = n => n.nodeType === 3 ? n.data : n.nodeName === "IMG" ? n.alt : n.nodeName === "BR" ? "\n" : n.nodeName === "BUTTON" ? ""
      : n.nodeName === "A" && /^https?:/.test(n.textContent) ? n.textContent.replace(/…$/, "")
      : [...n.childNodes].map(walk).join("");
    return n ? walk(n).trim() : "";
  }

  // 头像地址。转发者、引用的帖子也有头像，所以优先取链接到作者主页的那个
  function avatar(article) {
    const home = link(article)?.match(/x\.com(\/\w+)\//)?.[1].toLowerCase();
    const imgs = [...article.querySelectorAll('img[src^="https://pbs.twimg.com/profile_images/"]')].filter(n => own(article, n) && !quoted(n));
    return (imgs.find(n => n.closest("a")?.getAttribute("href")?.toLowerCase() === home) || imgs[0])?.src ?? null;
  }

  // “23.9万 查看”“236.1K Views”“1,234 次观看”“23.9万 件の表示”
  const UNIT = { "": 1, k: 1e3, "천": 1e3, "万": 1e4, "萬": 1e4, "만": 1e4, m: 1e6, b: 1e9, "亿": 1e8, "億": 1e8, "억": 1e8 };
  function parseViews(t) {
    const m = t.trim().match(/^(\d[\d,]*(?:\.\d+)?)\s*([kmb천万萬만亿億억]?)\s*(?:次|件の|회)?\s*(?:views?|查看|观看|觀看|浏览|瀏覽|表示|조회수?)(?=$|[\s.。,，])/i);
    return m ? Math.round(Number(m[1].replace(/,/g, "")) * UNIT[m[2].toLowerCase()]) : null;
  }
  // 互动栏里没有查看数时，从按钮说明或发帖时间旁边读；后者是“23.9万”这样的约数
  function views(article) {
    const b = body(article);
    const rest = [...article.querySelectorAll("a, span, div, button")].filter(n => own(article, n) && !quoted(n) && !b?.contains(n));
    for (const n of rest) { const v = parseViews(n.getAttribute("aria-label") || ""); if (v != null) return v; }
    for (const n of rest) { const v = n.textContent.length < 40 ? parseViews(n.textContent) : null; if (v != null) return v; }
  }

  // 各个按钮自己的说明，例如“0 条回复。回复”“1,234 Likes. Like”。没有数字的不猜
  function parseButton(label) {
    const m = (label || "").match(/^(\d[\d,.\u00a0\u202f]*)\s*([^\d.。]+)/);
    const k = m && Object.keys(WORDS).find(k => k !== "views" && WORDS[k].test(m[2]));
    return k ? { [k]: Number(m[1].replace(/\D/g, "")) } : {};
  }

  return Object.assign(article => {
    const b = bar(article), url = link(article);
    return b && url ? { url, bar: b } : null;
  }, {
    parseLink, parseLabel, parseViews, parseButton, text, more, avatar,
    stats(article) {
      const b = bar(article), s = {};
      for (const n of b?.querySelectorAll("button[aria-label]") ?? []) Object.assign(s, parseButton(n.getAttribute("aria-label")));
      Object.assign(s, parseLabel(b?.getAttribute("aria-label")));   // 汇总说明更可靠，但互动全是 0 时可能是空的
      s.views ??= views(article);
      return s;
    }
  });
})();
