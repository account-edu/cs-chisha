# MVP2 导入并发与失败恢复验证记录（#44）

日期：2026-11-22
任务：[#44 测试导入并发与失败恢复](https://github.com/account-edu/cs-chisha/issues/44)
规约基线：[module-import.md](https://github.com/zhutao-coding/cs-chisha/blob/64e32ccc8bee708945cf86f22c15c89540488419/spec/mvp2/module-import.md)、[contracts.md](https://github.com/zhutao-coding/cs-chisha/blob/64e32ccc8bee708945cf86f22c15c89540488419/spec/mvp2/contracts.md)（提交 `64e32cc`）
代码基线：`zhutao-coding/cs-chisha` 的 `feat/mvp2-backend`（提交 `a56e3e1`），即 PR [#67](https://github.com/account-edu/cs-chisha/pull/67) 的代码
环境：Windows 11、Node.js 24.21.0、`npm ci` 已安装依赖；独立内存存储，不写真实 `.data/`

## 结论

| 场景 | 预期 | 实际 | 结论 |
|---|---|---|---|
| 并发同键提交 | 相同 batchId，新增记录只一份 | 响应 `[200, 201]`，batchId 相同，批次 1 个、待核验 2 条、审计 1 条 | 通过 |
| 成功但响应丢失，原键重试 | 恢复原结果、不重复写入 | 同 batchId、同 counts，存储内容逐字节不变 | 通过 |
| A 提交后 B 用旧基线确认 | 409，A 的结果保留 | `409 revision_conflict`，批次表只有 A，A 的待核验记录完整 | 通过 |
| 写失败后回读 | 业务与审计原子一致，无半批数据 | 500 后批次/待核验/审计均为空；重启读回仍为空，正式目录 `catalog_empty` | 通过 |
| 隔离 DO 环境（补充） | 同一组场景在 Worker 持久化下成立 | 并发同键、旧基线 409、重启后原键回放均通过 | 通过（写失败注入除外，见限制） |

## 注入点与数据环境

- JSON 存储：由 `tests/mvp2-harness.js` 提供可替换的 `storage.load` / `storage.save`。`failSave()` 让保存抛错，触发 `server_error` 并回滚内存 `store`；`restart()` 重新构建应用并走一次 `load()`，等价于进程重启后从磁盘读回（用例不落真实文件）。
- 隔离 DO：`wrangler dev --persist-to <临时目录>` 启动真实 Worker 与 Durable Object，`stop()`/`start()` 之间持久化保留。
- 所有用例使用合成样本、固定时钟（`2026-11-21T04:00:00Z` 起），不涉及真实窗口菜单与个人数据。

## 用例明细（JSON 存储）

自动测试文件：`tests/mvp2-import-recovery.test.js`

| # | Given | When | Then（断言） |
|---|---|---|---|
| 1 | 同一 `previewId` 与同一 `Idempotency-Key` | 两个请求并发确认 | 状态 `[200, 201]`；`batchId` 相同；`batches.length=1`；待核验 2 条；`menu_import_committed` 审计 1 条 |
| 2 | 已成功确认的批次 | 原键再次确认 | `200`、同 `batchId`、同 `counts`；整个 store 序列化前后一致（无写入） |
| 3 | 预览 A 与预览 B 基于同一 `baseRevision` | A 确认成功后 B 确认 | B 返回 `409 revision_conflict`；批次表只有 A；A 的批次仍为 `pending` |
| 4 | 保存注入失败 | 确认导入 | `500 server_error`；`batches`、`reviews`、审计全空；重启后仍空；公开目录 `catalog_empty` |
| 5 | 失败一次后恢复 | 复用同一幂等键重试并重启 | 重试 `201`；重启后按 batchId 查回 `reviewSummary.pending=1`；审计仍只有 1 条；正式目录不被待核验污染 |

## 用例明细（隔离 DO 环境）

脚本：`scripts/test-cloud-import-recovery.mjs`（前置 `npm run build`）

| # | 步骤 | 断言 |
|---|---|---|
| 1 | 同一键并发确认 | `[200, 201]`、同 `batchId`、`counts.created=2`、`pending=2`、公开目录 `catalog_empty` |
| 2 | A 提交后 B 用旧基线确认 | `409`，`code=revision_conflict` |
| 3 | 停止 Worker 后重启，原键回放 | `200`、同 `batchId`、`pending=2` 仍在 |

## 执行命令与原始输出

```text
$ npm ci                     # 174 packages
$ node --test tests/mvp2-import-recovery.test.js
✔ 并发同一幂等键只生成一个批次和一份待核验记录
✔ 成功但响应丢失，原键重试可恢复原结果且不重复写入
✔ A 提交后 B 用旧基线确认返回 409，A 的批次保留
✔ 保存失败时业务与审计一起回滚，重启后没有半批数据
✔ 同一幂等键可在故障恢复后复用，成功后重启仍可按批次查回
ℹ tests 5  pass 5  fail 0

$ npm run build && node scripts/test-cloud-import-recovery.mjs
Cloud recovery: concurrent idempotency, stale revision 409 and restart replay verified.

$ npm run test:cloud          # 既有云端回归
Cloud runtime: origin protection, upload, commit, approval, catalog and persisted sessions, menu and image verified.
```

## 限制与未覆盖

1. Worker 沙箱内没有存储失败注入缝隙，写失败回滚只在 JSON 存储用例中验证；DO 侧只验证了并发、冲突与重启后的持久化。
2. 本记录只覆盖 M04 导入确认链路；审核（M05）的权限与证据门槛见 #48 的测试文件。
3. 未验证真实 5 MiB 文件与 1000 行上限在云端内存下的表现，属 #56 的干净安装与持久化测试范围。
4. 测试依赖 PR #67 的代码；#67 合并前，本测试在其分支上执行，合并后在 `master` 复跑同一命令即可。
