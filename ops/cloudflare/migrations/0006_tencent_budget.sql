CREATE TABLE tencent_gpt_request (
  id TEXT PRIMARY KEY,
  month TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount >= 0),
  settled INTEGER NOT NULL DEFAULT 0 CHECK(settled IN (0,1))
);
CREATE TRIGGER tencent_check BEFORE INSERT ON tencent_gpt_request BEGIN
  SELECT CASE WHEN (COALESCE((SELECT amount FROM month_budget WHERE month=NEW.month),0)
                   + NEW.amount > 20000000000)
    THEN RAISE(ABORT,'monthly_budget') END;
END;
CREATE TRIGGER tencent_hold AFTER INSERT ON tencent_gpt_request BEGIN
  INSERT INTO month_budget(month,amount) VALUES(NEW.month,NEW.amount)
    ON CONFLICT(month) DO UPDATE SET amount=amount+excluded.amount;
END;
CREATE TRIGGER tencent_settle AFTER UPDATE OF amount ON tencent_gpt_request BEGIN
  UPDATE month_budget SET amount=amount+NEW.amount-OLD.amount WHERE month=OLD.month;
END;
