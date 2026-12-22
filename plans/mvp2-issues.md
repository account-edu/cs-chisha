# MVP2 工单验收索引

> **2026-12-21 范围变更（[#100](https://github.com/account-edu/cs-chisha/issues/100)）**：M06 AI 排序移出 MVP2 本轮。下表中 #35、#59、#60、#61 及 M06 相关内容保留为历史交付记录，不再作为本轮验收或排期；阻塞项见 [#101](https://github.com/account-edu/cs-chisha/issues/101)，前置数据工作见 [#102](https://github.com/account-edu/cs-chisha/issues/102)。

| Issue | 验收对象 | 状态 | 证据 |
|---|---|---|---|
| [#28](https://github.com/account-edu/cs-chisha/issues/28) | 总入口 | 本周核心收尾完成（M06 后续移出，见 #100） | [查看](mvp2-plan.md) |
| [#29](https://github.com/account-edu/cs-chisha/issues/29) | 表结构批准 | 完成 | [查看](../docs/data/menu-workbook-format.md) |
| [#30](https://github.com/account-edu/cs-chisha/issues/30) | M01 冷启动 | 完成 | [查看](../docs/test/mvp2-cold-start-M01.md) |
| [#31](https://github.com/account-edu/cs-chisha/issues/31) | M02 冷启动 | 完成 | [查看](../docs/test/mvp2-cold-start-M02.md) |
| [#32](https://github.com/account-edu/cs-chisha/issues/32) | M03 冷启动 | 完成 | [查看](../docs/test/mvp2-cold-start-M03.md) |
| [#33](https://github.com/account-edu/cs-chisha/issues/33) | M04 冷启动 | 完成 | [查看](../docs/test/mvp2-cold-start-M04.md) |
| [#34](https://github.com/account-edu/cs-chisha/issues/34) | M05 冷启动 | 完成 | [查看](../docs/test/mvp2-cold-start-M05.md) |
| [#35](https://github.com/account-edu/cs-chisha/issues/35) | M06 独立冷启动 | 完成（M06 历史） | [查看](../docs/test/mvp2-cold-start-M06.md) |
| [#36](https://github.com/account-edu/cs-chisha/issues/36) | 堂食价回读探针 | 完成 | [查看](../docs/spike/verified-menu-storage.md) |
| [#37](https://github.com/account-edu/cs-chisha/issues/37) | M03 Mock 探针 | 完成 | [查看](../docs/spike/api-contract-mock.md) |
| [#38](https://github.com/account-edu/cs-chisha/issues/38) | 规格与旧数据迁移 ADR | 完成 | [查看](../adr/004-mvp2-menu-id-and-migration.md) |
| [#39](https://github.com/account-edu/cs-chisha/issues/39) | 正式模板和指南 | 完成 | [查看](../docs/data/menu-workbook-guide.md) |
| [#40](https://github.com/account-edu/cs-chisha/issues/40) | XLSX 解析 | 完成 | [查看](../server/menu-workbook.js) |
| [#41](https://github.com/account-edu/cs-chisha/issues/41) | XLSX 校验测试 | 完成 | [查看](../tests/mvp2-xlsx-errors.test.js) |
| [#42](https://github.com/account-edu/cs-chisha/issues/42) | 预览接口 | 完成 | [查看](../spec/mvp2/contracts.md) |
| [#43](https://github.com/account-edu/cs-chisha/issues/43) | 确认接口 | 完成 | [查看](../spec/mvp2/contracts.md) |
| [#44](https://github.com/account-edu/cs-chisha/issues/44) | 导入并发恢复 | 完成 | [查看](../docs/test/mvp2-import-recovery.md) |
| [#45](https://github.com/account-edu/cs-chisha/issues/45) | 批次查回 | 完成 | [查看](../spec/mvp2/contracts.md) |
| [#46](https://github.com/account-edu/cs-chisha/issues/46) | 核验列表 | 完成 | [查看](../spec/mvp2/module-verification.md) |
| [#47](https://github.com/account-edu/cs-chisha/issues/47) | 核验决定 | 完成 | [查看](../spec/mvp2/module-verification.md) |
| [#48](https://github.com/account-edu/cs-chisha/issues/48) | 核验权限测试 | 完成 | [查看](../tests/mvp2-verification.test.js) |
| [#49](https://github.com/account-edu/cs-chisha/issues/49) | 正式目录接口 | 完成 | [查看](../spec/mvp2/contracts.md) |
| [#50](https://github.com/account-edu/cs-chisha/issues/50) | 规则选餐接口 | 完成 | [查看](../server/menu-selection.js) |
| [#51](https://github.com/account-edu/cs-chisha/issues/51) | 规则选餐边界测试 | 完成 | [查看](../tests/mvp2-selection-boundaries.test.js) |
| [#52](https://github.com/account-edu/cs-chisha/issues/52) | 正式目录与条件页面 | 完成 | [查看](../src/components/explore/FormalCatalogPanel.tsx) |
| [#53](https://github.com/account-edu/cs-chisha/issues/53) | 正式结果页面 | 完成 | [查看](../docs/test/mvp2-validation-plan.md) |
| [#54](https://github.com/account-edu/cs-chisha/issues/54) | 导入预览页面 | 完成 | [查看](../src/components/admin/AdminMenuImportPanel.tsx) |
| [#55](https://github.com/account-edu/cs-chisha/issues/55) | 后台核验页面 | 完成 | [查看](../docs/test/mvp2-validation-plan.md) |
| [#56](https://github.com/account-edu/cs-chisha/issues/56) | 干净安装和重启 | 完成 | [查看](../docs/test/mvp2-startup.md) |
| [#57](https://github.com/account-edu/cs-chisha/issues/57) | 现场采集 | 完成，首个窗口 17 条 | [查看](../docs/test/mvp2-collection-57.md) |
| [#58](https://github.com/account-edu/cs-chisha/issues/58) | 全链路验收 | 合成与真实数据通过 | [查看](../docs/test/mvp2-e2e.md) |
| [#59](https://github.com/account-edu/cs-chisha/issues/59) | 可选排序 Mock | 完成（M06 历史） | [查看](../spec/mvp2/module-ai.md) |
| [#60](https://github.com/account-edu/cs-chisha/issues/60) | 排序回退专项 | 完成（M06 历史） | [查看](../tests/mvp2-ai-fallback.test.js) |
| [#61](https://github.com/account-edu/cs-chisha/issues/61) | 真实模型评测 | 已完成真实评测（2026-12-03）；M06 已移出本轮 | [查看](../docs/test/mvp2-ai-evaluation.md) |
| [#100](https://github.com/account-edu/cs-chisha/issues/100) | MVP2 范围变更：M06 移出本轮 | Review（PR #103，未合并） | [查看](../spec/mvp2/scope.md) |
| [#101](https://github.com/account-edu/cs-chisha/issues/101) | M06 AI 排序阻塞 | Blocked：真实数据与证据不足 | [查看](../spec/mvp2/module-ai.md) |
| [#102](https://github.com/account-edu/cs-chisha/issues/102) | M06 前置数据与证据 | Backlog | [查看](../docs/data/menu-workbook-format.md) |
| [#106](https://github.com/account-edu/cs-chisha/issues/106) | 学生端隐藏 AI 授权入口 | Review（PR #107，未合并） | [查看](../src/components/ai/AIRecommender.tsx) |

主要交付由 [#67](https://github.com/account-edu/cs-chisha/pull/67)、[线上修复 #76](https://github.com/account-edu/cs-chisha/pull/76) 和 [组员反馈整合 #84](https://github.com/account-edu/cs-chisha/pull/84) 合入。#56 原始启动证据见 [#77](https://github.com/account-edu/cs-chisha/pull/77)，本轮已对照最新基线复跑。
