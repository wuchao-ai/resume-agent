import json
import shutil
import tempfile
import unittest
from pathlib import Path
from backend.knowledge import ROOT,load_public

class KnowledgeLifecycle(unittest.TestCase):
    def test_replace_withdraw_and_reject(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)/'knowledge'
            shutil.copytree(ROOT,root)
            path=root/'cards/logistics-lists.md'
            original=path.read_text()
            path.write_text(original.replace('200+','已核对的新口径'))
            card=next(c for c in load_public(root) if c['id']=='logistics-lists')
            self.assertIn('已核对的新口径',card['body'])
            path.write_text(original.replace('status = "public"','status = "draft"'))
            with self.assertRaises(ValueError):load_public(root)
            manifest=root/'public.json'
            ids=json.loads(manifest.read_text())
            ids.remove('logistics-lists')
            manifest.write_text(json.dumps(ids))
            self.assertNotIn('logistics-lists',[c['id'] for c in load_public(root)])
            manifest.write_text(json.dumps(ids+ids[:1]))
            with self.assertRaises(ValueError):load_public(root)

    def test_full_stack_interview_sequence(self):
        from backend.search import retrieve

        previous = []
        dataset = Path(__file__).with_name("full-stack-interviews.json")
        for item in json.loads(dataset.read_text()):
            cards, previous = retrieve(item["question"], previous)
            ids = {card["id"] for card in cards}
            self.assertTrue(set(item["sources"]) <= ids, item["question"])
