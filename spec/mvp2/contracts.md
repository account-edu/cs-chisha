# MVP2 奉贤菜品后端接口

录入以[单表九栏](../../docs/data/menu-workbook-format.md)为准。下列接口覆盖 #40、#42、#43、#45、#46、#47、#49、#50、#59。旧版窗口菜品、社区及选餐接口继续供现有网页调用。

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

## 正式目录和规则选餐

**GET /api/catalog?campusId=shnu-fengxian** 支持 canteenId、stallId、q、cursor、limit。q 最多 100 个字符，支持搜索菜名、规格、食堂、窗口。响应包含 requestId、campusId、catalogRevision、items、nextCursor、reasonCode。仅返回有效的已核验修订。未知规格为空字符串，未知价为 null。游标绑定查询条件和目录版本。

**POST /api/mvp2/recommendations** 以 [MVP1 选餐契约](../mvp1-recommendation-contract.md)为基线。请求新增 allowAI，默认 false。预算为 100 至 20000 整数分，餐次为 breakfast、lunch、dinner、snack。有正式目录时按位置、明确餐次、可比较堂食价、预算、硬性忌口、供应情况筛选。供应未知仍可返回，需要客户端按 unknown 展示。当前采集表没有可核验口味、配料或交叉接触字段，因此口味计分相同时按堂食价和规格 ID 排序，有硬忌口而证据不足时返回 evidence_insufficient。

~~~json
{"requestId":"example","catalogRevision":"rev7","aiMode":"rules","fallbackReason":null,"result":{"status":"empty","candidates":[],"reasonCode":"over_budget"}}
~~~

有匹配时 reasonCode 为 null，最多返回三份快照，包含 dishId、specId、parentDishId、name、spec、canteenName、stallName、isDemo=false、price 和 supply。dishId 等于 specId。parentDishId 聚合同窗口同名的不同规格。price 包含 priceId、amountFen、channel=dine_in、source、sourceType、checkedAt 和 evidenceIds。sourceType 为 onsite_menu、stall_declared 或 user_report。客户端接线时改用新版目录和选餐路由，并保留原提交条件重试。

## AI 候选排序

服务上线时默认使用规则。AI 适配器由服务端注入，普通用户登录、本次明确同意、规则候选非空时才尝试使用。适配器先预留配额，只接收本次口味代码和最多 30 条合格菜品的 ID、菜名、规格及金额。返回全部候选 ID 的无重复排列，经服务端验证后取前三。模拟接线沿用客户端兼容的 deepseek 模式值。默认运行配置未注入适配器，真实供应商、模型、配额服务和费用由 #61 确认。

规则回退原因包括 login_required、provider_unconfigured、quota_exceeded、timeout、provider_error、invalid_output、catalog_changed。等待期间有目录变更时按最新版重新筛选。

## 验证入口

运行 npm test、npm run build 和 npm run test:cloud。后端测试用隔离窗口和合成菜品。云端测试在本机启动 Worker，重启后核对审核后的目录和幂等回放。旧窗口里没有来源的历史菜品保留在旧接口，若需进入正式目录，可按批准表格另行补录和核验。正式模板由 #39 交付，迁移策略由 #38 评审。
