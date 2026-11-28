## MODIFIED Requirements

### Requirement: 百题技术答案与证据
知识库 SHALL 为每个推荐题提供与中英文题面对应的可审阅答案及来源，区分项目实现、个人贡献和工程原理。

#### Scenario: 核对题库
- **WHEN** 读取全部一百二十四道推荐题
- **THEN** 每题能定位到同一事实集下的双语题面、专属技术回答及有效来源。

#### Scenario: 后端实现有限的历史项目
- **WHEN** 回答狮桥轨迹回放
- **THEN** 说明地图、定位数据与 Java 业务状态联调，私域 NestJS/MySQL、未经确认的轨迹存储与性能数字不得归为 TMS 事实。
