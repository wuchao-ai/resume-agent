## Why

维护用 Mac 休眠或切换网络后，本机 `ssh -R` 反向隧道断开，但腾讯云默认 `sshd` 配置未开启服务端心跳探测（`#ClientAliveInterval 0`），导致云端 `sshd: resume-relay` 变成半开僵尸连接并持续占住 `127.0.0.1:14973` 回环端口。Mac 恢复联网后重连持续报 `Error: remote port forwarding failed for listen port 14973`，使腾讯云后端访问预算服务和模型接口全部超时，公网问答返回 `503`。

## What Changes

- 在腾讯云 `/etc/ssh/sshd_config` 末尾为专用转发账号 `resume-relay` 配置服务端存活探测（`ClientAliveInterval 20`、`ClientAliveCountMax 3`），并平滑重载 `sshd`。
- 清理腾讯云占用 `127.0.0.1:14973` 的僵尸 `sshd` 进程与本机膨胀的 `~/.config/resume-agent/tunnel.log`，恢复反向隧道与公网问答。
- 同步更新 `docs/SSH反向隧道使用与复用.md`，补充服务端心跳配置方法及 `remote port forwarding failed` 端口占用的排障指引。

## Capabilities

### Modified Capabilities

- `mac-tunnel`: 增加云端 SSH 服务端针对转发账号的失活探测与自动释放回环端口要求。

## Impact

- 云端系统配置：腾讯云 CVM `/etc/ssh/sshd_config`（仅针对 `Match User resume-relay` 生效）。
- 运维文档：`docs/SSH反向隧道使用与复用.md`。
- 主规格：`openspec/specs/mac-tunnel/spec.md`。
