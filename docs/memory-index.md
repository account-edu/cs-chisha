# 项目记忆索引

- 项目：吃啥，上海师范大学奉贤校区饮食工具；用户明确不做徐汇。
- 主目录D:/codex_work/cs-chisha，fork为zhutao-coding/cs-chisha，upstream为account-edu/cs-chisha。
- 2026-10-19创建PR #1（调研、可行性报告、SRS和原型）；2026-10-21已合并。
- 2026-10-26已快进同步6c9e02d，负责人已将地图/管理API与4317原型界面整合；本次在feat/backend-services继续开发。
- 根目录React/TypeScript/Vite界面；server/index.js启动、app.js应用工厂、storage.js数据兼容及原子写入、community.js社区与个人数据、recommendations.js规则/DeepSeek。
- 补齐评价/回复/投票、举报与投稿审核、本人偏好/收藏/历史；React从本地假成功改为服务端确认后展示，失败保留表单。
- 学生和管理员Cookie独立；服务端确定作者，校验对象与权限；写入串行并在存储失败时回滚。
- .data/chisha.json从v1兼容到v2；追加reviews/reports/submissions/audit和种子缺失地点，不覆盖已有地点/窗口，不自动迁移原型私密记录。
- 4317/master-api增加新接口白名单、正文限制及超时；保留现有入口及管理功能，未将React社区UI移植到4317。
- 推荐只用后台已审核菜品；客户端仅限制候选ID；忌口证据不足或辣度未知不自动放宽；供应未验证。模型只做排序，不展示模型自由医学/价格结论。
- DeepSeek默认不调用，需学生本次授权和服务端密钥；超时/无额度/无配置/错误输出回退规则。日限额为进程内UTC计数，非账单或分布式保护。
- 测试：2026-10-26后端10项、原型9项及语法/目录检查通过，主应用构建通过；AI为模拟响应，无真实付费调用；补充空菜单推荐页浏览器检查通过、无控制台错误/警告；未执行完整端到端验收。
- 文档：docs/后端开发与接口.md为当前后端契约；旧可行性/SRS的C0仍指864dba7原型，R1/R2须与当前主应用逐项映射。
- 私有数据：.env.local、.data、prototypes/fengxian-local/data/local、artifacts、.agent/memory-runtime忽略，不进入Git。
- 旧README明文内测凭据已移除；历史提交仍需实际负责人视使用情况轮换，开发任务未读取或更改本机真实凭据。
- 后续：真实菜单与配料证据、端到端与真实模型联调，再开展数据库、备份恢复、窗口分级权限、图片/申诉/隐私治理。
- POST-1已更新项目上下文；POST-2保存开发与验证记录并提交；POST-3仅同步本项目被忽略的运行状态，不修改全球偏好或其他项目记忆。
