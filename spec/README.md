# 需求与验收入口

本目录为统一入口，已有需求正文保留原位，避免产生两套版本。

| 文件 | 用途与版本边界 |
|---|---|
| [项目全局边界](../context.md) | 当前产品目标、范围与事实状态 |
| [SRS](../docs/软件需求规格说明书_SRS.md) | v1.0评审稿，34项FR、34项AC及18项NFR；C0指历史原型，R1/R2仍须逐项映射 |
| [可行性研究](../docs/可行性研究报告.md) | 方案、资源、风险与试点门槛，预算为规划假设 |
| [当前验收口径](acceptance.md) | 本轮规范交付和后续软件验收的证据要求 |
| [MVP1 最小范围](mvp1-scope.md) | 奉贤校区本轮演示与验收边界 |
| [MVP1 选餐交接契约](mvp1-recommendation-contract.md) | 三个模块共用的字段和状态 |
| [M02 候选菜品筛选](module-02-recommend.md) | 预算、餐次、忌口及证据筛选规则 |
| [M03 选餐结果与空状态](module-03-result.md) | 匹配、空结果和失败展示 |
| [M01 餐品查询与条件输入](module-01-catalog.md) | Issue #10 的模块 Spec；查询目录、条件校验及 M02/M03 交接契约 |
| [冷启动校验记录](../docs/test/cold-start-01.md) | M02 预算边界与价格渠道，课程提交记录 |
| [M01 补充冷启动](../docs/test/cold-start-02.md) | 条件输入、金额精度和未识别忌口 |
| [M03 补充冷启动](../docs/test/cold-start-03.md) | 空结果、矛盾响应和演示数据隔离 |
| [后端接口（PR #2）](../docs/后端开发与接口.md) | 已合并的后端增量及历史验证 |
| [原型实施与验收](../docs/实施与验收.md) | 仅适用于参考原型，不外推为主应用验收 |

## MVP2 入口

2026-12-21 范围调整：[#100](https://github.com/account-edu/cs-chisha/issues/100) 将 M06 AI 排序移出 MVP2 本轮，本轮交付 M01–M05。

| 文件 | 用途与版本边界 |
|---|---|
| [MVP2 范围](mvp2/scope.md) | 奉贤真实菜单维护本轮边界；含延后与阻塞条件 |
| [MVP2 接口契约](mvp2/contracts.md) | 上传、核验、目录和规则选餐接口；AI 字段仅作兼容保留 |
| [M01 目录与条件输入](mvp2/module-01-catalog.md) · [M02 规则选餐](mvp2/module-02-selection.md) · [M03 结果与恢复](mvp2/module-03-result.md) | M01–M03 本轮模块规约 |
| [M04 表格导入](mvp2/module-import.md) · [M05 核验与发布](mvp2/module-verification.md) | M04–M05 本轮模块规约 |
| [M01–M03 交接](mvp2/module-catalog-selection-result.md) | 正式选餐接线与字段增量 |
| [M06 AI 排序（延后设计）](mvp2/module-ai.md) | 已移出 MVP2，仅作后续设计参考，本轮不验收 |
| [M06 延后决策](../docs/decisions/002-defer-m06-ai-ranking.md) | 2026-12-21 范围调整的背景、后果与重新评审条件 |
| [MVP2 工单索引](../plans/mvp2-issues.md) | 交付、历史与延后项的索引 |

需求调整先指出受影响的FR/AC/NFR，再更新原SRS或补充变更记录。没有评审结论时保留“待确认”，不能只因代码中出现同名功能而标为通过。
