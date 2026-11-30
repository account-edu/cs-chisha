# M01 M02 M03 正式选餐接线

范围见 [MVP2 范围](scope.md)。对应模块为 [M01](module-01-catalog.md)、[M02](module-02-selection.md) 和 [M03](module-03-result.md)。

## 1 用户场景

食客匿名查奉贤目录，提交午餐、15 元及限制，看见有依据的具体规格和窗口。三个模块沿用 MVP1 编号，本文件只记录 MVP2 接线和字段增量。

## 2 功能要求

1. M01 通过正式目录接口读取 active 且已核验的记录，支持食堂、窗口和关键词过滤，关键词最多 100 Unicode 字符。未知价和未知供应明确显示。
2. M02 接收整数分预算 100—20000，读取同一 catalogRevision 的规格和对应证据。客户端不提供候选价格或来源。
3. 只比较有效堂食常规价，默认不加未知费用。不同规格用 spec_id 去重，响应 dishId=spec_id，parentDishId 指父菜品。忌口未知或缺证据阻止相关候选入选。
4. 当前采集表缺少可核验口味信息，因此各规格同分，按堂食价和规格 ID 升序取最多三条。空结果原因见接口契约。
5. M03 保留快照的排序与证据，展示供应 unknown。请求在途去重，旧请求不得覆盖新条件结果。

## 3 接口与数据

GET /api/catalog 与 POST /api/mvp2/recommendations。新版本兼容字段映射，旧 POST /api/recommendations 继续供既有页面使用，迁移通过后另评退役。 详细响应见 [contracts.md](contracts.md)。

## 4 Given When Then 验收

| ID | Given | When | Then |
|---|---|---|---|
| AC-1 | 正式目录为空且演练数据存在 | 查正式目录 | 200 catalog_empty，无演示记录 |
| AC-2 | 范围内唯一的有效堂食价为 1600 分 | 提交 1500 分预算 | 200 `empty` / `over_budget` |
| AC-3 | 缺少花生交叉接触证据 | 提交排除花生 | 不返回该候选，若最后因证据不足筛空则 evidence_insufficient |
| AC-4 | 4个合格规格及固定版本 | 两次请求 | 同样前三个规格及同顺序，requestId 可不同 |
| AC-5 | 回包缺 price.checkedAt 或含演示记录 | M03 接收 | 整次失败且条件保留 |
| AC-6 | 旧慢请求与新快请求 | 旧请求最后返回 | 保留新结果 |

## 5 非功能要求

接口只读，可匿名使用。错误不泄露内部路径。每条快照的金额、渠道、证据、核验时间成套绑定。分页目录有稳定排序。

## 6 边界与失败

未开始、等待依赖、失败与通过分别记录。每次验证绑定版本、固定时钟及独立数据目录。并发修改以 revision 检测，读取失败报告 server_error，保留输入以便手动重试。

## 7 验证与交付

见 [测试计划](../../docs/test/mvp2-validation-plan.md)和[真实数据全链路记录](../../docs/test/mvp2-e2e.md)。
