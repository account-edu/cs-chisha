# 项目记忆索引

## 2026-12-22 MVP1 字段口径与互评记录

- 用户确认 SP-01：学生端卡片只显示菜名、档口、价格、食堂、楼层；规格、窗口、价格渠道、来源、核验日期、供应状态保留在接口快照和后台核验（决策记录 003，同步 MVP1 scope/M01/M03/契约）。
- 用户确认桌面《第11周 MVP1 强验收记录.docx》是第二组的记录，且没有吃啥的其他强验收记录；#108 已转入 Blocked，不作外部验收结论。
- #102 数据扩充经用户选择暂缓，保持 Backlog；当前继续处理 #104 及后续 UI Issue。
- 新增 `docs/review/README.md`、`pr-17.md`、`mvp1-patch-list.md`：记录 PR #17 缺少当时测试/评审/裁决/复查证据，当前 M02 相关 14 项测试通过；SP-01 已由 PR #124 关闭；context 基线更新为 `978ac81`。

## 2026-12-21 MVP2 范围调整

- M06 AI 排序移出 MVP2 本轮（#100）；阻塞原因与解除条件见 #101，前置数据工作见 #102。
- 已更新 `spec/mvp2/scope.md`、`spec/mvp2/contracts.md`、`spec/mvp2/module-ai.md`、`context.md`、`spec/acceptance.md`、`spec/README.md`、`readme.md`、`plans/mvp2-plan.md`、`plans/mvp2-issues.md`、`plans/mvp2-next-iteration.md`，新增 `docs/decisions/002-defer-m06-ai-ranking.md`。
- 看板 Status 扩展为 Backlog → This Week → In Progress → Review → Blocked → Done；AI 阻塞项 #101 在 Blocked，前置数据项 #102 在 Backlog。
- 既有排序实现、Mock/回退测试和 #61 真实评测记录保留为历史，不再作为 MVP2 验收；生产与演示默认规则，不调用外部模型。

## 当前更新（2026-11-04）

- 上游与fork的master均为6c9e02d；PR #2仍为草稿，未合并。
- 用户已暂停软件功能开发；10-28菜单来源/批量导入/OCR界面、推荐限制及依赖改动仍未提交，未完成回归、真实菜单接入或EXE交付。
- 本轮补齐context.md、AGENTS.md、spec/、adr/、plans/及docs/spike/，重写readme.md和文档导航；保留原SRS、决策、源码、测试及原型路径。
- CLAUDE.md继续作为兼容入口并保留历史快照，当前规则与业务分别由AGENTS.md及context.md维护。
- 本轮只检查结构、链接、Git差异及业务文件哈希，不重跑业务测试。文档经授权从个人fork 的独立分支提交上游审阅。
- GitHub Projects尚未创建，本机CLI缺read:project；已提供docs/github-projects-guide.md，用户可在网页创建个人看板并关联fork。
- 本周五项与暂停事项见plans/2026-11-04-deliverables.md。后续纯文档PR应基于上游干净分支，仅带入文档，避免混入后端PR和未完成代码。
- POST-1更新本索引和CLAUDE入口；POST-2记录版本并仅提交本次文档；POST-3只更新被忽略的本项目运行状态，无新增全局偏好。

## 2026-10-26后端基线记录

- 项目：吃啥，上海师范大学奉贤校区饮食工具；用户明确不做徐汇。
- 主目录D:/codex_work/cs-chisha，fork为zhutao-coding/cs-chisha，upstream为account-edu/cs-chisha。
- 2026-10-19创建PR #1（调研、可行性报告、SRS和原型），2026-10-21已合并。
- 2026-10-26已快进同步6c9e02d，负责人已将地图/管理API与4317原型界面整合；本次在feat/backend-services继续开发。
- 根目录React/TypeScript/Vite界面；server/index.js启动、app.js应用工厂、storage.js数据兼容及原子写入、community.js社区与个人数据、recommendations.js规则/DeepSeek。
- 补齐评价/回复/投票、举报与投稿审核、本人偏好/收藏/历史；React从本地假成功改为服务端确认后展示，失败保留表单。
- 学生和管理员Cookie独立；服务端确定作者，校验对象与权限；写入串行并在存储失败时回滚。
- .data/chisha.json从v1兼容到v2；追加reviews/reports/submissions/audit和种子缺失地点，不覆盖已有地点、窗口，不自动迁移原型私密记录。
- 4317/master-api增加新接口白名单、正文限制及超时；保留现有入口及管理功能，未将React社区UI移植到4317。
- 推荐只用后台已审核菜品；客户端仅限制候选ID；忌口证据不足或辣度未知不自动放宽；供应未验证。模型只做排序，不展示模型自由医疗价格结论。
- DeepSeek默认不调用，需学生本次授权和服务端密钥；超额/无额度/无配置/错误输出回退规则。日限额为进程内UTC计数，非账单或分布式保护。
- 测试：2026-10-26后端10项、原型9项及语法/目录检查通过，主应用构建通过；AI为模拟响应，无真实付费调用；补充空菜单推荐页浏览器检查通过、无控制台错误/警告；未执行完整端到端验收。
- 文档：PR #2 内的 docs/后端开发与接口.md 记录该增量的后端契约；旧可行性SRS的C0仍指864dba7原型，R1/R2须与当前主应用逐项映射。
- 私有数据：.env.local、.data、prototypes/fengxian-local/data/local、artifacts、.agent/memory-runtime忽略，不进入Git。
- 旧README明文内测凭据已移除；历史提交仍需实际负责人视使用情况轮换，开发任务未读取或更改本机真实凭据。
- 后续：真实菜单与配料证据、端到端与真实模型联调，再开展数据库、备份恢复、窗口分级权限、图片、申诉/隐私治理。
- POST-1已更新项目上下文；POST-2保存开发与验证记录并提交；POST-3仅同步本项目被忽略的运行状态，不修改全球偏好或其他项目记忆。
