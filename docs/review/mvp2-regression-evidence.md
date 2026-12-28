# 第 14 周 MVP1 与 MVP2 回归证据

应用基线 `ff84d9740d005deebfd2b5dd8bfab64125bdbaff`，隔离数据和独立 Edge 会话。课程示例的编号以本项目实际 [MVP1 验收条款](../../spec/mvp1-scope.md#演示验收条件) 为准。

| 条款 | 执行证据 | 结果 |
| --- | --- | --- |
| SCOPE-01 | 奉贤午餐，预算恰好 15 元；页面卡片显示合成菜、档口、食堂、楼层和 ¥15；接口返回真实候选形状、非演示标记 | 通过 |
| SCOPE-02 | 预算改为 14.99 元，返回 `over_budget`，金额保留；恢复 15 元并勾选忌花生，返回 `evidence_insufficient` | 通过 |
| SCOPE-03 | 启动空正式目录页面，选餐返回 `catalog_empty` | 通过 |
| SCOPE-04 | 浏览器对选餐请求注入一次 HTTP 503，验证手动重试提交同一组参数并恢复结果 | 通过 |
| 主菜、审核与导入增量 | 全部应用单测和接口测试；覆盖主菜筛选、导入预览、审核权限、价格、并发与失败恢复 | 98 项通过 |
| Cloudflare 隔离运行 | 多实例、来源限制、会话、发布和图片用例；专项验证同键并发、过期版本 409 与重启回放 | 通过 |
| T11 | [迁移与恢复](t11-migration-execution.md) 通过后回归 | 通过 |

命令：

```text
node scripts/verify-mvp2-migration.mjs
npm test
npm run build
node --test tests/browser/week14-mvp1-regression.test.mjs
npm run test:cloud
node scripts/test-cloud-import-recovery.mjs
```

浏览器回归需要 Edge 和可解析的 Playwright。本次用 `CHISHA_BROWSER_RUNTIME` 指向本机运行时的 `package.json`，并用 `CHISHA_PLAYWRIGHT_PACKAGE=playwright-core`。Cloudflare 专项的写失败注入由 JSON 存储用例覆盖。人工跨模块评审状态见 [复核记录](pr-mvp2-crossmodule.md)。
