ALTER TABLE kitchen ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;
CREATE TABLE recipe_trash (
  token TEXT PRIMARY KEY,
  id INTEGER NOT NULL UNIQUE,
  data TEXT NOT NULL,
  fav INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  name TEXT NOT NULL,
  name_key TEXT,
  slug TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX trash_expiry ON recipe_trash(expires);
