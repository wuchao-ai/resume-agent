## Why
简历助手通过 Cloudflare Workers 和 D1提供问答，作者希望所有访客都能累计提问 100 次。

## What Changes
统一新旧浏览器访客的提问上限，继续从持久账本扣除已用次数。

## Capabilities
### New Capabilities

### Modified Capabilities
- `visitor-quota`：聊天和岗位对照共享 100 次。

## Impact
影响服务端额度读取、数据库默认值、既有访客和接口示例。项目付费请求仍受每个 UTC 自然月 20 美元预算约束。
