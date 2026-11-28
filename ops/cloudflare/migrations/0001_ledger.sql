CREATE TABLE visitor (
  id TEXT PRIMARY KEY,
  question_limit INTEGER NOT NULL DEFAULT 20 CHECK (question_limit IN (20,100)),
  is_evaluation INTEGER NOT NULL DEFAULT 0,
  used INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0)
);
CREATE TABLE month_budget (
  month TEXT PRIMARY KEY,
  amount INTEGER NOT NULL CHECK (amount >= 0)
);
CREATE TABLE question (
  id TEXT PRIMARY KEY,
  visitor TEXT NOT NULL REFERENCES visitor(id),
  at INTEGER NOT NULL,
  month TEXT NOT NULL,
  original TEXT NOT NULL,
  lang TEXT, projects TEXT, category TEXT, sources TEXT, candidate_sources TEXT,
  state TEXT NOT NULL, charged INTEGER NOT NULL CHECK (charged IN (0,1)),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  coverage TEXT, version TEXT, first_ms INTEGER, total_ms INTEGER,
  input_tokens INTEGER, output_tokens INTEGER
);
CREATE INDEX question_owner ON question(visitor,state,at DESC,id DESC);
CREATE INDEX question_time ON question(at DESC,id);
CREATE TABLE review (
  id INTEGER PRIMARY KEY, question_id TEXT NOT NULL REFERENCES question(id),
  at INTEGER NOT NULL, version TEXT NOT NULL, sources TEXT NOT NULL,
  verdict TEXT NOT NULL, note TEXT NOT NULL
);
CREATE INDEX review_question ON review(question_id,id DESC);
CREATE TRIGGER reserve_check BEFORE INSERT ON question WHEN NEW.state='pending' BEGIN
  SELECT CASE WHEN EXISTS(SELECT 1 FROM question WHERE id=NEW.id)
    THEN RAISE(ABORT,'already_accepted') END;
  SELECT CASE WHEN (SELECT used+NEW.charged>question_limit FROM visitor WHERE id=NEW.visitor)
    THEN RAISE(ABORT,'quota_exhausted') END;
  SELECT CASE WHEN (COALESCE((SELECT amount FROM month_budget WHERE month=NEW.month),0)
                    + NEW.amount > 20000000000)
    THEN RAISE(ABORT,'monthly_budget') END;
END;
CREATE TRIGGER record_charge AFTER INSERT ON question BEGIN
  UPDATE visitor SET used=used+NEW.charged WHERE id=NEW.visitor;
  INSERT INTO month_budget(month,amount) VALUES(NEW.month,NEW.amount)
    ON CONFLICT(month) DO UPDATE SET amount=amount+excluded.amount;
END;
CREATE TRIGGER settle_charge AFTER UPDATE OF charged,amount ON question BEGIN
  UPDATE visitor SET used=used+NEW.charged-OLD.charged WHERE id=NEW.visitor;
  UPDATE month_budget SET amount=amount+NEW.amount-OLD.amount WHERE month=NEW.month;
END;
