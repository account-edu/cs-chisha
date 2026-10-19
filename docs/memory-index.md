# 项目记忆索引
- 项目：吃啥，校园饮食决策与交流平台，首期仅奉贤。
- 来源：用户私有fork zhutao-coding/cs-chisha，本地feat/fengxian-mvp。
- 原仓库仅readme.md，原文件保留。
- 数据：data/catalog.json，四处官方目录；data/demo-meals.json，虚构菜单隔离。
- 后端：server/app.mjs API；recommend.mjs规则；store.mjs本机持久化。
- 界面：public/app.js、styles.css、assets/bowl.svg（原创代码插画）。
- 用户数据：data/local/state.json，被.gitignore排除；浏览器收藏localStorage。
- 调研：docs/奉贤食堂调研.md；来源页面查阅于2026-10-15。
- 文档：2026-10-19新增docs/可行性研究报告.md与docs/软件需求规格说明书_SRS.md（v1.0评审稿）；该次复核学校及相关官方来源，未改原始目录采集日期。
- 文档范围：C0本机原型、R1多人试点、R2条件扩展；SRS含34项功能、18项非功能要求及逐项验收；报告含384人时、1344元现金预算等明确标注的情景假设。
- 检查：2026-10-15执行npm run check和npm test，9项通过；2026-10-19文档编制校验编号、追踪、链接和预算，随后提交PR前重新运行检查及9项测试，全部通过。
- 协作：用户2026-10-19明确授权将现有原型、调研和两份报告全部提交到负责人account-edu/cs-chisha的master；采用个人fork的feat/fengxian-mvp分支。
- 浏览器：2026-10-15桌面与手机主要流程已验证；纠错闭环通过；测试数据已清理。
- 约束：无真实核验菜单；当前营业、价格、配料及准入未知；AI尚未接入。
- 下步：评审SRS待决项→窗口授权与现场采集→身份权限及核验数据→真实预算推荐和社区治理→R2 AI解释与数字分身。
- Skill：Sites采用本地流程；memory-system仅写本项目上下文与被忽略的运行时。
- 钩子：未发现项目内.claude/skills，不修改全局skill。

## 上游整合（2026-10-19）
- 上游528cdf1新增React主应用，保留其根目录package.json、锁文件、src、server/*.js、地图及readme主体。
- 原型的data、public、server/*.mjs、tests、scripts、package.json及启动脚本整体移入prototypes/fengxian-local；以上旧索引路径指原型原位置，现均应加该前缀。
- 两套目录数据未自动合并；主应用能力未经本机原型验收覆盖。详见docs/成果整合说明.md。
- 原型运行数据及主应用.data均忽略；迁移仅处理Git跟踪文件，不移动或上传私有运行数据。
- 整合验收：主应用npm ci和npm run build通过；原型新路径检查及9项测试通过；17个原型文件迁移内容一致；主应用源码/配置与528cdf1一致；文档链接和需求编号通过。

- PR已创建：[account-edu/cs-chisha #1](https://github.com/account-edu/cs-chisha/pull/1)，来源zhutao-coding:feat/fengxian-mvp，目标master；已确认OPEN、非草稿、可合并，未合并或部署。
