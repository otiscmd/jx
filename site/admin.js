(() => {
  const $ = id => document.getElementById(id);
  const TABS = { pending: "待审核", approved: "已上墙", rejected: "已拒绝", reports: "移除申请" };
  const EMPTY = { pending: "没有待审核的帖子。", approved: "还没有上墙的帖子。", rejected: "没有拒绝过帖子。", reports: "没有移除申请。" };
  let key = sessionStorage.getItem("key") || "", tab = "pending", query = "", turn = 0, shownAt = 0;   // 关掉标签页就要重新输入密钥

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const say = (t, bad) => { $("msg").textContent = t; $("msg").classList.toggle("bad", !!bad); };

  async function api(path, data) {
    let r;
    try {
      r = await fetch("/api/admin/" + path, {
        method: data ? "POST" : "GET",
        headers: { authorization: "Bearer " + key, ...(data && { "content-type": "application/json" }) },
        body: data && JSON.stringify(data)
      });
    } catch { throw new Error("连不上服务器"); }
    const d = await r.json();
    if (r.status === 401) { key = ""; sessionStorage.removeItem("key"); showLogin(); }
    if (!r.ok) throw new Error(d.error);
    return d;
  }
  function showLogin() { $("login").hidden = false; $("search").hidden = $("tabs").hidden = true; $("list").replaceChildren(); }

  function button(text, cls, path, action) {
    const b = el("button", cls, text);
    b.onclick = async () => {
      if (Date.now() - shownAt < 400) return;   // 下一条会补到鼠标底下，双击时别把它也处理了
      b.disabled = true;
      try { await api(path, { action }); await load(); shownAt = Date.now(); } catch (e) { say(e.message, true); b.disabled = false; }
    };
    return b;
  }

  function item(p, rep) {
    const n = el("section", "item"), bar = el("div", "bar"), acts = el("div", "acts"), path = "posts/" + p.id;
    const lack = Object.entries({ views: "查看", replies: "回复", reposts: "转发", likes: "点赞", bookmarks: "收藏" }).filter(([k]) => p[k] == null).map(([, t]) => t);
    const extra = (lack.length ? `没读到：${lack.join("、")}。` : "")
      + (p.via?.includes("-stats") ? "数字由投稿人的插件读取，未经核对。" : "")
      + (p.via?.includes("-text") ? "长帖：只核对了开头，后面的正文由插件提供，通过前请对照原帖。" : "");
    bar.append(acts, el("p", "info", rep ? `${new Date(rep.at).toLocaleString("zh-CN")} 申请`
      : `${new Date(p.recordedAt).toLocaleString("zh-CN")} 收录。${query ? `现在在“${TABS[p.status]}”。` : ""}${extra}`));
    if (rep) bar.append(el("p", "reason", "理由：" + rep.reason));
    if (rep) acts.append(button("移除帖子", "main", path, "rejected"), button("保留帖子", "", "reports/" + rep.reportId, "dismiss"));
    else {
      if (p.status !== "approved") acts.append(button("通过", "main", path, "approved"));
      if (p.status !== "rejected") acts.append(button(p.status === "approved" ? "移除" : "拒绝", "", path, "rejected"));
    }
    const a = el("a", "", "查看原帖");
    a.href = p.url; a.target = "_blank"; a.rel = "noopener noreferrer";
    acts.append(a);
    n.append(bar, makeCard(p));
    return n;
  }

  async function load() {
    const mine = ++turn, reports = !query && tab === "reports";
    const { posts, counts } = await api("posts?" + new URLSearchParams(query ? { url: query } : { status: reports ? "pending" : tab }));
    const items = reports ? (await api("reports")).reports.map(r => item(r.post, r)) : posts.map(p => item(p));
    if (mine !== turn) return;   // 已经切到别处了
    $("login").hidden = true;
    $("search").hidden = $("tabs").hidden = false;
    $("tabs").replaceChildren(...Object.entries(TABS).map(([k, t]) => {
      const b = el("button", "", `${t} ${counts[k] ?? 0}`);
      b.setAttribute("aria-pressed", !query && k === tab);
      if (query && posts[0]?.status === k) b.setAttribute("aria-current", "true");
      b.onclick = () => { tab = k; query = $("q").value = ""; load().catch(e => say(e.message, true)); };
      return b;
    }));
    $("list").replaceChildren(...items);
    say(items.length ? "" : query ? "没有收录过这条帖子。" : EMPTY[tab]);
  }

  $("login").onsubmit = e => {
    e.preventDefault();
    key = $("key").value.trim();
    load().then(() => { sessionStorage.setItem("key", key); $("key").value = ""; }).catch(err => say(err.message, true));
  };
  const search = () => {
    query = $("q").value.trim();
    load().catch(e => { if (query) $("list").replaceChildren(); say(e.message, true); });
  };
  $("search").onsubmit = e => { e.preventDefault(); search(); };
  $("q").oninput = () => { if (query && !$("q").value.trim()) search(); };   // 清空就回到原来的列表
  if (key) load().catch(e => say(e.message, true)); else showLogin();
})();
