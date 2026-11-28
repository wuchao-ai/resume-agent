+++
id = "jc-tree"
project = "low-code"
title = "嘉诚 · 组件树与响应式绑定"
kind = "project"
status = "public"
source = "嘉诚页面装配平台 · frontend/src/store/modules/editor.ts、frontend/src/components/Editor/LayoutItem.vue"
reviewed = 2026-11-25
+++

页面顶层从 children 进入，但容器的子节点不都挂在同一个字段。Flex 直接遍历 children，栅格与标签页遍历 columns 中各列的 children，表格还要逐层经过 trs、tds。字段面板漏控件时，我会放一个“标签页内嵌表格、单元格再放输入框”的样例，分别检验画布渲染和字段索引是否都能找到该 ID。

两个容器会有不同 ID，但内部控件仍可能共用身份和字段名。重建标识的方法递归访问整棵子树，按 type 生成新 ID，有 model 的节点同步使用新 ID。复制后应分别修改两个输入框，核对字段表；涉及旧 ID 的联动引用需要另外核查，重设标识这一步本身只处理 id 和 model。

表达式拿到的是字段名，resetEditorFieldMap 用 model 作键，保存读取该控件动态值的结果。保存页面时 resetIdToModelMap 从控件 ID 建到 model 的映射，供按控件身份查字段。改字段名后可分别检查表达式能否读到新值、保存配置是否仍留旧映射。这两个现象对应不同的重建入口。

LayoutItem 遍历 dynamicKeys，把点分路径拆开读取对应属性。字符串值先进行模板转换，再放进传给控件的动态属性；同时为该路径绑定 update 事件，回写同一层级。若面板改值后只短暂生效，可以先比对控件发出的事件名与配置路径，再看原始 props 的嵌套字段。

循环布局将 rootData 作为上下文传下去。遇到以 $_loop 开头的 modelValue 时，LayoutItem 从父级 rootData 取相应字段；字符串数据源经求值后还要得到数组，才能作为循环列表。排查时用两行不同的数据，同时核对传入上下文、字段路径和求值类型。
