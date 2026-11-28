# Proposal

## Why

中文回答在加粗标签末尾带冒号，且正文紧跟汉字时，原解析器将成对的星号当作可见文本。流式接收完成后也无法呈现加粗，影响回答的阅读。

## What Changes

调整助手正文的 Markdown 强调解析，并覆盖中文标点回归样例。

## Capabilities

### Modified Capabilities

- resume-page：中文强调边界和字面星号。

## Impact

前端回答渲染与浏览器验收。
