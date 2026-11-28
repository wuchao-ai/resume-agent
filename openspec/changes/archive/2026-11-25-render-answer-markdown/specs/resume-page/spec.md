## ADDED Requirements

### Requirement: 助手回答排版
前端 SHALL 在接收和完成回答时按 Markdown 结构呈现助手正文，并将资料来源与演示入口置于正文后。

#### Scenario: 多项目回答
- **WHEN** 助手返回含三级标题、段落、列表或表格的回答
- **THEN** 各项目名显示为标题，段落、列表和表格可区分，手机页面无横向溢出。

#### Scenario: 用户输入
- **WHEN** 用户问题包含 Markdown 符号
- **THEN** 用户消息保留原始文本。
