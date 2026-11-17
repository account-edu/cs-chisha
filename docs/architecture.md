# 吃啥 MVP1 架构基线

第 8 周 · 评审稿 · 对应 [#19](https://github.com/account-edu/cs-chisha/issues/19)。第 7 周需求以 [MVP1 范围](../spec/mvp1-scope.md) 和 [共享契约](../spec/mvp1-recommendation-contract.md) 为准。现状核对基线：负责人仓库 `master` 的 `4f406b3`。

## 1. 范围

奉贤校区访客查食堂和窗口、填写餐次及预算、获得最多三条可以核对的菜品，或看见无匹配或失败原因。课程验收使用本机网页。外部 AI、社区、账号与维护后台、菜单自动抓取及公开部署另行验收；现有公网服务不改变本轮范围。

## 2. 分层与模块边界

| 层／模块 | 职责 | 不负责 |
|---|---|---|
| 展示层 · [M01](../spec/module-01-catalog.md) | 查询目录，收集餐次、预算、口味、硬性忌口；保留本次提交条件 | 不从界面缓存生成正式候选 |
| 展示层 · [M03](../spec/module-03-result.md) | 校验并展示 M02 回包；说明无匹配与失败；交还原条件供修改或手动重试 | 不筛菜、补证据、改排序或自动重试 |
| API 层 | 处理同源 HTTP，校验请求和编码响应、生成 `requestId` | 不直接拼装候选、不暴露存储细节 |
| 服务层 · M01 目录查询／[M02](../spec/module-02-recommend.md) | 目录服务提供奉贤已核验记录；M02 读取一次正式目录快照，依契约筛选、排序和返回结果 | 不调用外部 AI，不写菜单、历史或个人偏好，不渲染 UI |
| 数据层 | 按 [ADR-003](../adr/003-verified-menu-storage.md) 读版本化目录；维护食堂、窗口、规格、价格证据和供应标记之间的关系 | 不判断预算、忌口或页面文案 |

## 3. 依赖方向

```text
代码依赖：React 展示层 → API 客户端／HTTP → Node API → 目录服务／M02 → 目录读取端口 → JSON 适配器
模块调用：M01 ──结构化条件──> M02 ──读取──> M01 后端目录服务 ──读取──> 数据层
数据传递：M01 提交 ──> M02 结果 ──> M03 展示；M03 通过页面状态交回原输入
```

M01 的前端表单与后端目录服务分开：目录服务不调用表单或 M02，因此没有循环。M03 依赖回包契约，不导入筛选实现。页面对接口结果反向传递事件，不构成服务反向依赖。[依赖与风险](dependency.md) 列出禁止路径。

## 4. 接口契约

React／TypeScript／Vite、Node HTTP 沿用现有工程。本机访问同源 `/api/`；以下两个路径是**拟冻结、待正式实现**的课程接口。仓库现有 `GET /api/campuses/{id}/stalls` 返回窗口数组；现有 `POST /api/recommendations` 接收自由文本等字段并返回菜品 ID 和模式，不能作为下列新契约的实现。M02 用独立路径，既有调用方迁移前不改旧接口语义。

### GET `/api/catalog?campusId=shnu-fengxian&canteenId={id}&stallId={id}&q={text}`

仅 `campusId` 必传。`q` 去除首尾空白、最多 100 个 Unicode 字符，只用于目录查询。以下为构造格式样例，不能当作实际菜单：

```json
{"requestId":"req-1","campusId":"shnu-fengxian","items":[{"dishId":"sample-01","campusId":"shnu-fengxian","canteenId":"sample-canteen","stallId":"sample-stall","name":"样本菜 A","spec":"小份","priceFen":1500,"priceChannel":"dine_in","source":"样本菜单证据 A","sourceType":"stall_declared","checkedAt":"2026-11-16T04:00:00Z","supplyStatus":"unknown"}],"reasonCode":null}
```

HTTP 200 空目录和查询无匹配分别用 `catalog_empty`、`no_match`，`items:[]`；价格未知显示「价格待核实」，供应未知显示「供应待确认」。输入非法及读取失败分别使用 400 `invalid_condition`、500 `server_error`，详见 [M01](../spec/module-01-catalog.md)。

### POST `/api/mvp1/recommendations`

```json
{"campusId":"shnu-fengxian","canteenId":null,"stallId":null,"mealType":"lunch","budgetMaxFen":1500,"tasteConstraints":[],"dietaryConstraints":[]}
```

客户端不提交候选或价格。预算为 100–20000 整数分（含两端）；餐次限定 `breakfast`、`lunch`、`dinner`、`snack`。`exclude` 与 `unparsed` 忌口均为硬限制，后一种保留原文。样例响应：

```json
{"requestId":"req-2","result":{"status":"matched","reasonCode":null,"candidates":[{"dishId":"sample-01","name":"样本菜 A","spec":"小份","canteenName":"样本食堂","stallName":"样本窗口","isDemo":false,"price":{"amountFen":1500,"channel":"dine_in","source":"样本菜单证据 A","sourceType":"stall_declared","checkedAt":"2026-11-16T04:00:00Z"},"supply":{"status":"unknown"}}]}}
```

| HTTP／情形 | 返回示例（各为独立请求） |
|---|---|
| 200 无匹配 | `{"requestId":"req-3","result":{"status":"empty","candidates":[],"reasonCode":"over_budget"}}` |
| 400 输入错误 | `{"requestId":"req-4","code":"invalid_condition","message":"校区超出范围","details":[{"field":"campusId","reason":"campus_mismatch"}]}` |
| 500 读取或整体解析失败 | `{"requestId":"req-5","code":"server_error","message":"暂时无法读取目录"}` |

200 空结果允许 `catalog_empty`、`no_match`、`over_budget`、`evidence_insufficient`、`no_supply`，优先级见 [M02](../spec/module-02-recommend.md)。用有效堂食价比较，价格等于预算可入选；缺有效堂食证据时，不能用外卖价替代。先按命中的口味数降序，再按堂食价升序、`dishId` 代码点升序，去重后取前三。

## 5. 数据流

| 场景 | 流程 |
|---|---|
| 成功 | M01 查询并提交 → API 校验 → M02 读取一次目录快照 → 筛选排序 → M03 展示规格、窗口、价格渠道、来源和核验日；供应未知提示「供应待确认」 |
| 无匹配 | 目录没有正式规格，或某一步筛成空 → 返回 200 与原因码 → M03 说明原因并保留输入，供用户修改。未解析忌口或证据不足不能当作无限制 |
| 异常 | 非法输入返回 400；目录读失败返回 500；前端遇网络失败、未知原因、矛盾回包、缺证据或混入演示菜时，整次显示获取失败，保留原条件供手动重试。400 的字段问题按约定提示修正 |

## 6. 非功能约束

- 选餐只读。同一快照下相同条件得到相同候选及顺序；重复调用不写菜单、不生成就餐历史。每次请求的 `requestId` 可以不同。
- 价格、渠道、来源及核验时间必须属于同一报价。演示记录不进入任何正式响应；数据不足时显示空状态，不补造菜品。没有硬性忌口证据不能宣称安全。
- 本周不承诺未测量的延迟指标。可复现地记录构建版本、目录样本和响应，供下一周端到端验收。

## 7. 架构基线冻结说明

评审通过后冻结：M01–M03 边界、调用方向、核心实体、两个接口路径及契约和 [ADR-003](../adr/003-verified-menu-storage.md)。内部函数、界面样式、物理索引不冻结。接口、依赖或关键存储决定需要变更时，先发 Issue 和新 ADR，再同步契约、依赖图、受影响的 Given/When/Then，经 PR 评审后实现。正式开发依次拆目录读与证据适配、M02 规则服务与 API、M01/M03 接线与端到端验收。

## 8. 待验证风险

见 [依赖与风险](dependency.md) 和 [技术探针计划](spike/plan.md)。真实菜单验收另需获得许可的窗口证据；探针的合成数据不能替代真实验收。
