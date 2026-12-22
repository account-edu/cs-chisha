# M02 候选菜品筛选 MVP2 Spec

[共同交接规则](module-catalog-selection-result.md) 定义字段增量和跨模块约束。

## 1 摘要

从正式版本快照筛选并稳定排序具体规格，返回完整报价证据。

## 2 用户故事

作为奉贤食客，我希望查到实际菜品并明确本次选择的依据，操作失败后能继续修改条件。

## 3 接口

POST /api/mvp2/recommendations。字段及状态见 [contracts.md](contracts.md)，与MVP1对应Spec逐条核对。

## 4 Given When Then

| ID | Given | When | Then |
|---|---|---|---|
| AC-1 | 堂食价1500分且证据有效 | 预算1500 | 可入选并附堂食快照 |
| AC-2 | 范围内唯一的有效堂食价为 1600 分 | 预算 1500 分 | `empty` / `over_budget` |
| AC-3 | 缺花生配料或交叉接触证据 | 排除花生 | 相关候选排除，缺证据筛空用evidence_insufficient |
| AC-4 | 4个合格规格且版本相同 | 重复请求 | 同样前三与顺序 |

## 5 功能及边界

父菜品与规格分别标识，金额用整数分，来源保留渠道和核验时间。当前仅采集堂食价，口味证据缺失时各规格同分，按堂食价、规格 ID 排序并取最多三条。未知供应允许入选，接口和后台保留供应状态供核对；学生端五字段卡片不展示供应状态。

## 6 非功能要求

失败保留输入，输出可用requestId关联。测试绑定目录版本，在独立环境复现，输入中私人忌口不进入日志。

## 7 验证

见 [M02 冷启动记录](../../docs/test/mvp2-cold-start-M02.md)、[规则选餐测试](../../tests/mvp2-selection-boundaries.test.js)和[真实数据全链路记录](../../docs/test/mvp2-e2e.md)。
