# M01 目录查询与条件输入 MVP2 Spec

[共同交接规则](module-catalog-selection-result.md) 定义字段增量和跨模块约束。

## 1 摘要

读已核验奉贤目录，收集餐次、预算和可选忌口，调用M02。

## 2 用户故事

作为奉贤食客，我希望查到实际菜品并明确本次选择的依据，操作失败后能继续修改条件。

## 3 接口

GET /api/catalog。字段及状态见 [contracts.md](contracts.md)，与MVP1对应Spec逐条核对。

## 4 Given When Then

| ID | Given | When | Then |
|---|---|---|---|
| AC-1 | 已核验的规格且价格未知 | 查目录 | 返回记录，价格显示待核实，不填0 |
| AC-2 | 正式目录有记录但关键词无匹配 | 查询 | 200 no_match，区别于catalog_empty |
| AC-3 | 非奉贤校区或关键词超过100字符 | 查询 | 400 invalid_condition，字段details定位 |
| AC-4 | 未解析忌口 | 提交选餐 | 保留原文以unparsed交接 |
| AC-5 | 已核验规格具有价格、位置及审核信息 | 浏览学生端目录 | 卡片只显示菜名、档口、价格、食堂、楼层。楼层标签原样显示，楼层缺失时留空 |

## 5 功能及边界

接口保留父菜品与规格标识、整数分金额、渠道、来源、核验时间和供应状态。管理端继续使用这些字段核验。学生端卡片按 AC-5 渲染，未知价显示「价格待核实」；字段口径见 [D-003](../../docs/decisions/003-mvp1-student-card-fields.md)。

## 6 非功能要求

失败保留输入，输出可用requestId关联。测试绑定目录版本，在独立环境复现，输入中私人忌口不进入日志。

## 7 验证

见 [M01 冷启动记录](../../docs/test/mvp2-cold-start-M01.md)、[测试计划](../../docs/test/mvp2-validation-plan.md)和[真实数据全链路记录](../../docs/test/mvp2-e2e.md)。
