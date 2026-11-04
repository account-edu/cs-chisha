# 吃啥 · 奉贤开发上下文
> 当前入口（2026-11-04）：协作规则见[AGENTS.md](AGENTS.md)，业务边界见[context.md](context.md)，本周任务见[plans/](plans/README.md)。保留本文件兼容已有工具；下方2026-10-26内容是历史基线，PR #1现已合并，PR #2仍为草稿。10-28未提交开发已暂停，本轮仓库规范由独立文档 PR 提交审阅。当前状态以`context.md`和`docs/memory-index.md`为准，不把历史测试外推为新工作树验证。

## 恢复指令
先读AGENTS.md、context.md及docs/memory-index.md；后端契约见[PR #2 的文档差异](https://github.com/account-edu/cs-chisha/pull/2/files)。保留docs/persona.md中的明确偏好，随后检查Git状态。
## 当前状态
- 日期：2026-10-26；PR #1于2026-10-21已合并；已同步负责人master 6c9e02d。
- 分支：feat/backend-services；主应用server/index.js启动，server/app.js创建独立HTTP实例。
- 已补齐评价/回复/投票、举报/投稿审核、私密偏好/收藏/历史，以及规则推荐与可选DeepSeek排序；React交互已接线，4317代理兼容。
- 数据：.data/chisha.json，v1兼容至v2；原子写入、串行变更、失败回滚，限单进程；不重置本机账号和窗口。
- 会话：学生chisha_session、管理员chisha_admin_session独立；重启需重新登录。
- 验证：后端10项、原型9项测试和检查通过，TypeScript/Vite构建通过；DeepSeek仅模拟验证，未作真实付费调用；空菜单推荐页浏览器检查通过。
- 项目根D:/codex_work/cs-chisha，共享输出D:/codex_work；Node.js >=22。
## 边界
- 仅奉贤；保留上游已整合的目录、地图和管理入口，不扩展徐汇。
- 4317目前主要提供目录/地图/管理；社区与个人数据React页面仍在根应用；目录收藏仍本浏览器，窗口/菜品收藏走后端。
- 未知配料和交叉接触不宣称安全；未明确标注辣度不按默认0认定不辣；当前供应未验证。
- DeepSeek需独立授权与服务端配置；只做合格候选排序，无配置或异常回退规则。
- JSON写入及会话限流均为本机单进程方案，不声称生产级治理或SRS全部完成。
- 不提交.env.local、.data、原型本机记录、截图或私人记忆运行时；不在README放明文凭据。
## likely_next_task
按 PR #2 的后端接口说明进行真实菜单核验、浏览器端到端和真实模型联调；生产化再建设数据库、备份、分级权限与完整内容/隐私流程。
