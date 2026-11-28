import json
import unittest
from pathlib import Path
from backend.search import retrieve


class HybridRetrieval(unittest.TestCase):
    def test_paraphrases(self):
        cases = json.loads(Path(__file__).with_name("retrieval-paraphrases.json").read_text())
        for question, source in cases:
            with self.subTest(question=question):
                cards, _ = retrieve(question)
                self.assertEqual(cards[0]["id"], source)
                self.assertLessEqual(len(cards), 4)

    def test_unrelated_questions(self):
        for question in ("银河系有几颗行星", "What did you eat for breakfast?"):
            self.assertEqual(retrieve(question), ([], []))

    def test_additional_questions_reach_top_three(self):
        for name in ("retrieval-transfer.json", "retrieval-holdout.json"):
            cases = json.loads(Path(__file__).with_name(name).read_text())
            for question, source in cases:
                with self.subTest(question=question):
                    cards, _ = retrieve(question)
                    self.assertIn(source, [c["id"] for c in cards[:3]])
