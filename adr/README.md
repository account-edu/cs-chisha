# 架构决策记录

决策需要写清背景、选择、后果和适用基线。本目录为统一索引；已有正文不迁移。

| 编号 | 决策 | 状态 |
|---|---|---|
| ADR-001 | [仅奉贤，先验证本机闭环](../docs/decisions/001-fengxian-local-first.md) | 2026-10-15历史决策；奉贤范围仍有效，零依赖技术选择仅指当时原型 |
| ADR-002 | [目录规范采用增量入口](002-repository-entrypoints.md) | 2026-11-04 文档约定，提交审阅 |
| ADR-003 | [奉贤 MVP1 已核验菜单如何存储](003-verified-menu-storage.md) | 第 8 周提议，待小组评审 |
| ADR-004 | [MVP2 菜品规格标识与旧数据迁移](004-mvp2-menu-id-and-migration.md) | 当前兼容和人工核验方案，未执行生产迁移 |

新记录使用`NNN-short-name.md`，编号递增；被取代的决策保留并链接替代项。可参考已有[决策模板](../docs/templates/decision.md)。
