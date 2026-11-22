# 菜单存储双渠道回读探针记录（#36）

**结论：按调整后的验收口径（只采集堂食价）全部通过；同时确认一处 ADR 与实现的结构性差异——当前数据模型无法表达外卖渠道。**

- 关联工单：[#36 \[MVP2\] 探针验证双渠道菜单回读](https://github.com/account-edu/cs-chisha/issues/36)
- 探针计划依据：[`docs/spike/plan.md`](plan.md)「探针 P1：菜单证据与本机目录」
- 执行基线：`account-edu/cs-chisha` `master` @ `7e92d26`
- 执行时间：2026-11-22 21:20（+08:00）
- 环境：Windows 11、Node.js v22.20.0、独立临时目录、独立子进程重启

## 1. 口径调整说明

Issue 原验收项要求同时回读「堂食 1600 分」与「外卖 1400 分」两套报价。经确认真实菜单采集格式（[`docs/data/menu-workbook-format.md`](../data/menu-workbook-format.md)，`menu.simple.v1` 单表九栏）**只采集堂食价**，无外卖价格列。本记录按调整建议执行：

> 验证「堂食价与来源在重启后能正确回读」，并把「外卖价无法表达」作为独立发现记录。

## 2. 材料与实现依据

| 材料 | 路径 | 用途 |
|---|---|---|
| ADR-003 已核验菜单存储 | [`adr/003-verified-menu-storage.md`](../../adr/003-verified-menu-storage.md) | JSON 方案、版本与恢复约定 |
| 探针计划 P1 | [`docs/spike/plan.md`](plan.md) | 步骤与成功标准 |
| 录入格式 | [`docs/data/menu-workbook-format.md`](../data/menu-workbook-format.md) | 单表九栏字段（只有堂食价） |
| 持久化实现 | `server/storage.js`（`loadStore`/`persistStore`/`normalizeStore`） | 原子写入与兼容读取 |
| 正式目录 | `server/menu.js`（`formalMenu`） | 单条记录只输出一个 `priceFen`，`priceChannel` 固定 `dine_in` |
| 规则筛选 | `server/menu-selection.js`（`createMenuRecommender`） | `over_budget` / `no_match` 判定 |

> **关键实现事实**：`store.menu.published[dishId]` 只有单一 `priceFen` 字段，`formalMenu` 固定输出 `priceChannel: 'dine_in'`。前端类型 `Mvp2PriceChannel` 虽声明了 `'takeaway'`，但后端从未产生该值（全仓 `server/` 无 `takeaway` 命中）。

## 3. 夹具与复现

- 脚本：[`docs/spike/menu-storage-probe/probe.mjs`](menu-storage-probe/probe.mjs)
- 复现命令：

  ```bash
  node docs/spike/menu-storage-probe/probe.mjs
  ```

- 夹具构造：临时目录 `chisha-p1-*`；注入一个探针窗口 `stall-probe`；`published` 放两条——`dish-a`（午餐、堂食 1600 分、来源「紫藤苑二楼窗口价目牌」、核验 `2026-11-22T04:00:00Z`、供应 `unknown`、`active:true`）与 `dish-pending`（`active:false`，模拟待核验）；`catalogRevision=7`。
- 「重启」以 `child_process.spawnSync` 启动**新 Node 进程**读取同一 JSON 文件实现，不是同进程内存复用。

## 4. 逐项结果（16 项全部通过，退出码 0）

| 编号 | 检查 | 预期 | 实际 | 判定 |
|---|---|---|---|---|
| P1-1 | 重启后回读行数 | 1（待核验被排除） | 1 | 通过 |
| P1-1 | 堂食价与渠道 | `[1600, "dine_in"]` | 同 | 通过 |
| P1-1 | 来源与来源类型 | `["紫藤苑二楼窗口价目牌", "onsite_menu"]` | 同 | 通过 |
| P1-1 | 核验时间 | `2026-11-22T04:00:00Z` | 同 | 通过 |
| P1-1 | 供应未知原样保留 | `unknown` | 同 | 通过 |
| P1-1 | 数据版本 | 7 | 7 | 通过 |
| P1-2 | 预算 1500 分 | `empty / over_budget / 0 候选` | 同 | 通过 |
| P1-2 | 预算 1600 分 | `matched / null / 1600 分` | 同 | 通过 |
| P1-2 | 快照带来源与渠道 | `["紫藤苑二楼窗口价目牌","dine_in"]` | 同 | 通过 |
| P1-3 | 写入 `priceChannel:"takeaway"` 后回读 | 仍为 `dine_in`（模型忽略该字段） | `dine_in` | 通过（暴露结构限制） |
| P1-3 | 无可用价格 | `no_match` | `no_match` | 通过 |
| P1-4 | V1 请求捕获后切 V2 | 旧请求 1600、新请求 1000，各自完整 | 同 | 通过 |
| P1-5 | 截断 JSON | 读取抛错，不伪装空目录 | `load_failed` | 通过 |
| P1-5 | 恢复副本 | 回读原金额 1600 | 1600 | 通过 |

## 5. 核心发现：双渠道在当前模型中不可表达

| 维度 | ADR-003 / Issue 期望 | 当前实现 |
|---|---|---|
| 价格存储 | 同一规格可挂多条带渠道、来源、核验时间的报价 | 单一 `priceFen` + 单一 `source` + 单一 `checkedAt` |
| 渠道 | `dine_in` 与 `takeaway` 并列，正式筛选只用 `dine_in` | `formalMenu` 固定 `dine_in`，`takeaway` 从不产生 |
| 冲突处理 | 同一最新核验时刻的冲突堂食价需排除 | 单值字段，结构上无法出现冲突 |
| 采集格式 | — | `menu.simple.v1` 只有「堂食价（元）」一列 |

**影响**：Issue 中「V2 去掉堂食证据、保留外卖价，验证不会以外卖价替代」这一场景在当前实现下**无法构造**——不是校验没做好，而是数据模型没有第二渠道。若坚持双渠道，需要改 ADR 与存储结构（价格数组 + `priceId` 映射），并同步改采集表格。

## 6. 剩余风险与建议

1. **建议更新 ADR-003**：把「双渠道证据」表述改为「当前仅单渠道堂食价」，并注明若引入外卖价需新增价格集合与迁移策略（`#38` 规格 ID 迁移 ADR 可一并处理）。
2. **建议在 `menu-workbook-format.md` 显式说明**：表格不采集外卖价，界面不得以平台外卖价替代堂食价。
3. **恢复能力已验证**：截断后 `loadStore` 抛错而非返回空目录，符合「不伪装空目录」要求；副本恢复后数据完整。
4. **并发写入未覆盖**：本探针为单进程顺序写入；多维护者并发写入仍建议另评 SQLite（与计划 P1 备注一致）。

## 7. 后续动作

- 本记录作为 `#38`（规格 ID 映射与迁移 ADR）与 `#56`（重启持久化）的输入：单进程重启回读路径已验证，`#56` 只需在真实导入流程上复验。
- 脚本保留在 `docs/spike/menu-storage-probe/`，不进入 `src/` 与 `server/`，不参与构建。
