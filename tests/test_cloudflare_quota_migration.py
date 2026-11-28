import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


class VisitorQuotaMigration(unittest.TestCase):
    def test_existing_balances_and_concurrent_reservations(self):
        migrations = Path(__file__).resolve().parents[1] / "ops/cloudflare/migrations"
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "ledger.sqlite"
            db = sqlite3.connect(path)
            for script in sorted(migrations.glob("000[1-4]*.sql")):
                db.executescript(script.read_text())
            db.execute("UPDATE cutover SET active=1")
            db.execute("INSERT INTO visitor(id,used) VALUES('old',20)")
            db.execute("INSERT INTO visitor(id,question_limit,used) VALUES('extended',100,99)")
            db.executescript((migrations / "0005_visitor_quota_100.sql").read_text())
            db.execute("INSERT INTO visitor(id) VALUES('new')")
            db.commit()
            db.close()

            def reserve(request_id, visitor="extended"):
                conn = sqlite3.connect(path)
                try:
                    with conn:
                        conn.execute("""
                            INSERT INTO question(id,visitor,at,month,original,state,charged,amount)
                            VALUES(?,?,0,'2026-11','test','pending',1,210900000)
                        """, (request_id, visitor))
                    return "accepted"
                except sqlite3.IntegrityError as error:
                    return str(error)
                finally:
                    conn.close()

            with ThreadPoolExecutor(2) as pool:
                self.assertCountEqual(pool.map(reserve, ["a", "b"]), ["accepted", "quota_exhausted"])
            db = sqlite3.connect(path)
            self.addCleanup(db.close)
            self.assertEqual(dict(db.execute("SELECT id,question_limit-used FROM visitor")),
                             {"old": 80, "extended": 0, "new": 100})
            db.execute("UPDATE month_budget SET amount=20000000000")
            db.commit()
            self.assertEqual(reserve("c", "new"), "monthly_budget")
