+++
id = "insurance-validation"
project = "insurance"
title = "保险中介 SaaS 平台"
kind = "project"
status = "public"
source = "吴超早期个人简历 · 力码保险中介 SaaS；AI 应用开发投递简历"
reviewed = 2026-11-24
+++

动态校验系统覆盖 200+ 个业务场景。Node 中间层聚合微服务接口，前后端使用 TypeScript 协作。
项目时间为 2018.03 至 2020.06。

力码使用命令模式将产品校验规则配置化，用 React Context 把当前规则提供给投保表单。工程举例：若同一字段在产品甲必填、产品乙选填，更换产品应切换生效规则并重新校验现有输入；否则会残留上一个产品的错误提示。字段通过页面校验后还要经过 Node.js 接口适配，保司返回的业务结果决定投保反馈。
