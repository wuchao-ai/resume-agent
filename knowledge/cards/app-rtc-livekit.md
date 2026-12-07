+++
id = "app-rtc-livekit"
project = "mobile-app"
title = "移动端 App · LiveKit/WebRTC 音视频状态机、防串房隔离与弱网降级"
kind = "contribution"
status = "public"
source = "吴超移动端项目公开材料 · 便民政务远程视频帮办 App、云南自然资源远程踏勘 App"
reviewed = 2026-12-07
+++

面向异地及老年居民“远程视频帮办”与外业专家远程踏勘场景，客户端基于 LiveKit / WebRTC 构建实时音视频连线、材料同屏展示与远程批注模块，并以 Bloc 驱动严谨的房间有限状态机，清晰约束 `idle`、`preparing`（权限与媒体设备预检）、`joining`、`connected`、`reconnecting`、`disconnecting` 与 `disposed` 状态流转。一切媒体控制、画面切换与批注信令均须校验当前处于合法状态，防止初始化未完成或退房过程中下发推流指令导致媒体管线撕裂。

在帮办坐席高频切换工单或弱网反复重连时，若旧房间的异步退房回调、远端轨道订阅事件或延迟到达的信令在新房间创建后才触发，极易引发音视频流叠加甚至声音串房。为此设计以 `(roomId, sessionEpoch)` 为唯一会话令牌的严格隔离机制：每次发起进房即单调递增 `sessionEpoch` 生成全局唯一令牌；原生端纹理回调、音轨状态通知、远端轨道订阅及房间事件在交付状态机前必须比对令牌与当前活跃会话完全一致，过期回调直接静默丢弃。

由于 WebRTC `PeerConnection` 销毁及摄像头、麦克风硬件句柄释放存在异步延迟，前一次退房尚未彻底结束即立即调用下一次进房往往导致采集设备抢占失败。客户端构建单向串行异步退房销毁队列：任何切房或重连请求必须先入队等待上一会话执行完停轨、解绑外接纹理 `TextureRegistry` 与 `Room.dispose()` 并释放互斥锁后，才能启动新会话初始化，从根源杜绝黑屏、设备锁死与幽灵音频残留。

针对移动设备后台切换与复杂音频环境，双端实施独立原生适配：Android 端通过 Kotlin 启动带媒体类型声明的 `ForegroundService` 常驻前台通知并管理唤醒锁，防止切至微信或证件夹取资料时被系统断流；iOS 端通过 Swift 精细控制 `AVAudioSession`（配置 `.playAndRecord` 类别与 `.videoChat` / `.voiceChat` 模式），监听 `routeChangeNotification` 与 `interruptionNotification`，平滑响应蓝牙耳机、扬声器与听筒切换及系统来电打断后的音轨恢复。

弱网治理层面持续订阅 WebRTC `RTCStatsReport` 评估往返时延、丢包率与可用带宽。网络持续劣化时，按策略阶梯下调本地发布分辨率与帧率并切换 Simulcast 低码流层；极端弱网下自动关闭上下行视频轨平滑降级为纯语音通话，同时保留低带宽远程批注坐标同步，待链路恢复后重新拉起视频。排障时结合 `sessionEpoch` 时序轨迹日志、信令断连记录与 LiveKit 统计指标交叉定位串流、无声及回声问题。
