# M03 接口契约 Mock 探针记录（#37）

**结论：五组场景全部通过。** M03 的状态判定、文案区分、重试计数与乱序保护在 Mock 环境下可执行、可复现；共记录 4 处规约可补充点（第 6 节），不影响本轮判定。

- 关联工单：[#37 \[MVP2\] 探针验证 M03 响应 Mock](https://github.com/account-edu/cs-chisha/issues/37)
- 探针计划依据：[docs/spike/plan.md](plan.md) 的「探针 P2：接口契约 Mock」
- 执行基线：`account-edu/cs-chisha` `master` @ `7e92d26`（PR #67 已合并）
- 执行时间：2026-11-22 20:58–21:10（+08:00）
- 运行环境：Windows 11、Node.js v22.20.0、Chromium（bsk 0.5.0 驱动）、本地 `python -m http.server 8899`

## 1. 材料与版本

| 材料 | 路径 | 说明 |
|---|---|---|
| M03 规约（MVP1） | [`spec/module-03-result.md`](../../spec/module-03-result.md) | 五档状态表、文案映射、AC-01～AC-20 |
| 接口契约（MVP2） | [`spec/mvp2/contracts.md`](../../spec/mvp2/contracts.md) | `POST /api/mvp2/recommendations` 响应形状、`status`/`reasonCode`、快照字段 |
| 交付格式 | [`docs/data/menu-workbook-format.md`](../data/menu-workbook-format.md) | 双渠道价格与证据字段来源 |

> **材料缺项（如实记录）**：Issue 指定的 `spec/mvp2/module-03-result.md`（MVP2 版 M03 模块规约）与 `spec/mvp2/scope.md` 不在 `master`。经全仓代码搜索与全部 PR 文件比对，`spec/mvp2/` 仅有 `contracts.md`、`community-roadmap.md`；上述两份文档只存在于个人 Fork 分支 `docs/mvp2-planning` @ `64e32cc`，本机无访问权限。本探针改用「MVP1 M03 规约 + 现行 `contracts.md`」组合执行，结论覆盖响应状态机与展示约定，不覆盖 MVP2 版 M03 的增量条目。

## 2. Mock 入口与固定输入

- Mock 页面：[`docs/spike/m03-mock/index.html`](m03-mock/index.html)（单文件，无构建、无外部依赖，不连接真实后端）
- 复现命令：
  ```bash
  python -m http.server 8899 --bind 127.0.0.1 --directory docs/spike/m03-mock
  # 浏览器打开 http://127.0.0.1:8899/index.html
  ```
- 固定提交条件（页面左上角常显）：

  | 字段 | 值 |
  |---|---|
  | `campusId` | `shnu-fengxian` |
  | `mealType` | `lunch` |
  | `budgetMaxFen` | `1500` |
  | `dietaryConstraints` | `[{kind:"unparsed", label:"不吃香菜吧大概"}]` |

- 页面内建 `requestId`/`catalogRevision`/`aiMode`/`fallbackReason`，快照字段按 `contracts.md`：`dishId`、`specId`、`parentDishId`、`name`、`spec`、`canteenName`、`stallName`、`isDemo`、`price{priceId,amountFen,channel,source,sourceType,checkedAt,evidenceIds}`、`supply{status}`。

## 3. 逐项结果

| 编号 | 模拟回包／操作 | 预期 | 实际观测 | 判定 |
|---|---|---|---|---|
| P2-1 | 200 `matched`，1 条 1500 分、`channel=dine_in`、`supply.status=unknown` | 显示规格、堂食 15 元、来源、核验日、「供应待确认」 | 结果区输出「为你找到 1 个候选 · 皮蛋瘦肉粥 · 大碗 · 供应待确认 · 紫藤苑 · 二楼粥品窗口 · 15.00 元 · 堂食价 · 现场菜单照片（2026-11-22）（onsite_menu）· 2026-11-22」；请求计数 1 | 通过 |
| P2-2 | 依次返回 `catalog_empty`、`no_match`、`over_budget`、`no_supply`、`evidence_insufficient` | 五种文案可区分，均无候选，保留原条件 | 依次输出「暂无已核验菜品」「没有符合条件的菜品」「预算内没有菜品」「该餐次没有符合条件的可用菜品」「证据不足，无法确认符合所填忌口」，各带原因码与「条件已保留，可修改」 | 通过 |
| P2-3-a | 400 `invalid_condition`（`details` 指向 `budgetMaxFen`） | 指向需修改的输入，不展示候选 | 输出「条件有误 · 定位到预算字段：budgetMaxFen 必须是 100–20000 的整数分 · 原条件保留，可手动重试」 | 通过 |
| P2-3-b | 500 `server_error` | 可手动重试 | 输出「结果获取失败 · 服务端错误 server_error · 原条件保留，可手动重试」 | 通过 |
| P2-3-c | 网络中断 | 可手动重试，不自动重试 | 输出「结果获取失败 · 网络中断 · 原条件保留，可手动重试」；请求计数未变 | 通过 |
| P2-3-d | 点击「重试」1 次 | 只新增 1 个请求，条件不变 | 请求计数 **7 → 8**，日志仅新增 1 条「请求发出 默认条件」，页面转为 `matched` | 通过 |
| P2-4-a | `empty` 却带候选 | 整次获取失败，不展示部分候选 | 「结果获取失败 · 契约冲突：empty 却带候选」 | 通过 |
| P2-4-b | 未知原因码 `tomorrow_maybe` | 整次失败 | 「契约冲突：未知原因码 tomorrow_maybe」 | 通过 |
| P2-4-c | 正式候选 `isDemo=true` | 整次失败，不展示演示菜 | 「契约冲突：正式响应混入 isDemo=true」 | 通过 |
| P2-4-d | 缺 `price.checkedAt` | 整次失败，不从缓存补证据 | 「契约冲突：缺 price.checkedAt」 | 通过 |
| P2-5-a | 同条件 80 ms 内重复提交 | 在途相同请求只发一次 | 请求计数 **12 → 13**（仅 +1），日志追加「同条件已在途，合并为一次请求」 | 通过 |
| P2-5-b | 旧请求延迟 900 ms、新请求 120 ms | 新结果保留，迟到旧结果不覆盖 | 日志 `#14 slow-old`、`#15 fast-new`，随后「#14 迟到，已丢弃，保留 #15」；页面最终为「为你找到 1 个候选 · 供应待确认」 | 通过 |

## 4. 请求计数证据

按实际执行顺序记录，计数取自页面「请求计数」：

| 场景 | 计数变化 | 说明 |
|---|---|---|
| P2-1 单次提交 | 0 → 1 | 一次提交一次请求 |
| P2-2 五次切换 | 1 → 6 | 每次切换各 1 次，无额外请求 |
| P2-3-a 400 | 6 → 7 | 一次请求，未自动重试 |
| P2-3-d 点击重试 | 7 → 8 | 一次点击只 +1，条件不变 |
| P2-4 四次冲突 | 8 → 12 | 每次整次失败，无补发请求 |
| P2-5-a 同条件重复提交 | 12 → 13 | 合并，仅 +1 |
| P2-5-b 乱序两支 | 13 → 15 | 两次真实请求，旧结果丢弃 |
| P2-3-b/c 500 与网络（补验） | 15 → 16 → 17 | 各 1 次，页面停留失败态，无自动重试 |

> 计数以页面「请求计数」与请求日志为准，日志逐条带序号、条件与合并/丢弃结论。

## 5. 与规约的一致性核对

| 规约条目 | 探针覆盖 | 结果 |
|---|---|---|
| M03 FR-02 五档状态判定顺序 | 失败/冲突/matched/empty 四类全部触发 | 一致 |
| M03 FR-03 五类 `reasonCode` 文案 | P2-2 五种逐一比对 | 一致（文字逐字相同） |
| M03 AC-06 证据缺失按异常处理 | P2-4-d | 一致 |
| M03 AC-11 相同请求合并、旧响应不覆盖 | P2-5-a/b | 一致 |
| M03 AC-18 状态与原因码冲突判定 | P2-4-a/b | 一致 |
| M03 AC-19 正式响应混入演示数据 | P2-4-c | 一致 |
| `contracts.md` 快照字段与 `channel=dine_in` | P2-1 渲染 | 一致 |
| `contracts.md` `reasonCode` 取值集合 | P2-2 + P2-4-b | 一致（集合外即失败） |

## 6. 规约可补充点（不影响本轮通过）

1. **重试按钮的可见文案与位置**未在 M03 规约中定义，只说「提供手动重试」。探针按「结果获取失败」块内单一按钮实现，建议在规约补充「重试入口位于失败提示内、且不改变原条件」。
2. **`400 invalid_condition` 的 `details` 字段映射**：规约列出 `field`/`reason`，但未规定未知字段的兜底展示位置（M03 AC-14 提「定位条件区并显示通用提示」，未给文案）。
3. **`supply.status` 除 `unknown` 外的取值**：`contracts.md` 只说明正式候选为 `available` 或 `unknown`，未定义 `available` 时是否隐藏标签。探针按「仅 `unknown` 显示待确认」实现。
4. **`catalogRevision` 在客户端展示中的角色**未定义：`contracts.md` 返回该字段并说明「等待期间有目录变更时按最新版重新筛选」，但 M03 未把「目录已更新」纳入状态表。建议明确是否需要提示用户重取。

## 7. 后续动作

- 上述 1～4 项建议在 M03 模块规约下一版补充；不影响 #53 按现行 `contracts.md` 接线。
- 本探针结论作为 #53（M03 正式结果页接线）与 #58（全链路验收）的输入：状态机阈值与文案已在浏览器侧验证，接线阶段只需替换数据源。
- 探针页面保留在 `docs/spike/m03-mock/`，不进入 `src/` 与 `server/`，不参与生产构建。
