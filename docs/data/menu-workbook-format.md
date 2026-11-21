# 菜单采集工作簿格式 v1 草案

状态为待审批。建议文件名为 `吃啥_奉贤菜单_采集日期.xlsx`，仅接收 .xlsx。此文档是审批预览，获批后再制作空模板和导入器。工作簿描述长期逻辑数据模型，物理存储可由 JSON 演进为数据库，格式以 schema_version 管理兼容变更。

## 填写规则与最小交付

每张表第一行用下列中文列名，英文键用于服务端映射。ID 全部作为文本，例如组员预分配 ST-ZT-001、DS-ZT-001、SP-ZT-001。名称变化保留原 ID。同名菜不同窗口分别建菜品，不同大小份分别建规格。食堂和既有窗口由维护者先给目录，组员优先引用，新增地点先核对。

首次推荐验收需要元信息、食堂、窗口、菜品、规格、报价、证据和证据关联八张表中涉及的记录。已存在的食堂窗口也要列入工作簿引用清单，导入器与服务端核对。扩展四表无数据时保留表头即可。这些是多表工作簿，一个窗口通常只需填一次位置，菜品和规格各一行，报价和证据可多行。

R 必填，C 条件必填，O 可空。空表示未知，零仅用于已证实的零值。中文显示值映射为固定英文枚举。时间采用带 +08:00 的 ISO 8601 文本，营业时间采用上海本地 HH:mm，跨日用结束次日标记。列表用半角分号，禁止合并单元格、宏、公式及外部工作簿链接。金额填写元、最多两位小数，服务端精确转整数分。ID／日期按文本，数值按指定类型，字符串首尾空白可清理，表内空白行忽略。报价 0 元只有明确免费证据才能录入。

## 工作表与关系

食堂 → 窗口 → 菜品 → 规格 → 报价。证据关联表将一个证据关联到窗口、菜品、规格、报价、成分断言、营养记录或供应记录。一条链接说明证据具体证明什么。同一证据可复用。

### 00 元信息

| 中文栏目 | 英文键 | 要求与含义 |
|---|---|---|
| 格式版本 | schema_version | R，固定 menu.v1 |
| 工作簿编号 | workbook_id | R，组内唯一文本，每次新交付分配 |
| 校区编码 | campus_id | R，shnu-fengxian |
| 采集组员代号 | collector_ref | R，组内代号，不填手机号等私人信息 |
| 采集日期 | collected_on | R，YYYY-MM-DD |
| 数据用途 | data_mode | R，正式 official 或演练 demo |
| 交付说明 | notes | O，文本 |

本表一行。导入批次、文件哈希、操作者和提交时间由服务端生成，不由组员伪填。

### 01 食堂

| 中文栏目 | 英文键 | 要求与含义 |
|---|---|---|
| 食堂编码 | canteen_id | R，稳定唯一 |
| 校区编码 | campus_id | R，shnu-fengxian |
| 食堂名称 | name | R，按实地名称 |
| 别名 | aliases | O，分号列表 |
| 位置说明 | location_text | O |
| 纬度 | latitude | O，与经度成对，数值 |
| 经度 | longitude | O |
| 营业状态 | operating_status | R，open／closed／unknown |
| 备注 | notes | O |

### 02 窗口

| 中文栏目 | 英文键 | 要求与含义 |
|---|---|---|
| 窗口编码 | stall_id | R |
| 食堂编码 | canteen_id | R，引用 01 |
| 窗口名称 | name | R |
| 楼层 | floor | O，文本 |
| 窗口号 | window_number | O，文本保留前导零 |
| 位置说明 | location_text | O |
| 经营品类 | cuisine_tags | O，分号列表 |
| 营业状态 | operating_status | R，open／closed／unknown |
| 来源商户编号 | external_merchant_ref | O，平台非敏感公开 ID |
| 平台店铺链接 | shop_url | O，公开 HTTPS，不填含登录令牌的链接 |
| 备注 | notes | O |

### 03 菜品

| 中文栏目 | 英文键 | 要求与含义 |
|---|---|---|
| 菜品编码 | dish_id | R |
| 窗口编码 | stall_id | R，引用 02 |
| 菜品名称 | name | R |
| 别名 | aliases | O |
| 菜品分类 | category | R，主食／荤菜／素菜／汤／小吃／饮品／套餐／其他 |
| 菜品描述 | description | O，仅有依据内容 |
| 烹饪方式 | cooking_methods | O，蒸／煮／炒／炸等分号列表 |
| 菜品标签 | taste_tags | O，如酸／甜／鲜香；未知留空 |
| 辣度 | spicy_level | O，0—3 整数，0 也须证据 |
| 配料声明完整度 | ingredient_completeness | R，unknown／partial／complete |
| 备注 | notes | O |

分类与口味字典可扩展，机器码随模板版本记录。素菜分类不自动等于纯素，须成分证据。

### 04 规格

| 中文栏目 | 英文键 | 要求与含义 |
|---|---|---|
| 规格编码 | spec_id | R，推荐候选的稳定 ID |
| 菜品编码 | dish_id | R，引用 03 |
| 规格名称 | name | R，小份／大份／一荤两素等 |
| 份量数值 | portion_value | O，正数 |
| 份量单位 | portion_unit | C，有份量数值时填 g／ml／个／份 |
| 套餐组成 | composition_text | O，已知时注明组成与换菜规则 |
| 适用餐次 | meal_types | R，breakfast;lunch;dinner;snack 中选 |
| 默认供应状态 | supply_status | R，available／unknown／sold_out／discontinued |
| 图片证据编码 | image_evidence_id | O，引用有展示许可的图片证据 |
| 备注 | notes | O |

共享契约原 dishId 指可推荐规格。MVP2 返回 dishId=spec_id，另提供 parentDishId=dish_id，避免大小份被错误去重。此映射写入新版接口，旧数据先建立映射。

### 05 报价

| 中文栏目 | 英文键 | 要求与含义 |
|---|---|---|
| 报价编码 | price_id | R，每次新报价新 ID |
| 规格编码 | spec_id | R，引用 04 |
| 价格渠道 | channel | R，dine_in／takeaway |
| 商品价格元 | amount_yuan | C，已知时十进制，未知留空 |
| 币种 | currency | R，CNY |
| 标价类型 | price_kind | R，regular／promotion／unknown |
| 包装费元 | packaging_fee_yuan | O，未知留空 |
| 配送费元 | delivery_fee_yuan | O，未知留空 |
| 优惠条件 | promotion_terms | C，promotion 时必填 |
| 价格生效时间 | valid_from | C，发布为可比较报价时必填 |
| 价格失效时间 | valid_until | C，发布为可比较报价时必填且大于生效时间 |
| 报价备注 | notes | O |

核验日来自证据。MVP2 正式预算只用有效的堂食常规商品价，促销报价及外卖价可独立展示。记录包装配送费用用于解释渠道差异，首版筛选排除需额外强制收费但金额不明的报价。期限由维护人依证据确认，导入器不猜过期日。

### 06 证据

| 中文栏目 | 英文键 | 要求与含义 |
|---|---|---|
| 证据编码 | evidence_id | R |
| 来源类型 | source_type | R，stall_declared／onsite_menu／platform_menu／user_report／lab_report |
| 来源标题 | title | R |
| 来源地址或附件路径 | locator | R，公开 HTTPS 或证据包相对路径 |
| 来源发布时间 | published_at | O |
| 采集时间 | collected_at | R，带时区 |
| 核验时间 | checked_at | C，确认发布前由管理员校核 |
| 采集许可说明 | permission_note | R，记录获许可方式，证据不足可填写待确认并保持待核验 |
| 图片展示许可 | display_permission | R，allowed／not_allowed／unknown |
| 文件摘要 | sha256 | O，64 位十六进制，服务端校验或生成 |
| 备注 | notes | O |

本阶段工作簿只引用附件，首个导入版本支持公共 HTTPS 或已上传证据资产编号映射。模板里的本地相对路径作为待补附件警告，阻止相关记录发布，后续再做独立附件上传。来源为用户报告须人工核实，不能仅因 source_type 合法而视为可信。

### 07 证据关联

| 中文栏目 | 英文键 | 要求与含义 |
|---|---|---|
| 关联编码 | link_id | R |
| 证据编码 | evidence_id | R，引用 06 |
| 对象类型 | entity_type | R，stall／dish／spec／price／assertion／nutrition／supply |
| 对象编码 | entity_id | R，相应表 ID |
| 证明范围 | claim | R，location／menu／price_dine_in／price_takeaway／ingredients／cross_contact／spiciness／nutrition／supply／image |
| 证据定位 | excerpt_locator | O，页码、照片区域或文字摘录位置 |
| 适用起始 | valid_from | O |
| 适用截止 | valid_until | O |
| 备注 | notes | O |

一条报价必须有关联且渠道一致的价格证据，才能发布为可比较价。配料和交叉接触分别留证，空白不推断「无过敏原」。

对象类型 spec 使用 spec_id，nutrition 使用 nutrition_id，supply 使用 schedule_id；其他类型分别引用对应主键。价格证据关联范围须覆盖报价有效期，超过其范围的报价不能发布。多个证据核验日用于选价时取对该报价有效的最新已核验时间，不能以无关图片时间替代。若一份证据只证明菜名或窗口，则只能关联其实际证明的字段。

### 08 成分与饮食断言

| 中文栏目 | 英文键 | 要求与含义 |
|---|---|---|
| 断言编码 | assertion_id | R |
| 菜品编码 | dish_id | R |
| 规格编码 | spec_id | O，空表示菜品通用，规格覆盖仅对该规格适用 |
| 属性类别 | kind | R，ingredient／allergen／cross_contact／dietary_label |
| 属性编码 | code | R，字典码或待归类文本，如 peanut |
| 属性名称 | label | R，如花生 |
| 判断值 | value | R，present／absent／unknown |
| 数量克 | amount_g | O，仅配料有可靠份量时填 |
| 备注 | notes | O |

一行一个断言。absent 需相应证明范围的证据和人工核验。unknown 和缺记录均不足以通过硬忌口。某个属性有冲突的有效证据时，阻止据此推荐，交人工复核。标签如纯素、清真不得从菜名推断。

### 09 营养

| 中文栏目 | 英文键 | 要求与含义 |
|---|---|---|
| 营养记录编码 | nutrition_id | R |
| 规格编码 | spec_id | R |
| 计量基准 | basis | R，per_100g／per_100ml／per_portion |
| 热量千卡 | energy_kcal | O，非负数 |
| 蛋白质克 | protein_g | O |
| 脂肪克 | fat_g | O |
| 碳水克 | carbohydrate_g | O |
| 膳食纤维克 | fibre_g | O |
| 钠毫克 | sodium_mg | O |
| 糖克 | sugars_g | O |
| 估算标识 | is_estimate | R，true／false |
| 计算或测量方法 | method | C，提供营养数值时填 |
| 备注 | notes | O |

营养表为后续保留，MVP2 选餐不依据未知营养生成健康承诺。同一记录单位固定，换算需准确份量，估算必须展示标识。

### 10 营业与供应

| 中文栏目 | 英文键 | 要求与含义 |
|---|---|---|
| 时段编码 | schedule_id | R |
| 窗口编码 | stall_id | R |
| 规格编码 | spec_id | O，空表示窗口 |
| 星期 | weekdays | O，1—7 分号列表 |
| 适用开始日期 | date_from | R，YYYY-MM-DD |
| 适用结束日期 | date_until | R |
| 开始时间 | start_time | O，HH:mm |
| 结束时间 | end_time | O |
| 结束次日 | ends_next_day | R，true／false |
| 供应状态 | status | R，available／unknown／sold_out／discontinued／closed |
| 备注 | notes | O |

明示关闭或停售优先排除。只有历史营业时间时当前供应仍为 unknown，不声称实时库存。

### 11 字典

系统维护的只读参考表，列为 字典类别 dictionary、编码 code、中文名称 label、状态 active。整理校区、渠道、来源、餐次、口味、过敏原、单位和字段状态枚举。导入文件中的自定义字典不能直接扩展服务端受控枚举，遇新词提交管理员审阅。

## 系统字段与长期模型

数据层另保留 revision、created_at/by、updated_at/by、review_status、reviewed_by/at、review_note、import_batch_id、supersedes_id、archived_at。管理员审核身份和状态由服务端会话写入，表格不能伪造核验通过。修改已核验内容形成新修订并回到 pending，旧版保留可追溯历史。平台评分、点赞数和用户评论归各自业务表，采集文件不能写为真实用户行为。

首次模板提供中文表头及示例说明。样例以 SAMPLE- 前缀放独立演练文件，不放在正式填报空模板内。价格、配料和营养填不出时留空，导入可保存待核验，发布和推荐按证据门槛决定。

## 导入校验、更新和审批

缺必填列、类型错、重复主键、跨校区、悬空引用、公式或外链导致预览报错，并定位到工作表／行／列。未知栏目报错，备注用于额外说明。有效但缺发布证据的行可进入待核验，预览列出发布阻塞原因。

全量预览通过后原子确认写入待核验区。预览捕获目录版本，目录变化返回 409 要求重做预览。服务端生成文件哈希和幂等键，同一操作者重试原确认得到同批次。重复上传已有内容应明确 unchanged 或 duplicate，不重复创建报价。

主键相同表示候选更新，必须显示逐字段差异供管理员确认。空单元格在更新模式代表保持旧值，显式清空通过单独编辑完成。首次导入空表示 unknown。遗漏行保持旧数据。停用使用审核界面，工作簿不执行删除。

建议初始限制 5 MiB、总数据行 5000、解压后 50 MiB，执行前验证 Worker 运行预算；这些是待探针确认的设计参数。文件导出时对 CSV／表格公式前缀转义，内部文本保持原值。

## 请审批的选择

1. 采用多工作表，核心八表填最少记录，四张扩展表可空。
2. 正式筛选用有效堂食常规价，未知价格／证据保持待核验。
3. 批量导入先预览再确认，全部落入待核验区，管理员逐项或按批准清单发布。
4. 先支持 XLSX，证据附件先引用已上传资产或公共链接。
