# 吃啥 MVP2 范围

MVP2 面向上海师范大学奉贤校区。按已确认的单表九栏收集真实菜品，经管理员核验后公开。食客按餐次、预算和忌口筛选，得到实际可核对的菜品或明确的空结果。

| 变更 | 内容 |
|---|---|
| 2026-12-21 范围调整（[#100](https://github.com/account-edu/cs-chisha/issues/100)） | **M06 AI 候选排序移出 MVP2 本轮范围**。当前真实已核验菜品只有单窗口 17 道，且缺少可核验的口味、配料和交叉接触证据，排序收益无法证明。本轮只交付 M01–M05；线上和演示默认使用规则排序，不发起外部模型调用。阻塞与重新评审条件见 [#101](https://github.com/account-edu/cs-chisha/issues/101)，前置数据工作见 [#102](https://github.com/account-edu/cs-chisha/issues/102)，决策记录见 [002-defer-m06-ai-ranking](../../docs/decisions/002-defer-m06-ai-ranking.md)。 |

## 本轮交付

| 模块 | 本轮交付 |
|---|---|
| [M01 目录与条件输入](module-01-catalog.md) | 查询已核验的食堂、窗口及菜品规格，录入餐次、预算和忌口 |
| [M02 规则选餐](module-02-selection.md) | 使用已核验堂食价和整数分预算。口味证据缺失时各条同分，按价格、规格 ID 稳定排序。无法验证的硬性忌口保持生效 |
| [M03 结果与恢复](module-03-result.md) | 显示本次快照、空结果原因、获取失败及手动重试 |
| [M04 表格导入](module-import.md) | 单表九栏上传、预览、整批确认、幂等回放和批次查询 |
| [M05 核验与发布](module-verification.md) | 查询待核验记录，逐项审核、驳回和停用，保留审计 |

[接口与状态契约](contracts.md) · [M01–M03 交接](module-catalog-selection-result.md) · [正式表结构和录入信息](../../docs/data/menu-workbook-format.md) · [MVP1 共享交接契约](../mvp1-recommendation-contract.md) · [M06 延后设计](module-ai.md)

## 延后与不做

- **M06 AI 候选排序**：本轮不交付、不验收、不纳入演示。已有排序接口、Mock/回退测试和 #61 真实评测记录保留为历史和技术储备；生产默认规则，不发起外部模型调用。重新纳入前必须满足 [#101](https://github.com/account-edu/cs-chisha/issues/101) 的解除条件，数据与证据准备见 [#102](https://github.com/account-edu/cs-chisha/issues/102)。
- **开放社区**：按[后续范围](community-roadmap.md)另行评审。

## 数据与验收

- 每道菜的一个规格对应表格一行，每个已发布规格快照最多一个已核验的堂食价。未知留空，已核验免费为 0。外卖报价、双渠道模型和适用时段字段留待后续版本决定。
- 新导入的记录是待核验状态。已发布菜品的更新在审核完成前继续展示上一有效版本。演练菜单使用隔离数据。
- 合成测试可验收解析、权限、版本冲突、持久化和页面状态。正式数据验收仍需要一个经许可的奉贤窗口和可复核的真实菜单、堂食价及来源。保存时间、地点及证据编号，公开范围按许可执行。
- 本轮验收只覆盖 M01–M05 的规则选餐。`allowAI`、`aiMode`、`fallbackReason` 仅作为已有实现的兼容字段，不作为本轮验收、演示或评分要求；任何真实模型调用都必须另行审批，不能随 MVP2 验收发生。
