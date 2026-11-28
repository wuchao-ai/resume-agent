## ADDED Requirements
### Requirement: 独立托管问答
简历助手 SHALL 在 Cloudflare 入口提供原有会话、问答、岗位匹配及作者数据服务，无需腾讯云或个人电脑在线。
#### Scenario: 访客连续提问
- **WHEN** 访客在新站追问、切换项目或询问资料缺失的事实
- **THEN** 回答保持事实边界并正确流式结束，账本可核对实际消费
#### Scenario: 切换期间并发及重试
- **WHEN** 并发请求或重试发生在迁移前后
- **THEN** 每次付费调用经同一持久账本原子预留，整个项目在每个 UTC 自然月累计最多 20 美元

## MODIFIED Requirements
### Requirement: 轻量流式问答
生产 Worker SHALL 调用配置的 GPT 模型，以流式正文、结束或失败状态响应，并提供关联项目的追问。

#### Scenario: 轻量流式问答验收
- **WHEN** 访客提问且预算充足
- **THEN** 回答逐段可读，结束时显示余额与相关追问，中断时显示已收到的内容和状态。

### Requirement: 聊天接口契约
React 与 Worker SHALL 共用可测试的请求、流事件和错误契约，支持幂等标识及由服务端返回的余额。

#### Scenario: 网络中断后恢复
- **WHEN** 客户端在部分正文后断流，或重试同一请求
- **THEN** 客户端区分未完成和正常结束，可重新读取服务端余额；服务端根据请求 ID 返回已有状态，避免重复产生费用。

## REMOVED Requirements
### Requirement: 腾讯云独立发布
**Reason**: 生产入口已整体迁到 Workers。
**Migration**: 新站使用同一 D1 账本，旧书签提供一次性身份交接。
