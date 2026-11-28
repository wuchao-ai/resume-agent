import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path


class SharedBudget(unittest.TestCase):
    def test_two_sites_compete_for_last_reservation(self):
        scripts = Path(__file__).resolve().parents[1] / "ops/cloudflare/migrations"
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "ledger.sqlite"
            with closing(sqlite3.connect(path)) as db, db:
                for script in sorted(scripts.glob("*.sql")):
                    db.executescript(script.read_text())
                db.execute("UPDATE cutover SET active=1")
                db.execute("INSERT INTO visitor(id) VALUES('v')")
                db.execute("INSERT INTO month_budget VALUES('2026-11',19789100000)")

            def attempt(sql):
                try:
                    with closing(sqlite3.connect(path)) as db, db:
                        db.execute(sql)
                    return "accepted"
                except sqlite3.IntegrityError as error:
                    return str(error)

            queries = [
                "INSERT INTO tencent_gpt_request VALUES('t','2026-11',210900000,0)",
                """INSERT INTO question(id,visitor,at,month,original,state,charged,amount)
                   VALUES('c','v',0,'2026-11','','pending',1,210900000)""",
            ]
            with ThreadPoolExecutor(2) as executor:
                self.assertCountEqual(executor.map(attempt, queries), ["accepted", "monthly_budget"])
            with closing(sqlite3.connect(path)) as db:
                self.assertEqual(db.execute("SELECT amount FROM month_budget").fetchone()[0], 20000000000)
