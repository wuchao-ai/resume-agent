+++
id = "quality-delivery"
project = "quality-ai"
title = "质量 AI · 工作台到测试环境"
kind = "contribution"
status = "public"
source = "吴超全栈开发工程师投递简历 · 质量 AI 工作台与任务执行平台"
reviewed = 2026-11-25
+++

React 工作台提交试运行请求，Spring Boot API 将任务写入 PostgreSQL，返回运行编号；Python Worker 执行，页面按事件游标续读 SSE。平台已部署腾讯云测试环境。吴超负责架构、任务执行、模型接入与预算控制；现有资料未确认其生产运维职责。

试运行结果关联模板修订号，修改配置后需要重新试运行。运行编号、事件游标和模板修订号分别用于找到哪次执行、恢复进度读取和判断结果是否对应当前配置。举例：重连后可以继续查看上一次运行；若期间已修改模板，旧运行的完成事件不能证明新模板也通过试运行。
