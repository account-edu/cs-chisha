# 吃啥 · 上海师范大学奉贤校区

校园餐饮发现、具体菜品选择与饮食交流项目。帮助食客查找食堂和窗口、按预算与口味选餐、记录与分享体验。首期仅奉贤校区，AI推荐必须基于真实可追溯菜单。

> 2026-11-04状态：本轮整理仓库目录与文档；软件功能开发暂停。上游和个人fork的master为`6c9e02d`；本地后端基线`5e7c2b1`在草稿PR #2中，尚未合并。另有2026-10-28未提交的菜单导入、来源核验及桌面依赖探索，未完整验收。下文单独标注 PR #2 的后端能力。

## 先阅读

| 入口 | 内容 |
|---|---|
| [context.md](context.md) | 项目全局业务边界、数据与AI约束、当前事实状态 |
| [AGENTS.md](AGENTS.md) | AI与开发协作规范 |
| [CLAUDE.md](CLAUDE.md) | 已有工具兼容入口及历史上下文 |
| [spec/](spec/README.md) | SRS、可行性报告与验收条件 |
| [adr/](adr/README.md) | 架构决策索引 |
| [plans/](plans/README.md) | 本周任务、状态与阻塞 |
| [docs/](docs/README.md) | 调研、后端接口、操作和历史验证 |
| [docs/spike/](docs/spike/README.md) | 技术探索及参考原型 |

## 仓库结构

```text
cs-chisha/
├── context.md                 项目全局业务边界
├── AGENTS.md                  AI与开发协作规范
├── CLAUDE.md                  既有工具兼容入口、历史上下文
├── spec/                      需求与验收入口，引用已有SRS
├── adr/                       架构决策入口，保留历史正文原位
├── plans/                     任务拆解与交付计划
├── src/                       React/TypeScript客户端
├── server/                    Node HTTP后端
├── public/                    主应用静态资源、校园地图
├── prototypes/fengxian-local/  参考原型、4317整合预览及原型测试
├── docs/
│   ├── spike/                 技术探索记录
│   ├── decisions/             已有历史决策正文
│   ├── templates/             已有决策模板
│   └── …                     SRS、调研、接口和版本记录
├── package.json
└── readme.md                  本说明，沿用已有文件大小写
```

参考原型的 `data/`、`scripts/` 和 `tests/` 保留原路径。本机生成的`dist/`、`node_modules/`、`.data/`和`artifacts/`不属于课程要求的新目录，按Git忽略规则管理。不为满足目录形式迁移主应用、后端或原型代码。

## 本地运行

### Windows 一键启动

安装 Node.js 22 或更新版本后，双击项目根目录的 [启动吃啥.cmd](启动吃啥.cmd)。脚本依次安装依赖、构建网页并启动本机服务。服务就绪后会用默认浏览器打开终端显示的地址，默认是 `http://127.0.0.1:8787/`。

浏览时保持启动窗口开启，按 `Ctrl+C` 停止服务。首次运行需要联网下载依赖。启动失败时可在窗口查看错误信息。

工程目录为`D:\codex_work\cs-chisha`，使用Node.js 22或更新版本。下面的命令适用于上游 master。

### 配置与依赖

```powershell
Set-Location D:\codex_work\cs-chisha
npm ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

在本机`.env.local`配置`ADMIN_USERNAME`、`ADMIN_PASSWORD`。PR #2 增加了 DeepSeek 可选配置，包括 `DEEPSEEK_API_KEY` 和 `DEEPSEEK_MODEL`。缺少密钥时使用规则筛选。密钥保存在本机配置中。

### 主应用：网页和API统一入口

```powershell
npm run build
npm start
```

默认访问`http://127.0.0.1:8787/`；同一个Node服务提供构建后的React页面与API。修改代码后需重新构建。启动脚本可读取`HOST`、`API_PORT`或`PORT`，以终端打印的实际地址为准。

需要热更新开发时使用：

```powershell
npm run dev
```

此命令同时启动Node API和Vite。API默认`8787`，Vite配置从`5173`开始，若端口占用可能顺延；打开终端实际显示的Vite URL。当前Vite代理固定指向`127.0.0.1:8787`，改API端口时要一并处理代理配置。

### 4317参考预览

先启动根目录API，再在另一个终端运行：

```powershell
npm --prefix prototypes/fengxian-local start
```

管理员凭据由各自本机.env.local配置，学生账号通过管理员生成的一次性邀请码注册。仓库不提供通用登录密码或有效邀请码，请联系实际内测负责人领取。不要把本机密码、有效邀请码或.data文件写入README。

管理员和学生使用独立会话Cookie，可在同一浏览器中分别登录、退出。重启服务后需要重新登录。详细接口、数据兼容和部署限制见[后端开发与接口](docs/后端开发与接口.md)。
访问`http://127.0.0.1:4317/`。该入口主要提供目录、地图、笔记、资料共建与管理，通过`/master-api/`代理调用主服务；社区、个人数据及完整推荐交互以根React界面为主。目录收藏与部分记录仍有原型本机存储边界，详见[开发说明](DEVELOPMENT.md)。

## 功能与数据现状

- 目录和地图覆盖紫藤苑、海棠苑、玉兰苑、金桂苑及师大小厨；窗口和具体菜品由后台维护，未录入时不虚构补齐。
- 本地PR #2代码包含学生邀请码注册、独立管理员会话、评价/回复/投票、举报与投稿审核、本人偏好/收藏/饮食历史及可选DeepSeek候选排序。
- 在 PR #2 的实现中，AI 默认关闭。学生需登录并勾选本次授权；服务端只发送描述及合格候选，客户端菜名和价格不作为可信依据。规则筛选与模型排序应明确区分。
- 真实菜单、配料、当前供应和真实模型联调仍需完成。用户提供的美团店铺分享链接尚未成功获取商品列表；官方商品查询需要商家绑定与授权，不能称为已接入。
- 菜单导入、来源有效期、OCR和桌面打包处于暂停的本地开发阶段；其存在不代表功能已验收。后续安排见[本周计划](plans/2026-11-04-deliverables.md)。

管理员在“内容管理／食堂与窗口”选择地点和楼层，维护窗口、菜单与照片，并生成一次性邀请码。学生通过邀请码注册，使用自己设置的密码登录。管理员和学生使用不同HttpOnly Cookie；重启服务需重新登录，不会因此清空持久账号。

主数据保存在`.data/chisha.json`，上传图片在`.data/uploads/`；原型本机数据另在`prototypes/fengxian-local/data/local/`，目录收藏等可能保存在浏览器。备份和版本切换前应停止写入并保存相应数据，不删除JSON来重建菜单。暂停中的改动涉及数据版本，恢复前需核实兼容，不能直接假设可回退。

当前JSON写入、会话与限流适用于本机单进程内测；生产数据库、完整权限分级、媒体审核、隐私导出和备份恢复仍需建设。项目不提供通用账号、有效邀请码、支付或配送执行能力。

## 地图与来源

地图原图为`mmexport1746619778677.png`，网页副本为`public/maps/fengxian-campus.png`，配置为`src/mock/maps.json`。坐标是图片百分比，不是实测地理坐标；海棠苑及具体窗口布局仍需核对。已有数据加载后不覆盖管理员编辑的地点和窗口。

目录证据见[奉贤食堂调研](docs/奉贤食堂调研.md)，采集模板在[field-survey-template.csv](prototypes/fengxian-local/data/field-survey-template.csv)。历史通知、目录类别、当前菜单与实时供应分开记录。具体菜名、规格和价格必须有明确来源；不从名称推断热量、过敏原或营养结论。

地图默认配置在 `src/mock/maps.json`。每个 `places` 项含 `id`、`areaId`、`kind`、地图 `x/y` 和 `floors`；窗口只用 `stallId` 关联到所属楼层，不预设窗口坐标或走廊结构。位置和菜单建议使用后台表单录入；项目从首次运行开始会把地图种子复制到 `.data/chisha.json`，已有数据时不会覆盖已编辑的地点和窗口；服务会追加种子中缺失的地点，后续成功写入时保存。

## 验证

功能开发恢复后按影响范围执行：

```powershell
npm run build
npm --prefix prototypes/fengxian-local run check
npm --prefix prototypes/fengxian-local test
```

根目录的 `tests/`、`npm test` 和 `npm run check:backend` 随 PR #2 提交。上游现有原型测试位于 `prototypes/fengxian-local/tests/`。2026-10-26基线曾通过10项后端测试、9项原型测试及主应用构建；模型测试使用模拟响应。2026-10-28本地工作树有一次构建成功记录，但未完成新功能回归。本轮纯文档整理仅检查结构、链接、差异和业务文件保持情况，详见[验收口径](spec/acceptance.md)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `POST` | `/api/auth/register` | 邀请码注册学生账号 |
| `POST` | `/api/auth/login` | 学号密码登录 |
| `GET` | `/api/auth/session` | 恢复用户登录状态 |
| `GET` | `/api/campuses/:campusId/map` | 地图标记、地点楼层与窗口关联 |
| `GET` | `/api/campuses/:campusId/stalls` | 校区窗口与菜品 |
| `GET/POST` | `/api/admin/invites` | 管理邀请码 |
| `GET/POST` | `/api/admin/stalls` | 管理窗口与菜单 |
| `DELETE` | `/api/admin/stalls/:id` | 删除窗口资料 |
| `GET/POST` | `/api/admin/login` 等 | 管理员会话登录和退出 |
| POST | `/api/recommendations` | 规则推荐及可选DeepSeek排序；无配置或故障时降级 |

DeepSeek API Key 只放服务器环境变量 `DEEPSEEK_API_KEY`，由服务器请求模型，不能使用 `VITE_` 前缀或放进浏览器代码。评价、回复、点赞点踩、举报审核、菜品投稿审核、用户偏好/窗口菜品收藏/就餐记录已接入持久化API。React端保存成功以后才更新界面；4317继续以目录、地图与管理入口为主，食堂目录收藏仍按账号保存在当前浏览器。

### 本轮后端验证与AI配置

~~~bash
npm run check:backend
npm test
npm run build
~~~

2026-10-26新增10项后端集成/规则测试，原型9项测试也通过。测试使用独立临时数据，AI测试使用模拟响应，未做真实付费调用。根目录测试只运行tests中的后端用例；原型检查另在prototypes/fengxian-local执行。

DeepSeek在服务端配置DEEPSEEK_API_KEY与DEEPSEEK_MODEL；未配置可正常使用规则推荐。React推荐页登录后可选择是否允许发送本次选餐描述和候选菜品，默认不调用外部AI，不自动附带账号、偏好档案和就餐记录。客户端提交的价格及菜名不作为可信候选依据，忌口/配料信息不足时不自动放宽。当前供应仍待窗口确认，不代表实时可购买。

接口清单、JSON数据v2兼容、请求限制、单进程边界和后续工作见[后端开发与接口](docs/后端开发与接口.md)。本轮不代表完成SRS全部R1/R2要求或生产上线验收。

## 协作与项目看板

- 日常工作仓库：[zhutao-coding/cs-chisha](https://github.com/zhutao-coding/cs-chisha)。
- 上游集成仓库：[account-edu/cs-chisha](https://github.com/account-edu/cs-chisha)。
- [PR #1](https://github.com/account-edu/cs-chisha/pull/1)已合并；[PR #2](https://github.com/account-edu/cs-chisha/pull/2)为待合并草稿，状态核对日期2026-11-04。
- [Projects设置与任务流转指南](docs/github-projects-guide.md)：本轮未创建线上看板。实际URL建立后补入，不用示例链接冒充交付。
- 仓库规范由独立文档 PR 提交审阅，基于上游 master。

## 技术与文档

React 18、TypeScript、Vite、Tailwind CSS、lucide-react；Node.js内置HTTP服务和JSON持久化。2026-10-26 的后端增量接口说明见[PR #2 文件差异](https://github.com/account-edu/cs-chisha/pull/2/files)。需求、架构、计划和探索分别从`spec/`、`adr/`、`plans/`及`docs/spike/`进入。
