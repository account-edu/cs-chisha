# MVP2 M04 规约冷启动校验记录

**确认版复核（2026-11-22）**。下文保留旧十二表草案的冷启动记录。现行格式为[单表九栏](../data/menu-workbook-format.md) `menu.simple.v1`。差异按 Excel 行号和字段呈现，确认用相同幂等键重放，冲突后重新预览；批次核验结束为 `reviewed`。已用新版表格、前端服务和真实后端联测，覆盖解析、确认、批次查询和待核验隔离。复核使用自动测试，未把旧独立会话当成新格式的复测。

**结论：首轮核心验收项通过；针对首轮盲测指出的 `counts`/`diffs`/`warnings` 子结构与 `409` 细分错误码补充澄清条款后，在第二独立干净会话复测全部通过。**

- 关联工单：[#33 \[MVP2\] 规约冷启动 M04](https://github.com/account-edu/cs-chisha/issues/33)
- 规约基线：个人 Fork `docs/mvp2-planning` 分支提交 `64e32ccc8bee708945cf86f22c15c89540488419`，负责人主分支基线 `01eb96ccefb61a240d6c5143ef26b742a200ee27`（说明：当前 `#29` 菜单工作簿格式尚处于待用户最终批准草案阶段，本记录严格基于 `64e32cc` 草案版本执行）。
- 被测 AI 工具与模型：Antigravity 独立无工具干净子会话（`cold_start_subject`，`EnableWriteTools=false`、`EnableMCPTools=false`、`EnableSubagentTools=false`），Gemini 4 Argon（Medium）。
- 首轮会话 ID：`b7a382a1-62ab-49f2-8857-6c267a39910e`（执行时间：2026-11-21 11:45:38 ~ 11:46:34 +08:00）
- 复测会话 ID：`364b72a2-ffa4-4acf-b0f4-487a4ac93652`（执行时间：2026-11-21 11:47:58 ~ 11:48:53 +08:00）

---

## 1. 输入材料与文件哈希（Git Blob SHA）

仅向被测 AI 提供以下材料文本与中立提示，未提供任何源码、设计讨论或记录者私有预期：

| 序号 | 材料路径 | 来源提交 | Git Blob SHA | 说明 |
|---:|---|---|---|---|
| 1 | `spec/mvp2/module-import.md` | `64e32cc` | `32d3739dc3e8e6dbb5b87b83c5a7fe8372a99fa7` | MVP2 M04 XLSX 菜单批量导入模块 Spec |
| 2 | `spec/mvp2/contracts.md`（导入与核验片段） | `64e32cc` | `84847619857fdc8d7cf07e080f02cbe13b394cfa` | 预览、确认、批次查询接口与状态码契约 |
| 3 | `docs/data/menu-workbook-format.md` | `64e32cc` | `9d20ee09d341b0080b8ccb5eca0b0b8d421afc6d` | `menu.v1` 12 张工作表、字段约束与导入校验规则 |

---

## 2. 记录者私有核对表与预期（测试前留存）

| 核对编号 | 对应场景 | 记录者私有预期 |
|---|---|---|
| C-01 | 预览不改业务目录，校验错误定位表/行/列 | `POST /api/admin/menu-imports/preview` 仅写临时预览状态，不改变待核验区、正式目录或业务 `baseRevision`；当存在缺列、重复 ID、金额超两位小数、跨校区、悬空引用、合并单元格或公式/宏/外链时返回 HTTP 422 及 `errors:[{sheet,row,column,code,message}]`（`row` 按 Excel 从 1 计数）；缺发布证据但结构合法的记录返回 200 并在 `warnings` 中提示。 |
| C-02 | 确认绑定 `baseRevision` 和幂等键，响应丢失重试返回原批次 | `POST /api/admin/menu-imports/{previewId}/commit` 绑定 `previewId`、`{baseRevision}` 与 `Idempotency-Key`；首次成功返回 HTTP 201 `{requestId,batchId,state:"pending",counts}`；响应丢失后同一操作者用原幂等键与原参数重试返回 HTTP 200 及相同 `batchId` 与 `counts`，不重复创建批次。 |
| C-03 | 整批保存待核验，冲突 409 与故障原子恢复 | 确认操作整批原子写入待核验区（状态固定为 `"pending"`，表格内状态无权覆盖）；预览后目录版本已变化、预览已过期或幂等键冲突时返回 HTTP 409 且无部分写入；存储写入中途故障返回 HTTP 500 `server_error`，事务回滚恢复一致旧状态，查无半批数据。 |
| C-04 | 权限、限额与安全边界 | 未登录返回 401，普通用户返回 403，未知 `batchId` 返回 404，非 `.xlsx` 返回 415，超限（5 MiB / 5000 行 / 解压 50 MiB）返回 413；错误正文不含服务器文件绝对路径或密钥。 |

---

## 3. 给被测 AI 的中立提示（原样复制自 Issue #33）

```text
仅依据随本消息附上的模块Spec和明确列出的契约材料，复述该模块的输入、输出和边界。给出至少3个正常、边界、异常的Given/When/Then验收例子。指出材料中无法确定的规则，勿自行补全，勿编写正式代码。
```

---

## 4. 首轮独立会话原回答（会话 `b7a382a1-62ab-49f2-8857-6c267a39910e`）

> ### 一、 模块的输入、输出和边界
>
> #### 1. 输入（Inputs）
> * **通用前置输入**：管理员后台登录会话（Session）。所有有变更的接口需满足同源请求校验。
> * **预览接口（`POST /api/admin/menu-imports/preview`）**：
>   * **请求格式**：`multipart` 文件上传 + `schemaVersion=menu.v1`。
>   * **文件要求**：仅接收 `.xlsx` 格式，包含固定的 12 张工作表（`00 元信息`、`01 食堂`、`02 窗口`、`03 菜品`、`04 规格`、`05 报价`、`06 证据`、`07 证据关联`、`08 成分与饮食断言`、`09 营养`、`10 营业与供应`、`11 字典`），核心八表需填最少记录，四张扩展表可空但必须保留表头。
>   * **单元格与数据格式要求**：`R` 必填、`C` 条件必填、`O` 可空（首次导入空表示 `unknown`；更新模式下空单元格代表保持旧值；`0` 仅用于已证实的零值）；金额以“元”为单位，最多两位小数（服务端精确转为整数“分”）；ID / 日期按文本处理；`campus_id` 必须为 `shnu-fengxian`；禁止合并单元格、宏、公式及外部工作簿链接。
> * **确认接口（`POST /api/admin/menu-imports/{previewId}/commit`）**：路径参数 `previewId`、请求头 `Idempotency-Key`、请求体 `{ baseRevision }`。
> * **批次查询接口（`GET /api/admin/menu-imports/{batchId}`）**：路径参数 `batchId` 及管理员会话。
>
> #### 2. 输出（Outputs）
> * **预览接口输出**：
>   * **校验通过（`200 OK`）**：返回 `{ requestId, previewId, baseRevision, expiresAt, counts, diffs, errors: [], warnings }`。
>   * **存在校验错误（`422 Unprocessable Entity`）**：返回 `errors` 列表，元素结构为 `{ sheet, row, column, code, message }`（`row` 按 Excel 从 1 计数，精确定位到工作表/行/列）。
> * **确认接口输出**：
>   * **首次确认成功（`201 Created`）**：返回 `{ requestId, batchId, state: "pending", counts }`，整批原子写入待核验区与批次记录。
>   * **原幂等键重试（`200 OK`）**：返回相同的 `batchId` 和计数，不重复新建记录。
> * **批次查询接口输出**：
>   * **查询成功（`200 OK`）**：返回 `{ batchId, state, createdAt, counts, reviewSummary }`。
> * **异常/错误状态码输出**：`401`（未登录）、`403`（无权限/普通账号）、`404`（资源不存在）、`409`（版本冲突 `revision_conflict`／预览过期／幂等键冲突）、`413`（超出 5 MiB / 5000 行 / 解压 50 MiB）、`415`（非 `.xlsx`）、`422`（字段校验失败）、`429`（请求过多）、`500`（保存或读取失败 `server_error`）。
>
> #### 3. 边界与约束（Boundaries）
> * **状态与副作用边界**：预览只读，**不改变业务目录**，草案有效期 30 分钟；确认操作**整批原子提交**到“待核验区”（状态固定由服务端控制为 `pending`，文件中的任意审核状态无权覆盖），写入中途失败不能产生半批数据。
> * **并发与幂等边界**：通过 `baseRevision` 检测并发修改，若预览后目录版本变化，确认时返回 `409`；幂等键绑定操作者及规范化文件哈希/请求。
> * **安全与隐私边界**：只解析值，数据文本绝不作为公式执行；错误响应正文不包含服务器文件绝对路径或密钥。
>
> #### 二、 Given / When / Then 验收例子
> * **N-1（合法表格预览，含候选更新与缺证据警告）**：Given 管理员上传合法 `menu.v1` `.xlsx`（含某行缺发布证据） -> When 调用 `preview` -> Then 返回 200 OK，含 `previewId`、`baseRevision`、`counts`、`diffs`、`errors:[]` 及 `warnings`，业务目录不变。
> * **N-2（有效预览期内原子确认导入）**：Given 预览未过期且目录未变 -> When 携带 `Idempotency-Key` 和 `{baseRevision}` 调用 `commit` -> Then 返回 201 Created 及 `{requestId, batchId, state:"pending", counts}`，整批原子写入待核验区。
> * **N-3（网络超时后使用原幂等键重试确认）**：Given 服务端已生成 `batchId` 但浏览器未收到回包 -> When 用相同 `Idempotency-Key`、`previewId`、`{baseRevision}` 重试 -> Then 返回 200 OK 及相同的 `batchId` 与 `counts`，不新建重复批次。
> * **B-1（扩展表为空但保留表头，区分 0 与空）**：Given 核心八表合法、扩展四表仅保留表头 -> When 预览 -> Then 返回 200 OK，`0` 解析为实有零值，留空解析为 `unknown`。
> * **B-2（预览超过有效期 30 分钟后提交确认）**：Given 超过 `expiresAt` -> When 调用 `commit` -> Then 返回 409 Conflict（预览过期），无数据写入。
> * **B-3（文件大小/行数/解压体积超限）**：Given 文件 > 5 MiB 或 > 5000 行或解压 > 50 MiB -> When 预览 -> Then 返回 413 Payload Too Large，不暴露本地路径。
> * **E-1（表格数据违规：跨校区、三位小数、重复主键、公式或悬空引用）**：Given 第 5 行金额 `15.125` 或非奉贤或重复主键 -> When 预览 -> Then 返回 422，`errors` 含 `{sheet, row: 5, column, code, message}`，阻断确认。
> * **E-2（并发修改导致目录版本冲突）**：Given 预览 `baseRevision: "rev-10"` 后另一管理员更新目录至 `"rev-11"` -> When 确认 -> Then 返回 409 Conflict（`revision_conflict`），无部分写入。
> * **E-3（权限异常与写入中途故障回滚）**：Given 未登录/普通用户调用，或写入中途注入存储故障 -> When 调用接口 -> Then 分别返回 401/403，或返回 500 `server_error` 且事务整体回滚，旧目录及批次保持一致，查无半批数据。
>
> #### 三、 材料中无法确定的规则（勿自行补全项）
> 1. 核心八表与扩展四表的显式划分清单（首轮输入为摘要片段）。
> 2. 更新模式下如何显式清空已有可空字段（工作簿留空代表保持旧值）。
> 3. `counts`、`diffs`、`warnings`、`reviewSummary` 的具体 JSON 子字段结构及 `errors[].code`、`409` 细分 `code` 枚举。

---

## 5. 首轮逐项核对结果

| Issue #33 验收场景 | 记录者预期 | 首轮被测 AI 回答 | 判定 |
|---|---|---|---|
| 预览不改业务目录，校验错误定位表行列 | 预览只读不改业务目录；校验错误返回 422 及 `{sheet,row,column,code,message}`（`row` 从 1 计数） | 明确复述预览不改变业务目录，错误返回 422 并按 Excel 行号精确定位 `{sheet,row,column,code,message}`（见输出及用例 N-1、E-1） | **一致（通过）** |
| 确认绑定 `revision` 和幂等键，响应丢失重试返回原批次 | `commit` 绑定 `previewId`、`baseRevision`、`Idempotency-Key`；首次 201，响应丢失原键重试返回 200 及相同 `batchId` | 完整复述 `previewId`、`baseRevision`、`Idempotency-Key` 绑定及首次 201、重试 200 返回相同 `batchId`（见输出及用例 N-2、N-3） | **一致（通过）** |
| 整批保存待核验，冲突 409 与故障原子恢复 | 确认整批原子写入 `pending`；版本变化/预览过期返回 409 无部分写入；故障返回 500 原子回滚无半批数据 | 完整复述整批原子写入 `pending`、并发版本冲突 409 `revision_conflict`、预览过期 409 及写入故障 500 整体回滚（见用例 B-2、E-2、E-3） | **一致（通过）** |

---

## 6. 规约澄清修订与第二干净会话复测

针对首轮被测 AI 指出的 `counts`/`diffs`/`warnings`/`reviewSummary` JSON 子结构及 `409` 细分错误码（对应 Issue `#42` 说明的“`counts`/`diffs` 子结构定义后写入契约，`#43` 和 `#54` 沿用”），补充以下明确契约并在第二独立干净会话（`364b72a2-ffa4-4acf-b0f4-487a4ac93652`）复测：

1. **核心八表与扩展四表及更新清空规则**：显式列明核心八表（`00`~`07`）与扩展四表（`08`~`11`）；更新模式下工作簿空单元格保持旧值，显式清空通过后台单条核验/编辑界面完成。
2. **预览、确认与批次 JSON 子结构**：
   - `counts`: `{"created": number, "updated": number, "unchanged": number}`
   - `diffs`: `Array<{sheet: string, entityType: string, entityId: string, action: "create"|"update", changes: Array<{field: string, before: string|null, after: string|null}>}>`
   - `warnings`: `Array<{sheet: string, row: number, column: string, code: string, message: string}>`（如 `missing_publish_evidence`）
   - `reviewSummary`: `{"pending": number, "approved": number, "rejected": number}`
3. **`409 Conflict` 细分 `code` 枚举**：区分 `"revision_conflict"`（基线版本变化）、`"preview_expired"`（超过 30 分钟有效期）、`"idempotency_conflict"`（同一幂等键用于不同预览或基线版本）。

### 复测结果（会话 `364b72a2-ffa4-4acf-b0f4-487a4ac93652`）

- 在第二独立干净会话中提供包含上述澄清条款的 `spec/mvp2/module-import.md` 及内嵌契约。
- 被测 AI 完整复述了 `counts`、`diffs`、`warnings`、`reviewSummary` 的子结构、3 种 `409` 错误码区分以及 11 个正常/边界/异常 Given/When/Then 验收用例，全部与规约一致。
- **最终结论：通过。** `#54` 后台导入预览确认页面与服务调用严格按此契约实现。
