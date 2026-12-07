import json
import unittest
from pathlib import Path

from backend.search import retrieve


class ProjectKnowledge(unittest.TestCase):
    def test_technical_followups_and_project_changes(self):
        previous = []
        for question, project, source in (
            ("copy-mining-app 每小时奖励池如何结算？", "mining", "mining-rewards"),
            ("这个项目领取钱包余额怎么追查流水？", "mining", "mining-wallet"),
            ("换到北汽质量改进，措施附件和时间线怎么写？", "bqms", "bqms-measure"),
            ("这里的 NPS 如何阻止重复办理待办？", "bqms", "bqms-nps"),
            ("嘉诚怎么把多页面跳转和数据源导出为 Vue 工程？", "low-code", "jc-generator"),
            ("这个项目怎样分配菜单和按钮权限？", "low-code", "jc-permissions"),
        ):
            with self.subTest(question=question):
                cards, previous = retrieve(question, previous)
                self.assertEqual(previous, [project])
                self.assertIn(source, [card["id"] for card in cards[:2]])

    def test_recovery_followup_and_explicit_project_switch(self):
        cards, projects = retrieve("那如果外部请求已经抵达，派发记录却没有回执呢？", ["quality-ai"])
        self.assertEqual(projects, ["quality-ai"])
        self.assertIn("quality-execution", [c["id"] for c in cards])
        cards, projects = retrieve("简历助手的混合检索怎样工作？", projects)
        self.assertEqual(projects, ["resume-agent"])
        self.assertEqual(cards[0]["id"], "resume-retrieval")

    def test_business_state_followups(self):
        cases = json.loads(Path(__file__).with_name("project-state-followups.json").read_text())
        previous = []
        for case in cases:
            for question in (case["question"], case.get("followup")):
                if not question:
                    continue
                with self.subTest(question=question):
                    cards, previous = retrieve(question, previous)
                    self.assertEqual(previous, [case["project"]])
                    if case["source"]:
                        self.assertIn(case["source"], [c["id"] for c in cards[:2]])

    def test_low_code_deep_questions_in_the_visitors_own_words(self):
        cases = (
            ("这个组件上传成功了但找不到对应的新版本，怎样查清存储和元数据写到了哪里？", "jc-component-release"),
            ("嘉诚多个按钮都要跳页，连线后为什么还要选具体动作？", "jc-assembly-graph"),
            ("同一份 AI 修改草稿，用户撤销时怎样一步回到原状？", "jc-history"),
            ("低代码如何判定这次 AI 提议比旧页面多出了布局问题？", "jc-ai-commit"),
        )
        for question, source in cases:
            with self.subTest(question=question):
                cards, _ = retrieve(question, ["low-code"])
                self.assertIn(source, [c["id"] for c in cards[:3]])

    def test_bqms_backend_deep_questions_in_the_visitors_own_words(self):
        cases = (
            ("北汽跨库调用为什么要用双端队列存数据源，怎么和事务切面配合？", "bqms-datasource"),
            ("ClickHouse 不支持标准 UPDATE 语句，MyBatis-Plus 怎么扩展 SQL 注入器？", "bqms-clickhouse"),
            ("Flowable 流程图没画退回连线时，怎么把活动任务强制撤回到指定节点？", "bqms-workflow"),
            ("几万条索赔 Excel 导入怎么用 EasyExcel 和线程池防止内存溢出？", "bqms-async-excel"),
            ("大视频分片上传到 FastDFS 如果扩容成多台服务器会有什么问题？", "bqms-storage-doc"),
            ("开放给外部系统的回调接口怎么用时间戳和 nonce 防重放攻击？", "bqms-gateway-sign"),
        )
        for question, source in cases:
            with self.subTest(question=question):
                cards, _ = retrieve(question, ["bqms"])
                self.assertIn(source, [c["id"] for c in cards[:3]])

    def test_all_six_directions_reach_100_questions(self):
        from backend.knowledge import ROOT
        entries = json.loads((ROOT / "interviews.json").read_text())
        buckets = {
            "java": lambda s: s.startswith(("bqms-", "erp-")) or s in ("logistics-tms", "quality-architecture"),
            "app": lambda s: s.startswith(("app-", "mining-")) or s == "logistics-mobile",
            "go": lambda s: s.startswith("go-") or s == "yansu-go",
            "node": lambda s: s.startswith("node-") or s in ("low-code-save", "jc-page-relations", "jc-generator", "jc-permissions", "jc-component-release", "jc-codegen-detail", "jc-service-relations", "jc-ai-execution", "jc-ai-runtime", "logistics-mobile", "insurance-api"),
            "frontend": lambda s: s.startswith("fe-") or s in ("low-code-schema", "low-code-save", "jc-tree", "jc-events", "jc-history", "jc-save-input", "jc-assembly-graph", "jc-page-relations", "jc-ai-commit", "logistics-lists", "insurance-validation", "quality-delivery"),
            "ai_agent": lambda s: s.startswith(("ai-", "quality-")) or s in ("jc-ai-execution", "jc-ai-commit", "jc-ai-runtime", "low-code-schema", "schema-notes", "yansu-go", "resume-retrieval"),
        }
        for direction, pred in buckets.items():
            count = sum(1 for e in entries if any(pred(s) for s in e["sources"]))
            self.assertGreaterEqual(count, 100, f"{direction} only has {count} questions")

    def test_track_biased_broad_and_cross_track_explicit_retrieval(self):
        cards, projects = retrieve("吴超做过哪些核心项目？", track="app")
        self.assertTrue(any(p in ("mobile-app", "mining", "logistics") for p in projects), projects)
        self.assertTrue(cards)
        cards, projects = retrieve("北汽 BQMS 是怎么扩展 ClickHouse SQL 注入器的？", track="app")
        self.assertEqual(projects, ["bqms"])
        self.assertIn("bqms-clickhouse", [c["id"] for c in cards])
