-- Optional: paste into Supabase -> SQL Editor. The server also creates these automatically on boot.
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
-- Server uses the direct Postgres role (bypasses RLS); this blocks the public anon key.
ALTER TABLE "user" ENABLE ROW LEVEL SECURITY;
ALTER TABLE message ENABLE ROW LEVEL SECURITY;
ALTER TABLE reaction ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcement ENABLE ROW LEVEL SECURITY;
