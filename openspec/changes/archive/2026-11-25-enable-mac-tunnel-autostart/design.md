## Context
两个现有服务配置均已启用 RunAtLoad 和 KeepAlive。

## Goals / Non-Goals
维护账户登录即恢复转发，保留手动启停。

## Decisions
在用户 LaunchAgents 目录链接现有 plist，使配置保持单一来源。沿用用户身份和现有 SSH 密钥。

## Risks / Trade-offs
首次登录前、Mac 休眠期间或本机代理离线时，转发不可用。移除链接可取消登录启动。
