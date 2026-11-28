-- 替换额度列，保留访客主键、已用次数及其关联的问答账本。
DROP TRIGGER reserve_check;
ALTER TABLE visitor DROP COLUMN question_limit;
ALTER TABLE visitor ADD COLUMN question_limit INTEGER NOT NULL DEFAULT 100 CHECK (question_limit = 100);
CREATE TRIGGER reserve_check BEFORE INSERT ON question WHEN NEW.state='pending' BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM question WHERE id=NEW.id)
    THEN RAISE(ABORT,'already_accepted') END;
  SELECT CASE WHEN (SELECT used+NEW.charged>question_limit FROM visitor WHERE id=NEW.visitor)
    THEN RAISE(ABORT,'quota_exhausted') END;
  SELECT CASE WHEN (COALESCE((SELECT amount FROM month_budget WHERE month=NEW.month),0)
                    + NEW.amount > 20000000000)
    THEN RAISE(ABORT,'monthly_budget') END;
END;
