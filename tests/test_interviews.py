import json
import unittest

from backend.evidence import EvidenceTail
from backend.interviews import lookup, supported
from backend.knowledge import ROOT, load_public
from backend.search import retrieve


class InterviewCatalog(unittest.TestCase):
    def test_all_bilingual_prompts_resolve_to_reviewed_evidence(self):
        entries = json.loads((ROOT / "interviews.json").read_text())
        prompts = (ROOT.parent / "frontend/src/interviewPrompts.ts").read_text().splitlines()
        pairs = [json.loads(line.strip().rstrip(",")) for line in prompts if line.lstrip().startswith('["')]
        self.assertEqual([e["id"] for e in entries], [f"Q{i:03d}" for i in range(1, 595)])
        expected = [[e["zh"], e["en"]] for e in entries]
        self.assertCountEqual(pairs, expected)
        self.assertEqual(pairs[:4], expected[:4])
        self.assertEqual([pair for pair in pairs if pair in expected[:100]], expected[:100])
        self.assertIn(expected[100], pairs[4:8])
        self.assertEqual(len(pairs), 594)
        deep = entries[124:174]
        self.assertEqual(len(deep), 50)
        self.assertIn(expected[124], pairs[8:12])
        bqms_deep = entries[174:274]
        self.assertEqual(len(bqms_deep), 100)
        self.assertIn(expected[174], pairs[12:16])
        app_deep = entries[274:374]
        self.assertEqual(len(app_deep), 100)
        go_deep = entries[374:464]
        self.assertEqual(len(go_deep), 90)
        node_deep = entries[464:514]
        self.assertEqual(len(node_deep), 50)
        fe_deep = entries[514:554]
        self.assertEqual(len(fe_deep), 40)
        ai_deep = entries[554:594]
        self.assertEqual(len(ai_deep), 40)
        public = {c["id"]: c for c in load_public()}
        for item in deep:
            self.assertTrue(item["answer"].strip())
            self.assertTrue(item["sources"])
            self.assertTrue(all(public[key]["project"] == "low-code" for key in item["sources"]))
        for item in bqms_deep:
            self.assertTrue(item["answer"].strip())
            self.assertTrue(item["sources"])
            self.assertTrue(all(public[key]["project"] == "bqms" for key in item["sources"]))
        for item in app_deep:
            self.assertTrue(item["answer"].strip())
            self.assertTrue(all(public[key]["project"] == "mobile-app" for key in item["sources"]))
        for item in go_deep:
            self.assertTrue(item["answer"].strip())
            self.assertTrue(all(public[key]["project"] in ("yansu", "go-engineering") for key in item["sources"]))
        for item in node_deep + fe_deep + ai_deep:
            self.assertTrue(item["answer"].strip())
            self.assertTrue(item["sources"])
        for e in entries:
            for text in (e["zh"], e["en"]):
                with self.subTest(question=text):
                    cards, projects = retrieve(text, ["insurance"])
                    self.assertEqual(lookup(text)["id"], e["id"])
                    self.assertTrue(supported(e, cards))
                    self.assertEqual(e["sources"], [c["id"] for c in cards])

    def test_changed_or_withdrawn_evidence_invalidates_answer(self):
        entry = lookup("狮桥调度员怎样查看车辆轨迹？")
        cards, _ = retrieve(entry["en"])
        self.assertFalse(supported(entry, []))
        self.assertFalse(supported(entry, [{**cards[0], "body": "修订后的事实"}]))

    def test_cross_project_and_followups(self):
        for text in ("页面装配和私域小程序的 NestJS 接口分别做什么？",
                     "How do low-code and mini program APIs differ?"):
            _, projects = retrieve(text)
            self.assertEqual(projects, ["low-code", "logistics"])
            self.assertEqual(retrieve("第二个项目呢？", projects)[1], ["logistics"])
        self.assertEqual(retrieve("后端具体做了什么？", ["logistics"])[1], ["logistics"])

    def test_source_footer_split_at_every_character(self):
        tail = EvidenceTail(load_public())
        message = "正文 [说明]。[[SOURCES]]erp-java fake-id erp-java"
        self.assertEqual("".join(tail.feed(c) for c in message), "正文 [说明]。")
        self.assertEqual([c["id"] for c in tail.sources()], ["erp-java"])


    def test_omitted_marker_and_inline_id(self):
        tail = EvidenceTail(load_public())
        text = "依据 quality-gateway 的实现。\nquality-gateway quality-budget"
        visible = "".join(tail.feed(c) for c in text) + tail.pending
        self.assertNotIn("quality-", visible)
        self.assertIn("GPT 接入", visible)
        self.assertEqual([c["id"] for c in tail.sources()], ["quality-gateway", "quality-budget"])

    def test_chinese_source_recovery_requires_a_distinctive_passage(self):
        tail = EvidenceTail([
            {"id": "sample-a", "title": "甲", "body": "双方共享同一段操作说明文字。接管时核对运行代次和租约状态。"},
            {"id": "sample-b", "title": "乙", "body": "双方共享同一段操作说明文字。"},
        ])
        self.assertEqual(tail.mentioned_sources("双方共享同一段操作说明文字"), [])
        self.assertEqual([c["id"] for c in tail.mentioned_sources("接管时核对运行代次和租约状态")], ["sample-a"])

    def test_unmarked_reply_can_reference_a_distinctive_step_state(self):
        cards = [c for c in load_public() if c["project"] == "quality-ai"]
        tail = EvidenceTail(cards)
        self.assertEqual([c["id"] for c in tail.mentioned_sources("先检查 dispatched 步骤")],
                         ["quality-execution"])
        self.assertEqual(tail.mentioned_sources("现有资料没有相关信息。"), [])
