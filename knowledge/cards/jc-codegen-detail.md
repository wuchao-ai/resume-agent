+++
id = "jc-codegen-detail"
project = "low-code"
title = "嘉诚 · 后端代码生成与跨端产物"
kind = "project"
status = "public"
source = "嘉诚页面装配平台 · backend/src/projectGenerator/utils/filterFilesByPlatform.js、backend/src/projectGenerator/pageCodeGenerator/computedCodeGenerator.js、backend/src/projectGenerator/apiCodeGenerator.js、backend/src/projectGenerator/routerCodeGenerator.js"
reviewed = 2026-11-25
+++

PC 导出直接过滤带 $H5 的文件。移动端先收集带标记文件的前缀，再过滤匹配前缀的普通实现，并在目标文件名中去掉 $H5。因此生成项目可以按统一文件名引用组件。核对时要同时检查筛选前的源文件列表和 ZIP 内最终路径。

splitPageData 查找模板表达式，把命中的字符串以及含表达式值的对象分入计算数据，其余归入普通数据。标量表达式生成 computed getter，并把识别到的字段转换到生成项目的变量上下文。若导出后某个标签不再跟随输入变化，先检查原属性是否被分类为计算数据。

对象分支生成辅助 ref，常量字段用原值初始化，动态字段在 computed 的 getter 内按表达式刷新，再返回辅助对象。setter 接收整对象替换辅助 ref 的值。测试时既要改变表达式依赖，也要触发组件的整对象赋值，观察常量与动态字段各自的结果。

apiCodeGenerator 将接口头先展开，再展开公共头；同名键因此取后写入的公共值。生成的请求函数会在调用时把对应值交给表达式求值。排查可给两处填不同样例值，先看生成文件中的头配置，再看运行时的实际请求，避免只依据面板位置推断优先级。

生成器先遍历页面，找到 routeLevelData 中同 path 的配置就跳过该页的普通顶级项，再由层级配置生成路由组及 children。页面资源通过 fileName 组成懒加载路径，匹配地址则使用 path。应核对层级输入与生成路由树，单查 views 目录无法判断路由层级是否正确。
