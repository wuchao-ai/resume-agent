+++
id = "bqms-storage-doc"
project = "bqms"
title = "北汽 BQMS · FastDFS 大文件分片上传、华为云 OBS 与文档转 PDF 预览"
kind = "project"
status = "public"
source = "北汽 BQMS · bqms-admin/src/main/java/baic/data/common/utils/FileDfsUtils.java、UploadFileConfig.java、baic/data/config/XConfig.java、bqms-admin/pom.xml（fastdfs-client、esdk-obs-java、documents4j、jodconverter）"
reviewed = 2026-12-06
+++

吴超参与该项目前端与后端开发；以下按后端源码说明分布式文件存储、大附件分片上传及文档转换链路。工程在容器层（`application.yml`）将内嵌 Tomcat 的 `max-http-post-size` 调至 `100MB`、Spring Multipart 单文件及总请求上限调至 `150MB`、`connection-timeout` 与 MVC 异步超时放宽至 `600000ms`，为质量现场高清视频、8D 改善 PPT 与压缩包上传提供通道保障。

私有化存储主干采用 `fastdfs-client 1.26.5` 连接 FastDFS Tracker 集群（配置生成 `150x150` 默认缩略图，叠加 `Thumbnailator 0.4.14` 处理图片流压缩）。在 `FileDfsUtils` 中封装了直传、下载、删除与耗时统计，并针对超大附件实现了基于临时目录（`upload-file.tempPath`，如 `/tmp/chunks/`）的分片上传方法 `uploadChunk`：接收 `uploadFile`、`fileName`、`chunkIndex` 与 `totalChunks`，在 `synchronized (lock)` 同步块内将分片转存为 `文件名_chunk_序号`，随后从 `0` 至 `totalChunks - 1` 逐一检查全部分片文件是否落盘齐备——未收齐返回 `null` 等待后续分片，全部就绪后返回分片前缀标识进入按序流式合并并转传 FastDFS。

审视该分片实现有两个值得在架构面试中指出的边界：第一，`lock` 是单 JVM 进程内的对象锁且临时分片存于宿主机本地磁盘，在多实例负载均衡部署下若未开启会话粘滞（Sticky Session）或共享挂载盘，不同分片落到不同节点会导致齐片检查永远无法凑齐；第二，客户端直接传入 `fileName` 拼接临时文件名，高并发同名文件上传建议引入文件 MD5/SHA-256 指纹与上传批次号隔离目录，并配置定时清理孤儿分片的兜底任务。

在跨企业智选车质量协同场景（如与华为/引望外部缺陷平台交换问题附件），内网 FastDFS 地址无法直接对外暴露，工程因此引入华为云对象存储 SDK（`esdk-obs-java-bundle 3.21.11`），由 `XConfig` 绑定 `endpoint` 与 `bucket_name` 完成云端桶上传与带鉴权下载；同时保留 `commons-net 3.8.0`（`FTPConfig`）兼容传统工业系统的 FTP 批量文件摆渡。

针对质量体系文件归档与 Word 调查报告在线预览需求，工程组合引入了 `documents4j`（本地 MS Office Word 转换器）、`jodconverter-local 4.4.2`（调用本地 LibreOffice/OpenOffice 进程池转换）以及 `xdocreport`（Apache POI `xwpf.converter.pdf`），支持在服务端将 `.doc`/`.docx` 报告转换为 PDF 流供前端统一预览与水印叠加。
