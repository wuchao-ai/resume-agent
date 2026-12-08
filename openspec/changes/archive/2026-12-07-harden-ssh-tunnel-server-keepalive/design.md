## Context

腾讯云 CVM（TencentOS Server 3.3）运行 `OpenSSH_8.0p1`，系统未使用 `/etc/ssh/sshd_config.d/` 目录，全部配置集中在 `/etc/ssh/sshd_config`。目前客户端 `local.resume-agent.model-tunnel` 已配置 `ServerAliveInterval 20` 与 `ServerAliveCountMax 3`，但服务端 `ClientAliveInterval` 为默认注释状态（`0`）。当 Mac 端未走优雅四次挥手即断网或休眠时，客户端会因心跳超时退出并重连，但云端 `sshd` 仍认为旧连接存活并继续持有 `127.0.0.1:14973`，新连接只能无限失败重试。

## Decisions

- **仅在 `Match User resume-relay` 作用域开启心跳**：在 `/etc/ssh/sshd_config` 最末尾追加 `Match User resume-relay` 块，设置 `ClientAliveInterval 20` 与 `ClientAliveCountMax 3`（约 60 秒超时释放），不影响 `root` 等其他管理账号的交互行为，同时避免 `Match` 块置于文件中段导致后续全局配置被吞并。
- **使用 `sshd -t` 与 `sshd -T` 双重校验并 `systemctl reload sshd`**：在备份原配置后先执行语法检查与针对 `resume-relay` 的生效参数检查，通过后再使用 `reload` 平滑加载配置，确保不断开当前管理会话。
- **清理现有僵尸进程与本机日志**：精确终止 `sshd: resume-relay [priv]` 僵尸会话，清空本机 `~/.config/resume-agent/tunnel.log`，通过 `start-mac-tunnel.command` 重新拉起隧道并端到端验证 `14973` 端口与公网 `/resume/api/chat`。
