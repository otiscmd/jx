// 把插件文件夹打成 zip，供网页下载。文件很小，不压缩。name 为空时，文件直接放在最外层
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { crc32 } from "node:zlib";

export async function zipFolder(dir, name, edit = data => data) {
  const entries = (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter(e => e.isFile() && !e.name.startsWith(".") && !e.name.endsWith(".test.js"))
    .map(e => join(e.parentPath, e.name)).sort();
  const files = [], index = [];
  let at = 0;
  for (const path of entries) {
    const data = edit(await readFile(path), path), label = Buffer.from((name + path.slice(dir.length).replaceAll("\\", "/")).replace(/^\//, ""));
    const meta = Buffer.alloc(26);             // 两处表头里相同的部分
    meta.writeUInt16LE(20, 0);                 // 需要的版本 2.0
    meta.writeUInt16LE(0x800, 2);              // 文件名是 UTF-8
    meta.writeUInt16LE(0x21, 8);               // 日期固定为 1980-01-01
    meta.writeUInt32LE(crc32(data), 10);
    meta.writeUInt32LE(data.length, 14);
    meta.writeUInt32LE(data.length, 18);
    meta.writeUInt16LE(label.length, 22);
    files.push(Buffer.from("PK\x03\x04", "latin1"), meta, label, data);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    index.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), meta, tail, label);
    at += 30 + label.length + data.length;
  }
  const size = index.reduce((n, b) => n + b.length, 0), end = Buffer.alloc(22);
  end.write("PK\x05\x06", "latin1");
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...files, ...index, end]);
}

// 最新的插件版本和下载地址，插件的小窗口用它判断要不要提示更新。以后改从 GitHub 下载时，把 url 换成那边的地址
export async function latest(dir) {
  const { version } = JSON.parse(await readFile(join(dir, "manifest.json"), "utf8"));
  return JSON.stringify({ version, url: "/extension.zip" });
}
