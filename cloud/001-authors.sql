CREATE TABLE authors (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT UNIQUE,
  slug TEXT NOT NULL UNIQUE
);
ALTER TABLE kitchen ADD COLUMN author_id INTEGER REFERENCES authors(id);
CREATE INDEX kitchen_author ON kitchen(author_id);
