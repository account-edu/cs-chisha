# D-002: M06 AI 候选排序移出 MVP2 本轮

## 背景

- MVP2 已交付 M01–M05：单表九栏录入、XLSX 导入、管理员核验、正式目录和规则选餐。
- M06 AI 排序此前完成了 #35 冷启动、#59 Mock 排序、#60 回退与越界测试，以及 #61 的有界真实模型评测。
- 但真实已核验菜品目前只有紫藤苑二楼梅花餐厅隆江猪脚饭一个窗口的 17 道菜；采集表也未采集可核验的口味、配料和交叉接触证据。候选池很小、排序信号缺失，无法证明 AI 排序相对规则排序的收益。
- 按第 10 周 PR 双层评审的流程，遇到范围或规范问题应先回修 Spec，不能直接扩实现。

## 决策

- **M06 不进入 MVP2 本轮范围**；本轮交付和验收只覆盖 M01–M05。
- 既有 AI 排序实现、Mock/回退测试和 #61 评测记录保留为历史和技术储备，不删除、不加码；生产与演示默认规则推荐，不发起外部模型调用。
- `allowAI`、`aiMode`、`fallbackReason` 作为兼容字段保留，但不作为本轮验收、演示或评分要求。
- AI 排序恢复前必须满足 [#101](https://github.com/account-edu/cs-chisha/issues/101) 的解除条件；真实数据与证据准备见 [#102](https://github.com/account-edu/cs-chisha/issues/102)。
- 范围变更由 [#100](https://github.com/account-edu/cs-chisha/issues/100) 跟踪，并同步到 `spec/mvp2/scope.md`、`spec/mvp2/contracts.md`、`spec/mvp2/module-ai.md`、入口文档、计划和看板。

## 理由

1. **用户价值不足**：菜品数量太少时，Top 3 排序的差异对用户不可感知，AI 排序不能稳定改善“这顿去哪吃”的决策。
2. **证据不足**：没有可核验的口味、配料或交叉接触字段，模型只能看到菜名、规格和价格，无法验证偏好命中与安全约束。
3. **范围纪律**：MVP2 的核心价值是真实菜单录入与核验链路已跑通；把未证明价值的 AI 排序留在本轮会稀释验收重点，也增加模型、额度和隐私评审成本。
4. **流程要求**：先回修 Spec/范围，再决定是否另立实现任务，避免继续围绕未确认范围开发。

## 后果

- 正向：MVP2 验收范围收敛为 M01–M05；规则排序仍是唯一对外结果；不再需要为本轮演示申请模型额度。
- 代价：既有 AI 代码与评测成为未验收的技术储备；后续若重启，需要重新核对契约、成本、数据前置和 UI 入口。
- 不在本决策内删除既有代码或测试；代码清理/隐藏入口如需要，另立任务。
- 学生端推荐页不展示 DeepSeek 授权入口，只使用规则推荐（见 [#106](https://github.com/account-edu/cs-chisha/issues/106)）；服务端适配器、旧接口和 AI 测试继续保留为技术储备。
- 真实数据扩充（#102）成为 AI 排序的明确前置，而不是隐性依赖。

## 重新评审条件

- 真实已核验菜品覆盖多个窗口，并达到组内评审确定的规模阈值。
- 口味、配料和交叉接触证据可采集、可核验，并能进入目录。
- 已明确模型供应商、模型 ID、单次/总预算与停止条件。
- 在固定数据集上对比规则与 AI 排序，收益、稳定性和成本达到组内约定标准。
- 重新评审 M06 规约与 MVP 范围后，另立实施 Issue。

## 关联

- 范围变更：[#100](https://github.com/account-edu/cs-chisha/issues/100)
- 阻塞工作项：[#101](https://github.com/account-edu/cs-chisha/issues/101)
- 前置数据工作：[#102](https://github.com/account-edu/cs-chisha/issues/102)
- 历史成果：[#35](https://github.com/account-edu/cs-chisha/issues/35)、[#59](https://github.com/account-edu/cs-chisha/issues/59)、[#60](https://github.com/account-edu/cs-chisha/issues/60)、[#61](https://github.com/account-edu/cs-chisha/issues/61)
- 状态：有效；2026-12-21 决定
