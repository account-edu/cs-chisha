# 吃啥 · 奉贤开发上下文
## 恢复指令
先读docs/memory-index.md、docs/persona.md及docs/成果整合说明.md，再检查Git状态。
## 当前状态
- 日期：2026-10-19；按用户授权整合当前全部成果，已从个人fork的feat/fengxian-mvp向account-edu/cs-chisha的master创建[PR #1](https://github.com/account-edu/cs-chisha/pull/1)，待负责人审阅。
- 主应用：保留上游528cdf1的React/TypeScript/Vite页面、账号管理与Node服务，根目录package.json版本1.0.0。
- 参考原型：prototypes/fengxian-local，v0.1.0，Node.js >=22，无第三方运行依赖；在该目录npm start，端口4317。
- 文档：docs/可行性研究报告.md、docs/软件需求规格说明书_SRS.md为v1.0评审稿。C0仅指原型864dba7；R1/R2需映射主应用能力。
- 项目根：D:/codex_work/cs-chisha；共享输出：D:/codex_work。
- 原型验收：2026-10-19重跑检查及9项测试通过；历史桌面/手机验收为2026-10-15。整合后已按新路径复测通过；主应用npm ci与npm run build通过。
## 边界
- 仅奉贤；保留负责人主应用及readme主体，不覆盖主应用种子和地图。
- 原型的四处官方目录与主应用地图场所存在差异，需现场核验后统一，不自行合并。
- 不将历史公告当作当前营业，不从菜名推断过敏原或营养。
- 原型真实核验菜单0、无AI/多人账号；不能用该结论代替对主应用的独立审计。
- 主应用.data/、原型data/local/、密钥、私人记忆运行时及测试截图均不入Git。
## likely_next_task
负责人审阅PR后逐项映射SRS与主应用，落实窗口授权和现场菜单；目录实体、证据与推荐约束统一后再补齐R1/R2。
