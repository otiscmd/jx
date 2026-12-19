// 开关：记在浏览器里，已打开的 X 页面会马上跟着变。默认打开
(async () => {
  const on = document.querySelector(".on");
  on.checked = !(await chrome.storage.local.get("off")).off;
  on.addEventListener("change", () => chrome.storage.local.set({ off: !on.checked }));
})();

// 打开小窗口时，向网站问一下最新版本，比自己新才提示。查不到就什么都不显示。
// 从应用商店装的会自动更新，不用提示；只有商店版的 manifest 里有 update_url
(async () => {
  const own = chrome.runtime.getManifest(), site = document.querySelector(".open").href;
  document.querySelector(".ver").textContent = own.version;
  if (own.update_url) return;
  try {
    const { version, url } = await (await fetch(new URL("extension.json", site), { cache: "no-store" })).json();
    const to = new URL(url, site);
    if (!/^https?:$/.test(to.protocol) || !/^\d+(\.\d+)*$/.test(version) || version.localeCompare(own.version, "en", { numeric: true }) <= 0) return;
    const a = document.querySelector(".new");
    a.href = to.href;
    a.hidden = false;
  } catch {}
})();
