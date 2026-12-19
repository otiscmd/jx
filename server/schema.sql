CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,              -- X 的帖子编号，天然去重
  handle TEXT NOT NULL,
  name TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,         -- 发帖时间
  recorded_at TEXT NOT NULL,        -- 收录时间
  likes INTEGER, replies INTEGER,   -- 五种数字由插件从 X 页面读取
  views INTEGER, reposts INTEGER, bookmarks INTEGER,  -- 没读到就为空
  avatar TEXT, avatar_type TEXT,    -- 头像，base64
  via TEXT NOT NULL,                -- extension；长帖只核对了开头时加 -text，有数字时加 -stats。早期还有 link
  status TEXT NOT NULL DEFAULT 'pending'  -- pending / approved / rejected
);
CREATE INDEX IF NOT EXISTS posts_status ON posts (status, recorded_at);
CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id TEXT NOT NULL, reason TEXT NOT NULL, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS hits (who TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS hits_who ON hits (who, at);
