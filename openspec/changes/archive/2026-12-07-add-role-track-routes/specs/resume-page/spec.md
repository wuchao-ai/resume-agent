## ADDED Requirements

### Requirement: 多岗位子路径视角路由
系统 SHALL 支持通过干净子路径区分求职视角，包括默认全栈路径 `/resume`、`/resume/`、`/resume/fullstack` 以及专项路径 `/resume/app`、`/resume/frontend`、`/resume/java`（均兼容可选尾斜杠），不使用 URL 查询参数区分视角；静态资源与同源 API 分别固定在 `/resume/assets/` 与 `/resume/api/`；未定义子路径 SHALL 返回 404；作者统计 `#author` 与跨视角访客会话、额度 Cookie SHALL 保持兼容与共享。

#### Scenario: 访问 APP 或其他专项子路径
- **WHEN** 访客打开 `/resume/app`、`/resume/app/`、`/resume/frontend` 或 `/resume/java`
- **THEN** 页面正常加载静态资源并请求 `/resume/api/session`，浏览器地址栏保留当前子路径，不强制跳转或附加查询参数。

#### Scenario: 默认路径进入全栈视角
- **WHEN** 访客访问 `/resume` 或 `/resume/`
- **THEN** `/resume` 跳转至 `/resume/` 并展示默认全栈视角页面。

#### Scenario: 访问未定义子路径
- **WHEN** 访客访问未列入白名单的子路径如 `/resume/unknown`
- **THEN** 服务端返回 404 状态，不静默回退为全栈首页。

#### Scenario: 跨视角访问共享访客额度
- **WHEN** 同一浏览器访客先后访问 `/resume/app` 与 `/resume/` 并发起提问
- **THEN** 两个路径复用同一访客会话 Cookie 与服务端累计额度。

### Requirement: 岗位专属首屏与推荐题集
页面 SHALL 按当前子路径呈现各自独立的版式结构、主题视觉与交互式技术检视面板（全栈为端到端链路与 Bento 网格，APP 为运行态检视舱与应用矩阵，前端为点阵画布与 DSL 检视器，Java 为工程规格与四大支柱），并提供微信号 `wuchao440`、邮箱、电话及专属推荐题集；非默认视角首屏 SHALL 隐藏其他岗位切换栏，仅在页脚低调提供 `/resume/` 返回链接。

#### Scenario: APP 招聘方打开专属链接
- **WHEN** 招聘方通过简历链接打开 `/resume/app`
- **THEN** 首屏显示移动端/App 开发工程师定位、APP 代表项目、移动端欢迎语及移动端高相关推荐问题，首屏不出现切换至前端或 Java 岗位的入口。

#### Scenario: 从专项视角页脚前往完整全栈视角
- **WHEN** 访客在 `/resume/app`、`/resume/frontend` 或 `/resume/java` 页面滚动至页脚并点击低调的全栈入口链接
- **THEN** 页面跳转至 `/resume/` 展示完整全栈视角，并沿用同一浏览器访客额度。

#### Scenario: 前端或 Java 招聘方打开专属链接
- **WHEN** 招聘方分别打开 `/resume/frontend` 或 `/resume/java`
- **THEN** 首屏分别展示前端与全栈交付视角或 Java 后端核心系统视角对应的个人名片、代表项目排序与推荐题集。

#### Scenario: 在专属视角下切换中英文
- **WHEN** 访客在 `/resume/app` 页面点击页头语言切换按钮
- **THEN** 页面名片、项目、欢迎语与推荐题切换至英文移动端对应内容，且地址栏路径与当前视角保持不变。

## MODIFIED Requirements

### Requirement: 响应式简历首页
页面 SHALL 以当前路由专属的身份定位 Hero、交互式技术检视面板及代表项目构成首屏主体，紧随其后展示全宽问答区，并保留语言切换、直接联系方式与知识库状态。

#### Scenario: 桌面布局
- **WHEN** 访客打开桌面首页
- **THEN** 首屏先呈现当前路由差异化的个人定位 Hero、交互检视面板与代表项目卡片，随后是带多行输入框、发送按钮和推荐题集的问答区，点击项目追问可直接填充并滚入问答区。

#### Scenario: 手机布局
- **WHEN** 访客用手机打开首页
- **THEN** 所有网格自适应降为单列，页面无横向溢出，预设问题单列展示，联系方式、输入框与发送按钮均可流畅触达。

#### Scenario: 切换语言
- **WHEN** 访客使用页头语言按钮
- **THEN** 个人名片、交互检视面板、项目卡片、预设问题和页脚展示对应语言，沿用同一访客额度，关键事实与中文版本一致。

### Requirement: 中英文全栈定位
首页 SHALL 在默认全栈路径展示全栈岗位及 AI 方向、端到端交付链路、核心经验摘要、带口径的指标标签及邮箱、电话、微信号 `wuchao440` 直接联系方式；各专项路径均提供对应岗位的中英文定位与上述完整联系方式。

#### Scenario: 切换语言查看求职卡
- **WHEN** 访客查看中文或英文首页
- **THEN** 对应视角岗位头衔清晰可见，简介、标签、交互检视面板与预设问题口径一致；全栈与前端视角保留 14 年研发、200+ 标准化列表页和 200+ 保险校验场景的含义，APP 视角不引入虚构百分比。

#### Scenario: 手机阅读与联系
- **WHEN** 访客用手机阅读个人卡
- **THEN** 能完整读到职业定位，可使用邮件、电话或一键复制微信号 `wuchao440`，并可点击卡片追问或滚动前往问答区。

### Requirement: Cloudflare 简历入口
系统 SHALL 从生产分支构建前端并在 `/resume/` 及白名单岗位子路径（`/resume/fullstack`、`/resume/app`、`/resume/frontend`、`/resume/java` 及其尾斜杠路径）提供简历页面和同源 API，同时保留 `/resume/assets/*` 静态资源直出与 `/resume/api/*` 同源接口。

#### Scenario: 访问首页
- **WHEN** 访客访问 `/` 或 `/resume`
- **THEN** 跳转至 `/resume/` 并保留查询参数，页面在该目录加载静态资源。

#### Scenario: 访问白名单岗位子路径
- **WHEN** 访客访问 `/resume/fullstack`、`/resume/app`、`/resume/frontend` 或 `/resume/java`（含可选尾斜杠）
- **THEN** Worker 返回简历页面并在 `/resume/` 下加载静态资源，浏览器保留当前子路径。

#### Scenario: 旧访客继续问答
- **WHEN** 已有访客从新路径或子路径提问
- **THEN** 新旧 API 读取相同访客身份和额度。

### Requirement: 腾讯云独立入口
腾讯云 SHALL 在 `/resume/` 及白名单岗位子路径（`/resume/fullstack`、`/resume/app`、`/resume/frontend`、`/resume/java` 及其尾斜杠路径）提供简历页面、静态资源和同源问答 API，使用本机 PostgreSQL 保存访客和提问，支持独立发布和重启。

#### Scenario: 访问腾讯云
- **WHEN** 访客直接打开腾讯云简历（`/resume/` 或白名单岗位子路径）并提问
- **THEN** 腾讯云返回对应页面并处理会话与问答，Cookie 作用域覆盖全部 `/resume/` 子路径，余额由腾讯云持久化。

#### Scenario: 腾讯云使用 GPT
- **WHEN** 腾讯云受理问答
- **THEN** 服务先在项目共用账本预留费用，再经 SSH 隧道调用 GPT，两站每个 UTC 自然月合计最多 20 美元。
