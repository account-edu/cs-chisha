# 干净安装与重启持久化验证（#56）

**2026-11-23 复核通过。** 新工作区从负责人主分支 `a8ddbef` 整合本记录后，Windows 上使用 Node.js 24.18.0、npm 11.16.0，执行 `npm ci --offline --no-audit --no-fund` 安装 174 个锁定包。53 项自动测试及构建通过。新版启动探针使用隔离端口和临时 JSON 目录，15 项断言通过，包括旧会话失效、重新登录及实际审计留存。隔离 Worker 持久化和导入恢复也通过。本次使用缓存做干净安装，未把该耗时与下方历史联网安装的耗时比较。

## 原始记录

**结论：通过。** 干净克隆可完成安装、测试、构建与启动；导入→待核验→核验→正式目录链路可用；**进程重启后条目、价格、来源、核验时间、目录版本与批次记录全部保留**；云端运行时脚本同样通过。共 13 项检查全部通过（退出码 0）。

- 关联工单：[#56 \[MVP2\] 测试干净安装与重启持久化](https://github.com/account-edu/cs-chisha/issues/56)
- 执行基线：`account-edu/cs-chisha` `master` @ `7e92d26`
- 执行时间：2026-11-22 21:30–21:50（+08:00）
- 环境：Windows 11 · Node.js **v22.20.0** · npm **10.9.3** · 内存会话 · 本地 JSON 存储

## 1. 环境与配置键

| 项 | 值 |
|---|---|
| Node / npm | v22.20.0 / 10.9.3 |
| OS | Windows 11（win32 x64） |
| 数据目录 | `CHISHA_DATA_DIR`（探针使用临时目录，用后删除） |
| 端口 | `PORT`（探针固定 `8911`；默认 `8787`） |
| 管理员账号 | `ADMIN_USERNAME` / `ADMIN_PASSWORD`（探针用一次性合成凭据） |
| npm 源 | `registry.npmmirror.com` |
| AI 配置 | **未配置**（`DEEPSEEK_API_KEY` 缺失，验证无 AI 时规则链路可用） |

## 2. BOOT-01：干净安装

在全新临时目录执行 `git clone` 本地仓库（HEAD `d922fd8`，与 `master` 内容一致），再按 README 的命令执行：

| 步骤 | 命令 | 结果 |
|---|---|---|
| 1 | `git clone <repo> clean` | 成功 |
| 2 | `npm ci` | **added 177 packages in 15s** |
| 3 | `npm test` | **pass 51 / fail 0** |
| 4 | `npm run build` | `tsc && vite build` 成功，`dist/assets/index-*.{css,js}` 生成（2.16s） |
| 5 | `npm start`（探针托管启动） | 日志输出「吃啥数据服务已启动：http://127.0.0.1:8911」，`GET /api/health` 200 |
| 6 | 空目录首次访问 `/api/catalog?campusId=shnu-fengxian` | `items: 0`，`reasonCode: catalog_empty` |

> 说明：本次仓库自带 `node_modules` 已存在时会先清空再 `npm ci`，因此步骤 2 输出的是真实冷装耗时。

## 3. BOOT-02：导入到重启的完整链路

复现脚本：[`docs/test/startup-probe.mjs`](startup-probe.mjs)

```bash
node docs/test/startup-probe.mjs
```

脚本用 `child_process` 真实拉起 `server/index.js`，通过 HTTP 完成全部操作，随后**杀掉进程并重启**，读取同一数据目录比对。

| # | 检查 | 预期 | 实际 | 判定 |
|---:|---|---|---|---|
| 1 | 健康检查 | `campusId=shnu-fengxian` | 同 | 通过 |
| 2 | 启动日志含端口 | `http://127.0.0.1:8911` | 同 | 通过 |
| 3 | 空正式目录 | `items:0` + `catalog_empty` | 同 | 通过 |
| 4 | 导入批次状态 | `pending` | `pending` | 通过 |
| 5 | 待核验不公开 | 正式目录 0 条 | 0 条 | 通过 |
| 6 | 核验后进入正式目录 | 2 条 | 2 条 | 通过 |
| 7 | 堂食价与来源 | `[1600, "窗口价目牌", "dine_in"]` | 同 | 通过 |
| 8 | 重启后条目数保留 | 与重启前一致 | 一致 | 通过 |
| 9 | 重启后价格/来源/核验时间 | 完全一致 | `[1600,"窗口价目牌","2026-11-22T13:04:16.265Z"]` 一致 | 通过 |
| 10 | 重启后目录版本 | `rev3` | `rev3` | 通过 |
| 11 | 重启后管理员会话失效 | 需重新登录（内存会话设计） | 重新登录成功 | 通过 |
| 12 | 重启后批次记录可查 | 同一 `batchId` 与 `counts` | `{"created":2,"updated":0,"unchanged":0}` 一致 | 通过 |
| 13 | 无 AI 配置时规则选餐 | `matched`，返回 5 元菜品 | `matched` / `500` 分 | 通过 |

## 4. 云端运行时

```bash
npm run test:cloud
```

输出：`Cloud runtime: origin protection, upload, commit, approval, catalog and persisted sessions, menu and image verified.`

覆盖来源保护、上传、确认、核验、目录与**会话持久化**、菜单与图片。该脚本运行于本地模拟的 Cloudflare 运行时，**未连接真实 Cloudflare 账户**（本机无 `CLOUDFLARE_API_TOKEN`），因此不能据此声称生产部署已验证。

## 5. 观测到的事实

1. **会话不持久、数据持久**：重启后管理员 Cookie 失效需重新登录，但菜单、批次、目录版本全部保留。这与 `docs/后端开发与接口.md` 的说明一致，不是缺陷。
2. **待核验严格隔离**：`pending` 批次在核验通过前不进入 `/api/catalog`。
3. **启动健康**：空目录不报错，`health` 与 `catalog_empty` 均正常返回。
4. **依赖可复现**：`npm ci` 严格按 `package-lock.json` 安装 177 个包，无 peer 冲突警告。

## 6. 失败与阻塞

| 项 | 状态 |
|---|---|
| 本地安装/测试/构建/启动 | 通过 |
| 本地 JSON 持久化（重启） | 通过 |
| 云端运行时（本地模拟） | 通过 |
| 真实 Cloudflare 部署验证 | **未执行**（无凭据，且不属于本 Issue 验收项） |
| 真实菜单数据的持久化 | **未覆盖**（依赖 `#57` 的真实采集结果；本记录使用合成工作簿） |

## 7. 复现命令汇总

```bash
# 干净安装
npm ci && npm test && npm run build

# 启动（默认 8787）
npm start

# 本地持久化探针（含真实进程重启）
node docs/test/startup-probe.mjs

# 云端运行时
npm run test:cloud
```
