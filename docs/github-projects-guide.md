# 吃啥：GitHub Projects设置与使用流程

核对日期：2026-11-04。本次提供指南，尚未创建线上看板、Issue或PR。

## 1. 选择归属

建议先在`zhutao-coding`个人账号下建立“吃啥｜项目交付与开发”，关联自己的fork，以便日常独立维护。若课程要求看板直接出现在`account-edu/cs-chisha`的Projects页，需要该仓库同一所有者创建看板并给你协作权限。

GitHub仓库的“Link a project”只列同一用户或组织名下的项目；个人看板不能直接作为另一个所有者仓库的该入口。归属不同仍可在文档放普通看板链接，但不会因此获得上游管理权。[官方：关联仓库](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/adding-your-project-to-a-repository)

## 2. 创建看板

1. GitHub右上角头像 → **Your profile** → **Projects** → **New project**。
2. 选择空白 **Board**，名称填“吃啥｜项目交付与开发”，创建。
3. 在项目简介或项目README写明：本周交付仓库规范、AI规则及协作流程；业务开发暂停；需求入口为仓库`context.md`和`spec/`。
4. 到项目Settings确认可见性。私有仓库建议先使用私有看板，并向验收人员授予合适权限。

Projects支持Board、Table、Roadmap；本项目先用Board即可。[官方：创建项目](https://docs.github.com/en/issues/planning-and-tracking-with-projects/creating-projects/creating-a-project)

## 3. 关联你的仓库

打开[个人fork](https://github.com/zhutao-coding/cs-chisha) → **Projects** → **Link a project** → 选择刚创建的项目。项目Settings中的 **Default repository** 设为`zhutao-coding/cs-chisha`，避免后续从看板创建Issue时选错仓库。[官方：关联及默认仓库](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/adding-your-project-to-a-repository)

## 4. 配置字段与列

以下是本项目建议，不是GitHub强制要求：

| 字段 | 类型 | 建议值 |
|---|---|---|
| Status | 单选，Board按此分组 | Backlog、Todo、In progress、In review、Done、Blocked |
| Assignees | 内置负责人 | 实际执行人员，初期可先由你负责 |
| Priority | 单选 | P0本周必交、P1后续、P2探索 |
| Type | 单选 | Docs、Chore、Feature、Bug、Spike |
| Due date | 日期 | 填老师实际要求的截止日，不猜日期 |
| Evidence | 文本 | 文档路径、提交或验收链接 |

保留一个Board和一个Table视图：Board用于日常流转，Table用于查看负责人、截止日期和证据。更改视图后保存。

## 5. 录入本周五张任务卡

在fork的Issues创建以下任务并加入项目；若fork未启用Issues，在有管理权限时到仓库Settings → General → Features开启。也可先用项目Draft item记录，后续转Issue。

| 标题 | 类型 | 初始状态 | 验收证据 |
|---|---|---|---|
| W-01 明确项目全局业务边界 | Docs | In review | `context.md` |
| W-02 整理AI协作规则 | Docs | In review | `AGENTS.md`、`CLAUDE.md` |
| W-03 补齐标准目录与README | Chore | In review | 各目录入口、`readme.md`、文档检查结果 |
| W-04 建立GitHub Projects看板 | Chore | In progress | 实际看板URL、字段及任务视图 |
| W-05 提交无业务代码的练习PR | Docs | Backlog | 授权后创建的实际PR URL；当前暂不提交 |

上表建议在你把本地文档加入看板时使用；“In review”表示待查看，不代表已合并。每张卡分配负责人，填写真正截止日，并写清可检查的完成条件。尚无线上文件链接时先记相对路径，上传后再补可访问的链接。

可复制的Issue正文：

```markdown
## 目标
本项要解决的问题：

## 产出
仓库路径或页面：

## 验收条件
- [ ] 内容与当前项目状态一致
- [ ] 可通过文件、截图或操作核对
- [ ] 已填写证据链接

## 阻塞与依赖
无／具体条件：

## 结果
实际完成时间、验证结果及证据：
```

## 6. 设置工作流

项目右上角菜单 → **Workflows**，检查已有默认规则，避免重复配置。可设置新增条目为Todo、Issue关闭为Done、PR合并为Done。若“PR关闭”也自动Done，应检查其配置或关闭该规则，避免把未合并就关闭的PR误当完成。是否自动完成以团队验收口径为准。[官方：内置自动化](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations)

初期先手动添加任务即可。后续在自动加入项目的工作流里选定fork，再按实际标签配置过滤条件。自动加入只能帮助收集任务，不能替代内容审核或验收。

## 7. 日常推进与交付

`Backlog → Todo → In progress → In review → Done`；有阻塞时移到Blocked并说明需要什么条件。任务完成后贴证据；延期或需求变化直接更新卡片，避免只在聊天里留下进度。

创建PR时关联对应Issue，待实际合并再关闭完成。W-05 记录实际文档 PR，合并状态以 GitHub 为准。通常“无业务代码的空PR”指文档或仓库初始化练习；完全无文件差异无法形成普通可审阅PR。应使用从上游 master 建立的独立文档分支，避免把已有后端PR或未完成菜单代码带进去。

## 8. 权限与验收

项目Settings → **Manage access**可邀请协作者；需要改卡片的人给Write，查看验收的人给Read，管理项目设置的人才需要Admin。私有仓库内容还受仓库自身权限限制；给项目权限不等于给私有代码权限。[官方：项目权限](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-access-to-your-projects)

交付时检查：看板URL可访问、五张卡片存在、负责人和截止日齐全、状态与事实一致、已完成项带证据。截图能辅助展示，线上可访问的项目才是看板交付本体。

本机CLI此前缺少`read:project`权限，这不妨碍你在网页按现有账号权限设置。若以后授权使用CLI管理，再由你检查并授予所需权限；本轮未刷新令牌或修改线上权限。
