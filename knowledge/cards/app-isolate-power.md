+++
id = "app-isolate-power"
project = "mobile-app"
title = "移动端 App · Dart Isolate 并发卸载、动态降频功耗治理与防 OOM"
kind = "contribution"
status = "public"
source = "吴超移动端项目公开材料 · 云南自然资源外业核查与远程踏勘 App"
reviewed = 2026-12-07
+++

在云南自然资源外业核查中，客户端需实时加载后端下发的复杂动态 JSON Schema（涵盖大量采集字段、级联联动公式与多边形矢量图斑边界）。若在主 UI Isolate 直接执行海量 JSON 反序列化或空间计算，极易因单帧耗时过长导致滑动与输入卡顿。团队搭建常驻工作 Isolate 池（Worker Isolate Pool）替代频繁冷启动单次 `compute`，通过 `SendPort` / `ReceivePort` 双向消息通道将大 JSON 解析、离线 `point-in-polygon` 空间几何围栏校验以及多图批量压缩加经纬度水印等 CPU 密集型任务统一卸载到后台工作 Isolate 执行，彻底释放 UI 主线程专注渲染与交互响应。

为避免跨 Isolate 通信传递高清大图或大块字节数据时产生双倍内存拷贝抖动，工程采用 `TransferableTypedData` 转移底层字节缓冲区所有权实现近零拷贝跨线程移交；同时为工作池设置任务队列容量上限与取消令牌，当外业人员快速切换图斑或退出采集页面时及时丢弃尚未执行的陈旧校验任务，防止后台算力空转积压。

面向野外连续数小时亮屏巡检、高精度定位、GIS 地图渲染及 WebRTC 视频踏勘导致的机身发热与电量快速消耗痛点，团队建立基于传感器融合的自适应定位降频状态机：联动终端加速度传感器与实时移动速度动态评估作业状态，当判定人员静止核查或缓行停留时自动拉长定位采样周期并降低罗盘与姿态传感器回调频率；当设备锁屏或退居后台时，无缝切换至低功耗系统级地理围栏唤醒模式，仅在发生显著位置跨越时恢复高频采集，延长野外作业续航能力。

针对大量高清举证照在列表与图库页浏览引发的峰值内存飙升甚至 OOM 闪退，图片渲染链路严格依据显示控件逻辑宽高乘以设备像素比（`devicePixelRatio`）计算并配置 `ResizeImage` / `cacheWidth` 执行底层采样解码，杜绝千万像素原图直接按全尺寸解码进位图内存；同时限制全局 `PaintingBinding.instance.imageCache` 缓存数量与最大字节配额，并在收到系统内存告警或页面出栈时主动回收非活跃缓存纹理。

验证与排查环节借助 Android Profiler（CPU、Energy 与 Memory 视图）、Xcode Instruments 与 LeakCanary 对外业长时运行场景开展专项压测，成功定位并修复原生 GIS 地图控件退出后未注销定位监听引发的上下文泄漏与大图全尺寸解码峰值问题，并在 Flutter DevTools Memory 面板核查 Isolate 释放后的对象回收闭环。
