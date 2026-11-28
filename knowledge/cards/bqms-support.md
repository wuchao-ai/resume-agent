+++
id = "bqms-support"
project = "bqms"
title = "北汽 BQMS · 技术支援单怎样追溯谁认领或驳回"
kind = "project"
status = "public"
source = "北汽 BQMS · TechSupportOrderServiceImpl.java"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。支援单处理服务从 Shiro 会话取得当前用户，在服务端填响应人、实际响应人和时间，按认领或驳回分支写处理意见与状态。在同一个带事务的 handle 方法中先保存历史，再按 ID 更新主单。详情通过单号、附件类别和主记录 ID 获取对应附件。

主单用于查当前状态，历史表按单号保留过程。源码为驳回后通知外部系统留有待办标记，面试举例可讲清本地记录写入及跨系统回执的证据边界。
