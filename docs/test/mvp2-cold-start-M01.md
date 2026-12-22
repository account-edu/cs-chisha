# MVP2 M01 规约冷启动校验记录

> 2026-12-21 范围变更（[#100](https://github.com/account-edu/cs-chisha/issues/100)）：M06 AI 排序已移出 MVP2 本轮。下文中的 `allowAI`、`aiMode` 等字段是当时材料的记录，本文件仅作历史冷启动证据，不作为本轮验收要求。

> 2026-12-22 字段口径（#104，[D-003](../../docs/decisions/003-mvp1-student-card-fields.md)）：学生端卡片统一为菜名、档口、价格、食堂、楼层；下文中的「供应待确认」等展示描述属于当时的历史记录，供应状态现保留在接口和后台核验。

**确认版复核（2026-11-22）**。下文保留草案阶段的原始记录。本次按[现行契约](../../spec/mvp2/contracts.md)复核，搜索使用奉贤正式目录，价格未知显示待核实，供应未知显示待确认。游标绑定筛选条件及目录版本，过期返回 409 `stale_cursor`，页面从第一页重查。正式回包混入演练菜、状态和候选矛盾或字段不全时拒绝整次结果。联测见 `tests/mvp2-frontends.test.js`。此复核使用接口测试，原独立 AI 会话的证据保留在正文。

**结论：首轮核心验收项通过；针对首轮盲测指出的 3 处字段与状态码细节补充澄清条款后，在第二独立干净会话复测全部通过。**

- 关联工单：[#30 \[MVP2\] 规约冷启动 M01](https://github.com/account-edu/cs-chisha/issues/30)
- 规约基线：个人 Fork `docs/mvp2-planning` 分支提交 `64e32ccc8bee708945cf86f22c15c89540488419`，负责人主分支基线 `01eb96ccefb61a240d6c5143ef26b742a200ee27`（说明：当前 `#29` 菜单工作簿格式尚处于待用户最终批准草案阶段，本记录严格基于 `64e32cc` 草案版本执行）。
- 被测 AI 工具与模型：Antigravity 独立无工具干净子会话（`cold_start_subject`，`EnableWriteTools=false`、`EnableMCPTools=false`、`EnableSubagentTools=false`），Gemini 4 Argon（Medium）。
- 首轮会话 ID：`fdfde828-6871-46fc-aaba-19f1f4d11020`（执行时间：2026-11-21 11:45:24 ~ 11:46:31 +08:00）
- 复测会话 ID：`96be3079-854b-4b7d-a6f5-f6a3fbfb456e`（执行时间：2026-11-21 11:47:39 ~ 11:48:41 +08:00）

---

## 1. 输入材料与文件哈希（Git Blob SHA）

仅向被测 AI 提供以下材料文本与中立提示，未提供任何源码、设计讨论或记录者私有预期：

| 序号 | 材料路径 | 来源提交 | Git Blob SHA | 说明 |
|---:|---|---|---|---|
| 1 | `spec/mvp2/module-01-catalog.md` | `64e32cc` | `82ca6e76fd5db33f0ff53e181b7a3dfbe60ca6d5` | MVP2 M01 模块 Spec |
| 2 | `spec/mvp2/module-catalog-selection-result.md` | `64e32cc` | `553ed21c28eea165e160d8712e807c7b346a4a56` | M01–M03 正式选餐共同交接增量 |
| 3 | `spec/mvp2/contracts.md`（目录与选餐片段） | `64e32cc` | `84847619857fdc8d7cf07e080f02cbe13b394cfa` | `GET /api/catalog` 与 `POST /api/mvp2/recommendations` 契约 |
| 4 | `spec/module-01-catalog.md` | `01eb96c` / `64e32cc` | `aca62e9bb61304e87f60cd31497986dc30cec1ba` | MVP1 M01 原 Spec |
| 5 | `spec/mvp1-recommendation-contract.md`（M01→M02 片段） | `01eb96c` / `64e32cc` | `7a78dfcb4854712e3a207674a695c718f5d98e63` | M01 向 M02 提交条件与错误格式契约 |

---

## 2. 记录者私有核对表与预期（测试前留存）

| 核对编号 | 对应场景 | 记录者私有预期 |
|---|---|---|
| C-01 | 正式空目录与过滤无匹配区分、演示数据隔离 | 正式目录无 `verified` 记录时返回 HTTP 200、`items: []`、`reasonCode: "catalog_empty"`，M01 显示「暂无已核验菜品」，不混入 `demo` 或 `pending`；正式目录非空但当前食堂/窗口/关键词无匹配时返回 HTTP 200、`items: []`、`reasonCode: "no_match"`，M01 显示「当前查询无匹配」。 |
| C-02 | 未知价格与未知供应展示 | 未知价格在目录中保留未知（`null`），显示「价格待核实」，绝不填 `0`，也不作为满足预算的候选；未知供应（`unknown`）显示「供应待确认」。 |
| C-03 | 100 字符上限、非奉贤校区与 `unparsed` 忌口处理 | `q` 去首尾空白后最多 100 个 Unicode 字符；超长或 `campusId !== "shnu-fengxian"` 或预算/餐次非法返回 HTTP 400 `invalid_condition` 及 `details:[{field,reason}]`（非奉贤为 `field:"campusId",reason:"campus_mismatch"`），不调用 M02；未识别硬性忌口原样保留并以 `{kind:"unparsed",label}` 交接给 M02，提示无法识别且不忽略，不记入日志，修改条件时回填原输入。 |
| C-04 | MVP2 规格区分与分页游标版本绑定 | 条目含 `specId`、`dishId=specId`、`parentDishId`；响应带 `catalogRevision`、`nextCursor`（`limit` 默认 20，范围 1—100）；旧版本游标翻页返回 HTTP 409。 |

---

## 3. 给被测 AI 的中立提示（原样复制自 Issue #30）

```text
仅依据随本消息附上的模块Spec和明确列出的契约材料，复述该模块的输入、输出和边界。给出至少3个正常、边界、异常的Given/When/Then验收例子。指出材料中无法确定的规则，勿自行补全，勿编写正式代码。
```

---

## 4. 首轮独立会话原回答（会话 `fdfde828-6871-46fc-aaba-19f1f4d11020`）

> ### 一、 模块的输入、输出与边界
>
> #### 1. 输入（Inputs）
> * **目录查询输入（`GET /api/catalog`）**
>   * `campusId`（必填）：校区标识，仅支持奉贤校区（`shnu-fengxian`）。
>   * `canteenId`（可选）：食堂标识。
>   * `stallId`（可选）：窗口标识。
>   * `q`（可选）：关键词过滤（按菜名等），处理时去除首尾空白，最多 **100 个 Unicode 字符**，空值表示普通浏览。
>   * `cursor`（可选）：分页游标，绑定目录版本（`catalogRevision`）。
>   * `limit`（可选）：单页条数，范围 **1—100**（契约示例默认值为 `20`）。
> * **选餐条件收集与校验输入（用户交互 -> 交接给 M02）**
>   * **餐次（`mealType`）**：必填，枚举值为 `breakfast`、`lunch`、`dinner`、`snack` 之一。
>   * **预算（前端输入转 `budgetMaxFen`）**：必填，用户输入仅接受普通十进制数值（最多两位小数），M01 校验并转换为整数分，有效范围 **100—20000 分**（即 1.00 元至 200.00 元，含端点）。
>   * **范围限定（`canteenId` / `stallId`）**：可选，未限定时传 `null`（注意：目录搜索关键词 `q` **仅**用于目录浏览，不传递给 M02）。
>   * **可选口味（`tasteConstraints`）**：使用 M01 控件提供的枚举，未填写时为空数组 `[]`。
>   * **硬性忌口（`dietaryConstraints`）**：可选，未填写时为空数组 `[]`。已识别的忌口转为稳定编码及标签；未识别的忌口保留用户输入原文并以 `unparsed` 类型表达。
>   * **AI 开关（`allowAI`）**：MVP2 新增字段，默认 `false`。
>
> #### 2. 输出（Outputs）
> * **目录查询响应（`GET /api/catalog`）**
>   * **HTTP 200（成功）**：返回 `{ requestId, campusId, catalogRevision, items, nextCursor, reasonCode }`。
>     * 有条目时：`reasonCode = null`；分页目录具有稳定排序。
>     * 无条目时：`items = []`，若正式目录本身为空则 `reasonCode = "catalog_empty"`（前端提示「暂无已核验菜品」）；若正式目录非空但当前过滤条件无匹配则 `reasonCode = "no_match"`（前端提示「当前查询无匹配」）。
>     * 单条记录（`items` 元素）包含：校区、食堂和窗口标识、`dishId`、`specId`（`dishId` 始终等于 `specId`）、`parentDishId`（父菜品 ID）、名称和规格、`dataStatus`（正式目录恒为 `verified`）、`priceFen`（整数分，堂食和外卖价分渠道标识；未知价格保持未知，不填 0，前端显示「价格待核实」）、`priceChannel`、`source`、`sourceType`（新增 `onsite_menu`、`lab_report` 枚举）、`checkedAt`（核验时间）、`supplyStatus`（未知供应显示「供应待确认」）。
>   * **HTTP 400（条件非法）**：返回 `{ requestId, code: "invalid_condition", message, details: [{ field, reason }] }`（如非奉贤校区时定位到 `campusId` 并标记 `campus_mismatch`，或 `q` 超过 100 字符）。
>   * **HTTP 409（游标失效）**：当分页 `cursor` 绑定的目录版本（`catalogRevision`）失效时返回 HTTP 409。
>   * **HTTP 500（服务/读取异常）**：当目录不可读或格式损坏时，返回 `{ requestId, code: "server_error", message }`，不泄露内部路径，前端提示目录暂不可用且不转成空列表。
> * **向 M02 的选餐交接输出（`POST /api/mvp2/recommendations`，同时保留旧 `POST /api/recommendations` 供既有页面兼容使用）**
>   * 请求体：`{ campusId: "shnu-fengxian", canteenId, stallId, mealType, budgetMaxFen, tasteConstraints, dietaryConstraints, allowAI }`。
>   * 结构化口味元素：`{ kind: "prefer", code, label }`。
>   * 硬性忌口元素：已识别为 `{ kind: "exclude", code, label }`，未识别原文为 `{ kind: "unparsed", label }`。
>   * **客户端不提供候选价格或来源**（由 M02 按 `catalogRevision` 自行读取）。
>   * 若条件在 M01 校验不通过，直接按 HTTP 400 `invalid_condition` 及字段级 `details` 拦截，**不调用 M02**。
>
> #### 3. 模块边界（Boundaries）
> * **职责边界**：M01 仅负责正式目录读取、目录状态展示、选餐条件收集与格式校验、向 M02 发起选餐交接，以及失败/修改时的原输入保留与回填；**候选过滤排序由 M02 负责，选餐结果快照展示与在途请求去重由 M03 负责**。
> * **数据隔离边界**：正式目录只读取并返回奉贤校区（`shnu-fengxian`）、`active` 且已核验（`dataStatus=verified`）的记录。待审核（`pending`）与演练数据（`demo`，独立演练标注「虚构演示」）严禁混入正式目录与正式选餐。
> * **真实性与未知边界**：未知字段保持未知；未知价格绝不填 `0`，也不作为满足预算的候选；未解析的硬性忌口不得自动忽略或丢弃，必须以 `unparsed` 交接。
> * **安全与非功能边界**：接口只读、可匿名使用；错误响应不泄露服务器内部路径；用户输入的私人忌口**不进入日志**；所有输出可用 `requestId` 关联，验证测试绑定 `catalogRevision`、固定时钟及独立数据目录。
>
> #### 二、 Given / When / Then 验收例子
> * **N-1（浏览含已核验规格的正式目录）**：Given 奉贤正式目录存在 `active` 且 `dataStatus=verified` 的规格 -> When 调用 `GET /api/catalog?campusId=shnu-fengxian&canteenId=c1&limit=20` -> Then HTTP 200，`reasonCode=null`，返回 `catalogRevision` 与 `items`（含 `dishId=specId`、`parentDishId`、`priceFen`、`priceChannel`、`source`、`sourceType`、`checkedAt`、`supplyStatus`）。
> * **N-2（提交合法的餐次、预算与已识别忌口）**：Given 选择 `lunch`、预算 `15.00` 元、忌口「花生（`peanut`）」 -> When 提交 -> Then 转为 `budgetMaxFen=1500`，向 M02 发送 `POST /api/mvp2/recommendations`，含 `dietaryConstraints=[{"kind":"exclude","code":"peanut","label":"花生"}]`、`allowAI=false`。
> * **N-3（正式目录非空但关键词搜索无匹配）**：Given 正式目录有记录但无匹配 `"不存在的神秘菜"` -> When 查询 -> Then HTTP 200、`items=[]`、`reasonCode="no_match"`，提示「当前查询无匹配」。
> * **B-1（预算上下端点 1.00 元与 200.00 元）**：Given 有效餐次，预算 `1.00` 或 `200.00` 元 -> When 提交 -> Then 分别转为 `100`、`20000` 分交接 M02。
> * **B-2（已核验规格的价格未知或供应状态未知）**：Given 某规格价格缺失或供应 `unknown` -> When 查询目录 -> Then 价格不填 `0`，分别显示「价格待核实」或「供应待确认」。
> * **B-3（用户输入无法识别的硬性忌口原文）**：Given 合法餐次和预算，填写未识别忌口 `"折耳根"` -> When 提交 -> Then 保留 `{ "kind": "unparsed", "label": "折耳根" }` 交接（私人忌口不入日志），修改时回填原文 `"折耳根"`。
> * **B-4（正式目录为空但存在 `demo`/`pending` 数据）**：Given 仅存在 `demo` 和 `pending` 记录 -> When 查询正式目录 -> Then HTTP 200、`items=[]`、`reasonCode="catalog_empty"`，不混入演示或待审核记录，提示「暂无已核验菜品」。
> * **E-1（校区非奉贤或搜索关键词超 100 字符）**：Given `campusId=shnu-xuhui` 或 `q` 去除首尾空白后 101 字符 -> When 查询或提交 -> Then HTTP 400 `invalid_condition` 及 `details`（如 `field:"campusId",reason:"campus_mismatch"`），不调用 M02。
> * **E-2（预算或餐次输入非法）**：Given 预算缺失/负数/非数字/三位小数 `15.555`/越界或餐次非法 -> When 提交 -> Then HTTP 400 `invalid_condition` + `details`，不调用 M02，保留输入。
> * **E-3（分页游标绑定的目录版本已失效）**：Given 持旧 `catalogRevision` 的 `cursor` 且目录已更新 -> When 翻页 -> Then 返回 HTTP 409。
> * **E-4（目录底层数据不可读或格式损坏）**：Given 目录存储不可读或损坏 -> When 查询 -> Then HTTP 500 `server_error`，不暴露内部路径，提示「目录暂不可用」并保留原查询供重试。
>
> #### 三、 材料中无法确定的规则（待澄清项）
> 1. `GET /api/catalog` 返回的 `items` 单条记录完整 JSON 形状（扁平字段 vs 嵌套 `price` 对象，未知价格在 JSON 中为 `null` 还是省略）。
> 2. 分页目录“稳定排序”的具体排序键与升降序方向。
> 3. HTTP 409（游标失效）的精确响应体 JSON 结构、`code` 名称及前端收到 409 后的重查动作。
> 4. `details[{field,reason}]` 除 `campus_mismatch` 外的标准 `reason` 枚举列表。
> 5. 预设口味与已识别忌口的枚举词表及自由文本多词拆分分隔符。

---

## 5. 首轮逐项核对结果

| Issue #30 验收场景 | 记录者预期 | 首轮被测 AI 回答 | 判定 |
|---|---|---|---|
| 正式空目录和过滤无匹配分别返回 `catalog_empty` / `no_match` | 区分 `catalog_empty`（「暂无已核验菜品」）与 `no_match`（「当前查询无匹配」），且隔离 `demo`/`pending` | 完整复述 `catalog_empty` 与 `no_match` 的触发条件、提示文案及 `demo`/`pending` 隔离（见输出及用例 N-3、B-4） | **一致（通过）** |
| 未知价显示待核实，不填写 `0` | `priceFen` 未知时保留未知，显示「价格待核实」，不填 `0`，不参与预算匹配 | 明确指出未知价格绝不填 `0`、显示「价格待核实」且不作为满足预算的候选（见输出及用例 B-2） | **一致（通过）** |
| 100 字符、非奉贤和 `unparsed` 忌口处理 | `q` 最多 100 Unicode 字符，超长或非奉贤返回 400 `invalid_condition` + `details`（`campus_mismatch`）；未识别忌口以 `unparsed` 交接并回填原输入 | 完整覆盖 100 字符裁剪上限、非奉贤 400 `campus_mismatch`、不调用 M02，以及 `unparsed` 原文交接、不入日志与回填（见用例 B-3、E-1、E-2） | **一致（通过）** |

---

## 6. 规约澄清修订与第二干净会话复测

虽然首轮三项必查验收场景全部一致，但被测 AI 指出了 `64e32cc` 草案中未显式写出的 3 处实现契约细节。为消除后续 `#49`（正式目录查询接口）与 `#52`（接线 M01 正式目录页面）的联调歧义，补充以下明确约定并在第二独立干净会话（`96be3079-854b-4b7d-a6f5-f6a3fbfb456e`）复测：

1. **目录条目扁平 JSON 形状**：`GET /api/catalog` 的 `items[]` 采用扁平结构 `{dishId, specId, parentDishId, campusId, canteenId, canteenName, stallId, stallName, floor, windowNumber, name, spec, dataStatus:"verified", priceFen: number|null, priceChannel: "dine_in"|"takeaway"|null, source, sourceType, checkedAt, supplyStatus: "available"|"unknown"}`，其中 `dishId === specId`，未知价格 `priceFen: null`。
2. **分页稳定排序与游标 409 处理**：分页固定按 `canteenId`、`stallId`、`specId` 代码点升序排列；游标版本失效返回 HTTP 409 `{requestId, code: "cursor_expired", message}`，前端收到 409 时保留当前过滤条件、清空失效 `cursor` 从第一页重查并提示「目录已更新」。
3. **400 `details[].reason` 与自由文本忌口拆分**：明确 `campus_mismatch`、`too_long`、`out_of_range`、`invalid_enum`、`invalid_amount` 枚举；自由文本忌口按中英文逗号、顿号、分号或换行拆分，命中预设词表转为 `exclude`，未命中保留为 `unparsed`。

### 复测结果（会话 `96be3079-854b-4b7d-a6f5-f6a3fbfb456e`）

- 在不带任何历史上下文的新会话中仅提供补充澄清条款后的 `spec/mvp2/module-01-catalog.md` 与同一中立提示。
- 被测 AI 准确复述了 `items[]` 扁平字段（`priceFen: null`）、`canteenId`/`stallId`/`specId` 升序规则、HTTP 409 `cursor_expired` 自动回首页重查行为、HTTP 400 `details.reason` 枚举及多分隔符 `unparsed` 拆分规则，给出的 10 个正常/边界/异常 Given/When/Then 用例与规约完全一致。
- **最终结论：通过。** `#52` 前端页面与服务层接线严格按此澄清契约实现。
