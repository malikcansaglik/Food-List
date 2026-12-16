CREATE TABLE IF NOT EXISTS recipe_requests (
  request_key TEXT PRIMARY KEY, recipe_id INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS recipe_requests_expiry ON recipe_requests(expires);
CREATE TABLE IF NOT EXISTS food_cache (
  key TEXT PRIMARY KEY, nutrients TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS food_cache_expiry ON food_cache(expires);
