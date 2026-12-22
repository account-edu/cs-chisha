# 吃啥 Cloudflare 部署

Cloudflare Workers 在同一个 `workers.dev` 站点提供网页和 `/api/`。奉贤目录、菜品、图片及登录会话保存在一个 SQLite-backed Durable Object。线上菜单从空目录开始；本机 `.data/` 和 `.env.local` 不会在部署时上传。Windows 启动脚本继续使用本地文件存储。

## 主分支自动发布

固定地址为 [吃啥](https://chisha-campus-food.ruolinchen50.workers.dev/)。在 Cloudflare 中打开**现有的** `chisha-campus-food` Worker，进入 Settings → Build，连接 GitHub 仓库 `account-edu/cs-chisha`。私有仓库须由具备安装权限的成员授权 Cloudflare GitHub 集成。

| 配置 | 值 |
| --- | --- |
| 生产分支 | `master` |
| 根目录 | 仓库根目录 `/` |
| 构建命令 | `npm test && npm run build:cloud` |
| 部署命令 | `npx --no-install wrangler deploy` |
| 其他分支预览 | 关闭 |

Cloudflare 安装锁文件中的依赖后执行构建命令。测试失败时停止发布。成功的构建写出 `/deployment.json`，将其中的 `commit` 和 GitHub `master` 提交对照，即可确认公网版本。还应检查 `/api/health`，并用现有线上管理员账号验证后台可访问。

自动发布沿用现有 Worker、SQLite Durable Object 和 Cloudflare Secrets。保留当前绑定、迁移标签和 Worker 名称。日常功能先发 PR，合并到 `master` 后触发生产发布。

### 使用 GitHub Actions 发布

当负责人无法安装 Cloudflare GitHub App 时，可以用仓库中的 `Publish Chisha to Cloudflare` 工作流。仅启用一条自动发布路线。

1. 在现有 Worker 的 Settings → Builds 创建只允许发布 `chisha-campus-food` 的 API Token。
2. 在负责人仓库的 **Settings → Secrets and variables → Actions** 添加仓库 Secret `CLOUDFLARE_API_TOKEN` 和仓库变量 `CLOUDFLARE_ACCOUNT_ID`。部署 Token 与网站管理员密码分别管理。
3. 合并工作流后，推送到 `master` 即触发发布，也可在 Actions 页面手动从 `master` 运行。工作流会核对公网发布版本与后端健康状态。

## 手动部署与恢复

1. 用 Node.js 22 或更新版本执行 `npm ci`、`npm run build`、`npm test` 和 `npm run test:cloud`。
2. 执行 `npx wrangler login`，在浏览器授权正确的 Cloudflare 账号。首次使用 Workers 时，在控制台启用账号的 `workers.dev` 子域名。
3. 准备一个仅本机可读、且不在仓库中的 JSON 密钥文件。设置 `ADMIN_USERNAME`、`ADMIN_PASSWORD`；需要第二个管理员时另外设置 `ADMIN_SECONDARY_USERNAME`、`ADMIN_SECONDARY_PASSWORD`；需要第三个管理员时设置 `ADMIN_TERTIARY_USERNAME`、`ADMIN_TERTIARY_PASSWORD`。线上使用独立的长随机密码。
4. 首次部署时执行 `npm run deploy:cloud -- --secrets-file <密钥文件路径>`。已配置生产密钥时可使用 `npm run deploy:cloud`。密码作为 Cloudflare Secret 保存。
5. 在外网浏览器打开首页并检查 `/api/health`。由管理者登录「后台管理 → 食堂与窗口」，在实际窗口录入经核对的菜品。另一台设备打开同一个网址并刷新，确认能读到这条菜品。

如需更换管理员密码，执行 `npx wrangler secret put ADMIN_PASSWORD` 或对应的第二/第三账号命令（`ADMIN_TERTIARY_USERNAME`、`ADMIN_TERTIARY_PASSWORD`）。在运营中保留本地菜单证据，避免上传测试数据。修改 Worker 时保留 `ChishaBackend` 的绑定和迁移标签，改名或删除按 Cloudflare 的 Durable Object 迁移流程处理。

发布发现异常时，在 Cloudflare Worker 的 Deployments 页面回滚到上一可用版本，再在 GitHub 修正或回退对应提交。代码回滚不会恢复数据库内容。
