# 吃啥｜上海师范大学奉贤校区

「吃啥」帮助奉贤校区的同学查食堂、找档口、按餐次和预算选一顿饭。学生可以直接查已核验菜单和使用规则选餐。管理员通过网页导入并审核菜单，学生端显示菜名、档口、价格、食堂和楼层。

[打开线上网站](https://chisha-campus-food.ruolinchen50.workers.dev/) · [项目看板](https://github.com/users/account-edu/projects/2) · [MVP2 规约](spec/mvp2/scope.md)

[当前进度](#当前进度) · [如何体验](#如何体验) · [页面展示](#页面展示) · [本地运行](#本地运行) · [技术架构](#技术架构) · [仓库结构](#仓库结构) · [规约与验收](#规约与验收) · [协作与下一步](#协作与下一步)

## 当前进度

截至 2026-12-01，线上已用**紫藤苑食堂二楼梅花餐厅「隆江猪脚饭」的 17 道真实菜品**验收「Excel 录入 → 管理员核验 → 学生查目录 → 按预算选餐」全流程。校园地图可浏览多个食堂，已核验菜单目前覆盖这个试点档口。[现场采集记录](docs/test/mvp2-collection-57.md) · [真实数据全链路验收](docs/test/mvp2-e2e.md)

| 阶段 | 当前状态 | 文档 |
| --- | --- | --- |
| **MVP1 · 匿名选餐** | 目录、条件输入、规则筛选、结果与失败重试已接通。第 11 周按原范围和 AC 做人工复核。 | [MVP1 范围](spec/mvp1-scope.md) |
| **MVP2 · 真实菜单维护** | 已完成单表九栏的 XLSX 预览、确认、待核验、发布与更新。首批菜单已完成线上真实数据验收。 | [MVP2 范围](spec/mvp2/scope.md) · [验收与工单索引](plans/mvp2-issues.md) |
| **M06 · AI 排序（延后）** | 2026-12-21 范围变更：M06 已移出 MVP2 本轮，不纳入验收与演示；既有排序接口、Mock 和 #61 评测记录保留为技术储备，线上与演示默认规则推荐。 | [延后设计](spec/mvp2/module-ai.md) · [范围变更 #100](https://github.com/account-edu/cs-chisha/issues/100) |

## 如何体验

1. **访客**打开网站，在「已核验目录与选餐」按食堂、档口或菜名查找，再选择午餐或晚餐，输入 `15` 元试选。想找档口位置时，可点「校园地图」进入食堂和楼层。
2. **学生内测**通过「登录 / 注册」里的「专属邀请码注册」创建账号。邀请码由项目管理员发放。注册后用学号和自己设置的密码登录。
3. **管理员**通过「登录 / 注册」进入「管理员登录」，在后台维护「食堂与窗口」，或用「XLSX 批量导入」预览和确认批次，再到「菜单核验」逐条审核。核验通过后才会进入学生端目录。导入前先核对九栏模板及填写示例。[模板与导入指南](docs/data/menu-workbook-guide.md)

正式推荐使用已核验的堂食价和适用餐次。已知菜价刚好等于预算时可以入选，配料证据不足以判断硬性忌口时会明确提示。价格渠道、来源、核验时间和供应状态供后台核验及筛选使用。[目录与选餐接口](spec/mvp2/contracts.md) · [奉贤食堂调研](docs/奉贤食堂调研.md)

## 页面展示

以下是仓库保留的本机界面预览。体验当前的五字段菜品卡片，可直接打开线上站。[打开线上网站](https://chisha-campus-food.ruolinchen50.workers.dev/) · [菜品卡片改动 PR #90](https://github.com/account-edu/cs-chisha/pull/90)

| 食堂探索 | 校园地图 |
| --- | --- |
| ![奉贤食堂探索首页](docs/screenshots/explore.webp) | ![奉贤校区校园地图](docs/screenshots/campus-map.webp) |

## 本地运行

需要 Node.js 22 或更新版本和 npm，推荐与自动发布环境一致的 Node.js 24。在有仓库访问权限的账号下克隆并进入项目根目录。

~~~powershell
git clone https://github.com/account-edu/cs-chisha.git
cd cs-chisha
~~~

Windows 下双击根目录的 [启动吃啥.cmd](启动吃啥.cmd)，脚本会安装依赖、构建、启动服务并打开浏览器。也可以在项目根目录依次执行：

~~~powershell
npm ci
npm run build
npm start
~~~

默认地址为 [http://127.0.0.1:8787/](http://127.0.0.1:8787/)。终端保持运行，按 `Ctrl+C` 停止。日常开发可运行 `npm run dev`。全新本机环境的正式菜单为空，体验现有真实样本可使用线上站。本机后台账号按环境变量模板配置。[环境变量示例](.env.example) · [开发说明](DEVELOPMENT.md)

## 技术架构

| 层 | 当前实现 |
| --- | --- |
| 网页 | React 18、TypeScript、Vite、Tailwind CSS。Vite 构建单页应用，网页通过同源 `/api/` 请求数据。 |
| 后端 | Node.js 原生 `node:http` 提供统一 API。路由和权限校验位于 `server/app.js`，菜单、规则选餐和社区按模块维护。 |
| 数据 | 本机使用 `.data/chisha.json`。线上通过 Cloudflare Durable Object 的存储接口保存业务数据，管理员和学生的线上登录会话由其中的 SQLite 表保存。 |
| 部署 | Cloudflare Workers 提供构建后的网页资源并转发 API。负责人仓库 `master` 更新后由 GitHub Actions 构建和发布。 |

当前网页使用 `GET /api/catalog` 和 `POST /api/mvp2/recommendations`。第 8 周架构文档记录了早期规划的接口路径，第 11 周复核时可对照现行契约。[当前接口契约](spec/mvp2/contracts.md) · [第 8 周架构基线](docs/architecture.md) · [部署配置](wrangler.jsonc)

## 仓库结构

~~~text
cs-chisha/
├── readme.md                  项目首页与操作入口
├── 启动吃啥.cmd               Windows 一键启动
├── context.md                 项目背景与课程范围
├── AGENTS.md                  开发和 AI 协作规则
├── src/                       学生端与管理端网页
├── server/                    HTTP API、业务模块与存储
├── public/                    校园地图及静态资源
├── tests/                     后端及浏览器回归测试
├── spec/                      MVP1 规约与验收约定
│   └── mvp2/                  MVP2 范围、模块规约与接口契约
├── adr/                       架构决策记录
├── plans/                     任务计划、工单索引与后续方向
├── docs/
│   ├── data/                  菜品录入模板及填写指南
│   ├── test/                  冷启动、持久化和全链路验收记录
│   ├── spike/                 技术探针
│   └── screenshots/           项目页面预览
└── prototypes/fengxian-local/ 早期奉贤本机原型
~~~

## 规约与验收

| 阶段 | 从这里读 |
| --- | --- |
| **第 7 周 · MVP1 规约** | [最小范围](spec/mvp1-scope.md) · [M01 查询](spec/module-01-catalog.md) · [M02 筛选](spec/module-02-recommend.md) · [M03 展示](spec/module-03-result.md) · [交接契约](spec/mvp1-recommendation-contract.md) |
| **冷启动记录** | [M01](docs/test/cold-start-02.md) · [M02](docs/test/cold-start-01.md) · [M03](docs/test/cold-start-03.md) |
| **第 8 周 · 架构与风险** | [架构基线](docs/architecture.md) · [依赖分析](docs/dependency.md) · [菜单存储决策](adr/003-verified-menu-storage.md) · [探针计划](docs/spike/plan.md) |
| **MVP2 · 规约与实测** | [MVP2 规约入口（M01–M05，M06 延后）](spec/mvp2/scope.md) · [菜单表结构](docs/data/menu-workbook-format.md) · [启动与重启验收](docs/test/mvp2-startup.md) · [真实数据全链路](docs/test/mvp2-e2e.md) |
| **第 11 周 · 人工复核** | 从 [MVP1 范围中的 SCOPE-01 至 SCOPE-04](spec/mvp1-scope.md#演示验收条件) 开始，记录真实菜单匹配、预算与忌口、空目录以及失败重试的实际结果。冷启动记录用于回看规约是否容易独立理解。 |

代码验证可运行 `npm run build`、`npm test` 和 `npm run check:backend`。需要验证 Cloudflare 运行方式时，可在隔离环境运行 `npm run test:cloud`。[通用验收口径](spec/acceptance.md)

## 协作与下一步

每次迭代先更新受影响的范围、模块 Spec 和验收标准（AC）。再按 AC 把任务拆成可独立评审的 Issue，在任务分支先写测试，由人核对断言后实现。PR 附测试证据和 AI 使用说明，完成 Agent 检查与人工评审，再合并、复测并更新看板。[协作规则](AGENTS.md) · [项目看板](https://github.com/users/account-edu/projects/2)

后续先完成第 11 周人工复核，并统一目录、推荐与评价使用的菜品标识。先扩充真实已核验菜品和口味/配料证据，再按 [#101](https://github.com/account-edu/cs-chisha/issues/101) 的条件重新评审 AI 排序；同期把评分、短评和举报接到正式菜品。微信小程序可先作为后续技术探针，验证真机能否跑通「查菜单 → 填预算 → 看结果」。[下一阶段计划](plans/mvp2-next-iteration.md) · [社区范围](spec/mvp2/community-roadmap.md)
