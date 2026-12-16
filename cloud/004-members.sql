CREATE TABLE members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT COLLATE NOCASE UNIQUE NOT NULL,
  salt TEXT NOT NULL,
  digest TEXT NOT NULL,
  palette TEXT NOT NULL DEFAULT 'wine' CHECK(palette IN ('wine','sage','plum')),
  mode TEXT NOT NULL DEFAULT 'auto' CHECK(mode IN ('auto','light','dark')),
  admin INTEGER NOT NULL DEFAULT 0 CHECK(admin IN (0,1))
);
CREATE UNIQUE INDEX single_admin ON members(admin) WHERE admin=1;
ALTER TABLE recipe_trash ADD COLUMN member_id INTEGER REFERENCES members(id);
ALTER TABLE authors ADD COLUMN member_id INTEGER REFERENCES members(id);
CREATE UNIQUE INDEX member_author ON authors(member_id);
CREATE TABLE member_sessions (
  hash TEXT PRIMARY KEY,
  member_id INTEGER NOT NULL REFERENCES members(id),
  expires INTEGER NOT NULL
);
CREATE INDEX session_expiry ON member_sessions(expires);
CREATE TABLE auth_limits (bucket TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE stars (
  member_id INTEGER NOT NULL REFERENCES members(id),
  recipe_id INTEGER NOT NULL,
  PRIMARY KEY(member_id, recipe_id)
);
DROP TRIGGER kitchen_cleanup_on_delete;
DROP TRIGGER kitchen_cleanup_on_transfer;
CREATE TRIGGER kitchen_cleanup_on_delete AFTER DELETE ON kitchen
BEGIN
  DELETE FROM authors WHERE id=OLD.author_id AND member_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM kitchen WHERE author_id=OLD.author_id);
END;
CREATE TRIGGER kitchen_cleanup_on_transfer AFTER UPDATE OF author_id ON kitchen
WHEN OLD.author_id IS NOT NEW.author_id
BEGIN
  DELETE FROM authors WHERE id=OLD.author_id AND member_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM kitchen WHERE author_id=OLD.author_id);
END;
CREATE TRIGGER purge_stars AFTER DELETE ON recipe_trash
BEGIN
  DELETE FROM stars WHERE recipe_id=OLD.id AND NOT EXISTS (SELECT 1 FROM kitchen WHERE id=OLD.id);
END;
