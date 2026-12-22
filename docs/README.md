# 项目文档导航

更新于2026-11-04。根目录保留`readme.md`，规范入口新增但已有正文不移动。

## 当前入口

- 第 8 周交付：[架构基线](architecture.md) · [ADR-003 存储决策](../adr/003-verified-menu-storage.md) · [依赖与风险](dependency.md) · [技术探针计划](spike/plan.md)。

- [全局业务边界](../context.md)：范围、数据与AI限制、当前基线。
- [AI与开发规则](../AGENTS.md)：协作和文件约定；[CLAUDE.md](../CLAUDE.md)保留既有兼容入口。
- [需求与验收](../spec/README.md)：SRS及当前验收口径。
- [架构决策](../adr/README.md)：统一索引，既有`docs/decisions/`正文保留。
- [任务计划](../plans/README.md)：本周五项交付、暂停与阻塞。
- [技术探索](spike/README.md)：原型和数据来源试验。
- [GitHub Projects操作指南](github-projects-guide.md)：看板创建、权限、任务与交付流程。

## 已有正文与适用范围

| 文档 | 说明 |
|---|---|
| [可行性研究报告](可行性研究报告.md) | 2026-10-19 v1.0评审稿，预算、排期与门槛为规划假设 |
| [SRS](软件需求规格说明书_SRS.md) | 34项FR、34项AC、28项NFR；C0指历史原型，R1/R2待映射与验收 |
| [后端开发与接口（PR #2）](https://github.com/account-edu/cs-chisha/pull/2/files) | 2026-10-26后端增量及历史验证，相关PR #2尚未合并；不覆盖10-28未提交工作树 |
| [奉贤食堂调研](奉贤食堂调研.md) | 校园目录、来源和核验边界 |
| [原型实施与验收](实施与验收.md) | 仅参考原型，不等同当前主应用验收 |
| [成果整合说明](成果整合说明.md) | 2026-10-19主应用与参考原型的整合历史 |
| [首期范围决策](decisions/001-fengxian-local-first.md) | 2026-10-15历史选择，当前解释见架构索引 |
| [M06 延后决策](decisions/002-defer-m06-ai-ranking.md) | 2026-12-21 范围调整：AI 排序移出 MVP2 本轮，阻塞见 #101、前置数据见 #102 |
| [MVP1 学生端卡片字段口径](decisions/003-mvp1-student-card-fields.md) | 2026-12-22 SP-01：学生端只显示菜名、档口、价格、食堂、楼层，证据字段留在接口/后台 |
| [评审与整改记录](review/README.md) | PR #17 复核、MVP1 整改与证据缺口；不替代验收方签署的验收记录 |
| [版本记录](versions.md) | 各轮开发、验证与文档交付 |
| [记忆索引](memory-index.md) | 供后续协作恢复事实和进度 |

现场采集模板：[field-survey-template.csv](../prototypes/fengxian-local/data/field-survey-template.csv)。

根package版本1.0.0，参考原型为0.1.0；二者不代表SRS中的所有阶段都已完成。真实菜单已接入首个窗口；M06 AI 排序已移出 MVP2 本轮并延后评审；供应核验、EXE交付等仍未完成。仓库规范以独立文档 PR 提交审阅。
