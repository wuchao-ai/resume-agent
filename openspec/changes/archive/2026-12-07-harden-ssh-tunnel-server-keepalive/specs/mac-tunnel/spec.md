## ADDED Requirements

### Requirement: 云端转发连接失活自动释放端口
云端 SSH 服务 SHALL 对反向隧道专用账号（`resume-relay`）启用服务端存活探测（`ClientAliveInterval 20`、`ClientAliveCountMax 3`），当维护用 Mac 休眠或断网失联后 MUST 在探测超时后主动关闭半开会话并释放 `127.0.0.1:14973` 端口，使客户端恢复网络后能重新绑定转发端口。

#### Scenario: 客户端断网或休眠后重新连入
- **WHEN** 维护用 Mac 休眠、切换网络或异常断网导致旧 SSH 连接成为半开状态，且云端在约 60 秒心跳超时窗口内未收到客户端响应
- **THEN** 云端 `sshd` 自动终止旧的 `resume-relay` 会话并释放 `127.0.0.1:14973`，Mac 恢复联网后 `local.resume-agent.model-tunnel` 可顺利重新绑定端口并恢复问答转发
