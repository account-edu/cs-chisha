# MVP2 奉贤菜品后端接口

录入以[单表九栏](../../docs/data/menu-workbook-format.md)为准。下列接口覆盖 #40、#42、#43、#45、#46、#47、#49、#50。原 M06 AI 排序（#59）已于 2026-12-21 移出 MVP2 本轮（[#100](https://github.com/account-edu/cs-chisha/issues/100)）；相关字段仅作兼容保留，不纳入本轮验收。旧版窗口菜品、社区及选餐接口继续供现有网页调用。

[MVP2 范围](scope.md) · [M03 正式结果](module-03-result.md) · [M05 核验与发布](module-verification.md) · [M06 延后设计](module-ai.md)（已移出本轮）

## 上传到发布

管理员通过现有登录接口获取管理员会话。普通用户调用管理接口返回 403，未登录返回 401。每个响应包含 requestId。

| 方法及路径 | 请求 | 结果 |
|---|---|---|
| POST /api/admin/menu-imports/preview | multipart/form-data，file 和 schemaVersion=menu.simple.v1 | 200 返回 previewId、baseRevision、expiresAt、counts、diffs、errors、warnings；422 返回定位到工作表、Excel 行号及列名的 errors |
| POST /api/admin/menu-imports/{previewId}/commit | JSON {baseRevision}，请求头 Idempotency-Key | 201 返回 batchId、state=pending、counts；同操作者同键同一请求重复提交返回 200 和原批次 |
| GET /api/admin/menu-imports/{batchId} | 管理员会话 | 返回 batchId、createdAt、state、counts、reviewSummary |
| GET /api/admin/menu-reviews?status=pending | 可选 limit、cursor | 返回 items 和 nextCursor，每项含 entityType=dish、id、revision、dishId、batchId、changes、fields 和 evidenceSummary |
| POST /api/admin/menu-reviews/dish/{id}/decisions | JSON {revision, decision, reason} | approve 发布、reject 驳回、archive 停用仍生效的已发布修订；返回 revision、catalogRevision、status |

- counts 中的 created、updated、unchanged 对应新增、更新、无变化。diffs 每行包含 row、action、dishId、changes、before、after。金额用整数分。无变化的行不产生待核验记录。
- 上传限 5 MiB、解压 XML 累计 12 MiB、1000 条非空菜品行。预览存在进程内存，绑定操作者和文件摘要，30 分钟后或服务重启后重新上传。版本变更、预览过期及幂等键与其他请求冲突均返回 409。更新空白可选字段沿用上版。重名窗口用「名称 楼层」或「名称 窗口号」区分，可同时加两者。
- 批次 state 在有 pending 项时为 pending，全部处理后为 reviewed。reviewSummary 分别记录 pending、approved、rejected、archived。导入成功后的幂等回放保留首个提交的状态和计数，实时状态以批次查询为准。
- 驳回和停用需要理由。审核人从管理员会话读取。堂食价已知但来源为空的记录可以保存待核验，发布时返回 422 evidence_incomplete。此时可先驳回，再补来源重新导入。
- 审核列表按创建时间和记录 ID 排序，默认 20 条，最多 100 条。通过 status=approved 可以查到可停用的生效修订，其 active 为 true；也可查询 rejected 和 archived。数据变更导致旧游标失效时返回 409。更新待审核期间仍展示旧的已发布修订。
- 管理接口失败返回 requestId、code、message，适用时另带 details 或 errors。业务保存失败返回 500，审核、审计和幂等记录一起提交。本地落盘沿用原子文件替换，云端沿用 Durable Object 的存储事务。

### 核验决定的并发与错误

| HTTP / code | 触发条件 | 客户端处理 |
|---|---|---|
| 409 `revision_conflict` | 请求提供的正整数 revision 与该审核记录当前修订不同 | 刷新记录，显示最新值并重新人工审阅。原决定不自动重放。服务端保留先前成功的决定与审计 |
| 409 `review_state_conflict` | revision 一致，但当前状态或有效版本不允许该动作 | 刷新记录，只提供允许的动作 |
| 409 `duplicate_dish` | 发布时另一已登记规格占用了同窗口、同菜名及同规格的身份 | 提示冲突，核对后处理 |
| 422 `evidence_incomplete` | 缺归属或已知堂食价的来源 | 显示 details，保留待核验状态 |
| 422 `invalid_review` | revision、动作或理由不满足约束 | 提示管理员修正输入 |
| 404 `not_found` | 审核记录不存在 | 刷新当前列表 |

审核的 revision 属于单条待核验记录。批量导入确认也可能返回 revision_conflict，但它比较的是预览的 baseRevision，需要重新上传预览。待核验列表的旧分页游标返回 stale_cursor。

## 正式目录和规则选餐

**GET /api/catalog?campusId=shnu-fengxian** 支持 canteenId、stallId、q、cursor、limit。q 最多 100 个字符，支持搜索菜名、规格、食堂、窗口。响应包含 requestId、campusId、catalogRevision、items、nextCursor、reasonCode。仅返回有效的已核验修订。未知规格为空字符串，未知价为 null。游标绑定查询条件和目录版本。

可选参数 `heat` 按菜名和规格中的辣味文字筛选，值为 `spicy`、`mild`（菜单标注不辣或清淡）或 `unknown`。目录条目和正式推荐快照共用 `tags`，包含规则版本 `menu-text-v1`、依据 `menu_text`、辣度、匹配口味和菜单提及的原料代码。没有提及某种原料时不推定不含该原料，配料表与交叉接触字段均为 `unknown`。餐次缺失时返回 `mealTypes: []`。

`dishType` 使用 [菜品类型代码](../../src/data/menu-dish-types.json) 按 `tags.dishType` 筛选。类型由菜名规则推导，归类不明确时使用 `other`。页码模式可传正整数 `page`，默认 1，响应包含实际页码 `page`、筛选后的条目数 `totalItems` 和页数 `totalPages`。目录缩减时超出的页码回到最后一页，无结果时页码为 1、总页数为 0。`page` 与 `cursor` 不能同时传入，现有游标查询仍可使用。

**GET /api/catalog/random** 返回 `{ item }`。从奉贤正式目录中抽取有已核验堂食价、标为正常供应且档口和食堂未关闭的菜品。传入 `previous` 可在候选超过一道时避免连抽重复。无候选时 `item` 为 null。

正式目录和推荐快照提供 `tags.mealRole`，取值为 `main`（主菜）、`side`（饮料、配菜或加料等）和 `unknown`（待确认）。已导入菜单按来源行匹配原表的明确加料区，结合菜名和规格判定。「按预算与口味选餐」通过 `mainDishOnly: true` 将主菜筛选应用在价格判断及规则或 AI 排序之前。目录保留原始菜品。

「干饭百事通」将问题中的食堂、预算、餐次、类型和口味填入选餐条件，由用户确认。选餐请求可带 `dishType`。登录、逐次授权并提交有效的 `aiAccessCode` 后可由 DeepSeek 重排合格候选。Cloudflare 分别管理供应商密钥 `DEEPSEEK_MENU_API_KEY` 和网页口令摘要 `DEEPSEEK_MENU_ACCESS_CODE_SHA256`，并通过 `DEEPSEEK_MENU_DAILY_LIMIT` 限制每日请求次数。校验失败返回 `ai_access_denied` 并展示规则排序，模型调用额度不发生变化。配置缺失、超时、额度用完或结果无效时也回到规则排序。模型请求只包含结构化口味与公开候选菜单字段。

当前已发布规格保存一个 priceFen 和该修订核验的来源。已知价格的 priceChannel 为 dine_in。外卖价暂缓录入及发布，对应的历史双渠道设计见 [ADR-003](../../adr/003-verified-menu-storage.md)。

**POST /api/mvp2/recommendations** 以 [MVP1 选餐契约](../mvp1-recommendation-contract.md)为基线。预算为 100 至 20000 整数分。指定 breakfast、lunch、dinner、snack 时仅使用明确标注该餐次的菜品，选择 `any` 时包含餐次未标注的正式菜品。可选 `heat` 与公开目录含义一致。规则按位置、餐次、辣度、可比较堂食价、预算、硬性忌口、供应情况筛选。供应未知仍可返回。先按口味提示命中数降序，再按堂食价和规格 ID 升序返回最多三个候选。硬忌口证据不足时返回 `evidence_insufficient`。学生页提交规则选餐时使用 `allowAI: false`。

~~~json
{"requestId":"example","catalogRevision":"rev7","aiMode":"rules","fallbackReason":null,"result":{"status":"empty","candidates":[],"reasonCode":"over_budget"}}
~~~

`aiMode`、`fallbackReason` 为原 M06 兼容字段；本轮规则路径下它们不参与验收，也不要求客户端展示 AI 分支。

有匹配时 reasonCode 为 null，最多返回三份快照，包含 dishId、specId、parentDishId、name、spec、canteenName、stallName、isDemo=false、price 和 supply。dishId 等于 specId。parentDishId 聚合同窗口同名的不同规格。price 包含 priceId、amountFen、channel=dine_in、source、sourceType、checkedAt 和 evidenceIds。sourceType 为 onsite_menu、stall_declared 或 user_report。客户端接线时改用新版目录和选餐路由，并保留原提交条件重试。

## M06 AI 候选排序（已移出本轮）

M06 于 2026-12-21 移出 MVP2 本轮范围（[#100](https://github.com/account-edu/cs-chisha/issues/100)），本轮不验收 AI 排序，也不调用外部模型。保留的排序接口、Mock/回退测试与 #61 评测记录仅作历史和后续评审材料；设计草案见 [M06 延后设计](module-ai.md)，阻塞与解除条件见 [#101](https://github.com/account-edu/cs-chisha/issues/101)。

## 验证入口

运行 npm test、npm run build 和 npm run test:cloud。后端测试用隔离窗口和合成菜品。云端测试在本机启动 Worker，重启后核对审核后的目录和幂等回放。旧窗口里没有来源的历史菜品保留在旧接口，若需进入正式目录，可按批准表格另行补录和核验。正式模板由 #39 交付，迁移策略由 #38 评审。
