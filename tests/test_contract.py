import json
import os
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4
import httpx
from fastapi.testclient import TestClient
from backend import app as api, store
from backend.knowledge import load_public
from backend.search import retrieve


class Contract(unittest.TestCase):
    def setUp(self):
        if "/quality_ai" not in os.environ.get("RESUME_DATABASE_URL", ""):
            self.skipTest("Requires dedicated PostgreSQL test schema")
        with store.db() as c:
            if (
                c.execute("SELECT current_schema() AS s").fetchone()["s"]
                != "resume_agent_test"
            ):
                raise RuntimeError("Tests require resume_agent_test schema")
        env = patch.dict(
            os.environ,
            RESUME_SECRET="test-sign",
            RESUME_ADMIN="test-admin",
            OPENAI_API_KEY="offline-mock",
            COOKIE_PATH="/",
        )
        env.start()
        self.addCleanup(env.stop)
        self.client = TestClient(api.app, base_url="https://site.test")
        self.client.__enter__()
        self.addCleanup(self.client.__exit__, None, None, None)
        with store.db(True) as c:
            c.execute("TRUNCATE review,question,visitor")
        self.client.get("/api/session")
        for method in ("reserve", "settle"):
            stub = patch.object(api.budget, method)
            stub.start()
            self.addCleanup(stub.stop)
        self.calls = []
        self.mode = "success"
        actual = httpx.AsyncClient

        def answer(req):
            self.calls.append(json.loads(req.content))
            if self.mode == "failure":
                return httpx.Response(401)
            content = "任务使用租约。"
            if "response_format" in self.calls[-1]:
                content = json.dumps(
                    {
                        "items": [
                            {
                                "requirement": "Python",
                                "evidence": "Worker",
                                "source_ids": ["quality-execution"],
                                "follow_up": "如何续租？",
                            }
                        ]
                    }
                )
            parts = [
                {"choices": [{"delta": {"content": content}}]},
                {
                    "usage": {"prompt_tokens": 100, "completion_tokens": 10},
                    "choices": [],
                },
            ]
            wire = "".join("data: " + json.dumps(p) + "\n\n" for p in parts)
            return httpx.Response(
                200,
                content=wire + ("data: [DONE]\n\n" if self.mode != "truncated" else ""),
            )

        self.client.app.state.upstream = actual(transport=httpx.MockTransport(answer))

    def ask(self, text="质量 AI 平台的任务如何执行？", client=None, **kw):
        return (client or self.client).post(
            "/api/chat", json={"id": str(uuid4()), "text": text, **kw}
        )

    def test_browser_quota(self):
        for i in range(100):
            self.assertEqual(self.ask().status_code, 200)
            self.assertEqual(self.client.get("/api/session").json(), {"remaining":99-i,"limit":100})
        self.assertEqual(self.ask().json()["error"], "quota_exhausted")
        self.assertEqual(len(self.calls), 100)
        other = TestClient(api.app, base_url="https://site.test")
        self.assertEqual(other.get("/api/session").json(), {"remaining":100,"limit":100})
        self.assertEqual(self.client.post("/api/verify/send",json={}).status_code in (404,405),True)

    def test_single_browser_extended_limit(self):
        with store.db(True) as c:
            c.execute("INSERT INTO visitor(id,question_limit) VALUES('tester',100)")
            c.execute("INSERT INTO question(id,visitor,charged,amount) SELECT 'prior-' || n,'tester',1,0 FROM generate_series(1,99) n")
            self.assertEqual(store.balance(c, "tester"), {"limit":100,"remaining":1})
        def attempt(i):
            try:
                store.reserve("tester", str(i), "q", "zh", "", "", "")
                return True
            except store.Refused as exc:
                self.assertEqual(exc.code, "quota_exhausted")
                return False
        with ThreadPoolExecutor(4) as pool:
            self.assertEqual(sum(pool.map(attempt, range(4))), 1)
        store.initialize()
        with store.db() as c:
            self.assertEqual(store.balance(c, "tester"), {"limit":100,"remaining":0})
            self.assertEqual(store.balance(c, "other"), {"limit":100,"remaining":100})

    def test_idempotency_billing_failure(self):
        rid = str(uuid4())
        self.assertIn('"type": "done"', self.ask(id=rid).text)
        self.assertEqual(self.ask(id=rid).status_code, 409)
        self.mode = "failure"
        self.assertIn('"type": "error"', self.ask().text)
        self.mode = "truncated"
        self.assertIn('"type": "truncated"', self.ask().text)
        self.assertEqual(self.client.get("/api/session").json()["remaining"], 98)
        with store.db() as c:
            self.assertEqual(
                c.execute("SELECT amount FROM question WHERE state='error'").fetchone()[
                    "amount"
                ],
                0,
            )

    def test_last_slot_and_month(self):
        def book(i):
            try:
                return store.reserve("x", str(i), "q", "zh", "", "", "") is None
            except store.Refused:
                return False

        with store.db(True) as c:
            c.execute("INSERT INTO visitor(id, question_limit) VALUES('x', 20)")
        self.assertEqual(sum(book(i) for i in range(19)), 19)
        with ThreadPoolExecutor(4) as pool:
            self.assertEqual(sum(pool.map(book, range(19, 23))), 1)
        with store.db(True) as c:
            c.execute("UPDATE question SET amount=0")
            c.execute(
                "UPDATE question SET amount=%s WHERE id='0'", (store.CAP - 10_000_000,)
            )
        self.assertEqual(self.ask().json()["error"], "monthly_budget")
        with store.db(True) as c:
            c.execute("UPDATE question SET month='2000-01'")
        self.assertEqual(self.ask().status_code, 200)
        store.finish("0", "done", True, {"prompt_tokens": 12, "completion_tokens": 2})
        with store.db() as c:
            self.assertEqual(
                c.execute("SELECT month FROM question WHERE id='0'").fetchone()[
                    "month"
                ],
                "2000-01",
            )

    def test_jd_privacy_stats(self):
        self.ask(mode="jd", text="private job description")
        self.ask(text="质量平台的故障率是多少？")
        self.assertEqual(self.client.get("/api/author/stats").status_code, 403)
        headers = {"Authorization": "Bearer test-admin"}
        rows = self.client.get("/api/author/stats", headers=headers).json()["rows"]
        self.assertEqual(len(rows), 2)
        self.assertNotIn("private job description", str(rows))
        row = next(r for r in rows if r["coverage"] == "insufficient")
        response = self.client.post(
            "/api/author/review",
            headers=headers,
            json={"id": row["id"], "verdict": "reviewing"},
        )
        self.assertTrue(response.json()["sources"])
        with store.db(True) as c:
            c.execute("UPDATE question SET at=0")
        self.assertIn(
            "故障率",
            str(self.client.get("/api/author/stats", headers=headers).json()["rows"]),
        )

    def test_cost_boundary_and_restart(self):
        with patch.object(store, "HOLD", 10_000_000):
            store.reserve("one", "seed", "q", "zh", "low-code", "项目介绍", "")
            with store.db(True) as c:
                c.execute(
                    "UPDATE question SET amount=%s WHERE id='seed'",
                    (store.CAP - 10_000_000,),
                )

            def book(i):
                try:
                    store.reserve("two", str(i), "q", "zh", "", "", "")
                    return True
                except store.Refused:
                    return False

            with ThreadPoolExecutor(2) as pool:
                self.assertEqual(sum(pool.map(book, [1, 2])), 1)
            with TestClient(api.app, base_url="https://site.test"):
                with store.db() as c:
                    self.assertEqual(
                        c.execute("SELECT SUM(amount) AS n FROM question").fetchone()[
                            "n"
                        ],
                        store.CAP,
                    )

    def test_question_set(self):
        last = []
        for item in json.loads(Path("tests/interview-questions.json").read_text()):
            cards, last = retrieve(item["question"], last)
            self.assertTrue(
                set(item["sources"]) <= {c["id"] for c in cards}, item["question"]
            )
        self.assertIn("erp-java", {card["id"] for card in load_public()})
        for text in (
            "How does the quality AI worker execute tasks?",
            "What was his own contribution?",
        ):
            answer = self.ask(text, lang="en")
            self.assertEqual(answer.status_code, 200)
            self.assertIn("English", self.calls[-1]["messages"][0]["content"])

    def test_track_validation_and_analytics(self):
        self.assertEqual(self.ask(track="app").status_code, 200)
        self.assertIn("Mobile / App", self.calls[-1]["messages"][0]["content"])
        self.assertEqual(self.ask(track="invalid-track").status_code, 422)
        headers = {"Authorization": "Bearer test-admin"}
        stats = self.client.get("/api/author/stats?track=app", headers=headers).json()
        self.assertEqual(stats["total"], 1)
        self.assertEqual(stats["tracks"].get("app"), 1)


class TrackRoutingContract(unittest.TestCase):
    def test_ask_model_and_spa_routes(self):
        self.assertEqual(api.Ask(id=uuid4(), text="hello").track, "fullstack")
        with self.assertRaises(Exception):
            api.Ask(id=uuid4(), text="hello", track="unknown")
        client = TestClient(api.app, base_url="https://site.test")
        for path in ("/app", "/app/", "/frontend", "/frontend/", "/java", "/java/", "/fullstack", "/fullstack/"):
            res = client.get(path)
            self.assertEqual(res.status_code, 200, path)
            self.assertIn("/resume/assets/", res.text)
        self.assertEqual(client.get("/unknown-role").status_code, 404)


if __name__ == "__main__":
    unittest.main()
