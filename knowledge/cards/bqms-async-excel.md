+++
id = "bqms-async-excel"
project = "bqms"
title = "北汽 BQMS · 异步线程池背压策略与 EasyExcel 海量数据流式导入导出"
kind = "project"
status = "public"
source = "北汽 BQMS · bqms-admin/src/main/java/baic/data/config/TaskExecutePool.java、TaskThreadPoolConfig.java、baic/data/common/excel/ExcelListenerThread.java、baic/data/common/utils/ExcelDownLoadFileUtils.java、ClassExcelVerifyHandler.java"
reviewed = 2026-12-06
+++

吴超参与该项目前端与后端开发；以下按后端源码说明异步并发线程池与大规模表格处理方案。工程在 `TaskExecutePool` 中通过 `@EnableConfigurationProperties(TaskThreadPoolConfig.class)` 绑定 `task.pool` 配置，注册统一的 Spring `ThreadPoolTaskExecutor`（Bean 名 `taskAsyncPool`）：默认核心线程数 `corePoolSize=10`、最大线程数 `maxPoolSize=20`、阻塞队列容量 `queueCapacity=10000`、空闲存活 `600` 秒、线程名前缀 `taskAsyncPool-`。

该线程池有两个关键可靠性设计：一是拒绝策略选用 `ThreadPoolExecutor.CallerRunsPolicy()`，当并发峰值填满 10000 容量队列且达到 20 最大线程时，不直接抛异常丢弃业务任务，而是退回调用者线程同步执行，向上游读取解析端施加天然背压；二是开启 `waitForTasksToCompleteOnShutdown=true` 与 `awaitTerminationSeconds=60`，保证发版重启时等待在途批处理与异步通知（如 `@Async` 标记的 `InformTaskListener`）安全收尾。在 HTTP 工具类 `HttpClients` 中也使用 `CompletableFuture.runAsync` 执行非阻塞后置操作。

针对售后索赔明细、车辆销售台账、客诉记录等动辄数万行的 Excel 导入场景，工程弃用将整表加载进内存构建 DOM 树的传统 POI 方式，改用 Alibaba EasyExcel 2.1.6 基于 SAX 事件流逐行解析。以 `ExcelListenerThread`（继承 `AnalysisEventListener`）及 `ClaimItemExcelListener` 为代表：监听器在 `invoke` 中逐行累积数据，每满 `BATCH_COUNT = 3000` 行即拷贝一份独立快照列表 `new ArrayList<>(list)` 提交线程池异步校验与批量入库，随即清空当前缓冲列表释放内存，并将返回的 `Future<Boolean>` 存入 `futureList`。

当全表扫描结束触发 `doAfterAllAnalysed` 时，监听器提交剩余尾批数据，并遍历 `futureList` 调用 `future.get(7000, TimeUnit.MILLISECONDS)` 阻塞汇合全部子线程结果。需注意两处源码工程细节：一是导入 VO（如 `CarInfoImportVo`）按列顺序映射属性时严禁随意重排字段顺序；二是多线程分批提交各自独立落库，若某一子批次超时或报错，此前已提交的 3000 行批次不会跨线程自动全局回滚，而是通过汇总错误明细表（写出到流或上传 FastDFS 生成回执链接）供用户核对修正。

对于复杂多级表头、带公式或 Word 质量报告模板导出，工程同时保留 EasyPOI 4.2.0，配合 `ClassExcelVerifyHandler` 与 `ExcelTemplateValidator` 完成模板表头结构核验与注解式字段校验；常规流式下载则由 `ExcelDownLoadFileUtils` 封装 `EasyExcel.write` 并配置 `autoCloseStream(Boolean.FALSE)` 以便在写出失败时仍能重置响应返回 JSON 错误提示。
