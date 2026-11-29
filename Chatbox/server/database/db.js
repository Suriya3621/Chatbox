const mysql = require("mysql2/promise");
const { Pool: PgPool, types: pgTypes } = require("pg");
const config = require("./config");

// Smart Fallback In-Memory Engine for when MySQL server is offline/not running
class MemoryDatabase {
  constructor() {
    this.users = new Map(); // id -> { id, name }
    this.messages = new Map(); // id -> { id, user_id, room_code, msg, reply_to_id, timestamp, is_pinned }
    this.reactions = new Map(); // id -> { id, message_id, user_id, emoji, created_at }
    this.announcements = new Map(); // id -> { id, title, message, type, is_active, created_at }

    this.userIdCounter = 1;
    this.messageIdCounter = 1;
    this.reactionIdCounter = 1;
    this.announcementIdCounter = 1;
  }

  async executeQuery(sql, params = []) {
    const s = sql.trim().replace(/\s+/g, " ");

    // SELECT 1 / health
    if (/^SELECT\s+1/i.test(s)) {
      return [{ 1: 1 }];
    }

    // CREATE / ALTER / DROP schema statements
    if (/^(CREATE|ALTER|DROP)\s+/i.test(s)) {
      return { affectedRows: 0 };
    }

    // USER QUERIES
    // SELECT COUNT(*) AS total FROM user
    if (/^SELECT COUNT\(\*\)\s+AS\s+total\s+FROM user/i.test(s)) {
      return [{ total: this.users.size }];
    }

    // SELECT id, name FROM user WHERE name = ?
    if (/^SELECT .* FROM user WHERE name = \?/i.test(s)) {
      const targetName = params[0];
      const match = Array.from(this.users.values()).find(
        (u) => u.name.toLowerCase() === String(targetName).toLowerCase()
      );
      return match ? [{ ...match }] : [];
    }

    // SELECT id, name FROM user WHERE id = ?
    if (/^SELECT .* FROM user WHERE id = \?/i.test(s)) {
      const id = Number(params[0]);
      const match = this.users.get(id);
      return match ? [{ ...match }] : [];
    }

    // SELECT id, name FROM user (all / order by / limit)
    if (/^SELECT .* FROM user(\s+ORDER BY|\s+LIMIT|$)/i.test(s)) {
      return Array.from(this.users.values()).map((u) => ({ ...u }));
    }

    // INSERT INTO user (name) VALUES (?)
    if (/^INSERT INTO user\s*\(name\)\s*VALUES/i.test(s)) {
      const name = String(params[0]).trim();
      const id = this.userIdCounter++;
      const user = { id, name };
      this.users.set(id, user);
      return { insertId: id, affectedRows: 1 };
    }

    // DELETE FROM user WHERE id = ?
    if (/^DELETE FROM user WHERE id = \?/i.test(s)) {
      const id = Number(params[0]);
      const exists = this.users.has(id);
      this.users.delete(id);
      return { affectedRows: exists ? 1 : 0 };
    }

    // MESSAGE QUERIES
    // SELECT COUNT(*) AS total FROM message WHERE user_id = ?
    if (/^SELECT COUNT\(\*\)\s+AS\s+total\s+FROM message WHERE user_id = \?/i.test(s)) {
      const uid = Number(params[0]);
      const count = Array.from(this.messages.values()).filter((m) => m.user_id === uid).length;
      return [{ total: count }];
    }

    // SELECT COUNT(*) AS total FROM message
    if (/^SELECT COUNT\(\*\)\s+AS\s+total\s+FROM message/i.test(s)) {
      return [{ total: this.messages.size }];
    }

    // GROUP BY room_code for rooms overview
    if (/FROM message\s+GROUP BY room_code/i.test(s)) {
      const roomMap = new Map();
      for (const m of this.messages.values()) {
        const rc = m.room_code;
        if (!roomMap.has(rc)) {
          roomMap.set(rc, { room_code: rc, message_count: 0, last_active: m.timestamp });
        }
        const entry = roomMap.get(rc);
        entry.message_count++;
        if (new Date(m.timestamp) > new Date(entry.last_active)) {
          entry.last_active = m.timestamp;
        }
      }
      return Array.from(roomMap.values()).sort(
        (a, b) => new Date(b.last_active) - new Date(a.last_active)
      );
    }

    // UPDATE message SET is_pinned = ? WHERE id = ?
    if (/^UPDATE message SET is_pinned\s*=\s*\?\s*WHERE id\s*=\s*\?/i.test(s)) {
      const [val, id] = params;
      const m = this.messages.get(Number(id));
      if (m) {
        m.is_pinned = Boolean(val);
        return { affectedRows: 1 };
      }
      return { affectedRows: 0 };
    }

    // SEARCH messages: WHERE m.room_code = ? AND m.msg LIKE ?
    if (/FROM message m .* WHERE m\.room_code = \? AND m\.msg LIKE \?/i.test(s)) {
      const [roomCode, pattern] = params;
      const term = String(pattern).replace(/%/g, "").toLowerCase();
      const roomMessages = Array.from(this.messages.values())
        .filter((m) => m.room_code === Number(roomCode) && m.msg.toLowerCase().includes(term))
        .sort((a, b) => (a.id > b.id ? 1 : -1));

      return roomMessages.map((m) => {
        const user = this.users.get(m.user_id);
        return {
          id: m.id,
          user_id: m.user_id,
          user_name: user ? user.name : "Deleted User",
          room_code: m.room_code,
          msg: m.msg,
          reply_to_id: m.reply_to_id,
          timestamp: m.timestamp,
          is_pinned: m.is_pinned || false,
        };
      });
    }

    // INSERT INTO message (user_id, room_code, msg, reply_to_id) VALUES (?, ?, ?, ?)
    if (/^INSERT INTO message/i.test(s)) {
      const [user_id, room_code, msg, reply_to_id] = params;
      const id = this.messageIdCounter++;
      const message = {
        id,
        user_id: Number(user_id),
        room_code: Number(room_code),
        msg: String(msg),
        reply_to_id: reply_to_id ? Number(reply_to_id) : null,
        timestamp: new Date().toISOString(),
        is_pinned: false,
      };
      this.messages.set(id, message);
      return { insertId: id, affectedRows: 1 };
    }

    // SELECT message by msg
    if (/^SELECT .* FROM message WHERE msg = \?/i.test(s)) {
      const targetMsg = String(params[0]);
      return Array.from(this.messages.values()).filter((m) => m.msg === targetMsg);
    }

    // SELECT message by id
    if (/^SELECT .* FROM message WHERE id = \?/i.test(s)) {
      const id = Number(params[0]);
      const match = this.messages.get(id);
      return match ? [{ ...match }] : [];
    }

    // SELECT message by user_id
    if (/^SELECT .* FROM message WHERE user_id = \?/i.test(s)) {
      const uid = Number(params[0]);
      return Array.from(this.messages.values()).filter((m) => m.user_id === uid);
    }

    // SELECT m.msg, COALESCE(u.name, 'User') AS user_name FROM message m LEFT JOIN user u ON m.user_id = u.id WHERE m.id = ?
    if (/FROM message m .* WHERE m\.id = \?/i.test(s)) {
      const id = Number(params[0]);
      const m = this.messages.get(id);
      if (!m) return [];
      const user = this.users.get(m.user_id);
      return [
        {
          id: m.id,
          msg: m.msg,
          user_name: user?.name || "User",
        },
      ];
    }

    // SELECT messages by room: WHERE m.room_code = ?
    if (/FROM message m .* WHERE m\.room_code = \?/i.test(s)) {
      const roomCode = Number(params[0]);
      const roomMessages = Array.from(this.messages.values())
        .filter((m) => m.room_code === roomCode)
        .sort((a, b) => (a.id > b.id ? 1 : -1));

      return roomMessages.map((m) => {
        const user = this.users.get(m.user_id);
        let reply_to_msg = null;
        let reply_to_user_name = null;
        if (m.reply_to_id) {
          const replyMsg = this.messages.get(m.reply_to_id);
          if (replyMsg) {
            reply_to_msg = replyMsg.msg;
            const replyUser = this.users.get(replyMsg.user_id);
            reply_to_user_name = replyUser?.name || "User";
          }
        }
        return {
          id: m.id,
          user_id: m.user_id,
          user_name: user ? user.name : "Deleted User",
          room_code: m.room_code,
          msg: m.msg,
          reply_to_id: m.reply_to_id,
          reply_to_msg,
          reply_to_user_name,
          timestamp: m.timestamp,
          is_pinned: m.is_pinned || false,
        };
      });
    }

    // DELETE FROM message WHERE id = ?
    if (/^DELETE FROM message WHERE id = \?/i.test(s)) {
      const id = Number(params[0]);
      const exists = this.messages.has(id);
      this.messages.delete(id);
      for (const [rId, r] of this.reactions.entries()) {
        if (r.message_id === id) this.reactions.delete(rId);
      }
      return { affectedRows: exists ? 1 : 0 };
    }

    // DELETE FROM message WHERE user_id = ?
    if (/^DELETE FROM message WHERE user_id = \?/i.test(s)) {
      const uid = Number(params[0]);
      let count = 0;
      for (const [id, m] of this.messages.entries()) {
        if (m.user_id === uid) {
          this.messages.delete(id);
          count++;
        }
      }
      return { affectedRows: count };
    }

    // DELETE FROM message WHERE room_code = ?
    if (/^DELETE FROM message WHERE room_code = \?/i.test(s)) {
      const rc = Number(params[0]);
      let count = 0;
      for (const [id, m] of this.messages.entries()) {
        if (m.room_code === rc) {
          this.messages.delete(id);
          count++;
        }
      }
      return { affectedRows: count };
    }

    // REACTION QUERIES
    // DELETE FROM reaction WHERE message_id IN (SELECT id FROM message WHERE user_id = ?) OR user_id = ?
    if (/DELETE FROM reaction WHERE message_id IN.*user_id = \?.*OR user_id = \?/i.test(s)) {
      const uid = Number(params[0]);
      const userMsgIds = new Set(
        Array.from(this.messages.values())
          .filter((m) => m.user_id === uid)
          .map((m) => m.id)
      );
      let count = 0;
      for (const [id, r] of this.reactions.entries()) {
        if (r.user_id === uid || userMsgIds.has(r.message_id)) {
          this.reactions.delete(id);
          count++;
        }
      }
      return { affectedRows: count };
    }

    // SELECT message_id, user_id, emoji FROM reaction WHERE message_id IN (?)
    if (/FROM reaction WHERE message_id IN/i.test(s)) {
      let ids = params[0];
      if (!Array.isArray(ids)) ids = [ids];
      const idSet = new Set(ids.map(Number));
      return Array.from(this.reactions.values()).filter((r) => idSet.has(r.message_id));
    }

    // SELECT id FROM reaction WHERE message_id = ? AND user_id = ? AND emoji = ?
    if (/FROM reaction WHERE message_id = \? AND user_id = \? AND emoji = \?/i.test(s)) {
      const [msgId, uId, emoji] = params;
      const match = Array.from(this.reactions.values()).find(
        (r) => r.message_id === Number(msgId) && r.user_id === Number(uId) && r.emoji === emoji
      );
      return match ? [match] : [];
    }

    // SELECT emoji, user_id FROM reaction WHERE message_id = ?
    if (/FROM reaction WHERE message_id = \?/i.test(s)) {
      const msgId = Number(params[0]);
      return Array.from(this.reactions.values()).filter((r) => r.message_id === msgId);
    }

    // INSERT INTO reaction (message_id, user_id, emoji) VALUES (?, ?, ?)
    if (/^INSERT INTO reaction/i.test(s)) {
      const [message_id, user_id, emoji] = params;
      const id = this.reactionIdCounter++;
      this.reactions.set(id, {
        id,
        message_id: Number(message_id),
        user_id: Number(user_id),
        emoji: String(emoji),
        created_at: new Date().toISOString(),
      });
      return { insertId: id, affectedRows: 1 };
    }

    // DELETE FROM reaction WHERE id = ?
    if (/^DELETE FROM reaction WHERE id = \?/i.test(s)) {
      const id = Number(params[0]);
      const exists = this.reactions.has(id);
      this.reactions.delete(id);
      return { affectedRows: exists ? 1 : 0 };
    }

    // DELETE FROM reaction WHERE user_id = ?
    if (/^DELETE FROM reaction WHERE user_id = \?/i.test(s)) {
      const uid = Number(params[0]);
      let count = 0;
      for (const [id, r] of this.reactions.entries()) {
        if (r.user_id === uid) {
          this.reactions.delete(id);
          count++;
        }
      }
      return { affectedRows: count };
    }

    // DELETE FROM reaction WHERE message_id = ?
    if (/^DELETE FROM reaction WHERE message_id = \?/i.test(s)) {
      const mid = Number(params[0]);
      let count = 0;
      for (const [id, r] of this.reactions.entries()) {
        if (r.message_id === mid) {
          this.reactions.delete(id);
          count++;
        }
      }
      return { affectedRows: count };
    }

    // DELETE FROM reaction WHERE message_id IN (SELECT id FROM message WHERE room_code = ?)
    if (/DELETE FROM reaction WHERE message_id IN/i.test(s)) {
      const rc = Number(params[0]);
      const roomMsgIds = new Set(
        Array.from(this.messages.values())
          .filter((m) => m.room_code === rc)
          .map((m) => m.id)
      );
      let count = 0;
      for (const [id, r] of this.reactions.entries()) {
        if (roomMsgIds.has(r.message_id)) {
          this.reactions.delete(id);
          count++;
        }
      }
      return { affectedRows: count };
    }

    // ANNOUNCEMENT QUERIES
    // SELECT * FROM announcement WHERE is_active = 1
    if (/FROM announcement WHERE is_active = 1/i.test(s)) {
      return Array.from(this.announcements.values())
        .filter((a) => Boolean(a.is_active))
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    // SELECT * FROM announcement WHERE id = ?
    if (/FROM announcement WHERE id = \?/i.test(s)) {
      const id = Number(params[0]);
      const match = this.announcements.get(id);
      return match ? [{ ...match }] : [];
    }

    // SELECT * FROM announcement
    if (/FROM announcement/i.test(s)) {
      return Array.from(this.announcements.values()).sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at)
      );
    }

    // INSERT INTO announcement (title, message, type, is_active) VALUES (?, ?, ?, ?)
    if (/^INSERT INTO announcement/i.test(s)) {
      const [title, message, type = "info", is_active = 1] = params;
      const id = this.announcementIdCounter++;
      const item = {
        id,
        title: String(title),
        message: String(message),
        type: String(type),
        is_active: Number(is_active) ? 1 : 0,
        created_at: new Date().toISOString(),
      };
      this.announcements.set(id, item);
      return { insertId: id, affectedRows: 1 };
    }

    // UPDATE announcement SET is_active = ? WHERE id = ?
    if (/^UPDATE announcement SET is_active\s*=\s*\?\s*WHERE id\s*=\s*\?/i.test(s)) {
      const [isActive, id] = params;
      const item = this.announcements.get(Number(id));
      if (item) {
        item.is_active = Number(isActive) ? 1 : 0;
        return { affectedRows: 1 };
      }
      return { affectedRows: 0 };
    }

    // UPDATE announcement SET title = ?, message = ?, type = ?, is_active = ? WHERE id = ?
    if (/^UPDATE announcement SET/i.test(s)) {
      const [title, message, type, is_active, id] = params;
      const item = this.announcements.get(Number(id));
      if (item) {
        item.title = String(title);
        item.message = String(message);
        item.type = String(type);
        item.is_active = Number(is_active) ? 1 : 0;
        return { affectedRows: 1 };
      }
      return { affectedRows: 0 };
    }

    // DELETE FROM announcement WHERE id = ?
    if (/^DELETE FROM announcement WHERE id = \?/i.test(s)) {
      const id = Number(params[0]);
      const exists = this.announcements.has(id);
      this.announcements.delete(id);
      return { affectedRows: exists ? 1 : 0 };
    }

    return [];
  }
}

const memoryDb = new MemoryDatabase();
let isFallbackMode = false;

// ───── Engine selection ─────
// DATABASE_URL set  -> PostgreSQL (Supabase)
// otherwise         -> MySQL (DB_HOST / DB_USER / ...)
const usePostgres = Boolean(config.databaseUrl);
const CONNECTION_ERRORS = ["ECONNREFUSED", "ENOTFOUND", "ETIMEDOUT", "ECONNRESET", "EAI_AGAIN"];

let pool;
if (usePostgres) {
  // COUNT(*) is BIGINT in Postgres and arrives as a string by default; keep numbers numeric.
  pgTypes.setTypeParser(20, (v) => parseInt(v, 10));
  pool = new PgPool({
    connectionString: config.databaseUrl,
    // Supabase requires TLS. Set PGSSL=disable only for a local Postgres.
    ssl: process.env.PGSSL === "disable" ? false : { rejectUnauthorized: false },
    max: Number(process.env.PG_POOL_MAX) || 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
  pool.on("error", (err) => console.error("[Database] Idle Postgres client error:", err.message));
} else {
  pool = mysql.createPool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
  });
}

// Translate the app's MySQL-flavoured SQL to Postgres:
//  - `?` placeholders -> $1, $2 ...   (array params expand for `IN (?)`)
//  - `user` is a reserved word in Postgres -> "user"
function toPg(sql, params = []) {
  const text0 = sql.replace(/\b(FROM|JOIN|INTO|UPDATE)\s+user\b/gi, '$1 "user"');
  const values = [];
  let i = 0;
  const text = text0.replace(/\?/g, () => {
    const p = Array.isArray(params) ? params[i++] : undefined;
    if (Array.isArray(p)) {
      if (!p.length) return "NULL";
      return p
        .map((v) => {
          values.push(v === undefined ? null : v);
          return `$${values.length}`;
        })
        .join(", ");
    }
    values.push(p === undefined ? null : p);
    return `$${values.length}`;
  });
  return { text, values };
}

// Run a statement and return MySQL-shaped results: rows for SELECT,
// { insertId, affectedRows } for INSERT / UPDATE / DELETE.
async function pgQuery(sql, params) {
  let { text, values } = toPg(sql, params);
  const isInsert = /^\s*INSERT\b/i.test(text);
  if (isInsert && !/\bRETURNING\b/i.test(text)) text += " RETURNING id";
  const res = await pool.query(text, values);
  if (isInsert) return { insertId: res.rows[0]?.id, affectedRows: res.rowCount };
  if (/^\s*(UPDATE|DELETE)\b/i.test(text)) return { affectedRows: res.rowCount };
  return res.rows;
}

async function query(sql, params) {
  if (isFallbackMode) {
    return memoryDb.executeQuery(sql, params);
  }

  try {
    if (usePostgres) return await pgQuery(sql, params);
    const [results] = await pool.query(sql, params);
    return results;
  } catch (error) {
    if (CONNECTION_ERRORS.includes(error.code) && !config.strictDb) {
      if (!isFallbackMode) {
        console.warn(
          `[Database] ${usePostgres ? "Postgres" : "MySQL"} unreachable (${error.code}). Activating in-memory fallback engine.`
        );
        isFallbackMode = true;
      }
      return memoryDb.executeQuery(sql, params);
    }
    throw error;
  }
}

async function initPostgresSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS "user" (
      id SERIAL PRIMARY KEY,
      name VARCHAR(50) NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS message (
      id SERIAL PRIMARY KEY,
      user_id INT NOT NULL,
      room_code INT NOT NULL,
      msg TEXT NOT NULL,
      reply_to_id INT DEFAULT NULL,
      timestamp TIMESTAMPTZ DEFAULT NOW(),
      is_pinned SMALLINT DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_message_user_id ON message (user_id);
    CREATE INDEX IF NOT EXISTS idx_message_room_code ON message (room_code);
    CREATE TABLE IF NOT EXISTS reaction (
      id SERIAL PRIMARY KEY,
      message_id INT NOT NULL,
      user_id INT NOT NULL,
      emoji VARCHAR(16) NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      CONSTRAINT unique_user_emoji UNIQUE (message_id, user_id, emoji)
    );
    CREATE INDEX IF NOT EXISTS idx_reaction_message_id ON reaction (message_id);
    CREATE TABLE IF NOT EXISTS announcement (
      id SERIAL PRIMARY KEY,
      title VARCHAR(200) NOT NULL,
      message TEXT NOT NULL,
      type VARCHAR(50) DEFAULT 'info',
      is_active SMALLINT DEFAULT 1,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
    -- Supabase exposes the public schema over its REST API. This server connects with the
    -- direct Postgres role (bypasses RLS), so lock the tables against the public anon key:
    ALTER TABLE "user" ENABLE ROW LEVEL SECURITY;
    ALTER TABLE message ENABLE ROW LEVEL SECURITY;
    ALTER TABLE reaction ENABLE ROW LEVEL SECURITY;
    ALTER TABLE announcement ENABLE ROW LEVEL SECURITY;
  `);
}

async function initDatabase() {
  if (isFallbackMode) return;
  if (usePostgres) {
    try {
      await initPostgresSchema();
      console.log("Database schema verified (Postgres).");
    } catch (err) {
      console.error("Database schema verification error:", err.message);
    }
    return;
  }
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user (
        id INT(11) NOT NULL AUTO_INCREMENT,
        name VARCHAR(50) NOT NULL UNIQUE,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    try {
      await pool.query("ALTER TABLE user MODIFY COLUMN name VARCHAR(50) NOT NULL");
    } catch {
      // Ignore if already modified
    }

    try {
      await pool.query("ALTER TABLE message DROP FOREIGN KEY message_ibfk_1");
    } catch {
      // Ignore if already dropped
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS message (
        id INT(11) NOT NULL AUTO_INCREMENT,
        user_id INT(11) NOT NULL,
        room_code INT(11) NOT NULL,
        msg TEXT NOT NULL,
        reply_to_id INT(11) DEFAULT NULL,
        timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY user_id (user_id),
        KEY room_code (room_code)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    try {
      await pool.query("ALTER TABLE message ADD COLUMN reply_to_id INT(11) DEFAULT NULL");
    } catch {
      // Column exists
    }

    try {
      await pool.query("ALTER TABLE message ADD COLUMN is_pinned TINYINT(1) DEFAULT 0");
    } catch {
      // Column exists
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS reaction (
        id INT(11) NOT NULL AUTO_INCREMENT,
        message_id INT(11) NOT NULL,
        user_id INT(11) NOT NULL,
        emoji VARCHAR(16) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY unique_user_emoji (message_id, user_id, emoji),
        KEY message_id (message_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS announcement (
        id INT(11) NOT NULL AUTO_INCREMENT,
        title VARCHAR(200) NOT NULL,
        message TEXT NOT NULL,
        type VARCHAR(50) DEFAULT 'info',
        is_active TINYINT(1) DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    console.log("Database schema verified.");
  } catch (err) {
    console.error("Database schema verification error:", err.message);
  }
}

async function testConnection() {
  const label = usePostgres ? "Postgres (Supabase)" : `MySQL [${config.db.database}] at ${config.db.host}:${config.db.port}`;
  try {
    await pool.query("SELECT 1");
    console.log(`Connected to ${label}`);
    isFallbackMode = false;
    await initDatabase();
    return true;
  } catch (error) {
    if (config.strictDb) {
      console.error(`${label} connection failed: ${error.message}`);
      throw error;
    }
    console.warn(`${label} connection notice: ${error.message}. Switching seamlessly to in-memory fallback mode.`);
    isFallbackMode = true;
    return true;
  }
}

function getDatabaseStatus() {
  return {
    engine: isFallbackMode ? "in-memory-fallback" : usePostgres ? "postgres" : "mysql",
    active: true,
  };
}

module.exports = {
  query,
  pool,
  testConnection,
  getDatabaseStatus,
};
