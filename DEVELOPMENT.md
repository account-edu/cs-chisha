# 吃啥 · 奉贤本机原型开发说明

本文仅说明prototypes/fengxian-local中的独立本机原型。项目根目录保留负责人React主应用，其启动方式见[主应用说明](readme.md)。

从上海师范大学奉贤校区的这一顿开始：查食堂、随机选一处、收藏、记笔记，共建可信的饮食信息。

首版仅覆盖奉贤校区，官方目录含紫藤苑、海棠苑、玉兰苑、金桂苑。云餐厅按金桂苑二楼记录。

## 本地启动

要求 Node.js 22 或更高版本。无第三方运行依赖，无需 npm install。

~~~powershell
cd D:\codex_work\cs-chisha\prototypes\fengxian-local
npm start
~~~

打开 http://127.0.0.1:4317 。也可运行原型目录的 Start-Chisha.cmd。

开发时运行 npm run dev。前端修改后刷新浏览器。

## 已实现

- 四处食堂的真实官方目录、楼层类别、来源和核验状态。
- 按类别筛选、文本搜索、详情查看。
- 在目录内随机选食堂，换一个时尽量避免上次结果。
- 浏览器收藏与本机笔记持久化。
- 本机信息纠错记录及删除。
- 独立的虚构菜品演示：预算、餐次、口味筛选。
- 资料来源页、桌面与手机布局。

## 数据边界

查阅日期为2026-10-15，已核验的真实菜单数量为0。

当前价格、营业时间、配料、准入和供应状态尚未现场核验。目录查阅不能证明实时营业；历史假期通知不能作为当前状态。

演示菜品不代表真实供应。默认模式不使用演示菜单。饮食限制不能由未知配料信息确认，因此系统返回无法确认，不自动放宽。

未接入AI模型、实时库存或排队接口。未实现登录、多用户社区、商家认证和线上审核。页面明确标注本机单用户试用。

笔记和纠错保存到 data/local/state.json，未上传学校或GitHub。收藏保存到当前浏览器的 localStorage。请勿把本服务直接暴露到公网。

## 结构

以下路径均相对于prototypes/fengxian-local；调研和报告统一位于项目根目录docs。

~~~text
data/catalog.json           官方目录、字段状态与来源
data/demo-meals.json        独立演示数据
data/field-survey-template.csv 现场采集模板
public/                     界面、样式与原创SVG插画
server/app.mjs              本机HTTP API与静态文件
server/recommend.mjs        规则筛选与随机选择
server/store.mjs            串行、原子本机文件写入
tests/                      推荐与HTTP集成测试
../../docs/                 调研、边界和迭代记录
~~~

## 检查

~~~powershell
npm run check
npm test
~~~

检查语法、目录范围、未知字段和演示隔离；测试预算、餐次、饮食限制、重复推荐、本机持久化、删除、输入限制、来源限制与文件隔离。

## 下一步

先使用 ../../docs/奉贤食堂调研.md 和采集模板，核实少量窗口的真实菜单。再接入认证、数据库和审核，之后扩展真实菜品推荐、社区与AI解释。

## 仓库

基于个人 fork 开发，功能分支为 feat/fengxian-mvp。保留上游 readme.md 的主应用说明，追加成果导航；协作通过个人 fork 功能分支向 account-edu/cs-chisha 的 master 发起PR。

## 与主应用的关系

该原型不替换根目录package.json、React页面、主应用API或数据。原型使用4317端口及自身data/local，主应用仍使用既有5173/8787端口和.data目录。两者目录、账号和记录不会自动同步。文档中的C0仅指原型基线864dba7，不代表对主应用当前能力的审计。
