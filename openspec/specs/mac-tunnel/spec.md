# mac-tunnel Specification

## Purpose
定义维护用 Mac 用户登录后 SSH 隧道与模型中继的启动行为，使云端应用能够在维护账户登录且网络代理就绪后恢复模型访问，同时允许维护人员临时停止转发。

## Requirements

### Requirement: 登录后自动启动模型通道
维护用 Mac SHALL 在已配置的用户登录后自动加载 SSH 隧道和模型中继。

#### Scenario: 维护用户重新登录
- **WHEN** 用户已启用登录启动并重新登录
- **THEN** launchd 自动加载两个服务，用户无需再运行启动脚本

#### Scenario: 临时关闭
- **WHEN** 用户运行关闭脚本
- **THEN** 两个服务卸载，登录启动配置保留

### Requirement: 云端转发连接失活自动释放端口
云端 SSH 服务 SHALL 对反向隧道专用账号（`resume-relay`）启用服务端存活探测（`ClientAliveInterval 20`、`ClientAliveCountMax 3`），当维护用 Mac 休眠或断网失联后 MUST 在探测超时后主动关闭半开会话并释放 `127.0.0.1:14973` 端口，使客户端恢复网络后能重新绑定转发端口。

#### Scenario: 客户端断网或休眠后重新连入
- **WHEN** 维护用 Mac 休眠、切换网络或异常断网导致旧 SSH 连接成为半开状态，且云端在约 60 秒心跳超时窗口内未收到客户端响应
- **THEN** 云端 `sshd` 自动终止旧的 `resume-relay` 会话并释放 `127.0.0.1:14973`，Mac 恢复联网后 `local.resume-agent.model-tunnel` 可顺利重新绑定端口并恢复问答转发
