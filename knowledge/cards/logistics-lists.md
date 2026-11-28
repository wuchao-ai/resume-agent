+++
id = "logistics-lists"
project = "logistics"
title = "物流数字化平台"
kind = "project"
status = "public"
source = "吴超早期个人简历 · 狮桥调度系统；个人简历站物流数字化平台项目卡"
reviewed = 2026-11-24
+++

JSON Schema 驱动 200+ 个标准化列表页。业务组件覆盖动态表格、多级联动表单和轨迹回放。
项目时间为 2021.06 至 2022.10。

狮桥基于 Ant Design 封装支持动态列的 Table 和支持多级联动的 Form，用 TypeScript 约束组件输入，并用 Storybook 维护示例。技术举例：切换上级筛选项时，如果下级保留了不属于新范围的旧值，列表请求可能始终为空。联调可核对下级选项和实际发出的筛选参数，再对照接口返回行，区分筛选条件错误与表格渲染遗漏。
