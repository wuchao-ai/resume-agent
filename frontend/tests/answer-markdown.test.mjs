import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import { answerPlugins } from "../src/answerMarkdown.ts";

const render = text => renderToStaticMarkup(createElement(Markdown, { remarkPlugins: answerPlugins, skipHtml: true }, text));

test("中文标点两侧的强调及中英混排", () => {
  assert.equal(render("**前端交付：**开发过 React。\n\n**后端交付：**开发过 NestJS。"),
    "<p><strong>前端交付：</strong>开发过 React。</p>\n<p><strong>后端交付：</strong>开发过 NestJS。</p>");
  assert.match(render("使用**（工具）**调用"), /使用<strong>（工具）<\/strong>调用/);
  assert.match(render("**项目：**React"), /<strong>项目：<\/strong>React/);
});

test("代码与转义星号仍为字面文本", () => {
  assert.equal(render("`**示例：**原文`"), "<p><code>**示例：**原文</code></p>");
  assert.match(render("~~~txt\n**代码：**原文\n~~~"), /<code[^>]*>\*\*代码：\*\*原文/);
  assert.equal(render(String.raw`\*\*字面星号\*\*`), "<p>**字面星号**</p>");
});

test("列表、表格、英文强调继续使用相同解析链", () => {
  assert.match(render("- **重点：**说明"), /<li><strong>重点：<\/strong>说明<\/li>/);
  assert.match(render("| 列 |\n| --- |\n| **重点：**说明 |"), /<td><strong>重点：<\/strong>说明<\/td>/);
  assert.equal(render("**Backend:** APIs"), "<p><strong>Backend:</strong> APIs</p>");
});
