# 吃啥｜上海师范大学奉贤校区

「吃啥」是面向上海师范大学奉贤校区的校园选餐项目，帮助同学找到食堂和窗口，根据餐次、预算及饮食条件挑选一顿饭。当前 MVP1 的目标是跑通匿名选餐：浏览目录并填写条件，从已核验的堂食菜品中筛选，再展示候选、来源和窗口，或说明为什么没有结果。社区、个人记录和外部 AI 属于项目后续范围。

## 快速导航

[页面展示](#页面展示) · [第七周交付](#第七周交付) · [本地运行](#本地运行) · [仓库结构](#仓库结构) · [菜单来源](#菜单来源) · [验证与协作](#验证与协作)

## 页面展示

下图取自当前主应用的本机预览，用于展示已存在的界面。真实菜单和 MVP1 软件流程仍需按规约验收。

### 食堂探索

从奉贤校区的食堂和校内店铺入口开始浏览。

![吃啥本机预览：奉贤食堂探索首页](docs/screenshots/explore.webp)

### 校园地图

在校区地图上查看食堂和校内店铺的位置，选择对应地点进一步查看。

![吃啥本机预览：奉贤校区校园地图](docs/screenshots/campus-map.webp)

## 第七周交付

| 必交文档 | 重点 |
|---|---|
| [MVP1 最小范围](spec/mvp1-scope.md) | 奉贤校区的最小演示路径、模块边界及暂缓功能 |
| [M01 餐品查询与条件输入](spec/module-01-catalog.md) | 目录、餐次、预算和硬性忌口的输入校验 |
| [M02 候选菜品筛选](spec/module-02-recommend.md) | 堂食价、预算上限、证据要求、排序和无匹配原因 |
| [M03 结果与空状态展示](spec/module-03-result.md) | 正常匹配、无结果、获取失败和手动重试 |
| [M02 冷启动校验记录](docs/test/cold-start-01.md) | 课程要求的一次盲测，验证预算边界及堂食与外卖的价格渠道 |

补充材料：[共享交接契约](spec/mvp1-recommendation-contract.md) · [M01 冷启动记录](docs/test/cold-start-02.md) · [M03 冷启动记录](docs/test/cold-start-03.md)。

MVP2 协作入口：[本周验收与工单索引](plans/mvp2-issues.md) · [范围与模块规约](spec/mvp2/scope.md) · [奉贤菜品表结构](docs/data/menu-workbook-format.md) · [空模板与填写指南](docs/data/menu-workbook-guide.md) · [导入、审核、目录与选餐接口](spec/mvp2/contracts.md)。

三次冷启动均用独立会话，仅提供对应模块 Spec 与中立问题。实际回答在各自题目覆盖的范围内符合预期。真实菜单与软件端到端流程仍待验收。

## 本地运行

需要 Node.js 22 或更新版本，以及 npm。负责人仓库的默认分支为 `master`。下面的命令在你选定的父目录执行，克隆后进入自己机器上的 `cs-chisha` 根目录。

~~~powershell
git clone https://github.com/account-edu/cs-chisha.git
cd cs-chisha
~~~

**Windows 一键启动。** 在资源管理器中双击根目录的 [启动吃啥.cmd](启动吃啥.cmd)。脚本安装依赖、构建并启动服务，就绪后打开默认浏览器。默认地址是 [127.0.0.1:8787](http://127.0.0.1:8787/)，保留终端窗口，按 `Ctrl+C` 停止。

**手动启动。** 在同一根目录运行：

~~~powershell
npm ci
npm run build
npm start
~~~

开发时可用 `npm run dev`，按终端输出打开 Vite 地址。需要后台账号或可选模型配置时，先参考 [.env.example](.env.example) 建立本机 `.env.local`。凭据仅保存在本机。当前主应用由 React、TypeScript、Vite 和 Node.js 构成。历史 4317 参考预览及配置细节见[开发说明](DEVELOPMENT.md)。

## 仓库结构

~~~text
cs-chisha/
├── readme.md                  仓库首页
├── 启动吃啥.cmd                Windows 一键启动入口
├── context.md                 项目目标、范围与约束
├── AGENTS.md                  开发与 AI 协作规则
├── spec/                      MVP1 范围、三份模块规约与交接契约
├── src/                       React / TypeScript 主应用
├── server/                    Node.js HTTP API 与本机存储
├── public/                    校园地图和静态资源
├── tests/                     后端测试
├── adr/                       架构决策索引
├── plans/                     计划与任务记录
├── prototypes/fengxian-local/ 参考原型
└── docs/
    ├── test/                  第七周冷启动记录
    ├── screenshots/           README 页面预览
    └── spike/                 菜单来源等技术探索
~~~

本机运行数据默认在根目录的 `.data/`，包括 `.data/chisha.json` 与 `.data/uploads/`。参考原型有独立本机数据目录。具体路径和兼容边界见[后端接口文档](docs/后端开发与接口.md)。

## 菜单来源

学校后勤资料可用于识别食堂、餐饮类别和收集线索。真实推荐需要窗口当期的堂食菜品、规格、价格、适用餐次及可核验来源。外卖商品价单独记录，正式筛选使用核验过的堂食价。项目尚未取得可用于真实推荐验收的当前菜单。

[奉贤食堂调研](docs/奉贤食堂调研.md) · [菜单来源探索](docs/spike/2026-10-28-menu-sources.md) · [现场采集模板](prototypes/fengxian-local/data/field-survey-template.csv)。

## 验证与协作

- 负责人仓库：[account-edu/cs-chisha](https://github.com/account-edu/cs-chisha)，默认分支 `master`。协作分支可从个人 fork 提 PR，例如 [zhutao-coding/cs-chisha](https://github.com/zhutao-coding/cs-chisha)。
- 任务跟踪：[吃啥项目看板](https://github.com/users/account-edu/projects/2) · [GitHub Projects 协作指南](docs/github-projects-guide.md)。
- 文档入口：[项目上下文](context.md) · [协作规则](AGENTS.md) · [需求与验收](spec/README.md) · [架构决策](adr/README.md) · [交付计划](plans/README.md) · [版本记录](docs/versions.md)。

主应用可用 `npm run build` 构建。后端用 `npm test` 和 `npm run check:backend` 验证。原型测试使用 `npm --prefix prototypes/fengxian-local test`。文档冷启动与运行测试的验收口径分别见[冷启动记录](docs/test/cold-start-01.md)和[验收口径](spec/acceptance.md)。
