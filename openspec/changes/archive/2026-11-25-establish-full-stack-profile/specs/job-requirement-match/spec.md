## ADDED Requirements

### Requirement: 分别核对岗位语言要求
岗位比对 SHALL 按每项语言要求列出能支持对应经验的项目或指出资料缺口。

#### Scenario: 岗位同时要求 Python 和生产 Go
- **WHEN** 输入同时要求异步任务开发和 Go 生产经验的岗位
- **THEN** Python 匹配质量平台执行记录，Go 生产经历缺少证据时明确显示资料不足。
