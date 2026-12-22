# MVP1 选餐模块交接契约

适用范围见 [MVP1 范围](mvp1-scope.md)。本文件定义三个模块交接的文档契约。请求可以由同一进程内部传递，路径和传输方式由实现任务决定。

## M01 → M02

正式选餐请求包含以下字段。未限定的食堂、窗口用 `null`。两种约束数组为空表示用户没有填写相应限制。

~~~json
{
  "campusId": "shnu-fengxian",
  "canteenId": null,
  "stallId": null,
  "mealType": "lunch",
  "budgetMaxFen": 1500,
  "tasteConstraints": [],
  "dietaryConstraints": [
    { "kind": "exclude", "code": "peanut", "label": "花生" },
    { "kind": "unparsed", "label": "我写下但未识别的忌口" }
  ]
}
~~~

餐次为 `breakfast`、`lunch`、`dinner`、`snack` 之一。预算为整数分，范围 100 至 20000，含端点。结构化口味以 `{kind:"prefer", code, label}` 传递，使用 M01 控件提供的枚举。忌口为 `exclude` 或 `unparsed`，两者都是硬限制。未识别的忌口保留原文供用户修改，M02 返回 `evidence_insufficient`，不把它当作空限制。目录搜索关键词只用于目录，筛选范围通过食堂、窗口及结构化条件传递。

M02 从服务端正式目录取候选。客户端不传价格、来源、候选数组或放宽数据校验的开关。演示数据只用于单独的演练流程，正式目录和正式推荐响应均不接收演示记录。

## M02 → M03

HTTP 200 响应为 `{requestId, result}`。结果字段如下。

| 字段 | 成功 | 无结果 |
|---|---|---|
| `result.status` | `matched` | `empty` |
| `result.candidates` | 1 至 3 条正式快照，保持 M02 的排序 | 空数组 |
| `result.reasonCode` | `null` | `catalog_empty`、`no_match`、`over_budget`、`evidence_insufficient`、`no_supply` 之一 |

快照包含 `dishId`、`name`、`spec`、`canteenName`、`stallName`、`isDemo:false`、`price:{amountFen,channel,source,sourceType,checkedAt}` 和 `supply:{status}`，可附 `floor`、`windowNumber`。价格为整数分，必须对应本次筛选使用的渠道和来源，本轮正式筛选使用 `dine_in`。目录可另标 `takeaway`，外卖价不参与正式预算比较。来源类型为 `stall_declared`、`platform_menu` 或 `user_report`，实际证据仍须已核验并在适用范围内。正式候选供应为 `available` 或 `unknown`；`unknown` 保留在快照中供接口校验和后台核验，学生端卡片不展示供应字段。M03 保留 M01 的本次提交条件用于回填，不从候选推断忌口。

快照中的规格、窗口/档口、价格渠道、来源、核验时间和供应状态用于 M03 契约校验与后台核验；学生端展示按 M03 AC-01 只显示菜名、档口、价格、食堂、楼层。

| 原因 | 判定 |
|---|---|
| `catalog_empty` | 奉贤正式目录没有已核验记录 |
| `evidence_insufficient` | 忌口无法解析，或预算及其他条件通过后缺乏判定硬性忌口所需的证据 |
| `over_budget` | 可用于比较的菜品均超预算 |
| `no_supply` | 范围内其他条件匹配的规格均明确停售、关闭或售罄 |
| `no_match` | 目录非空，但没有匹配，且不属于以上原因 |

同一次请求同时有多个排除原因时，按 [M02 的原因优先级](module-02-recommend.md#4-功能需求) 判定。接口使用 HTTP 400 加 `{code:"invalid_condition",message,requestId,details:[{field,reason}]}` 表示输入错误，校区错误用 `field:"campusId",reason:"campus_mismatch"`。读数据失败用 HTTP 500 加 `{code:"server_error",message,requestId}`。M03 将互相矛盾的状态和候选、未知原因码、缺少必需字段或混入演示菜的正式响应整次视为获取失败。保留原条件供手动重试。
