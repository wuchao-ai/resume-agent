// 模型可能把标记或资料 ID 拆在两个 SSE 分片里。仅暂存可能的前缀。
export class EvidenceTail {
  constructor(cards) {
    this.byId = new Map(cards.map((c) => [c.id, c]));
    this.tokens = [
      "[[SOURCES]]",
      ...cards.flatMap((c) => ["\n" + c.id, c.id]),
    ].sort((a, b) => b.length - a.length);
    this.pattern = new RegExp(
      this.tokens
        .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|"),
    );
    this.pending = "";
    this.footer = null;
    this.inline = [];
  }
  feed(chunk) {
    if (this.footer !== null) {
      this.footer += chunk;
      return "";
    }
    let text = this.pending + chunk,
      output = "";
    this.pending = "";
    let match;
    while ((match = this.pattern.exec(text))) {
      const t = match[0];
      output += text.slice(0, match.index);
      text = text.slice(match.index + t.length);
      if (t === "[[SOURCES]]" || t.startsWith("\n")) {
        this.footer = (t.startsWith("\n") ? t.trim() + " " : "") + text;
        return output;
      }
      this.inline.push(t);
      output += this.byId.get(t).title;
    }
    for (let n = Math.min(text.length, this.tokens[0].length - 1); n > 0; n--) {
      const suffix = text.slice(-n);
      if (this.tokens.some((t) => t.startsWith(suffix))) {
        this.pending = suffix;
        text = text.slice(0, -n);
        break;
      }
    }
    return output + text;
  }
  sources(visibleText) {
    const ids = [
      ...new Set([
        ...this.inline,
        ...((this.footer ?? "").match(/[a-z0-9]+(?:-[a-z0-9]+)+/g) ?? []),
      ]),
    ];
    const cited = ids
      .filter((id) => this.byId.has(id))
      .map((id) => this.byId.get(id));
    if (cited.length) return cited;
    const words = new Set(
      visibleText.toLowerCase().match(/[a-z][a-z0-9_]{3,}/g) ?? [],
    );
    for (const [run] of visibleText.matchAll(/[\u3400-\u9fff]{10,}/gu)) {
      for (let i = 0; i + 10 <= run.length; i++) words.add(run.slice(i, i + 10));
    }
    const cards = [...this.byId.values()];
    return cards.filter(
      (c) =>
        visibleText.includes(c.title) ||
        [...words].some(
          (w) =>
            c.body.toLowerCase().includes(w) &&
            !cards.some(
              (other) => other !== c && other.body.toLowerCase().includes(w),
            ),
        ),
    );
  }
}
