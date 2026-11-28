+++
id = "bqms-claims"
project = "bqms"
title = "北汽 BQMS · 反索赔批量导入中，部分行有问题怎么反馈"
kind = "project"
status = "public"
source = "北汽 BQMS · src/views/modules/claim/sourceData.vue；bqms-admin/src/main/java/baic/data/modules/claim/service/biz/impl/ClaimBizServiceImpl.java（oneKeyDecompose）"
reviewed = 2026-11-25
+++

吴超参与该项目前端与后端开发。前端支持从来源数据页生成账单。后端将 Excel 导入和手工录入汇入同一保存方法，指定批次、来源和行号偏移。逐行校验索赔单号，在金额缺失且数据足够时用 BigDecimal 补算，返回成功数、失败数及行级错误。生成账单时检查过滤零件规则，用来源 ID 派生记录号，查找或创建账单，补充基础数据并回写来源记录。

命中过滤规则的来源保留原因；符合自动不下发条件的账单仍会落库，进入相应状态。批处理入口有 Spring 事务，循环中捕获行级异常并继续，因此调用方需要读取响应明细。下游还有责任分解、下发、供应商确认、申诉及审批。

服务先检查所选账单都处于责任待分解状态，且主损供应商一致。每一行必须有责任单位和正的分担比例，所有比例合计为 100% 后才能写入。事务中按账单替换原责任行，逐行计算“账单总额 × 分担比例”，保留两位小数，设置待确认状态，最后将账单更新为已分解。核对金额差异时，应同时看分担比例和逐行的舍入结果。实现见 `ClaimBizServiceImpl.oneKeyDecompose`。

演算示例：一张 10.01 元账单，两家各承担 50%。每行原值都是 5.005 元，oneKeyDecompose 用 BigDecimal 的 HALF_UP 保留两位，各写 5.01 元，责任行合计 10.02 元，比原账单多 0.01 元。这个方法校验比例合计 100%，逐行落库；此处没有最后一行吸收尾差的逻辑。页面出现尾差时，按账单记录号核对责任行的比例与分摊金额，再查责任行待确认和主单已分解两个状态。
