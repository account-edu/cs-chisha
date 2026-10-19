# 吃啥

面向高校学生的校园餐饮发现、评价与个性化推荐网页。当前试点为上海师范大学奉贤校区，地图标注紫藤苑、金桂苑、玉兰苑，以及大学生活动中心改造的师大小厨。

## 本地运行

需要 Node.js 18 或更新版本。

```bash
npm install
npm run dev
```

打开 Vite 在终端显示的本地地址。`npm run dev` 同时启动网页和本地 API 服务。

管理员账号配置在项目根目录 `.env.local`，由 `ADMIN_USERNAME` 和 `ADMIN_PASSWORD` 提供。该文件已加入 Git 忽略。生产预览：

```bash
npm run build
npm run preview
```

生产预览地址为 `http://127.0.0.1:8787`。本地用户、邀请码、管理员录入的窗口菜单及地图关联保存在 `.data/chisha.json`；备份该文件即可保存录入数据。

## 账号与权限

- 管理员使用 `.env.local` 中配置的账号密码登录。只有登录后才能打开内容管理。
- 管理员可以生成一次性邀请码，并在“食堂与窗口”页录入窗口及菜单。
- 普通用户使用邀请码注册，创建密码后用学号登录。当前只开放学生身份；老师身份可后续增加。
- 服务端用 HttpOnly 会话 Cookie 管理登录状态；每个管理员写接口都会重新校验管理员权限。
- 密码使用随机盐和 scrypt 哈希保存。不要将 `.env.local` 或 `.data/` 上传到代码仓库。

## 地图与窗口数据

项目使用主目录的 `mmexport1746619778677.png` 地图，网页副本在 `public/maps/fengxian-campus.png`。地图位置坐标保存在 `src/mock/maps.json`，按图片宽高换算为百分比：紫藤苑 `(25.6, 26.2)`、金桂苑 `(41.2, 12.9)`、玉兰苑 `(50.9, 32.5)`；师大小厨 `(24.0, 17.6)`，位置对应大学生活动中心右半格子。

三处食堂的两层信息参考[上海师大后勤服务中心](https://houqin.shnu.edu.cn/fxys/list.htm)。楼层页目前只显示窗口清单，没有预设走廊、店铺方位或楼层结构。等拿到楼层结构示意图，再按图添加布局和文字。

### 从后台录入

1. 用管理员账号登录，打开“食堂与窗口”。
2. 选择紫藤苑、金桂苑、玉兰苑或师大小厨，再选楼层或店铺区域。
3. 填写窗口名称、窗口位置、人均价格、营业时间、风味标签、简介；可同时录入一道菜。保存后，在该窗口条目上点“添加菜品”继续录入其他菜单项。
4. 店铺、菜单和菜品照片可以直接从后台选择上传（JPG、PNG、WEBP、GIF，单张最大 8 MB），也可以填入已有图片路径或 URL。上传文件保存在 `.data/uploads/`。
5. 保存后窗口会加入所选地点和楼层，并显示在窗口列表与地图楼层页。

### 直接维护种子数据

地图默认配置在 `src/mock/maps.json`。每个 `places` 项含 `id`、`areaId`、`kind`、地图 `x/y` 和 `floors`；窗口只用 `stallId` 关联到所属楼层，不预设窗口坐标或走廊结构。位置和菜单建议使用后台表单录入；项目从首次运行开始会把地图种子复制到 `.data/chisha.json`，已有数据时更改种子不会覆盖数据库。

窗口对象使用 `src/types/index.ts` 中的 `Stall` 类型，菜品使用 `Dish` 类型。数据保存在 `.data/chisha.json`，不要手动删除这个文件，否则会丢失已录入账号、邀请码和菜单。

## API 与服务端

开发时 Vite 将 `/api` 转发到本地 Node 服务；生产环境由同一服务提供静态网页和 API。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `POST` | `/api/auth/register` | 邀请码注册学生账号 |
| `POST` | `/api/auth/login` | 学号密码登录 |
| `GET` | `/api/auth/session` | 恢复用户登录状态 |
| `GET` | `/api/campuses/:campusId/map` | 地图标记、地点楼层与窗口关联 |
| `GET` | `/api/campuses/:campusId/stalls` | 校区窗口与菜品 |
| `GET/POST` | `/api/admin/invites` | 管理邀请码 |
| `GET/POST` | `/api/admin/stalls` | 管理窗口与菜单 |
| `DELETE` | `/api/admin/stalls/:id` | 删除窗口资料 |
| `GET/POST` | `/api/admin/login` 等 | 管理员会话登录和退出 |
| （预留） | `/api/recommendations` | 后续接入服务器端 DeepSeek 推荐服务 |

DeepSeek API Key 只放服务器环境变量 `DEEPSEEK_API_KEY`，由服务器请求模型，不能使用 `VITE_` 前缀或放进浏览器代码。评价、点赞点踩、举报审核、用户偏好云端同步等服务仍需逐步接入。

学校的[校园地图系统](https://ditu.shnu.edu.cn)提供三维仿真和实景信息，但目前校外访问受限；本项目先使用可核对的平面图交互，取得可用公开地图接口或建筑模型后再评估 3D 接入。

## 技术栈

- React 18、TypeScript、Vite
- Tailwind CSS、lucide-react
- Node.js 内置 HTTP 服务和本地 JSON 数据文件


## 项目调研、需求及参考原型

- [可行性研究报告](docs/可行性研究报告.md)
- [软件需求规格说明书（SRS）](docs/软件需求规格说明书_SRS.md)
- [奉贤食堂调研与采集依据](docs/奉贤食堂调研.md)
- [独立本机原型说明](DEVELOPMENT.md)，源码位于prototypes/fengxian-local；不替换本页所述React主应用。
- [本次成果整合说明](docs/成果整合说明.md)：版本基线、两套目录数据的差异及后续对接边界。
