// 发布前由 wrangler 自动运行：把插件打包成 site/extension.zip，里面的网址从本机换成正式网址；
// 再把最新版本号写到 site/extension.json，供插件检查更新
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { latest, zipFolder } from "../server/zip.js";

const ONLINE = "https://jx.otiscmd.workers.dev";
const at = path => fileURLToPath(new URL(path, import.meta.url));

export const onlineZip = site => zipFolder(at("../extension"), "archive-extension", (data, path) =>
  /\.(js|json|html)$/.test(path) ? Buffer.from(data.toString().replaceAll("http://localhost:4173", site)) : data);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(at("../site/extension.zip"), await onlineZip(ONLINE));
  await writeFile(at("../site/extension.json"), await latest(at("../extension")));
}
