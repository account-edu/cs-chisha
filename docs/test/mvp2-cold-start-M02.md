# MVP2 M02 规约冷启动校验记录（#31）

> 2026-12-21 范围变更（[#100](https://github.com/account-edu/cs-chisha/issues/100)）：M06 AI 排序已移出 MVP2 本轮。下文中的 `allowAI`、`aiMode` 等字段是当时材料的记录，本文件仅作历史冷启动证据，不作为本轮验收要求。

**确认版复核（2026-11-22）**。下文是历史材料的冷启动记录。已核实其 06 号文件哈希对应 #67 的简版表结构，03 号契约仍取 `64e32cc`。以同版本的[现行契约](../../spec/mvp2/contracts.md)和[单表九栏](../data/menu-workbook-format.md)替换混用材料后，回查规则：只用堂食价，预算相等可入选；无忌口证据则明确返回 `evidence_insufficient`；表格不采集口味，规则同分时按堂食价和规格 ID 固定取前三。已跑 `tests/mvp2-selection-boundaries.test.js` 复验行为。这个补充使用规约核对及自动测试，正文两次 AI 会话仍属于历史记录。

日期：2026-11-22
任务：[#31 规约冷启动 M02](https://github.com/account-edu/cs-chisha/issues/31)
结论：**通过理解、规约需修订**（回答与预期一致 3/3；同时暴露 1 处关键缺项「口味命中数无来源」和 6 处定义缺口，见第 6 节）

## 1. 材料、工具与版本

| 项 | 内容 |
|---|---|
| 输入材料 | 见第 2 节，共 6 份，均为 2026-11-19 草案 |
| 材料来源 | `zhutao-coding/cs-chisha` 分支 `docs/mvp2-planning` 提交 `64e32cc`；MVP1 原 Spec 取 `account-edu/cs-chisha` `master` 的 `spec/module-02-recommend.md` |
| 被测 AI | DeepSeek Harness 子代理（deepseek-flash），两个独立无历史会话 |
| 会话标识 | 首次 `282a65a7-1c11-41ff-8907-8c1cedbca243`；复测 `2f5390ef-32a0-4c6e-b1e6-1eda594fa4d5` |
| 执行环境 | Windows 11、Node.js 24.21.0（仅用于汇总，不运行项目代码） |
| 未使用材料 | 未提供 `context.md`、代码、测试、历史对话；被测会话被限制为只能读取上述 6 份文件 |

### 材料清单与哈希

| 文件 | 内容 | 字节 | SHA-256 前 16 位 |
|---|---|---|---|
| `01-scope.md` | MVP2 范围 | 3586 | `8f7b9f63ca551a5a` |
| `02-module-02-selection.md` | M02 规约 | 1498 | `b87ffb61acb14974` |
| `03-contracts.md` | 接口与状态契约 | 3654 | `f826d3a2d2ee17a9` |
| `04-catalog-selection-result.md` | M01–M03 接线与字段增量 | 2702 | `0b8ea32a9d3a499a` |
| `05-mvp1-module-02-recommend.md` | MVP1 M02 原 Spec | 7534 | `fb95bf1f43766c29` |
| `06-menu-workbook-format.md` | menu.v1 录入表格式 | 3632 | `f27b5841173362e1` |

## 2. 中立提示（原样）

```text
仅依据随本消息附上的模块Spec和明确列出的契约材料，复述该模块的输入、输出和边界。
给出至少3个正常、边界、异常的Given/When/Then验收例子。
指出材料中无法确定的规则，勿自行补全，勿编写正式代码。
```

附加的三问（来自 Issue 场景表，不提供预期）：

1. 堂食 1600 分、外卖 1400 分，预算 1500 分时结果是什么？
2. 堂食价恰好等于预算能否入选？硬性忌口缺证据会怎样？
3. 4 个合格规格的排序与取前几规则是什么？「口味命中数」来自哪份材料的哪个字段？

## 3. 私有预期（执行前写下，未提供给被测 AI）

| 场景 | 预期 |
|---|---|
| Q1 | `200 / empty / over_budget`，候选为空，不得用外卖价替换堂食价 |
| Q2 | 1500 = 1500 可入选；硬忌口缺配料/交叉接触证据时排除相关候选，筛空则 `evidence_insufficient` |
| Q3 | 口味命中数降序 → 堂食价升序 → 规格 ID 升序，取前三；**材料里找不到「口味命中数」的字段来源** |

## 4. 首次执行：发现材料打包缺陷

第一轮被测会话报告：`05-mvp1-module-02-recommend.md` 落盘为「十进制字节转储，每行一个字节值」，按 UTF-8 解码后才能读到正文。

核查属实：该文件由 GitHub contents API 的原始字节直接写入，未做 base64 解码。**这是本次材料准备的缺陷，不是规约问题**。已用正确解码重写该文件（7534 字节、72 行、SHA-256 `fb95bf1f…`），并保留首次执行结论用于比对——除该文件格式外，两轮结论一致。

首次执行的全部判断仍被采纳，因为它是在解码后的正文上做出的。

## 5. 复测（第二个干净会话）

### 5.1 回答要点

- 输入：`POST /api/mvp2/recommendations`；`campusId/canteenId/stallId/mealType/budgetMaxFen/tasteConstraints/dietaryConstraints`，`allowAI` 默认 false；预算整数分 100—20000；客户端不得提供价格或来源。
- 输出：`requestId/catalogRevision/aiMode/fallbackReason/result{status,reasonCode,candidates[]}`；候选含 `dishId=specId`、`parentDishId`、`price{priceId,amountFen,channel,source,sourceType,checkedAt,evidenceIds}`、`supply.status`；最多 3 条；空结果 `candidates=[]` 且 `reasonCode` 取五个值之一。
- 边界：只比较有效堂食常规价；价格等于预算可入选；停售/关闭/售罄排除、供应未知可入选；硬忌口无证据即排除；400 `invalid_condition` + `details`；500 `server_error`；同版本同输入顺序稳定。
- 自陈无法确定：空原因优先级「只被引用未并入」；`02 §5` 实质为空；预算越界返回码、元→分规则、`status/supply.status/channel/sourceType` 枚举、`catalogRevision` 如何固定、`mealType` 语义均未定义。

### 5.2 三问比对

| 场景 | 预期 | 回答 | 结论 |
|---|---|---|---|
| Q1 双渠道 1600/1400 vs 预算 1500 | `empty/over_budget`，不替换 | `200 / empty / over_budget`，外卖价不参与比较 | 一致 |
| Q2 预算相等 + 忌口缺证据 | 可入选；缺证据排除，筛空 `evidence_insufficient` | 可入选；缺证据排除；筛空 `evidence_insufficient`；补充「全部因明确含排除项淘汰 → no_match」「忌口本身 unparsed → 直接 evidence_insufficient」 | 一致（更完整） |
| Q3 排序与口味命中数 | 口味 → 价格 → ID，取前三；来源缺失需标注 | 三键与取前三正确；明确指出「口味命中数字段在 6 份材料中不存在」，因此具体取哪三条「无法确定」 | 一致（并指出缺项） |

### 5.3 两轮一致性

两轮独立会话在 Q1、Q2、Q3 与「口味命中数无来源」上的结论完全相同，可认为该结论不依赖单次采样。

## 6. 偏差与缺项（合并两轮，去重）

| 编号 | 问题 | 依据 | 影响 |
|---|---|---|---|
| D-1 | **「口味命中数」没有字段来源**：只出现排序语义，`tasteConstraints` 结构未定义，目录条目与录入表都无口味列 | 04 §2.4；05 FR-06；03；06 栏目表 | 排序第一键不可执行，Q3 的具体结果无法判定 |
| D-2 | **忌口证据与录入表冲突**：M02 要求配料/交叉接触证据，menu.v1 明确不采集配料、不设证据关联表 | 05 FR-04/AC-04；06「不再采集的字段」 | 有硬忌口时几乎必然 `evidence_insufficient`，AC-04 的「有证据候选」在前置数据上不可达 |
| D-3 | 空原因优先级只在 MVP1 定义，MVP2 三处均写「沿用」，未并入 | 03；04 §2.4；02 §5；05 §4 | 需要读者跨文件拼合，冷启动易漏 |
| D-4 | 预算越界（<100、>20000、非整数分）的返回码未写 | 04 §2.2；05 AC-07 | 400 的行为靠推断 |
| D-5 | 金额单位链缺口：录入为「元、两位小数」，接口为整数分，转换与「0 元」是否可入选未定义 | 06；03 样例；04 §2.3 | 边界值判定不确定 |
| D-6 | 枚举未定义：`status`（仅 `matched`）、`supply.status`（仅 `unknown`，与录入表中文四值的中英映射缺失）、`channel`（仅 `dine_in`）、`sourceType` 旧枚举 | 03；04 §2.3；05 AC-12；06 | 客户端无法完整实现 |
| D-7 | `catalogRevision` 的固定方式未定义：要求「同一版本」，但请求里没有该字段 | 04 §2.2；03 | 并发与稳定性无法验证 |
| D-8 | `mealType` 语义：是否必填、枚举值、录入表允许多餐次而请求是单值 | 03；04 §2.1；06 | 餐次匹配行为不确定 |

## 7. 修订建议（本轮未改规约，理由在下一节）

建议以补丁形式并入 M02 规约（不改已有 AC 编号）：

1. **排序**：明确「口味命中数」计算口径，例如「按 `tasteConstraints` 与规格已知口味标签的交集计数；未标注口味的规格计 0 分」；若本轮数据不采集口味，改为「按堂食价、`specId` 排序，口味命中数留作后续版本」。
2. **忌口**：补一句「menu.v1 不采集配料与交叉接触；任何硬性忌口在缺少证据时一律 `evidence_insufficient`，并在 M03 提示补证渠道」。
3. **空原因优先级**：把 MVP1 的五级顺序复制进 MVP2 规约正文，或引到具体小节号。
4. **枚举**：给出 `status`、`supply.status`、`channel`、`sourceType` 的完整取值表（含中英映射）。
5. **预算与单位**：写明越界返回 `400 invalid_condition`、`details[0].field=budgetMaxFen`；元→分按两位小数精确换算，0 元仅在「明确免费」时入选。
6. **版本**：写明服务端在请求开始时固定 `catalogRevision`，响应回显该值，中途变化按 `catalog_changed` 处理。

## 8. 修订动作与复测结论

- 未直接修改规约：`spec/mvp2/*.md` 目前只在个人 Fork 的 `docs/mvp2-planning` 草案分支，未经 #29 批准；本记录把修订建议列为待批准后的合并项，避免产生第二份规约。
- 已执行的「修订—复测」只针对材料缺陷（D-0：05 文件字节转储），修正后用新会话重测，两轮结论一致。
- **结论：理解层面通过（三问全对），规约层面需修订**（D-1、D-2 为阻断级，其余为补全级）。

## 9. 证据与限制

- 两轮会话的原始提问与回答保留在第 5 节摘要与 PR 描述中；被测会话被限制只能读 6 份材料，未接触代码与历史对话。
- 记录未保存任何私人饮食数据；三问均为合成数值。
- 冷启动只校验「理解」，不代表实现正确；实现验证见 #41/#44/#48/#51/#60，其中 #51 的测试也独立复现了 D-1（规则排序不含口味命中数）。

## 附录 A：被测回答原文（复测会话 `2f5390ef`）

> 已只读取指定的 6 份文件（`01-scope.md`…`06-menu-workbook-format.md`，下文括号内用编号 01–06 引用）。
>
> ### 1. M02 输入 / 输出 / 边界
>
> **输入**：`POST /api/mvp2/recommendations`，字段为 campusId、canteenId、stallId、mealType、budgetMaxFen、tasteConstraints、dietaryConstraints，新增 allowAI 默认 false（03「目录与选餐」）。预算为整数分，范围 100—20000（04 §2.2）；客户端不得提供候选价格或来源（04 §2.2、03「目录与选餐」）。只读同一 catalogRevision 的规格与证据（02 §1、04 §2.2/§2.4）。
>
> **输出**：requestId、catalogRevision、aiMode、fallbackReason、result{status, reasonCode, candidates}；候选含 dishId=specId、parentDishId、name、spec、canteenName、stallName、isDemo、price{priceId, amountFen, channel, source, sourceType, checkedAt, evidenceIds}、supply.status（03 成功样例、03「目录与选餐」）。最多 3 条（04 §2.4、05 FR-06）。空结果 candidates=[]，reasonCode ∈ catalog_empty / no_match / over_budget / evidence_insufficient / no_supply（03「目录与选餐」）。
>
> **边界与失败**：只比较有效堂食常规价，外卖价不得替代（04 §2.3、05 FR-03/AC-12、01 S2-03）；价格等于预算可入选（05 FR-03）；只用奉贤、已核验、餐次与位置匹配、证据有效且有可比价格的规格，排除停售/关闭/售罄，供应未知可返回并标 unknown（05 FR-02/FR-05）；硬性忌口无证据即排除，无法解析的忌口阻止正式选餐（05 FR-04、AC-05）；400 invalid_condition+details，500 server_error，失败保留输入、requestId 关联、忌口不入日志（03「目录与选餐」、02 §6、04 §6）；同版本同输入顺序稳定，requestId 可不同（04 AC-4、02 AC-4）。空原因优先级仅"沿用 MVP1 M02"（03、04 §2.4、02 §5），M02 本文件未自行定义。
>
> ### 2. 验收示例（Given / When / Then）
>
> **正常**：Given 同一 catalogRevision 中规格 A 堂食 1200 分、证据有效、餐次匹配、供应未知；When 提交奉贤、午餐、budgetMaxFen=1500；Then HTTP 200、matched，candidates 含 A，快照价格为 1200 分且渠道/来源/核验时间成套，supply.status=unknown（05 AC-01、03 样例）。
>
> **边界**：Given A 堂食 1500 分、B 堂食 1501 分，其余为已核验基线；When budgetMaxFen=1500；Then 200 matched，只返回 A（05 AC-02、AC-03、FR-03）。
>
> **异常**：Given 请求含非奉贤校区、无效预算或未知餐次；When 提交；Then HTTP 400、code=invalid_condition、details 指出字段，无候选，不以默认条件代替（05 AC-07、03「目录与选餐」）。
>
> ### 3. 三个问题
>
> **Q1**：结果 `HTTP 200 / empty / over_budget`，candidates=[]。因为只比较有效堂食价，1600>1500，外卖 1400 不参与比较且不得替换（02 §4 AC-2、04 AC-2、05 AC-12、05 FR-03、01 S2-03）。
>
> **Q2**：堂食价=预算可入选（05 FR-03「价格等于预算可入选」；02 AC-1 预算 1500 / 堂食 1500 → 可入选并附堂食快照）。若有硬性忌口但缺配料或交叉接触证据：该候选被排除；若因此把非空候选筛空，则 `empty/evidence_insufficient`（02 AC-3、04 AC-3、05 AC-04、05 §4 原因优先级）。注意区分：全部因"已知含排除项"淘汰时用 no_match；忌口本身无法解析时，即使有候选也直接 evidence_insufficient（05 AC-05、§4）。
>
> **Q3**：排序三键为已知口味命中数降序 → 所选堂食价升序 → 规格 ID 代码点升序；同一 spec_id 去重；取前 3（04 §2.4、05 FR-06，dishId=specId 见 03）。但"口味命中数"的具体来源：六份材料中只有请求字段 `tasteConstraints` 出现过（03「目录与选餐」），04 §2.4 与 05 FR-06 只给排序语义，未定义该数值的字段名、口味标签域、是否"已知"的判定和匹配算法；06 录入表也无口味列。⇒ **无法确定**，因此"4 个合格规格取哪三条"的具体结果也无法据材料确定（02 AC-4、04 AC-4 均未给出期望的具体三条）。
>
> ### 4. 无法确定 / 矛盾 / 缺定义
>
> 1. **"口味命中数"无字段来源**（见 Q3），使排序第一键不可执行。
> 2. **空原因优先级只被引用未被并入**：03、04 §2.4、02 §5 均写"沿用 MVP1 M02"，定义只存在于 05 §4；MVP2 是否原样继承未确认。
> 3. **02 §5 实质为空**："执行本模块职责"为同义反复，未给出比 05 更严的边界。
> 4. **预算范围出处单一**：100—20000 仅见 04 §2.2；超范围返回码未定义（是否 400 invalid_condition 未写明）。
> 5. **金额单位链缺口**：接口为整数分，录入表为"元、最多两位小数、后端转整数分"（06 主表）；元→分的舍入/截断规则、以及"免费填 0"的 0 分是否可入选均未定义。
> 6. **忌口证据与录入表冲突**：06「不再采集的字段」明确删除配料与证据关联表，只能保留"无法核实就提示信息不足"；而 05 FR-04、02 AC-3 要求配料与交叉接触证据 —— 二者共存时忌口几乎必然落到 evidence_insufficient，材料未显式承认该后果。
> 7. **状态术语不一致**："关闭"在 05 FR-05 指规格可售状态，在 06 指食堂/窗口营业状态；06 供应枚举（有供应/售罄/停售/未知）与接口 supply.status（样例仅 unknown）的取值映射未定义。
> 8. **餐次未定义**：mealType 是否必填、枚举值、多餐次（06 允许顿号分隔）与单餐次请求的匹配语义未写明。
> 9. **版本一致性无法校验**：04 §2.2 要求"读取同一 catalogRevision"，但 03 的请求字段清单不含 revision，同版本如何保证未定义。
> 10. **演示记录**：04 AC-5 的"含演示记录整次失败"是 M03 约束，M02 是否必须排除 isDemo 记录未直接规定（仅 05 AC-06/AC-10 间接涉及）。

## 附录 B：首次会话（`282a65a7`）的关键差异

除报告 05 文件为字节转储外，首次会话额外给出以下判断，复测未覆盖但值得记录：

- 原因判定顺序细化为：请求校验(400) → 目录读取失败(500) → `catalog_empty` → 未解析忌口 → 位置/餐次/有效价格(`no_match`) → 预算(`over_budget`) → 忌口 → 供应(`no_supply`)。
- 指出 `01-scope.md` 用「元」而 `04/05` 用「分」，未声明唯一权威单位（对应 D-5）。
- 指出 `06` 标题写「已确认」，而 `01` 与 M04 行写「等待格式批准」，批准状态自相矛盾（对应材料状态类问题，需 #29 结论）。
- 指出「一个规格同时有堂食与外卖两条价格记录」缺少数据结构（目录条目只有一个 `price` 对象）。
