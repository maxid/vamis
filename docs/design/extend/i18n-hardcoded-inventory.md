# 剩余硬编码中文清单（2026-12-23）

> 配套任务：`t-mxuko97h-flpvsw`（i18n：抽取剩余硬编码中文并补 dayjs 区域格式化）
> 范围：`packages/vamis/src`、`packages/vamis-ui/src`、`packages/vamis-core/src` 的 `.ts` / `.vue` 非注释、含中文的行；排除 `locale.ts` / `validate.ts` 语言资源表、`schema-type-docs.ts` / `schema-type-catalogs.ts` / `schema-type-catalog.ts` / `schema-completions.ts` 文档与补全数据、CSS 注释、`debug*` 内部诊断文本。该口径用于排优先级，不代表用户可见文案总数的绝对统计。

## 本轮已处理（优先共享件 / 日期 / 浮层）

| 区域 | 文件 | 处理 |
|---|---|---|
| 日期快捷选项 | `packages/vamis-core/src/utils/input-date.ts` | `Date.*` 预设与 N 小时/天/周/月/季度前/后；`Date.titleYear` / `titleMonth` / `titleDate` / `titleTime` |
| 移动日期滚轮单位与标题 | `packages/vamis-core/src/utils/input-date.ts`、`packages/vamis-core/src/utils/calendar.ts`、`packages/vamis/src/renderers/display/Calendar.vue` | 年月日单位通过 `Date.unitYear` / `Date.unitMonth` / `Date.unitDay`；中文保留 `2021年 / 12月 / 11日`，英文为 `2021 / 12 / 11`（对齐 Amis 仅 zh-CN 加单位） |
| 日期范围快捷选项 / 占位 / 确认栏 | `packages/vamis/src/renderers/form/DateRange.vue` | `Calendar.startPick` / `endPick`、`DateRange.*`、`cancel` / `confirm`、清空 aria；快捷项与输入显示按 locale 格式化 |
| 日历面板与默认日程弹框 | `packages/vamis-core/src/utils/calendar.ts`、`packages/vamis/src/renderers/calendar/DateCalendarPanel.vue` | 月/年标题、星期、月名、十年范围、更多、导航 aria、`Schedule` / `Time` / `Content` |
| 日期输入与日历渲染器 | `packages/vamis/src/renderers/form/InputDate.vue`、`packages/vamis/src/renderers/display/Calendar.vue` | 快捷项、滚轮标题/单位、月标题、周首、清空 aria、默认日程弹框 |
| Confirm / Alert | `packages/vamis-core/src/confirm-store.ts`、`packages/vamis-core/src/env.ts`、`packages/vamis/src/ConfirmHost.vue` | 默认标题 `Alert.info`、按钮 `cancel` / `confirm`；修复 env 经 VamisRoot 覆盖后闭包仍读旧 locale 的问题 |
| Dialog / Drawer 默认动作 | `packages/vamis-core/src/utils/dialog.ts`、`packages/vamis-core/src/utils/drawer.ts`、`packages/vamis/src/OverlayHost.vue`、`Dialog.vue`、`Drawer.vue` | 默认取消/确认走 translate；默认标题、关闭按钮 aria/tooltip、抽屉关闭 aria |
| 共享浮层与选择器 | `packages/vamis/src/overlay/VamisPopUp.vue`、`ImageGallery.vue`、`packages/vamis/src/renderers/form/Picker.vue`、`AutoFillSuggestion.vue`、`packages/vamis-ui/src/ui/dialog/*`、`sheet/SheetContent.vue` | 取消/确认、关闭标签（可传 `label`/`closeLabel`，默认中文兼容）、图片上一张/下一张/滚动/工具、Picker 对话框标题/占位/清空/移除 |
| 相邻共享控件 | `Pagination.vue`、`Select.vue`、`InputNumber.vue`、`InputTag.vue`、`Switch.vue`、`SearchBox.vue`、`Panel.vue`、`Tabs.vue`、`Tag.vue`、`Alert.vue` | 已有 key 接入翻译；新增 `Switch.on/off`、`InputTag.placeholder`、`InputNumber.increase/decrease`、`Select.clear/edit/clearSearch/clearAll`、`search`、`Panel.collapse`、`Tabs.close`、`Alert.close` 等 |

## 本轮后剩余（406 行 / 111 文件，按文件行数降序）

| 行数 | 文件 / 区域 | 典型仍需抽取的文案 | 优先级 |
|---:|---|---|---|
| 40 | `packages/vamis/src/renderers/form/InputFile.vue` | 上传状态、拖拽/继续添加/重新选择、错误提示、模板下载、文件/图片数量与重试 | P1（下一轮输入组件） |
| 28 | `packages/vamis/src/renderers/CRUD.vue` | 批量已选/清空、导出模板回退、加载失败、加载更多、搜索/提交/放弃、空态 | P1（数据展示共享） |
| 20 | `packages/vamis/src/renderers/Table.vue` | 拖拽/未提交提示、全选、展开全部、序号、排序/重试 aria、空态、导出模板回退 | P1（数据展示共享） |
| 16 | `packages/vamis/src/renderers/form/TreeBranch.vue` | 顶级、搜索占位、添加/编辑/删除 tip、展开/收起、确认/取消 aria、空态 | P1（树族共享） |
| 16 | `packages/vamis/src/renderers/form/useTreeField.ts` | 根节点、搜索占位、节点操作 tip、选项新增/编辑/加载失败提示 | P1（树族共享） |
| 13 | `packages/vamis/src/renderers/data/CRUD2.vue` | 加载中/总数/已选、上一页/下一页、刷新、搜索 fallback | P1（数据展示） |
| 11 | `packages/vamis/src/renderers/Cards.vue` | 修改/移动未提交提示、提交/放弃、全选、拖拽提示 | P1（数据展示） |
| 8 | `packages/vamis/src/renderers/form/ConditionBuilder.vue` | 组合/且/或/字段/值/删/添加条件 | P2（高级表单） |
| 8 | `packages/vamis-core/src/form-extra.ts` | 等于/不等于/包含/大于/小于/为空/不为空/属于 | P2（查询条件选项） |
| 7 | `packages/vamis/src/optionsControl.ts` | 选项名称占位、新增/编辑/删除/加载/自动补全/搜索失败 | P1（选项共享） |
| 7 | `packages/vamis/src/renderers/Status.vue` | 成功/运行中/排队中/调度中/失败/警告/信息 | P2（展示） |
| 7 | `packages/vamis/src/renderers/form/InputText.vue` | 移除/清除/显示隐藏密码/新增/加载中/搜索失败 | P1（输入共享） |
| 7 | `packages/vamis-core/src/utils/tasks.ts` | 状态默认文案、任务名称/状态/备注/操作/上线/重试 | P2（展示辅助） |
| 6 | `List.vue`、`Service.vue`、`ChainedSelect.vue`、`DatePartRange.vue`、`InputTable.vue`、`Transfer.vue`、`utils/input-file.ts` | 列表排序提示、服务失败、搜索/清除/加载、年月季占位、表格重试/序号、穿梭框搜索/移除、文件状态 | P2 |
| 5 | `InputCity.vue`、`InputRepeat.vue`、`utils/api.ts`、`utils/wizard.ts` | 省市/频率默认选项、接口错误、向导上一步/下一步/保存/完成 | P2 |
| 3–4 | `ColumnToggler.vue`、`Table2.vue`、`Combo.vue`、`TreeSelect.vue`、`TableHeadSearch.vue`、`SchemaRenderer.vue`、`actions/run.ts`、`utils/options.ts` | 列显示/全选、分页、删除/拖拽 aria、表格搜索/重置/取消、组件诊断/动作错误、选项标签 | P2 |
| 1–3 | 其余 60+ 文件（`Action.vue`、`Chart.vue`、`DatePart.vue`、`LocationPicker.vue`、`Placeholder.vue`、各 `display/*` 空态等） | 零散错误、占位、aria、图表缺配置提示 | P2/P3，逐组件收口 |

> 说明：`packages/vamis/src/renderers/form/DateRange.vue`、`InputDate.vue`、`Calendar.vue`、`CalendarWheel` 路径、`OverlayHost.vue`、`ConfirmHost.vue`、`Dialog`/`Sheet` 原始语中不再保留本任务优先区的硬编码中文（仅 `DialogCloseButton` / `SheetContent` / `DialogFooter` / `DialogScrollContent` 保留可被覆盖的中文默认 prop，以兼容独立使用 `@maxid-open/vamis-ui` 的场景）。RTL 单独立项已交付（见 [RTL 设计](rtl.md)），不在本清单或本卡范围内。
