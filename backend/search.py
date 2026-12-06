import re

from .hybrid import rank
from .knowledge import load_public
from .interviews import lookup, supported

PROJECTS = {
    "resume-agent": ("简历助手", "resume assistant", "resume-agent"),
    "low-code": ("低代码", "装配", "嘉诚", "low-code", "low code", "jiacheng", "jc-assembly-platform"),
    "mining": ("copy-mining-app", "mining", "挖矿", "奖励钱包"),
    "bqms": ("北汽", "beiqi", "bqms", "baic", "qir", "nps", "反索赔", "技术支援单", "clickhouse", "fastdfs", "flowable", "easyexcel", "xdms", "shiro"),
    "logistics": ("物流", "狮桥", "logistics", "tms", "shiqiao", "私域", "小程序", "移动应用", "mini program"),
    "insurance": ("保险", "保司", "力码", "insurance", "insurer", "lima"),
    "quality-ai": ("质量 ai", "质量ai", "quality ai", "quality-ai", "worker", "租约", "预算", "budget"),
    "erp": ("用友", "erp", "yonyou"),
    "yansu": ("yansu", "wails"),
}
TOPICS = {
    "resume-retrieval": ("混合检索", "hybrid retrieval", "bm25", "召回"),
    "logistics-lists": ("联动", "筛选", "空列表", "cascading"),
    "mining-auth": ("登录", "令牌", "刷新", "401", "jwt"),
    "mining-session": ("合约", "启动任务", "机器人", "contract"),
    "mining-rewards": ("小时", "结算", "轮次", "奖励池", "settlement"),
    "mining-wallet": ("领取", "流水", "钱包", "kyc", "wallet"),
    "bqms-measure": ("措施", "时间线", "附件", "qir"),
    "bqms-nps": ("nps", "flowable", "待办", "审批"),
    "bqms-claims": ("反索赔", "批次", "索赔单"),
    "bqms-support": ("支援单", "认领", "驳回"),
    "bqms-datasource": ("多数据源", "datasource", "druid", "分页方言", "dynamiccontextholder"),
    "bqms-clickhouse": ("clickhouse", "sqlinjector", "supermapper", "olap", "列式"),
    "bqms-shiro-auth": ("shiro", "oauth2realm", "滑动续期", "xssfilter", "sqlfilter"),
    "bqms-aop-dict": ("dictaspect", "字典切面", "_dicttext", "exposeproxy", "rediscachemanager"),
    "bqms-workflow": ("sendback", "流程召回", "高亮流程图", "taskcreatelistener", "知会"),
    "bqms-async-excel": ("easyexcel", "easypoi", "callerrunspolicy", "线程池", "excel导入"),
    "bqms-storage-doc": ("fastdfs", "uploadchunk", "分片上传", "obs", "jodconverter", "帆软"),
    "bqms-gateway-sign": ("signauthinterceptor", "防重放", "occurtime", "nonce", "cxf", "webservice", "sysdockinglog"),
    "bqms-es-job": ("elasticsearch", "buriedpoint", "埋点", "quartz", "qrtz", "misfire"),
    "bqms-domain-arch": ("rrexceptionhandler", "分组校验", "request_id", "xdms", "飞书"),
    "jc-ai-execution": ("画布", "恢复任务", "原模型回合"),
    "jc-generator": ("导出", "生成源码", "生成工程", "跳转图"),
    "jc-page-relations": ("页面关联", "项目关系", "模板页面", "pagetype"),
    "jc-permissions": ("菜单", "按钮", "角色", "授权"),
    "yansu-go": ("go", "golang"),
    "erp-java": ("java", "财务", "financial", "erp"),
    "low-code-schema": ("rag", "设计预留", "检索增强"),
    "low-code-save": ("修订", "版本冲突", "保存", "配置", "布局", "save", "vue", "nestjs", "typeorm", "persist"),
    "logistics-tms": ("java", "调度", "dispatch", "tms", "轨迹"),
    "logistics-mobile": ("私域", "移动", "nestjs", "mysql", "node", "mobile"),
    "insurance-api": ("字段", "聚合", "field", "node", "java", "mapping"),
    "quality-architecture": ("架构", "architecture", "spring", "postgresql"),
    "quality-execution": ("python", "worker", "执行", "租约", "lease", "接管"),
    "quality-gateway": ("gpt", "模型", "gateway", "用量"),
    "quality-budget": ("费用", "预算", "cost", "budget", "扣费", "花钱", "消费", "退款"),
    "quality-delivery": ("部署", "deploy", "测试环境", "运维", "operations"),
}


def position(text, term):
    if term.isascii():
        match = re.search(r"(?<![a-z0-9])" + re.escape(term) + r"(?![a-z0-9])", text)
        return match.start() if match else -1
    return text.find(term)


def retrieve(question, previous_projects=()):
    cards = load_public()
    if not question.strip():  # 岗位分析需要完整的公开资料。
        return cards, list(dict.fromkeys(c["project"] for c in cards))
    entry = lookup(question)
    if supported(entry, cards):
        by_id = {card["id"]: card for card in cards}
        cited = [by_id[source] for source in entry["sources"]]
        return cited, list(dict.fromkeys(card["project"] for card in cited))
    text = question.casefold()
    mentions = []
    for project, terms in PROJECTS.items():
        hits = [pos for term in terms if (pos := position(text, term)) >= 0]
        if hits:
            mentions.append((min(hits), project))
    projects = [project for _, project in sorted(mentions)]
    if not projects and not previous_projects and any(position(text, t) >= 0 for t in ("质量", "quality")):
        projects = ["quality-ai"]
    if not projects:
        for i, terms in enumerate((("第一个", "first"), ("第二个", "second"), ("第三个", "third"), ("第四个", "fourth"))):
            if i < len(previous_projects) and any(position(text, t) >= 0 for t in terms):
                projects = [previous_projects[i]]
                break
    scores = {
        c["id"]: sum(position(text, term) >= 0 for term in TOPICS.get(c["id"], ()))
        for c in cards
    }
    broad = any(w in text for w in ("哪些项目", "全栈", "full-stack", "across projects"))
    follow = any(w in text for w in ("其中", "这里", "这个", "刚才", "失联后", "具体做了什么", "具体负责", "tell me more", "that project", "there"))
    continuation = text.startswith(("那如果", "如果", "若", "那么", "局部修改后", "if ", "how would you", "what if"))
    if not projects and (follow or continuation) and not broad:
        projects = list(previous_projects)
    ranked = rank(question, cards, projects, scores)
    if projects:
        # 比较题每个项目都保留证据，同时保存提问中的项目顺序供下一轮引用。
        selected = []
        for project in projects:
            group = [c for c in ranked if c["project"] == project]
            if not group:
                group = [c for c in cards if c["project"] == project]
            if any(term in text for term in ("本人负责", "个人职责", "personally responsible", "personally own")):
                group.extend(card for card in cards if card["project"] == project
                             and card["kind"] == "contribution" and card not in group)
                group.sort(key=lambda card: card["kind"] != "contribution")
            selected.extend(group[:4 if len(projects) == 1 else 2])
        return selected, projects
    if broad:
        seen = set()
        selected = []
        for card in ranked + cards:
            if card["project"] not in seen:
                selected.append(card)
                seen.add(card["project"])
    else:
        selected = ranked[:4]
    return selected, list(dict.fromkeys(c["project"] for c in selected))
