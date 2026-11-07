# M01 餐品查询与条件输入模块 Spec

> 状态：课程第 7 周评审稿  
> 范围：上海师范大学奉贤校区  
> 依赖：`spec/mvp1-scope.md`（Issue #9 的范围结论，当前仓库未提供该文件时，以 Issue #9 的建议范围为临时依据）  
> 相关模块：M02 候选菜品筛选、M03 结果与空状态展示（[M03 Spec](https://github.com/account-edu/cs-chisha/blob/spec/module-03-result/spec/module-03-result.md)，尚在分支 `spec/module-03-result`）  
> 课程依据：课件第 6 至 14 页的模块 Spec 模板与 Given/When/Then 验收格式。

## 1. 摘要

M01 为奉贤校区食客提供可追溯的食堂、窗口和菜品目录查询，并收集交给 M02 的结构化选餐条件。模块只读取已经进入目录的数据，不负责筛选菜品、生成推荐、判断实时库存或录入审核数据。

模块输入包括校区、可选食堂/窗口、查询文本和选餐条件；可观察输出包括目录列表、字段来源和核验时间，以及校验错误、空目录、无匹配和读取失败状态。所有结果必须明确区分正式数据、演示数据和未知字段；演示数据不得进入正式推荐。

## 2. 用户故事

### US-01：查看奉贤可用目录

作为奉贤校区的食客，我想要按食堂和窗口查看可用菜品，以便知道当前有哪些可选餐品。

### US-02：按条件准备选餐

作为正在选餐的食客，我想要输入餐次、预算和口味等条件，以便把明确的硬约束交给 M02 筛选。

### US-03：理解数据可信范围

作为需要谨慎选餐的食客，我想要看到菜品的来源、核验时间和未知字段，以便区分已核验信息与仅供演示或待补充的信息。

## 3. 验收标准（AC）

### AC-01：正常查询目录（对应 US-01、US-03）

**Given** 请求校区为 `shnu-fengxian`，且目录中存在已审核的窗口和菜品  
**When** 用户查询食堂“金桂苑”下的窗口和菜品  
**Then** 系统返回 HTTP 200 的目录结果，每条菜品至少包含 `campusId`、`canteenId`、`stallId`、`dishId`、`name`、`priceFen`、`source`、`sourceType`、`checkedAt` 和 `supplyStatus`，并展示来源和核验时间。

### AC-02：正常提交条件（对应 US-02）

**Given** 用户选择 `mealType=lunch`，预算上限为 `20.00` 元，且未提供无法解释的硬性忌口  
**When** 用户提交条件  
**Then** 系统接受输入并向 M02 传递 `campusId`、`mealType`、`budgetMaxFen=2000`、结构化口味/忌口条件及其来源；M01 不自行返回筛选结论或放宽预算。

### AC-03：边界值校验（对应 US-02）

**Given** 预算为允许范围的下限 `1.00` 元或上限 `200.00` 元，餐次为允许枚举值之一  
**When** 用户提交条件  
**Then** 请求通过校验；金额按分保存且最多两位小数。超过 `200.00` 元、低于 `1.00` 元或使用未定义餐次时，请求不进入 M02。

### AC-04：空目录和无匹配（对应 US-01、US-03）

**Given** 奉贤校区目录为空，或查询条件在当前目录中没有匹配项  
**When** 用户查询目录  
**Then** 系统返回 HTTP 200 的可区分空结果，结果数组为空并带 `reasonCode`（`catalog_empty` 或 `no_match`）；M03 可据此显示“暂无已核验菜品”或“当前条件无匹配”，不得用演示数据补齐。

### AC-05：非法条件（对应 US-02）

**Given** 请求包含负预算、非数字预算、未知餐次、超长查询文本或不支持的校区  
**When** 用户提交请求  
**Then** 系统返回 HTTP 400、错误码 `invalid_condition`，不调用 M02；错误结果包含 `code`、可展示的 `message`、`requestId` 和字段级 `details`，校区不支持时 `details` 指向 `campusId` 并标明 `campus_mismatch`。

### AC-06：读取失败（对应 US-01、US-03）

**Given** 目录数据读取失败或数据格式不兼容  
**When** 用户查询目录  
**Then** 系统返回 HTTP 500、错误码 `server_error` 和 `requestId`，不返回看似成功的空目录，不暴露文件路径或堆栈；M03 显示“结果获取失败”并允许重试。

## 4. 功能需求

### 4.1 查询与目录输出

| 编号 | 需求 | 追溯 |
|---|---|---|
| FR-M01-01 | 仅接受 `campusId=shnu-fengxian`；徐汇及其他校区不得被当作本模块数据。 | US-01, AC-01, AC-05 |
| FR-M01-02 | 支持按食堂、窗口、菜品名称和查询文本缩小目录范围；查询不区分大小写，空查询表示浏览目录。 | US-01, AC-01 |
| FR-M01-03 | 只输出已进入当前目录的数据；菜品至少关联一个窗口和食堂，独立规格使用独立 `dishId`。 | US-01, AC-01 |
| FR-M01-04 | 输出来源 `source`、来源类型 `sourceType`（`stall_declared`、`platform_menu`、`user_report`、`demo`）、核验时间 `checkedAt` 及供应状态 `supplyStatus`（`available`、`sold_out`、`closed`、`unknown`）；未知值返回 `null` 或 `unknown`，不得改写为“无”“零”或“安全”。 | US-03, AC-01 |
| FR-M01-05 | 正式数据、演示数据和待审核投稿必须有可机器判断的 `dataStatus`（`verified`、`demo`、`pending`）；`demo` 和 `pending` 不得交给 M02。 | US-03, AC-04 |
| FR-M01-06 | 对空目录、无匹配、校区不匹配和读取失败返回稳定的状态码、错误码 `code` 或 `reasonCode`，供 M03 显示明确状态；编码统一使用小写下划线风格，与 M03 及 C0 `server/recommendations.js` 一致。 | US-01, US-03, AC-04, AC-05, AC-06 |

### 4.2 条件输入与 M02 交接

| 编号 | 需求 | 追溯 |
|---|---|---|
| FR-M01-07 | 接受 `mealType`：`breakfast`、`lunch`、`dinner`、`snack`；未填写表示不限餐次，不得把未知餐次默认为午餐。 | US-02, AC-02, AC-03 |
| FR-M01-08 | 接受预算上限 `budgetMaxFen`，单位为人民币分，范围 100 至 20000，整数且最多两位小数换算；不接受负数、NaN、无穷或区间外数值。 | US-02, AC-02, AC-03, AC-05 |
| FR-M01-09 | 结构化口味和忌口条件只传递已识别的条件；无法解释的限制必须标为 `unparsed` 并由 M02 按安全策略处理，不得猜测配料、过敏原或辣度。 | US-02, US-03, AC-02 |
| FR-M01-10 | 向 M02 传递 `campusId`、`canteenId?`、`stallId?`、`mealType?`、`budgetMaxFen?`、`tasteConstraints`、`dietaryConstraints`、`query?` 和 `dataPolicy`。 | US-02, AC-02 |
| FR-M01-11 | M01 不放宽硬约束、不决定候选排序、不声称实时供应、不把规则筛选称为 AI。 | US-02, AC-02 |

### 4.3 接口契约（建议）

以下是 M01 对 M02/M03 的文档契约，不表示当前仓库已有代码实现。

#### 查询目录

`GET /api/catalog?campusId=shnu-fengxian&canteenId={id}&stallId={id}&q={text}`

成功返回 `200`：

```json
{
  "requestId": "req_01JB...",
  "campusId": "shnu-fengxian",
  "items": [
    {
      "canteenId": "canteen-jingui",
      "stallId": "stall-01",
      "dishId": "dish-01",
      "name": "示例菜品",
      "priceFen": 1200,
      "source": "待核验来源",
      "sourceType": "demo",
      "dataStatus": "demo",
      "checkedAt": null,
      "supplyStatus": "unknown"
    }
  ],
  "reasonCode": null
}
```

允许的错误结果（所有错误响应必须带 `code`、`message`、`requestId`）：

| 状态码 | 错误码 | 结果要求 |
|---:|---|---|
| 400 | `invalid_condition` | 查询参数或条件字段错误，返回字段级 `details` |
| 400 | `invalid_condition` | 校区不支持时 `details` 为 `[{ "field": "campusId", "reason": "campus_mismatch" }]`，提示只支持奉贤校区 |
| 500 | `server_error` | 目录读取失败或格式不兼容，返回通用提示，不得返回堆栈或路径 |

#### 提交条件

M01 将下列结构交给 M02；实现可使用 M02 既有内部调用或服务端接口，字段语义必须保持一致：

```json
{
  "campusId": "shnu-fengxian",
  "canteenId": null,
  "stallId": null,
  "mealType": "lunch",
  "budgetMaxFen": 2000,
  "query": "不辣",
  "tasteConstraints": [],
  "dietaryConstraints": [],
  "dataPolicy": {
    "includeDataStatus": ["verified"],
    "requireSource": true,
    "allowUnknownSupply": true
  }
}
```

M02 返回的候选（M03 契约中的 `candidates[]`）、价格快照、供应状态和无匹配 `reasonCode` 由 M03 展示；M01 不复制或改写 M02 的筛选结果。

#### 与 M03 / C0 的字段对应

| M01 目录字段 | M03 附录 A 字段 | C0 现状 | 说明 |
|---|---|---|---|
| `priceFen` | `candidates[].price.amountFen` | `priceSnapshots[].priceFen` | 均为整数分，未知为 `null`，禁止用 0 代替 |
| `sourceType` | `candidates[].price.sourceType` | — | 枚举一致 |
| `checkedAt` | `candidates[].price.checkedAt` | `checkedAt`（原型目录） | 未核验为 `null` |
| `supplyStatus` | `candidates[].supply.status` | `availability: "unverified"` | C0 的 `unverified` 对应 `unknown` |
| `dataStatus=demo` | `candidates[].isDemo=true` | — | 演示数据不得进入 M02 |
| `reasonCode` | `result.reasonCode` | `no_match` | 小写下划线风格 |

## 5. 非功能需求

| 编号 | 需求 | 验证方式 |
|---|---|---|
| NFR-M01-01 | 可追溯性：每条正式菜品显示来源类型和核验时间；无法提供时显示未知/待核验。 | 检查响应字段和页面文本 |
| NFR-M01-02 | 一致性：金额以整数分交接，前端展示元；不得因浮点误差改变预算边界。 | 边界值测试 |
| NFR-M01-03 | 安全性：不在错误响应中暴露本地路径、账号、密钥或私人饮食记录；M01 不自动上传个人档案。 | 错误和网络请求检查 |
| NFR-M01-04 | 可用性：查询失败必须有明确不可用状态和重试入口；不能用成功形状的空结果掩盖读取失败。 | 故障注入检查 |
| NFR-M01-05 | 范围一致：所有查询和输出均绑定奉贤校区；云餐厅按金桂苑二楼的内部场所处理，不新增校区或第五座食堂。 | 目录数据检查 |

## 6. 边界与异常

| 场景 | 模块处理 | 可观察结果 | AC |
|---|---|---|---|
| 目录为空 | 不伪造菜品 | `200`、空数组、`reasonCode=catalog_empty` | AC-04 |
| 条件无匹配 | 不放宽预算/忌口，不用演示数据补齐 | `200`、空数组、`reasonCode=no_match` | AC-04 |
| 非法预算/餐次/查询 | 拒绝进入 M02 | `400`、`invalid_condition` 和字段详情 | AC-03、AC-05 |
| 校区不是奉贤 | 拒绝跨校区查询 | `400`、`invalid_condition`，`details` 标明 `campus_mismatch` | AC-05 |
| 读取失败/格式不兼容 | 失败显式上报 | `500`、`server_error`、`requestId` | AC-06 |
| 价格未知 | 不把未知当作 0，不参与确定性预算匹配 | 展示 `priceFen=null` 或待补充状态 | AC-01、AC-02 |
| 配料/交叉接触未知 | 不推断过敏安全 | 标注未知，交给 M02 按安全策略处理 | AC-02 |
| 供应未验证 | 不宣称当前可买 | `supplyStatus=unknown` | AC-01 |
| 示例数据 | 与正式数据隔离 | `dataStatus=demo`，不得交给 M02 | AC-04 |

## 7. Non-Goals

M01 不包含以下能力：

1. M02 的候选筛选、排序、预算放宽或 AI 调用。
2. M03 的结果卡片、推荐解释和最终空状态页面实现；M01 只提供可观察状态和原因。
3. 管理员录入、窗口认领、投稿审核、来源核验和实时库存维护。
4. 注册登录、个人档案、收藏、历史、社区评价和举报。
5. 下单、支付、配送、校园卡扣款或库存锁定。
6. 徐汇或其他校区的数据建设。
7. 从菜名推断配料、过敏原、热量、健康效果或辣度；未知字段保持未知。
8. 自动同步外部平台、抓取美团商品列表或调用未授权的商家接口。

## 追溯与评审检查

| 检查项 | 结论 |
|---|---|
| 七个必需章节 | 已包含摘要、用户故事、AC、功能需求、非功能需求、边界与异常、Non-Goals |
| 用户故事与 AC | US-01 至 US-03 均至少对应一条 AC |
| AC 覆盖 | AC-01/02 为正常，AC-03/04 为边界，AC-05/06 为异常 |
| M02 输入一致性 | 已固定 `campusId`、餐次、预算分、口味/忌口、查询和数据策略字段；待 M02 负责人确认 |
| M03 可观察输出 | 已按 M03 Spec 对齐 `reasonCode`、`code`、`requestId`、`checkedAt`、`sourceType`、供应状态及小写下划线编码 |
| 待 M03 补充 | M03-FR-07 尚无 `catalog_empty` 行，目前落到默认文案；建议 M03 增加“暂无已核验菜品” |
| 线上交叉审阅 | 待组员确认 M02 字段及 Issue #9 范围结论后更新 |
