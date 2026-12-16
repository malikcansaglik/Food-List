-- authors contains recipe attribution only. Keep future accounts separate.
CREATE TRIGGER IF NOT EXISTS kitchen_cleanup_on_delete
AFTER DELETE ON kitchen
WHEN OLD.author_id IS NOT NULL
BEGIN
  DELETE FROM authors
  WHERE id = OLD.author_id
    AND NOT EXISTS (SELECT 1 FROM kitchen WHERE author_id = OLD.author_id);
END;

CREATE TRIGGER IF NOT EXISTS kitchen_cleanup_on_transfer
AFTER UPDATE OF author_id ON kitchen
WHEN OLD.author_id IS NOT NULL AND OLD.author_id IS NOT NEW.author_id
BEGIN
  DELETE FROM authors
  WHERE id = OLD.author_id
    AND NOT EXISTS (SELECT 1 FROM kitchen WHERE author_id = OLD.author_id);
END;
