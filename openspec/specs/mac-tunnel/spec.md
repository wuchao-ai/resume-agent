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
