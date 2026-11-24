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
from backend import app as api, mail, store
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
            c.execute("TRUNCATE review,question,visitor,otp,deliveries")
        self.client.get("/api/session")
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

    def confirm(self, client, subject="person@example.com"):
        with store.db(True) as c:
            c.execute(
                "INSERT INTO otp VALUES(%s,%s,4102444800,0) ON CONFLICT(subject) DO UPDATE SET code=excluded.code,tries=0,expires=excluded.expires",
                (store.digest(subject), store.digest(store.digest(subject) + "123456")),
            )
        return client.post(
            "/api/verify/confirm", json={"email": subject, "code": "123456"}
        )

    def test_two_browsers(self):
        for i in range(5):
            self.assertEqual(self.ask().status_code, 200)
        self.assertEqual(self.ask().json()["error"], "verify_email")
        self.assertEqual(self.confirm(self.client).json()["remaining"], 15)
        self.ask()
        other = TestClient(api.app, base_url="https://site.test")
        other.get("/api/session")
        self.assertEqual(self.confirm(other).json()["remaining"], 14)
        for i in range(14):
            self.assertEqual(self.ask(client=other).status_code, 200)
        self.assertEqual(self.ask().json()["error"], "quota_exhausted")
        self.assertEqual(len(self.calls), 20)
        self.assertEqual(self.client.get("/api/session").json()["remaining"], 0)

    def test_idempotency_billing_failure(self):
        rid = str(uuid4())
        self.assertIn('"type": "done"', self.ask(id=rid).text)
        self.assertEqual(self.ask(id=rid).status_code, 409)
        self.mode = "failure"
        self.assertIn('"type": "error"', self.ask().text)
        self.mode = "truncated"
        self.assertIn('"type": "truncated"', self.ask().text)
        self.assertEqual(self.client.get("/api/session").json()["remaining"], 18)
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

        self.assertEqual(sum(book(i) for i in range(4)), 4)
        with ThreadPoolExecutor(4) as pool:
            self.assertEqual(sum(pool.map(book, range(4, 8))), 1)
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

    def test_mail_and_existing_identity(self):
        with (
            patch.dict(
                os.environ,
                SMTP_HOST="mail.test",
                SMTP_USER="test",
                SMTP_PASSWORD="test",
                SMTP_FROM="resume@example.com",
            ),
            patch("backend.mail.smtplib.SMTP_SSL") as smtp,
        ):
            email = "recruiter@example.com"
            sent = self.client.post("/api/verify/send", json={"email": email})
            self.assertEqual(sent.status_code, 200)
            message = (
                smtp.return_value.__enter__.return_value.send_message.call_args.args[0]
            )
            import re

            code = re.search(r"\b(\d{6})\b", message.get_content()).group(1)
            self.assertEqual(
                self.client.post("/api/verify/send", json={"email": email}).status_code,
                429,
            )
            self.assertEqual(
                self.client.post(
                    "/api/verify/confirm", json={"email": email, "code": "wrong"}
                ).status_code,
                403,
            )
            self.assertEqual(
                self.client.post(
                    "/api/verify/confirm", json={"email": email, "code": code}
                ).status_code,
                200,
            )
            self.assertEqual(
                self.client.post(
                    "/api/verify/confirm", json={"email": email, "code": code}
                ).status_code,
                403,
            )
            for _ in range(17):
                self.ask()
            other = TestClient(api.app, base_url="https://site.test")
            other.get("/api/session")
            for _ in range(5):
                self.ask(client=other)
            self.assertEqual(self.confirm(other, email).json()["remaining"], 0)
            self.assertEqual(self.ask(client=other).status_code, 429)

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
        self.assertEqual(len(load_public()), 8)
        for text in (
            "How does the quality AI worker execute tasks?",
            "What was his own contribution?",
        ):
            answer = self.ask(text, lang="en")
            self.assertEqual(answer.status_code, 200)
            self.assertIn("English", self.calls[-1]["messages"][0]["content"])


if __name__ == "__main__":
    unittest.main()
