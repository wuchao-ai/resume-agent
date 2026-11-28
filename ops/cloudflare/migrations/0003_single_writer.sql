CREATE TRIGGER active_writer BEFORE INSERT ON question WHEN NEW.state='pending' BEGIN
  SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM cutover WHERE id=1 AND active=1)
    THEN RAISE(ABORT,'migration_in_progress') END;
END;
