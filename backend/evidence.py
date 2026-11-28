"""Translate evidence labels in streamed prose and collect the trailing references."""

import re


class EvidenceTail:
    marker = "[[SOURCES]]"

    def __init__(self, cards):
        self.pending = ""
        self.footer = None
        self.by_id = {c["id"]: c for c in cards}
        self.inline = []
        # Some model replies omit the marker and print card IDs on a separate line.
        self.tokens = [self.marker, *("\n" + s for s in self.by_id), *self.by_id]
        self.pattern = re.compile("|".join(re.escape(t) for t in sorted(self.tokens, key=len, reverse=True)))

    def feed(self, chunk):
        if self.footer is not None:
            self.footer += chunk
            return ""
        text = self.pending + chunk
        self.pending = ""
        output = []
        while match := self.pattern.search(text):
            token = match.group()
            output.append(text[:match.start()])
            text = text[match.end():]
            if token == self.marker or token.startswith("\n"):
                self.footer = (token.strip() + " " if token != self.marker else "") + text
                return "".join(output)
            self.inline.append(token)
            output.append(self.by_id[token]["title"])
        # Wait only for an incomplete marker/label, never for a complete paragraph.
        for n in range(min(len(text), max(map(len, self.tokens)) - 1), 0, -1):
            suffix = text[-n:]
            if any(t.startswith(suffix) for t in self.tokens):
                self.pending = suffix
                text = text[:-n]
                break
        return "".join(output) + text

    def sources(self):
        ids = [*self.inline, *re.findall(r"[a-z0-9]+(?:-[a-z0-9]+)+", self.footer or "")]
        return [self.by_id[s] for s in dict.fromkeys(ids) if s in self.by_id]

    def mentioned_sources(self, answer):
        """Recover citations from technical identifiers or distinctive verbatim phrases."""
        def identifiers(text):
            latin = re.findall(r"(?<![a-z0-9])[a-z][a-z0-9_]{3,}(?![a-z0-9])", text.casefold())
            # A verbatim Chinese phrase can identify a source in an all-Chinese answer.
            phrases = {run[i:i + length] for run in re.findall(r"[\u3400-\u9fff]{5,}", text)
                       for length in (5, 8) for i in range(len(run) - length + 1)}
            return set(latin) | phrases

        words = identifiers(answer)
        hits = {key: words & identifiers(card["body"]) for key, card in self.by_id.items()}
        cited = []
        for key, matches in hits.items():
            others = set().union(*(terms for other, terms in hits.items() if other != key))
            unique = matches - others
            if any(term.isascii() or len(term) >= 8 for term in unique):
                cited.append(self.by_id[key])
                continue
            # Two independent short quotations support a match; overlapping windows do not.
            spans = sorted((answer.find(term), len(term)) for term in unique)
            if spans and spans[-1][0] >= spans[0][0] + spans[0][1]:
                cited.append(self.by_id[key])
        return cited
