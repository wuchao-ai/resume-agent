# SSH 反向隧道使用与复用

这份手册适用于这样的部署：应用运行在 Linux 云服务器，模型 API 需要通过一台 Mac 上已有的 HTTP 代理访问。以简历助手为例，云端应用和 API 密钥留在服务器，Mac 负责转发网络流量。

## 已配置的 Mac：日常只用两个脚本

| 什么时候 | 在 Mac 访达中操作 | 结果 |
|---|---|---|
| 准备让访客提问 | 确认本机代理已开启，双击 [start-mac-tunnel.command](../ops/start-mac-tunnel.command) | 加载中继和 SSH 隧道。Mac 需保持联网、唤醒 |
| 用完 | 双击 [stop-mac-tunnel.command](../ops/stop-mac-tunnel.command) | 卸载两个进程，正在生成的回答可能中断。简历网页仍可访问 |
| 连接卡住 | 先关闭，再启动 | 建立新的 SSH 连接 |
| Mac 重启并重新登录 | 当前维护账户自动启动 | launchd 加载两个服务，本机代理就绪后即可转发 |

从项目根目录执行 `./ops/start-mac-tunnel.command` 或 `./ops/stop-mac-tunnel.command` 效果相同。关闭启动脚本的终端窗口后，已加载的服务仍由 macOS 的 launchd 管理。

## 两个方向：谁建立连接，谁发请求

1. **建连接**。Mac 主动用专用 SSH 密钥登录云端转发账号，并通过 `-R` 申请在云服务器的 `127.0.0.1:14973` 监听。Mac 可以在家用路由器后面，无需公网 IP。
2. **传请求**。访客浏览器访问云端简历页面。云端后端请求 OpenAI 时，把 HTTPS 请求经上述端口送入 SSH 隧道。Mac 上的 SSH 客户端将连接交给本机中继，中继核对目标域名，再经本机代理连到 OpenAI。回答沿原路返回。

```text
访客浏览器 → 云端应用（持有 API 密钥）
                 ↓
云端 127.0.0.1:14973 → 已建立的 SSH 隧道 → Mac 127.0.0.1:14972
                                              ↓
                                      Mac 本机 HTTP 代理 → api.openai.com:443
```

SSH 密钥用于建立隧道，OpenAI API 密钥用于模型调用。Codex 客户端和 Chrome 登录状态都不参与转发。两个回环地址分别属于云服务器和 Mac，各自仅在本机监听。腾讯云安全组只需允许 Mac 访问服务器现有的 SSH 入口，无需向访客开放 14973。

## 换项目时，先决定是否共用

**同一云主机、同一网络命名空间、同一目标 API**：如果两个项目可以同时启停，第二个后端可以直接复用 `http://127.0.0.1:14973` 作为 HTTPS 请求的 HTTP 代理，并配置自己的 API 密钥。关闭这条隧道会同时影响两个项目。如果后端运行在容器，容器内的 `127.0.0.1` 指向容器自身，需要先确认它与隧道监听端口的网络关系。

**需独立启停，或使用另一台服务器**：按下节新建一套。多个实例在同一 Mac 上运行时，分别使用独立的项目名、launchd 标签、配置目录和中继监听端口；在同一云主机上并行运行时，云端监听端口也应各不相同。下文示例沿用简历助手的名字和端口，复制时统一替换。

## 新项目首次配置

### 1. 准备 SSH 账号、密钥和代理

在 Mac 上为新项目创建私有配置目录和独立密钥。以下两行仅用于初次配置，已有同名密钥时保留原文件。

```bash
install -d -m 700 "$HOME/.config/resume-agent"
ssh-keygen -t ed25519 -f "$HOME/.config/resume-agent/tunnel-key" -C "resume-agent tunnel"
```

将 `tunnel-key.pub` 公钥交给云端管理员，安装到专用转发账号的 `~/.ssh/authorized_keys`。私钥留在 Mac。后台脚本使用批处理模式，密钥认证须能在没有终端提示的情况下完成。云端 SSH 服务需允许该账号做远程 TCP 转发，监听地址保持回环。可在公钥行前加上 `restrict,port-forwarding,permitlisten="127.0.0.1:14973"`，并在账号层限制为仅远程转发、禁用交互会话。首次连接时，应通过可信渠道核对云端 SSH 主机指纹并保存至 Mac 用户的 known_hosts。

确认 Mac 代理软件提供的 **HTTP 代理端口**。它与 SSH 端口、14972、14973 分别承担不同职责。项目使用的中继只允许 CONNECT 到 `api.openai.com:443`；如需接入其他服务，要明确修改中继里的目标校验和上游 CONNECT 地址。

### 2. 在 Mac 上生成两个 launchd 配置

以下命令在含有本手册所列三个脚本的项目根目录执行。将服务器地址和示例代理端口改为实际值；新项目还应替换项目名和端口。示例针对默认 SSH 端口 22，使用其他 SSH 端口时在 SSH 参数中增加 `-p` 和端口号。已有部署日常使用时直接运行启停脚本。

```bash
cp ops/mac-model-relay.py "$HOME/.config/resume-agent/model-relay.py"
export TUNNEL_DEST='resume-relay@你的服务器地址'
export RESUME_MAC_PROXY='http://127.0.0.1:7890'  # 示例，填本机实际 HTTP 代理
python3 - <<'PYCONFIG'
import os, plistlib, sys
from pathlib import Path

config = Path.home() / ".config" / "resume-agent"
jobs = {
    "model-relay": {
        "ProgramArguments": [sys.executable, str(config / "model-relay.py")],
        "EnvironmentVariables": {"RESUME_MAC_PROXY": os.environ["RESUME_MAC_PROXY"]},
    },
    "model-tunnel": {
        "ProgramArguments": [
            "/usr/bin/ssh", "-F", "/dev/null", "-i", str(config / "tunnel-key"),
            "-o", "IdentitiesOnly=yes", "-o", "StrictHostKeyChecking=yes",
            "-o", "BatchMode=yes", "-o", "ExitOnForwardFailure=yes",
            "-o", "ServerAliveInterval=20", "-o", "ServerAliveCountMax=3",
            "-N", "-R", "127.0.0.1:14973:127.0.0.1:14972", os.environ["TUNNEL_DEST"],
        ],
    },
}
for name, job in jobs.items():
    label = "local.resume-agent." + name
    job.update(Label=label, RunAtLoad=True, KeepAlive=True, ThrottleInterval=10,
               StandardErrorPath=str(config / (name.removeprefix("model-") + ".log")))
    with (config / (label + ".plist")).open("xb") as output:
        plistlib.dump(job, output)
PYCONFIG
chmod +x ops/start-mac-tunnel.command ops/stop-mac-tunnel.command
```

生成器使用 Python 3.9 或以上版本，并将当前解释器的绝对路径写入配置，建议使用长期保留的 Python 安装。它仅创建新 plist。配置放在 `~/.config/resume-agent/`，当前维护 Mac 已在 `~/Library/LaunchAgents/` 为两个 plist 建立同名符号链接，登录后由 launchd 自动加载。换机时可在生成配置后运行以下命令注册自启。

```bash
mkdir -p "$HOME/Library/LaunchAgents"
for label in local.resume-agent.model-relay local.resume-agent.model-tunnel; do
  ln -s "$HOME/.config/resume-agent/$label.plist" "$HOME/Library/LaunchAgents/$label.plist"
done
./ops/start-mac-tunnel.command
```

移除上述两个符号链接即可取消下次登录自启。`RunAtLoad` 和 `KeepAlive` 使服务在手动加载后启动、意外断开后重试；关闭脚本会将服务卸载，停止重试。

### 3. 让云端应用使用隧道

本项目在云端后端设置 `OPENAI_HTTPS_PROXY=http://127.0.0.1:14973`，由 Python HTTP 客户端显式读取并设置为代理。模型地址仍使用官方 HTTPS 地址。在其他项目中，按所用 HTTP 客户端的方式设置代理；仅复制环境变量名不会自动改变网络路径。

### 4. 分两步验证

在 Mac 启动脚本后，登录**云服务器**，依次运行：

```bash
ss -ltn 'sport = :14973'
curl --noproxy '' --proxy http://127.0.0.1:14973 --max-time 12 \
  -sS -o /dev/null -w 'HTTP %{http_code}\n' https://api.openai.com/v1/models
```

看到云端回环端口在监听，且未带 API 密钥的请求返回 HTTP 401，说明网络已通到 OpenAI。要验证真实问答，再从应用页面提问并检查后端完成记录。关闭后重新执行第一条命令，应只剩表头。

| 现象 | 优先检查 |
|---|---|
| 云端没有监听端口 | 查 Mac 配置目录的 `tunnel.log`，核对 SSH 账号、主机指纹、密钥、转发权限及云端端口占用 |
| 云端有监听，但 curl 无法取得 HTTP 响应 | 查 `relay.log` 和 `tunnel.log`，核对 Mac 网络、本机代理端口和中继允许的目标 |
| curl 探测返回 401，但应用问答失败 | 核对应用进程实际读取的代理配置、API 密钥和后端错误记录 |

## 完整脚本

以下内容与简历助手仓库中的脚本对应。复制到独立项目时保留文件名，在两个 Shell 脚本和 plist 生成器中同步替换项目名。

### start-mac-tunnel.command

```bash
#!/bin/bash
set -eu

domain="gui/$(id -u)"
for job in local.resume-agent.model-relay local.resume-agent.model-tunnel; do
  if ! launchctl print "$domain/$job" >/dev/null 2>&1; then
    launchctl bootstrap "$domain" "$HOME/.config/resume-agent/$job.plist"
  fi
  launchctl kickstart "$domain/$job"
  launchctl print "$domain/$job" | awk '/^[[:space:]]*state =/ {print job ": " $0; exit}' job="$job"
done
```

### stop-mac-tunnel.command

```bash
#!/bin/bash
set -eu

domain="gui/$(id -u)"
for job in local.resume-agent.model-tunnel local.resume-agent.model-relay; do
  if launchctl print "$domain/$job" >/dev/null 2>&1; then
    launchctl bootout "$domain/$job"
  fi
  echo "$job 已关闭"
done
```

### mac-model-relay.py

```python
"""Relay TLS CONNECT only for the official model endpoint through the local proxy."""

import asyncio, json, os, pathlib, urllib.parse

url = urllib.parse.urlsplit(os.environ["RESUME_MAC_PROXY"])
assert (
    url.hostname in ("127.0.0.1", "localhost")
    and url.scheme == "http"
    and not url.username
)


async def handle(reader, writer):
    upstream = None
    try:
        hdr = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 5)
        if hdr.split(b"\r\n")[0] not in (
            b"CONNECT api.openai.com:443 HTTP/1.1",
            b"CONNECT api.openai.com:443 HTTP/1.0",
        ):
            return
        remote, upstream = await asyncio.open_connection(url.hostname, url.port)
        upstream.write(
            b"CONNECT api.openai.com:443 HTTP/1.1\r\nHost: api.openai.com:443\r\n\r\n"
        )
        await upstream.drain()

        async def copy(src, dest):
            while chunk := await src.read(65536):
                dest.write(chunk)
                await dest.drain()
            if dest.can_write_eof():
                dest.write_eof()

        await asyncio.wait_for(
            asyncio.gather(copy(remote, writer), copy(reader, upstream)), 180
        )
    except (OSError, asyncio.IncompleteReadError, TimeoutError):
        pass
    finally:
        if upstream:
            upstream.close()
        writer.close()


async def main():
    server = await asyncio.start_server(handle, "127.0.0.1", 14972)
    async with server:
        await server.serve_forever()


asyncio.run(main())
```
