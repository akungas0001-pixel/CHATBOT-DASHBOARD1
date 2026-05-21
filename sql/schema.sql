-- Table untuk history chat (berdasarkan gambar user)
CREATE TABLE IF NOT EXISTS n8n_chat_histories (
  id SERIAL PRIMARY KEY,
  session_id VARCHAR(255) NOT NULL,
  message JSONB NOT NULL,
  user_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table untuk status chat (berdasarkan gambar user)
CREATE TABLE IF NOT EXISTS n8n_chat_status (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  session_id TEXT,
  status TEXT,
  user_id TEXT
);

-- Table untuk setting prompt AI
CREATE TABLE IF NOT EXISTS prompt_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  content TEXT NOT NULL,
  is_active BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table untuk daftar gambar dan link Google Drive
CREATE TABLE IF NOT EXISTS customer_assets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT CHECK (type IN ('image', 'link')),
  url TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table untuk user n8n
CREATE TABLE IF NOT EXISTS n8n_users (
  id SERIAL PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL,
  user_name TEXT NOT NULL,
  password TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Demo user untuk testing
INSERT INTO n8n_users (user_id, user_name, password) 
VALUES ('admin', 'Demo Admin', 'admin')
ON CONFLICT (user_id) DO NOTHING;
