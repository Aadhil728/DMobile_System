-- In-app notifications, who may see them, and who has read them.
CREATE TABLE IF NOT EXISTS settings (
  key varchar(80) PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO settings(key, value) VALUES ('low_stock_threshold', '3'::jsonb) ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS notifications (
  id bigserial PRIMARY KEY,
  type varchar(30) NOT NULL,
  severity varchar(10) NOT NULL DEFAULT 'info',
  title varchar(200) NOT NULL,
  body varchar(400) NOT NULL DEFAULT '',
  link_page varchar(30),
  roles text[] NOT NULL,
  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,
  dedupe_key varchar(200) UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_created_idx ON notifications(created_at DESC);

CREATE TABLE IF NOT EXISTS notification_reads (
  notification_id bigint NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (notification_id, user_id)
);
