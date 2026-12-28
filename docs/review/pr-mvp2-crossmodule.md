# 第 14 周跨模块 PR 复核

本次为已合并 PR 的事后代码与证据复核，基线为 `ff84d9740d005deebfd2b5dd8bfab64125bdbaff`。GitHub 对下列 PR 未显示独立人工 Review，组内人工复核栏待签。

| PR | 跨模块影响与检查结果 | 回归与并发证据 |
| --- | --- | --- |
| [#67](https://github.com/account-edu/cs-chisha/pull/67)、[#84](https://github.com/account-edu/cs-chisha/pull/84) | 导入 → 审核 → 目录 → 结果。旧菜 ID 保留，新目录仅接受正式规格；字段、错误码和状态见接口契约 | 同键重放、旧版本 409、写失败恢复和正式目录隔离 |
| [#131](https://github.com/account-edu/cs-chisha/pull/131) | 批次通过后在档口详情和正式目录可查询 | 核验发布不混入演示数据，导入与发布保存检查 |
| [#134](https://github.com/account-edu/cs-chisha/pull/134) | 新增独立随机菜品接口，选餐助手沿用正式接口；授权与配额由服务端校验 | 随机候选测试、模型无效结果与超时回退；真实在线调用取决于服务端配置 |
| [#135](https://github.com/account-edu/cs-chisha/pull/135) | 新增可选参数 `mainDishOnly` 和菜单角色标签；未传参数的旧调用沿用原入口；学生页面显式传入选项 | 价格、忌口、无候选、手动重试和主菜约束回归 |

本次回归见 [回归证据](mvp2-regression-evidence.md)。人工复核应逐项核对代码版本、受保护文件、接口兼容、并发约束和 AI 调用边界后填写姓名、日期和结论。
