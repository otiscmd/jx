// 让 Node 自带的 SQLite 拥有和 Cloudflare D1 一样的调用方式
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

export function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec(readFileSync(new URL("schema.sql", import.meta.url), "utf8"));
  const wrap = (st, args = []) => ({
    bind: (...a) => wrap(st, a),
    first: async () => st.get(...args) ?? null,
    all: async () => ({ results: st.all(...args) }),
    run: async () => ({ meta: { changes: Number(st.run(...args).changes) } })
  });
  return { prepare: sql => wrap(db.prepare(sql)) };
}
