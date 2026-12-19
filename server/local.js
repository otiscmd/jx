// 本地启动：node server/local.js
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handle } from "./app.js";
import { openDb } from "./db.js";
import { fetchPost } from "./x.js";
import { latest, zipFolder } from "./zip.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SITE = join(ROOT, "site"), PRIVATE = process.env.DATA_DIR || join(ROOT, "private"), PORT = Number(process.env.PORT) || 4173;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml" };

mkdirSync(PRIVATE, { recursive: true });
const keyFile = join(PRIVATE, "admin-key.txt");
if (!existsSync(keyFile)) writeFileSync(keyFile, randomBytes(16).toString("hex") + "\n", { mode: 0o600 });
const ADMIN_KEY = readFileSync(keyFile, "utf8").trim();
const DB = openDb(join(PRIVATE, "archive.db"));

// 第一次启动时，放入一条虚构的示例帖子，免得页面是空的
if (!(await DB.prepare("SELECT COUNT(*) AS n FROM posts").first()).n) {
  const s = JSON.parse(readFileSync(new URL("seed.json", import.meta.url), "utf8"));
  const k = Object.keys(s);
  await DB.prepare(`INSERT INTO posts (${k.join()}) VALUES (${k.map(() => "?").join()})`).bind(...Object.values(s)).run();
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (url.pathname.startsWith("/api/")) {
      const chunks = [];
      let size = 0;
      for await (const c of req) { if ((size += c.length) > 400_000) { res.writeHead(413).end(); return; } chunks.push(c); }
      const r = await handle(new Request(url, {
        method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined
      }), { DB, ADMIN_KEY, IP: req.socket.remoteAddress, fetchPost });
      res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
      return;
    }
    if (url.pathname === "/extension.zip") {
      res.writeHead(200, { "content-type": "application/zip", "cache-control": "no-cache" }).end(await zipFolder(join(ROOT, "extension"), "archive-extension"));
      return;
    }
    if (url.pathname === "/extension.json") {
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-cache" }).end(await latest(join(ROOT, "extension")));
      return;
    }
    const file = normalize(join(SITE, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname)));
    if (!file.startsWith(SITE + sep) || !TYPES[extname(file)]) { res.writeHead(404).end("Not found"); return; }
    const data = await readFile(file).catch(() => null);
    if (!data) { res.writeHead(404).end("Not found"); return; }
    res.writeHead(200, { "content-type": TYPES[extname(file)], "cache-control": "no-cache" }).end(data);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(400);
    res.end();
  }
}).listen(PORT, "127.0.0.1", () => {
  console.log(`网站：  http://localhost:${PORT}/`);
  console.log(`审核页：http://localhost:${PORT}/admin.html（密钥在 private/admin-key.txt）`);
});
