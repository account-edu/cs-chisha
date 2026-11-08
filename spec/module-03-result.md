# M03 选餐结果与空状态展示模块 Spec

| 项 | 内容 |
|---|---|
| 模块编号 | M03 |
| 模块名称 | 选餐结果与空状态展示 |
| 版本 | v0.1（评审稿） |
| 日期 | 2026-11-05 |
| 关联 Issue | [#12](https://github.com/account-edu/cs-chisha/issues/12) |
| 范围依据 | [spec/mvp1-scope.md](mvp1-scope.md)（[#9](https://github.com/account-edu/cs-chisha/issues/9) 已关闭）：M03 进入 MVP1，端到端职责为"展示候选、空结果或失败，标明来源和待核实信息，提供修改条件或重试入口" |
| 依赖 | [#10](https://github.com/account-edu/cs-chisha/issues/10) 的 M01 目录与条件契约；[#11](https://github.com/account-edu/cs-chisha/issues/11) 的 M02 结果契约（尚未交付，本文件[附录 A](#附录-am02-输出契约m03-读取的部分) 即对其提出的字段要求） |
| 交付物 | `spec/module-03-result.md` |
| 状态 | 待组内评审。M02 字段以[附录 A](#附录-am02-输出契约m03-读取的部分)为对齐目标 |

阅读提示：本文件可独立阅读。M02 的筛选算法不在本文重复，这里只约定**本模块读取哪些字段、怎么展示、缺字段时怎么降级**。

---

## 1. 摘要

M03 把 M02 返回的候选快照渲染成食客能据此做决定的一屏结果：每道菜的菜名、规格、窗口位置、价格、价格渠道、来源与核验时间，以及"为什么没有结果"的明确原因和下一步操作。

**职责边界一句话：M03 只读、只展示、不重算。**

三条不变量，后续所有条款都由它们推出：

| 编号 | 不变量 | 违反示例 |
|---|---|---|
| I-1 | 展示的每个值都能追溯到 M02 返回的快照；M03 不新增字段、不推断、不换算价格 | 拿菜名猜价格；把 1500 分"四舍五入"成 16 元 |
| I-2 | 未知一律显示"待核实"，不显示 0、不显示"无"、不填默认值 | 价格缺失显示 `¥0.00`；供应未知显示"有货" |
| I-3 | "有结果""无结果""没取到结果"是三种不同状态，文案、样式、后续操作都不同，不能互相冒充 | 接口 500 时显示"没有符合条件的菜品" |

端到端位置：

```
M01 条件输入  →  M02 筛选与判定  →  M03 结果 / 空状态 / 失败渲染  →  食客决定去哪吃
                                      ↑ 本模块
```

本次交付只含文档，不含业务代码（见「本周工作边界」）。

范围结论（`spec/mvp1-scope.md` 的演示验收条件）与本模块 AC 的对应：

| SCOPE | 场景 | 本模块承接的 AC |
|---|---|---|
| SCOPE-01 | 一条已核验的 15 元午餐规格符合条件 | AC-01、AC-07 |
| SCOPE-02 | 候选均超预算，或均缺少硬性忌口证据 | AC-03、AC-09 |
| SCOPE-03 | 正式目录没有已核验菜品，演示目录存在样例 | AC-19、AC-20 |
| SCOPE-04 | 目录或筛选服务读取失败 | AC-12、AC-13 |

---

## 2. 用户故事

### US-01 林小满 · 预算 15 元的午餐

> 作为预算 15 元的大二食客，我想要一次看到预算内几道具体菜品和它们的窗口与价格，以便在 30 秒内决定去哪吃。

- **身份与场景**：大二学生，11:50 在三教，想 15 元内吃午饭，只关心"现在能去哪儿、吃什么、多少钱"。
- **希望获得的结果**：一屏看到 1 至 3 个具体菜品，带食堂、楼层、档口和价格，价格是她实际要付的堂食价。
- **价值**：不用在几个窗口之间来回走，30 秒内做决定；看到的价格就是窗口标价，不用二次询价。
- **关联 AC**：M03-AC-01、M03-AC-02、M03-AC-08

### US-02 陈宇航 · 花生过敏

> 作为对花生过敏的食客，我想要在没有足够配料证据时看到"为什么没有结果、缺的是哪类证据"，以便判断该改条件还是去窗口核实。

- **身份与场景**：对花生过敏，提交"忌口花生"。窗口多数菜品没有配料与交叉接触证据。
- **希望获得的结果**：明确告诉他"为什么没有结果、缺的是哪类证据、他可以改什么"；不能给一个说不清的空白页，更不能给"看起来安全"的菜。
- **价值**：不会因为界面沉默而误以为"食堂没菜"或"这些菜安全"，也不会被系统悄悄放宽忌口。
- **关联 AC**：M03-AC-03、M03-AC-06、M03-AC-09

### US-03 值班同学 · 食堂门口信号弱

> 作为在食堂门口网络不稳的食客，我想要明确知道"没取到结果"并能一键重试，以便不把系统故障误判成"今天没菜"。
- **身份与场景**：在窗口前网络抖动，或服务端偶发 500；同学连续点"换一个"。
- **希望获得的结果**：明确区分"没取到结果"和"确实没匹配"，一键重试且条件不丢，重复点按不会把页面弄乱或重复提交。
- **价值**：能把"系统出问题"和"今天真没菜"分开判断，不会误以为已经看到全部结果。
- **关联 AC**：M03-AC-11、M03-AC-12、M03-AC-13

三个故事各对应 1 至 3 条 AC，符合课程模板的粒度要求：需要 5 条以上 AC 的应拆分，只是某个价值点的一个步骤的并入功能需求（如限流提示 AC-15 归入 FR-08 的支撑项，不单独占用故事）。

---

## 3. 验收标准 AC

全部采用 Given / When / Then。类型分正常、边界、异常三类，覆盖见[附录 D](#附录-d-追踪矩阵)。

### 正常路径

**M03-AC-01（正常 · 单候选完整展示）**

- Given M02 返回 `result.status=matched`，`candidates` 恰好 1 条，含菜名、规格、窗口、金额、价格渠道、来源类型与核验时间
- When 结果区渲染完成
- Then 该卡片同时显示：菜名、规格、食堂 / 楼层 / 档口、金额（形如 `¥15.00`）、价格渠道（堂食 / 外卖）、来源类型与核验日期；页面不出现"无匹配""没有找到"任何字样

**M03-AC-02（正常 · 多候选顺序与计数）**

- Given M02 返回 3 条候选，且已按自身规则排序
- When 结果区渲染完成
- Then 卡片顺序与 `candidates` 数组顺序完全一致，M03 不重排；显示"共 3 个候选"；每张卡片字段展示规则与 AC-01 相同

**M03-AC-03（正常 · 空结果与原因）**

- Given M02 返回 HTTP 200、`result.status=empty`、`reasonCode=no_match`，并给出 `constraints` 摘要
- When 空状态渲染完成
- Then 显示"没有符合条件的菜品"，列出本次生效的条件（预算上限、餐次、忌口数），提供"修改条件"入口且回填原输入；不显示任何菜品占位卡、不显示金额、不显示重试按钮

### 边界

**M03-AC-04（边界 · 加载态不闪烁）**

- Given 请求已发出、尚未返回
- When 等待时间 ≤ 200ms
- Then 不显示骨架屏或"加载中"（避免闪烁）；当等待超过 200ms 时显示骨架屏，且"换一个"按钮进入禁用态

**M03-AC-05（边界 · 价格缺失）**

- Given 某候选 `price.amountFen=null`
- When 该卡片渲染
- Then 价格位显示"价格待核实"，不显示 `¥0.00`、不显示该卡的"最便宜"标记，卡片仍可查看窗口信息，但"去看看"按钮降级为"到窗口确认价格"

**M03-AC-06（边界 · 来源缺失）**

- Given 某候选的 `price.sourceType` 或 `price.checkedAt` 缺失（`null`/未提供）
- When 该卡片渲染
- Then 来源行显示"来源未标注"，卡片底部标注"该条不满足真实推荐证据要求"；当 `price.sourceType`、`price.checkedAt`、`price.amountFen` 三者同时缺失时，仍只渲染一张卡片并分别显示"来源未标注""价格待核实"，不隐藏卡片、不显示空白区；若 M02 已标 `evidence.eligible=false`，则该条只出现在"待确认"分区，不进主结果区

**M03-AC-07（边界 · 供应未知）**

- Given 候选 `supply.status=unknown`
- When 该卡片渲染
- Then 显示"供应未核实"，不得出现"有货""今日供应已确认"；卡片可保留，但页面顶部提示"供应状态需向窗口确认"（与 C0 `availability: unverified` 一致）

**M03-AC-08（边界 · 价格渠道不混同）**

- Given 同一菜品同时存在堂食价与外卖价（或仅外卖价）
- When 卡片渲染
- Then 只显示一个渠道的价格并明确标注渠道；默认显示堂食价；显示外卖价时不含配送费、包装费、活动优惠，且不与堂食价并列成"起价"

**M03-AC-09（边界 · 证据不足）**

- Given M02 返回 `result.status=empty`、`reasonCode=evidence_insufficient`，`constraints.avoid` 非空
- When 空状态渲染完成
- Then 文案说明"配料或饮食限制证据不足，系统不会自动放宽"，给出"清空忌口重试"和"向窗口核实"两个明确操作；不得出现"暂无推荐"这类不解释原因的通用文案

**M03-AC-10（边界 · 单候选下换一个）**

- Given 结果只有 1 条候选，用户点击"换一个"
- When 请求完成且仍只有 1 条
- Then 显示"当前只有 1 个符合条件的菜品"并保留原卡片；不报错、不新增候选、不随机编造菜品（与 BR-10 一致）

**M03-AC-11（边界 · 重复点击幂等）**

- Given 用户在 1 秒内连续点击"换一个"3 次
- When 第 1 个请求尚未返回
- Then 只发出 1 个在途请求（相同 `conditionHash` 合并），按钮显示"加载中"并禁用；返回后只渲染最后一次请求对应的结果，列表不重复、不追加

**M03-AC-16（边界 · 结果时效与重新确认）**

- Given 结果已展示，且 `snapshotAt` 距今超过 5 分钟，或用户点击"去看看"触发重新校验
- When 重新校验返回变更
- Then 明确提示变化（如"价格已更新：¥15.00 → ¥16.00""该规格已售罄"），变价后金额与 `priceSnapshots` 同步更新；校验失败则保留旧结果并标注"结果生成于 HH:mm，可能已变化"

**M03-AC-19（边界 · 演示数据标注与隔离）**

- Given 响应中某候选 `isDemo=true`（其余为 `false`），或整批候选均为演示数据
- When 结果区渲染
- Then 每张演示卡片带"虚构演示"角标，页面标题区也显示"虚构演示"提示；演示候选与正式候选分两个区块展示、不混排；当正式候选为空而只有演示数据时，页面先显示 AC-20 的"暂无已核验菜品"再单列演示区块，且不得把演示菜品当作匹配结果计入"共 N 个候选"

**M03-AC-20（边界 · 目录空状态的分层边界）**

- Given 正式目录没有已核验菜品；M01 目录页展示"暂无已核验菜品"，M02 向 M03 转交 `reasonCode=catalog_empty`
- When 结果区渲染
- Then M03 显示与 M01 完全一致的"暂无已核验菜品"文案和"先去浏览目录"入口，不重复渲染目录列表本身；不使用演示数据补齐；空状态中不出现任何菜品卡片或金额

### 异常

**M03-AC-12（异常 · 服务失败）**

- Given M02 返回 HTTP 500（或响应体无法解析）
- When 结果区渲染
- Then 显示"结果获取失败"与`重试`按钮，附可复制的 `requestId`；不显示"没有符合条件的菜品"；重试成功后正常展示且条件不丢

**M03-AC-13（异常 · 网络超时）**

- Given 请求超过 8 秒未返回或网络中断
- When 超时被触发
- Then 显示"请求超时，请检查网络后重试"，提供重试；不自动放宽预算或忌口；若页面存在上一次结果，则保留并显式标注为"上次结果（HH:mm），非最新"

**M03-AC-14（异常 · 参数错误）**

- Given M02 返回 HTTP 400，`details` 为 `[{ "field": "budgetMaxFen", "reason": "out_of_range" }]`（或旧格式 `fields`，由适配层转换为 `details`）
- When 结果区渲染
- Then 显示字段级错误文案，并将焦点/CSS 高亮定位到对应输入控件；`details` 中 `field` 无法映射到控件时退化为顶部提示并定位到条件区；不整页白屏、不丢弃其他已填条件

**M03-AC-15（异常 · 限流）**

- Given M02 返回 HTTP 429，响应含 `retryAfterSeconds=30`
- When 结果区渲染
- Then 显示"请求过于频繁，30 秒后可重试"，按钮倒计时禁用；倒计时结束前禁止自动重试与人工重试

**M03-AC-17（异常 · 未登录或无权限）**

- Given M02 返回 HTTP 401 或 403
- When 结果区渲染
- Then 401 显示"登录后可继续"与登录入口，403 显示"当前账号无此权限"；两种情况下都不展示任何候选内容，也不暴露对象是否存在

**M03-AC-18（异常 · 响应自相矛盾）**

- Given M02 返回 HTTP 200、`status=empty`，但 `candidates` 含 2 条候选
- When 结果区渲染
- Then 按 `success` 渲染这 2 条候选，页面不出现"没有符合条件的菜品"与"暂无已核验菜品"；"换一个""修改条件"按 AC-01/AC-02 可用；同时上报 `contract_mismatch` 指标且不向用户提示。反向情况（`status=matched` 且 `candidates` 为空）按 `empty` + `no_match` 兜底，显示空状态文案与"修改条件"入口

---

## 4. 功能需求

### M03-FR-01 数据来源与字段读取

M03 只消费 M02 返回的结果快照，字段清单见[附录 A](#附录-am02-输出契约m03-读取的部分)。

- 必需字段缺失时**不得**阻塞整页：按 FR-04 至 FR-07 逐项降级。
- M03 **不**自行调用目录接口补齐菜名、价格或窗口：那样会与筛选时的价格快照不一致（违反 I-1）。
- 若 M02 只能返回 `dishIds`（C0 现状），视为契约未满足，需 M02 增补快照字段后才能交付本模块；过渡期允许 M03 用同一次响应里的 `priceSnapshots` 与已有的本地目录缓存只读映射，且在卡片上标注"价格快照"。

### M03-FR-02 状态机与转换条件

| 状态 | 含义 | 进入条件 |
|---|---|---|
| `idle` | 尚未提交条件 | 首次进入页面、或用户清空条件 |
| `loading` | 请求在途 | 用户提交条件 / 点击"换一个" / 点击重试 |
| `success` | 有匹配结果 | HTTP 200 且 `candidates.length ≥ 1` |
| `empty` | 无匹配，但请求成功 | HTTP 200 且 `status=empty` **且** `candidates` 为空数组 |
| `error` | 没取到结果 | 网络失败、超时、5xx、4xx 业务错误、响应解析失败 |
| `stale` | 保留旧结果的过期展示 | 重新确认失败，且本地已有上一次 `success` 结果 |

**响应自相矛盾时的唯一判定**（优先级从上到下，命中即停，不得两条规则同时生效）：

| 优先级 | 条件 | 判定 | 附加处理 |
|---|---|---|---|
| 1 | 非 200、超时、网络失败、解析失败 | `error` | 按 FR-08 映射 code |
| 2 | `candidates.length ≥ 1` | `success` | 忽略 `status` 的取值；上报 `contract_mismatch` 指标，不向用户提示 |
| 3 | `candidates` 为空且 `status=empty` | `empty` | 使用 `reasonCode`；缺失时 `no_match` 兜底 |
| 4 | `candidates` 为空且 `status=matched` | `empty` | 按 `no_match` 兜底并上报 `contract_mismatch` |

即：**`status` 与 `candidates` 冲突时一律以 `candidates` 为准**；`empty` 必须"`status=empty` 且候选为空"两个条件同时成立。`contract_mismatch` 只进日志与指标，不改变用户可见结果（AC-18）。

转换规则：

| 当前 | 事件 | 下一 | 附加条件 |
|---|---|---|---|
| `idle` | 提交条件 | `loading` | 条件通过 M01 校验 |
| `loading` | 200 且有候选 | `success` | 同时记录 `snapshotAt`、`requestId` |
| `loading` | 200 且无候选 | `empty` | 必须带 `reasonCode`，缺失时按 `no_match` 兜底 |
| `loading` | 超时 / 网络失败 / 5xx / 4xx | `error` | 4xx 需带 `code` 与 `details` |
| `success` | 换一个 / 修改条件 | `loading` | 相同条件时合并请求（AC-11） |
| `success` | 重新确认失败 | `stale` | 保留旧卡片并加水印文案（AC-16） |
| `stale` | 重试成功 | `success` | 清除过期标注 |
| `empty` / `error` | 修改条件 | `loading` | 回填原输入（AC-03） |
| 任意 | 离开页面 | `idle` | 取消在途请求 |

`loading` 超过 200ms 才显示骨架屏；超过 8 秒按 `error`（timeout）处理。

### M03-FR-03 结果卡片展示内容

每张卡片必须给出下列信息，顺序固定，不因数据缺失而改动顺序：

| 位置 | 字段 | 展示规则 | 缺失时 |
|---|---|---|---|
| 主标题 | `name` | 原文展示，不截断菜名关键词 | 不可缺失；缺失则丢弃该卡并记日志 |
| 副标题 | `spec`（规格/份量） | 如"中份 · 微辣" | 显示"规格待核实" |
| 位置 | `canteenName` / `floor` / `windowNumber` | 如"紫藤苑 · 2楼 · 08号档口" | 显示"窗口位置待核实"，不显示空白 |
| 价格 | `price.amountFen` | 分转元，两位小数，`¥15.00` | "价格待核实"（AC-05） |
| 价格渠道 | `price.channel` | 堂食 / 外卖 / 平台 | "渠道未标注" |
| 来源 | `price.sourceType` + `price.checkedAt` | 如"窗口声明 · 2026-11-03 核验" | 显示"来源未标注"（AC-06） |
| 供应 | `supply.status` | `available`→"供应已声明"、`sold_out`→"已售罄"、`unknown`→"供应未核实"（AC-07） | 按 `unknown` 处理 |
| 命中条件 | `matchedConditions` | 展示最多 3 条，如"预算≤15元""午餐" | 不展示该行 |
| 未知项 | `unknownFields` | 汇总为一句"配料/辣度待核实" | 不展示该行 |

### M03-FR-04 金额与价格渠道

- 金额一律以整数分接收、只做展示格式化，格式化误差为 0（禁止先除以 100 再四舍五入到整数元）。
- 同一卡片只呈现一个渠道的价格；堂食与外卖分开呈现，外卖价不得包含配送费、包装费或活动优惠（与 `context.md` 及 BR-02 一致）。
- 未知价格为 `null`，不是 `0`；`0` 只用于"明确免费/已包含"。

### M03-FR-05 来源与时效标注

- 来源是**价格的属性**，读取路径固定为 `price.sourceType` 与 `price.checkedAt`，不在 candidate 顶层重复；与 [M01 目录字段表](https://github.com/account-edu/cs-chisha/pull/15) 的 `sourceType` / `checkedAt` → `candidates[].price.*` 映射一致。
- 每条结果必须能回答"这个价格/供应是谁说的、什么时候说的"。
- 来源类型至少区分：窗口声明、平台菜单、用户自报、演示数据。演示数据必须带 `isDemo=true`，卡片与页面标题都要标"虚构演示"，且不得与真实结果同屏混排（与 FR-006 一致，见 AC-19）。
- 来源链接失效时保留来源名称并标"待复核"，不升级为可信。

### M03-FR-06 供应未知提示

- `supply.status=unknown` 是默认状态，不是异常；页面顶部统一提示"供应状态需向窗口确认"。
- 不得由"结果存在"推导出"现在有货"。

### M03-FR-07 空状态与原因映射

`reasonCode` 到文案、操作的映射（未知编码一律落到默认行，不显示原始编码给用户）：

| reasonCode | 标题 | 说明 | 主操作 | 次操作 |
|---|---|---|---|---|
| `catalog_empty` | 暂无已核验菜品 | 说明正式目录尚无已核验菜品，不展示演示数据补齐；**目录页的空状态由 M01 展示，M03 只在收到本编码时复用同一文案**（见 AC-20） | 先去浏览目录 | 稍后再试 |
| `no_match` | 没有符合条件的菜品 | 列出生效条件摘要 | 修改条件 | 查看全部菜品 |
| `evidence_insufficient` | 证据不足，无法确认符合忌口 | 说明缺配料/交叉接触证据，系统不放宽 | 清空忌口重试 | 向窗口核实 |
| `over_budget` | 预算内没有菜品 | 给出最低价参考（若有） | 提高预算 | 修改条件 |
| `no_supply` | 该餐次暂无供应声明 | 说明供应未录入 | 查看其他餐次 | 修改条件 |
| `contract_mismatch` | 内部不出现，只记日志 | 响应字段自相矛盾 | — | 见 FR-02 与 AC-18 |
| 默认 | 没有找到合适的结果 | 保留通用解释，不出现技术细节 | 修改条件 | 重试 |

> `catalog_empty` 与 `no_match` 的取值、`campus_mismatch` 的位置与 [M01 模块规约](https://github.com/account-edu/cs-chisha/pull/15) 的 AC-04/AC-05 一致：`catalog_empty` 是空目录，`no_match` 是条件无匹配；校区不支持不是空状态，而是 400 错误（见 FR-08）。

### M03-FR-08 错误码与展示映射

业务错误沿用已约定的状态码与错误码（[SRS §7.3](../docs/软件需求规格说明书_SRS.md) R1 约定 + C0 `server/validation.js` 现状 + [M01 模块规约](https://github.com/account-edu/cs-chisha/pull/15) 的 `details` 结构），M03 只负责翻译成用户可读文案：

| HTTP | code | 字段级详情 | 用户可见文案 | 操作 | 关联 AC |
|---|---|---|---|---|---|
| 400 | `invalid_condition` | `details[]`，元素含 `field` 与 `reason` | 指出具体字段，如"预算须为 1 至 200 元" | 定位到输入项 | AC-14 |
| 400 | `invalid_condition` | `details[{field:"campusId", reason:"campus_mismatch"}]` | 仅支持奉贤校区 | 返回目录 | AC-14 |
| 401 | `auth_required` | — | 登录后可继续 | 去登录 | AC-17 |
| 403 | `forbidden` | — | 当前账号无此权限 | 返回 | AC-17 |
| 404 | `not_found` | — | 结果不存在或已失效 | 重新选餐 | AC-12 |
| 409 | `snapshot_conflict` | — | 数据已更新，请重新确认 | 重新确认 | AC-16 |
| 413 / 415 | `payload_too_large` / `unsupported_type` | — | 请求内容不被支持 | 修改条件 | AC-14 |
| 429 | `rate_limited` | — | 请求过于频繁，{n} 秒后可重试 | 倒计时禁用 | AC-15 |
| 500 | `server_error` | — | 结果获取失败 | 重试 + 复制 requestId | AC-12 |
| — | `network_error` | — | 网络异常，请检查连接 | 重试 | AC-13 |
| — | `timeout` | — | 请求超时，请重试 | 重试 | AC-13 |

字段级错误的统一约定：

- 唯一字段名是 `details`（数组，元素 `{ field, reason }`），**不再使用 `fields`**；该结构与 M01 的 AC-05 一致。
- 若上游仍返回旧的 `fields`（对象或数组），由 **M03 的响应适配层**转换为 `details` 后再渲染，转换点写在适配层，不在展示组件里；转换失败按 `server_error` 处理并记日志。
- `details` 中的 `field` 必须能映射到 M01 的输入控件；无法映射时不猜测，退化为顶部提示 + 定位到条件区。

约定：错误响应必须带 `code`、`message`、`requestId`；页面不显示堆栈、内部路径、上游报文。

### M03-FR-09 重试与幂等

- 自动重试只对 `network_error`、`timeout`、500 生效，最多 2 次，间隔 300ms / 900ms；4xx 一律不自动重试。
- 人工重试沿用同一 `conditionHash`，不改变条件；重试成功后清空错误态。
- 相同条件在途请求合并；下拉刷新或"换一个"不得产生重复渲染。
- 重试不得自行扩大预算、移除忌口或降低来源要求。

### M03-FR-10 条件回填与修改入口

- 空状态与错误态都必须保留用户原条件，并提供回到 M01 的入口，输入值原样回填。
- "修改条件"不清空已选条件；"清空忌口重试"是显式操作，需二次确认。

### M03-FR-11 可访问性与键盘

- 结果列表可用键盘 Tab 遍历，卡片焦点可见；"换一个""重试""修改条件"均为可聚焦按钮。
- 状态变化（加载完成、空结果、错误）通过 `aria-live="polite"` 播报一次，不重复播报。
- 错误提示为文字，不只用颜色区分。

### M03-FR-12 观测与追踪

- 每次请求携带并回显 `requestId`；页面错误态展示可复制的 `requestId`。
- 记录：状态、候选数量、耗时、`reasonCode`/`code`；不记录用户原始忌口文本与健康描述（与 BR-14 一致）。

---

## 5. 非功能需求

| 编号 | 条件（可判定） | 验证方法 |
|---|---|---|
| M03-NFR-01 渲染性能 | 拿到响应后 300ms 内完成结果区渲染（本机 4 核、Chrome 当前版本，p95） | 用固定 3 条候选的 mock 数据测 20 次取 p95 |
| M03-NFR-02 状态覆盖 | `idle/loading/success/empty/error/stale` 六种状态均可通过注入 mock 独立复现，无需真实后端 | 每状态 1 个自动化用例或手工步骤记录 |
| M03-NFR-03 文案合规 | 结果与空状态文案不含"已核验""保证""无过敏""绝对安全""放心吃"等断言；未知项必须出现"待核实" | 对文案清单做关键词扫描，命中即失败 |
| M03-NFR-04 响应式 | 390px 与 1280px 宽度下无横向滚动，卡片主要信息不截断 | 两种宽度截图核对 |
| M03-NFR-05 信息不泄露 | 错误态不出现堆栈、文件路径、上游 URL、他人记录 | 构造 500/超时用例检查 DOM 文本 |
| M03-NFR-06 幂等 | 相同 `conditionHash` 的 N 次点击只产生 1 个在途请求、1 次状态更新 | 连点 3 次，核对请求数=1、渲染次数不重复 |
| M03-NFR-07 弱网可用 | 断网时页面不白屏，10 秒内出现可操作的错误态 | 断网后提交，观察文案与按钮 |
| M03-NFR-08 可测性 | 结果区为纯展示组件，数据从 props/响应注入，无隐式全局读取 | 代码评审：组件不直接发请求、不读 localStorage 做业务判断 |

---

## 6. 边界与异常

每个关键场景都给出具体状态码/错误码、用户可见输出与后续操作，并与 AC 一一对应。错误码命名沿用 C0 的小写蛇形风格（`no_match`、`timeout` 等），完整对照见 FR-08。

| 编号 | 场景 | 触发条件 | 状态码 / 错误码 | 用户可见输出 | 后续操作 | 关联 AC |
|---|---|---|---|---|---|---|
| S-01 | 单个候选 | `candidates.length=1` | 200 / `ok` | 1 张卡片，全部字段 | 换一个 / 去看看 | AC-01、AC-10 |
| S-02 | 多个候选 | `candidates.length=2..3` | 200 / `ok` | N 张卡片，顺序同 M02，显示计数 | 换一个 / 去看看 | AC-02 |
| S-03 | 空列表 | `status=empty` | 200 / `no_match` | 空状态 + 原因 + 条件摘要 | 修改条件 | AC-03 |
| S-04 | 价格缺失 | `price.amountFen=null` | 200 / `ok`（字段级 null） | "价格待核实"，无金额、无最便宜标记 | 到窗口确认 | AC-05 |
| S-05 | 来源缺失 | 缺 `price.sourceType` / `price.checkedAt` | 200 / `ok`（字段缺失） | "来源未标注" + 证据不足提示 | 到窗口确认 | AC-06 |
| S-06 | 供应未知 | `supply.status=unknown` | 200 / `ok` | "供应未核实" + 顶部统一提示 | 到窗口确认 | AC-07 |
| S-07 | 价格渠道并存 | 同菜有堂食价与外卖价 | 200 / `ok`（`price.channel` 单值） | 只显示一个渠道并标注 | 切换渠道 | AC-08 |
| S-08 | 证据不足 | `constraints.avoid` 非空且证据不足 | 200 / `evidence_insufficient` | 解释缺哪类证据、不放宽 | 清空忌口重试 | AC-09 |
| S-09 | 服务失败 | HTTP 500 / 解析失败 | 500 / `server_error` | "结果获取失败" + requestId | 重试 | AC-12 |
| S-10 | 网络超时 | >8s 或断网 | — / `timeout`、`network_error` | 超时文案 + 重试 | 重试 | AC-13 |
| S-11 | 参数错误 | HTTP 400 + `details` | 400 / `invalid_condition` | 字段级错误，定位输入项 | 修改该字段 | AC-14 |
| S-12 | 限流 | HTTP 429 + retryAfter | 429 / `rate_limited` | 倒计时文案，按钮禁用 | 等待后重试 | AC-15 |
| S-13 | 并发改价 | 重新确认时价格/供应变更 | 409 / `snapshot_conflict` | 变更提示（旧值→新值） | 接受新价 / 换一个 | AC-16 |
| S-14 | 重复点击 | 1 秒内连点 3 次 | — / 本地合并，不产生新请求 | 加载态，按钮禁用 | 无需操作 | AC-11 |
| S-15 | 演示数据 | `isDemo=true` | 200 / `ok` | 卡片与页面标题均标"虚构演示"，与正式结果分区 | 查看正式结果 | AC-19 |
| S-16 | 单候选再换 | 只有 1 条仍点换一个 | 200 / `ok`（候选数不变） | "当前只有 1 个符合条件的菜品" | 保留结果 | AC-10 |
| S-17 | 目录为空 | `reasonCode=catalog_empty` | 200 / `catalog_empty` | "暂无已核验菜品"，与 M01 文案一致 | 先去浏览目录 | AC-20 |
| S-18 | 响应自相矛盾 | `status=empty` 但 `candidates` 非空 | 200 / `contract_mismatch`（仅日志） | 正常展示候选，不出现空状态文案 | 换一个 / 去看看 | AC-18 |

---

## 7. Non-Goals

以下内容不在 M03 范围，写在这里是为了避免实现时越界：

1. **不做筛选、排序、预算比较**：候选从哪来、怎么排序属于 M02；M03 收到什么顺序就展示什么顺序。
2. **不做条件输入与校验**：预算、餐次、忌口的输入与合法性属于 M01；M03 只负责回填与定位错误。
3. **不调用 AI 或外部模型**：`mode=deepseek/rules`、降级原因只作为标注展示，M03 不发起模型调用，也不改写模型输出。
4. **不做下单、支付、库存锁定、配送**：与 `context.md` 一致，"去看看"只到窗口信息层。
5. **不做营养、热量、过敏安全推断**：未知项一律"待核实"。
6. **不做收藏、评价、分享**：这些属于后续模块；M03 不提供对应入口。
7. **不实现离线缓存与结果持久化**：`stale` 只是同页面的旧结果标注，不跨会话保存。
8. **不定义 M02 的字段命名最终版**：本文件[附录 A](#附录-am02-输出契约m03-读取的部分)是 M03 的最小需求集，M02 以[#11](https://github.com/account-edu/cs-chisha/issues/11) 为准，命名变更需同步更新附录 A。

---

## 附录 A：M02 输出契约（M03 读取的部分）

M03 读取的最小字段集。`?` 表示可选，缺失时按 FR-03 降级。

```jsonc
{
  "requestId": "req_01JB...",          // 必填，用于错误追踪与展示
  "contractVersion": "m02.v1",         // 必填，M03 不认识的版本按 500 处理
  "result": {
    "status": "matched",               // matched | empty（与 candidates 冲突时以 candidates 为准，见 FR-02）
    "reasonCode": null,                // empty 时必填：catalog_empty | no_match | evidence_insufficient | over_budget | no_supply
    "snapshotAt": "2026-11-05T11:58:00+08:00",
    "constraints": {                   // 用于空状态的条件摘要；字段与 M01 → M02 交接一致
      "budgetMaxFen": 1500,
      "mealType": "lunch",
      "avoid": ["花生"],
      "spicyLevelMax": 1,
      "tasteConstraints": [],          // 来自 M01，原样回显
      "dietaryConstraints": [],        // 来自 M01，含 unparsed 标记
      "dataPolicy": {                  // 来自 M01
        "includeDataStatus": ["verified"],
        "requireSource": true,
        "allowUnknownSupply": true
      }
    },
    "candidates": [
      {
        "dishId": "d_1024",
        "name": "黄焖鸡米饭",
        "spec": "中份 · 微辣",          // ?
        "canteenName": "紫藤苑",
        "floor": "2",
        "windowNumber": "2楼 08号档口",
        "stallName": "江南风味窗",
        "price": {
          "amountFen": 1500,           // null = 未知，禁止用 0 代替
          "channel": "dine_in",        // dine_in | takeaway | platform
          "sourceType": "stall_declared", // 来源是价格属性，固定挂在此处；枚举同 M01
          "checkedAt": "2026-11-03T09:00:00+08:00" // ?
        },
        "supply": {
          "status": "unknown",         // available | sold_out | closed | unknown（C0 的 unverified 等价于 unknown）
          "validFor": "lunch",         // ?
          "declaredAt": null           // ?
        },
        "evidence": {
          "eligible": true,            // false 时只进"待确认"分区（AC-06）
          "missing": ["allergens"]     // ?
        },
        "matchedConditions": ["预算≤15元", "午餐"],
        "unknownFields": ["allergens", "spicyLevel"],
        "isDemo": false                // true 时按 AC-19 标注并与正式结果分区
      }
    ]
  },
  "degraded": {                        // AI 相关，仅用于标注
    "mode": "rules",                   // rules | deepseek
    "reason": "not_authorized"         // not_authorized | not_configured | quota | timeout | upstream_invalid
  }
}
```

字段来源与 M01 交接的对应（[M01 模块规约](https://github.com/account-edu/cs-chisha/pull/15) 的字段表）：

| M01 输出 | 本契约 | 说明 |
|---|---|---|
| `sourceType` | `candidates[].price.sourceType` | 来源挂在 `price` 下，candidate 顶层不重复 |
| `checkedAt` | `candidates[].price.checkedAt` | 未核验为 `null` |
| `priceFen` | `candidates[].price.amountFen` | 均为整数分 |
| `supplyStatus` | `candidates[].supply.status` | M01 的 `unknown` 与 C0 `unverified` 等价 |
| `dataStatus=demo` | `candidates[].isDemo=true` | 演示数据按 AC-19 隔离 |
| `budgetMaxFen` 等条件 | `result.constraints.*` | M01 → M02 → M03 原样回显，M03 只读不改 |

与 C0 现状的对应（`server/recommendations.js`）：

| C0 字段 | 本契约 | 说明 |
|---|---|---|
| `dishIds[]` | `candidates[].dishId` | C0 只回 ID，MVP1 需补快照字段 |
| `priceSnapshots[].priceFen` | `candidates[].price.amountFen` | 单位一致，均为整数分 |
| `availability: "unverified"` | `candidates[].supply.status: "unknown"` | 语义一致 |
| `fallbackReason` | `degraded.reason` | 取值一致 |
| `mode: rules/deepseek` | `degraded.mode` | 取值一致 |
| `message` | — | M03 不再直接展示服务端文案，改由 reasonCode/code 映射（FR-07、FR-08） |

## 附录 B：状态与错误码总表

见 FR-02（状态机）与 FR-08（错误映射）。补充三条约定：

1. **无候选不是故障**：HTTP 200 + `status=empty`，不计入错误率（与 NFR-001 一致）。
2. **错误必须有 code**：无 `code` 的 4xx/5xx 按 `server_error` 处理并记日志。
3. **requestId 双向可查**：页面展示的 `requestId` 必须与后端日志一致。
4. **`contract_mismatch` 不是错误码**：它是内部指标，仅记录 `status` 与 `candidates` 冲突，不改变 HTTP 状态、不展示给用户（AC-18）。
5. **空状态分层**：`catalog_empty`（目录无已核验菜品）由 M01 在目录层展示，M03 只在 M02 转交该编码时复用同一文案；`no_match`（条件无匹配）只属于筛选结果（AC-20）。

## 附录 C：文案与禁用词

- 必须出现"待核实"的三类字段：价格、来源、供应。
- 禁用词：`已核验`、`保证`、`绝对`、`无过敏`、`安全可食`、`放心吃`、`最新价格`（未经复核时）。
- 空状态不得出现"暂无数据"这类不解释原因的通用文案，必须给出具体原因与操作。

## 附录 D：追踪矩阵

### 用户故事 → AC

| 用户故事 | 至少 1 条 AC | 实际关联 |
|---|---|---|
| US-01 林小满 | ✅ | AC-01、AC-02、AC-08 |
| US-02 陈宇航 | ✅ | AC-03、AC-06、AC-09 |
| US-03 值班同学 | ✅ | AC-11、AC-12、AC-13 |

### 场景 → AC（覆盖检查）

| 类型 | AC 编号 | 数量 |
|---|---|---|
| 正常 | AC-01、AC-02、AC-03 | 3 |
| 边界 | AC-04、AC-05、AC-06、AC-07、AC-08、AC-09、AC-10、AC-11、AC-16、AC-19、AC-20 | 11 |
| 异常 | AC-12、AC-13、AC-14、AC-15、AC-17、AC-18 | 6 |

正常、边界、异常三类均 ≥1，总数 20 条 ≥ 3 条。

### 功能需求 → AC

| FR | 关联 AC |
|---|---|
| FR-01 数据来源 | AC-01、AC-05、AC-06 |
| FR-02 状态机 | AC-03、AC-04、AC-12、AC-13、AC-18 |
| FR-03 卡片内容 | AC-01、AC-02、AC-05、AC-06、AC-07 |
| FR-04 金额与渠道 | AC-05、AC-08 |
| FR-05 来源与时效 | AC-06、AC-16、AC-19 |
| FR-06 供应未知 | AC-07 |
| FR-07 空状态 | AC-03、AC-09、AC-20 |
| FR-08 错误映射 | AC-12 至 AC-15、AC-17 |
| FR-09 重试幂等 | AC-11、AC-13 |
| FR-10 条件回填 | AC-03、AC-14 |
| FR-11 可访问性 | AC-04、NFR-04 |
| FR-12 观测 | AC-12、AC-18 |

## 附录 E：待确认事项

| 编号 | 事项 | 依赖 | 当前假设 |
|---|---|---|---|
| Q-1 | M03 是否进入 MVP1 | [#9](https://github.com/account-edu/cs-chisha/issues/9)（已关闭） | **已确认**：M03 进入 MVP1，职责见 `spec/mvp1-scope.md` 模块清单 |
| Q-2 | M02 是否返回完整快照（而非仅 `dishIds`） | [#11](https://github.com/account-edu/cs-chisha/issues/11)（未交付） | 按[附录 A](#附录-am02-输出契约m03-读取的部分)执行；M02 若只回 `dishIds`，按 FR-01 过渡方案处理 |
| Q-3 | `reasonCode` 取值是否与 M02 一致 | #11 | 本文件定 5 个取值（`catalog_empty`、`no_match`、`evidence_insufficient`、`over_budget`、`no_supply`），其中 `catalog_empty`/`no_match` 已与 M01 对齐；待 M02 确认 |
| Q-4 | 结果时效 TTL 取 5 分钟是否合适 | 组内评审 | 假设 5 分钟；与 BR-08 的 7/30 天证据时效是两件事 |
| Q-5 | 是否允许匿名使用（影响 AC-17 是否触发） | [#9](https://github.com/account-edu/cs-chisha/issues/9) | **已确认**：MVP1 演示访客可直接进入（`spec/mvp1-scope.md`），401/403 仅在引入登录后出现 |
| Q-6 | 字段级错误用 `details` 还是 `fields` | [#10](https://github.com/account-edu/cs-chisha/issues/10)（PR #15） | **已统一为 `details`**；旧 `fields` 由 M03 响应适配层转换（FR-08） |
| Q-7 | 目录空状态由哪一层展示 | #10、#11 | **已确认**：目录页由 M01 展示；M03 仅在收到 `catalog_empty` 时复用同一文案（AC-20） |

## 附录 F：自检记录（对应 #12 的四条验收条件）

| #12 验收条件 | 本文件对应位置 | 结论 |
|---|---|---|
| 七个章节齐全，职责与 scope 和 M02 契约一致 | 第 1 至 7 章；附录 A | 齐全；范围依据 `spec/mvp1-scope.md`（#9 已关闭）；M02 契约见附录 A，待 #11 确认（Q-2、Q-3） |
| 每故事至少 1 条 AC，模块至少 3 条，Given/When/Then，正常/边界/异常各至少 1 条 | 第 2、3 章；附录 D | 3 个故事各有 1 至 3 条 AC；20 条 AC 全部使用 Given/When/Then；正常 3、边界 11、异常 6 |
| 边界异常表覆盖关键场景，用户可见输出与后续操作明确 | 第 6 章 S-01 至 S-18 | 18 个场景均给出状态码/错误码、输出与操作，并关联 AC |
| 经另一位组员审阅，能仅凭规约判断页面反馈是否满足场景 | 第 3、6 章；附录 C | 待组内复验；文案与展示规则已可逐条判定 |

### 评审意见落实（PR #14 首轮评审，2026-11-08）

| 评审要求 | 落实位置 | AC |
|---|---|---|
| 状态机：`status=empty` 且候选非空时结果唯一化 | FR-02 新增"响应自相矛盾时的唯一判定"优先级表 | AC-18 |
| 来源字段读取路径统一 | FR-03、FR-05、附录 A 统一为 `price.sourceType` / `price.checkedAt` | AC-06 |
| 演示数据补断言与隔离验证 | 第 6 章 S-15、FR-05 | AC-19 |
| 与 M01 对齐：目录空状态层次、`details`/`fields` | FR-07 新增 `catalog_empty`、FR-08 统一 `details`、附录 A 字段来源表 | AC-14、AC-20 |

### 课程模板逐项核对（第 5–14、22 页）

| 模板要求（页码） | 本文件做法 | 结论 |
|---|---|---|
| 七章节固定（p6） | 第 1 至 7 章标题与模板一致 | 符合 |
| 用户故事句式"作为…我想要…以便…"、粒度 1–3 条 AC（p7、p12） | 三个故事均给出标准句式，各挂 1–3 条 AC | 符合 |
| 故事与功能需求分离（p8） | 第 2 章只写价值，第 4 章只写系统做法 | 符合 |
| AC 可判定、统一 Given/When/Then（p9、p10） | 20 条 AC 全部三段式，均含可观察结果 | 符合 |
| 模块 ≥3 条 AC，覆盖正常/边界/异常（p12） | 正常 3、边界 11、异常 6 | 符合 |
| 边界异常集中列、带状态码与错误码（p13、p14） | 第 6 章 18 个场景，逐条给状态码/错误码与 AC | 符合 |
| 必须有 Non-Goals（p22 常见坑） | 第 7 章 8 条 Non-Goals | 符合 |

## 本周工作边界

按课件要求，本周交付文档和校验记录。本任务不包含业务代码实现：本文件不新增 React 组件、不修改 `server/`，实现排期由后续 Issue 决定。
