# 日期时间家族补全与双站验证规格（2026-12-23）

任务：`t-mxukpf9t-dc2esf`（`27｜日期时间家族：补全 mobileCalendarMode、schedules、约束与范围组件`）。对照基线：`../amis` 6.13.0（`packages/amis/src/renderers/InputDate.tsx`、`DatePicker.tsx`、`DateRangePicker.tsx`、`packages/amis-ui/src/components/calendar/*`、`DatePicker/DateRangePicker` SCSS）。

## 1. 实现范围

- `packages/vamis-core/src/utils/dayjs.ts`：补 quarter 运算（`dayjsQuarter` / `dayjsStartOfQuarter` / `dayjsEndOfQuarter` / `dayjsAddQuarters`，dayjs core 不内置季度）。
- `packages/vamis-core/src/utils/input-date.ts`：`InputDateView` 增 `quarters`；月/季/年默认 display format（`YYYY-MM` / `YYYY [Q]Q` / `YYYY`）与 placeholder；`inputDateTimeFormat`/picker 列支持 quarter 与年月日时分秒列；`formatInputDate` 支持 `Q` token 与 `[Q]` 转义；相对值/时长支持 quarter；`timeConstraints` 归一化/选项/夹取；`inputDateMonthCells` 接入 `schedules`；季/月/年禁用改按整周期判断（`minDate`/`maxDate`/`disabledDate`）。
- `packages/vamis-core/src/locale.ts`：补齐 zh/en 月/季/年、时间/日历范围标题与快捷项、Calendar decadeRange 空格等文案。
- 共享面板：`DateCalendarPanel.vue` 增加 quarters 视图、月/季/年 range 状态、days 视图与 Amis 同构的 header/body 表格；新增 `DatePanelTime.vue`（桌面时间列：约束选项、滚动、选中、紧贴日历 / 时间模式宽 128/192px、`@mousedown.prevent` 保持输入焦点）与 `CalendarMobilePanel.vue`（窄屏滚动月历/月/季范围、时间轮播、快捷项、水位 mark、禁用与范围状态）及 `CalendarMobileSheet.vue`（Teleport 固定底栏壳、进出动画、popover 头部/关闭）。
- `InputDate.vue` 统一 renderer（`input-date/datetime/time/month/quarter/year`）：桌面弹层 + 确认草稿（`closeOnSelect: false` 且有 timeFormat）、embed、`schedules`（仅 embed，源码依据）、min/max/disabled、clearable、事件与动作、窄屏默认滚轮 + `mobileCalendarMode: calendar`。
- `DateRange.vue` 统一 renderer（六类 range）：桌面双面板（date/datetime/month/quarter/year 两日历；time 单活；datetime-range 单活日历+时间列；time-range 双时间列）、confirmMode 草稿、`animation` 游标（`--date-range-cursor`，`animation:false` 改 `.is-active`）、`popOverContainerSelector`、`minDuration`/`maxDuration`、`shortcuts`/`ranges`（含 quartersago/later 与 Amis 相同的 end 语义）、embed 自动提交、窄屏 CalendarMobile（date/datetime 为月历+时间轮播；month/quarter 为单列滚动范围；time/year 为 fallback 双面板）、cancel/confirm、时/年范围验证。
- 注册：`register.ts` 显式注册 `input-month/quarter/year` 与 `input-month/quarter/year-range`、`input-time-range`、`input-datetime-range`；`extras/form.ts` / `extras/rest.ts` 移除 DatePart/DatePartRange/InputTimeRange 占位注册，旧文件已删除。
- 基础修复：`VamisOverlay.vue` 改为 `show` 时才挂 Teleport 并解析容器选择器，兼容 schema 内后渲染的 `popOverContainerSelector` 容器（Amis Overlay 同样在打开时解析）；`table2Source` 支持 `data: '${scheduleData}'` 字符串表达式，使默认日程 Dialog 的 Table 能显示行。
- 样式：`styles.css` 末尾日期家族规则（桌面时间列、embed、移动 CalendarMobile/Sheet、range cursor、rangers、disabled 等），颜色/字号走 token（新增 `--cal-shortcut-bg`、`--cal-mobile-nav-size`、`--cal-mobile-mark-size`）；`style-system.test.ts` 通过。

## 2. 真实浏览器证据

- 脚本/实跑：`/tmp/date-compare1.mjs`、`/tmp/probe-days-detail.mjs`、`/tmp/interaction-probe.mjs`、`/tmp/interaction-probe2.mjs`、`/tmp/mobile-range-detail.mjs`、`/tmp/mobile-interaction.mjs`、`/tmp/probe-container-embed.mjs`、`/tmp/probe-embed.mjs`、`/tmp/probe-confirm-display.mjs`、`/tmp/extra-probe.mjs`、`/tmp/probe-mobile-pickers.mjs`、`/tmp/dark-probe2.mjs`、`/tmp/verify-date-family.mjs`。
- 全矩阵：`/tmp/vamis-date-family-verify/report.json`、`comparison.json`、`screenshots/`（140 张：Vamis/Amis × 桌面 1200×850 / 移动 375×812 × 浅/深 × 30 场景），以及 `docs-schema-audit.json`（12 篇文档章节/代码块计数对齐）。
- 复现命令（双站 dev server 已在 5173 / 8888）：`node /tmp/verify-date-family.mjs`。

### 2.1 箱体（真实计算值；两站全局 FormItem/trigger 有 ±1px 偏移，下表为内部尺寸）
| 场景 | Vamis | Amis |
|---|---|---|
| 单日期弹层（含 shortcuts） | 242×324 | 242×324 |
| 单日期弹层（无 shortcuts） | 242×291 | 242×291 |
| 单日期 embed | 242×291 | 242×291 |
| 单月份 / 季度 / 年份弹层 | 242×209 / 242×136 / 242×209 | 242×209 / 242×136 / 242×209 |
| 单日期时间弹层（日历 264×289 + 时间 190×291） | 458×293 | 458×293 |
| 单时间弹层（HH:mm） | 130×290 | 130×290 |
| 桌面日期范围 | 483×371 | 483×371 |
| 桌面日期时间范围（日历 264 + 时间 183.8） | 449.8×373 | 449.8×373 |
| 桌面 HH:mm:ss 时间范围（3 列 ×64 + 按钮） | 194×337 | 194×337 |
| 桌面 embed 日期范围（外层拉宽至 shortcuts，内层柱 240） | 外层 449.8×613；内层 240×289 | 外层 449.8×614/615；内层 240×289(+1) |
| 375 单日期滚动日历壳（y81.2） | 375×730.8 | 375×730.8 |
| 375 默认滚轮（y492） | 375×320 | 375×320 |
| 375 日期范围根输入（root 112.03,24,246.95,32） | 一致 | 一致 |
| 375 日期/月/季范围 CalendarMobile（y81.2） | 375×730.8（月/季 body 高度一致） | 同左 |
| 375 年/时间 fallback 面板 | 375×360（header 50） | 375×360（header 50） |

### 2.2 行为与键盘
- `interaction-probe.mjs` / `interaction-probe2.mjs`：date 默认选日关闭并写值、`closeOnSelect:false` 保持打开并实时写值；datetime confirm 模式输入显示草稿（`probe-confirm-display.mjs`）、Cancel 恢复、Confirm 提交关闭；input-time 选时暂存、Confirm 写值；rangeEmpty 起点/终点后输入框实时更新直到 Confirm 才写字段；rangeShortcut 快捷项直接提交关闭；日期时间范围结束面板（`.is-end`）选日/时/分后输入实时更新并 Confirm 提交；HH:mm:ss 时间范围三列宽度/按钮位置 ±1px 一致；animation:false 无 cursor、输入 `.is-active`；animation:true cursor 颜色 `rgb(20,75,204)`、起点/高度一致（宽度 532 vs Amis 531，受全局 Form 宽 +2px 影响）；`popOverContainerSelector` 指向 schema 后渲染的 tpl 容器时 Teleport 成功；embed 范围选完两端自动提交；input-month/quarter/year 空值选择存 `X` 时间戳与 Amis 逐值一致（1772294400 / 1774972800 / 1669824000）。
- `mobile-interaction.mjs`：375 日期范围选起止、Input 草稿期间不实时改输入框（Amis 同）、Confirm 后更新并关闭；月范围 `2026-03,2026-06`；日期时间 CalendarMobile 点日确认 `2021-01-15 00:00:00`（Amis 同为 00:00:00）；移动时间范围结束早于开始 Confirm 禁用；移动季度滚轮（`.vamis-cal-wheel` 年列 1926…2126、不拼年后缀；Q1–Q4）与确认；移动日历年范围 Confirm 后输入 `2022,2024` 与 Amis 同。
- 键盘：Space 在 InputDate/DateRange 根上切换打开（两站一致）；Escape 关闭 Vamis（Amis DatePicker 源码无 Escape 监听，保持打开），作为 Vamis 无障碍扩展记录。InputDate/DateRange 的 Enter/Space 仅在根且非交互控件上触发，输入框内不抢占。
- 日程：embed 日历圆点按钮点击打开默认 Dialog，标题“日程”，表格列为“时间 / 内容”，自定义内容行 `2021-12-11 05:14:00 - 2021-12-11 06:14:00 | 日程A` 与 Amis 一致；非 embed 不显示圆点（Amis InputDate.tsx / DatePicker.tsx 只在 embed 分支传 `schedules`）。默认 Dialog 数据表依赖 `table2Source` 的 `data:'${scheduleData}'` 表达式解析（已修复并测）。
- 日期家族组件 UI 回归（happy-dom）：`packages/vamis-sdk/__tests__/date-family-ui.test.ts` 17 条，覆盖 date 默认/常开、datetime 确认草稿、time 约束、month/quarter/year 视图与存储、schedule Dialog、mobileCalendarMode 日/季、range 六类、embed、动画开关、popOverContainer 懒挂载、快捷项、时间范围校验、移动范围确认、键盘。
- 核心回归：`packages/vamis-core/__tests__/date-family-extra.test.ts` 8 条（季度格式化/解析/算术、picker 列与当前年 ±100、时间约束、整季度 min/max 禁用、table2Source 表达式）；更新既有 input-date/date-range 源码断言。

### 2.3 深浅主题
- 浅色：桌面/375 均按上表对齐；Vamis 弹层底 `rgb(255,255,255)`、边 `rgb(242,243,245)`、按钮 `#2468f2`、禁用格 `#f7f8fa` + `#b8babf` 与 Amis 计算样式一致（见 `/tmp/probe-range-styles.mjs`）。
- 深色：两站均真实打开（`localStorage vamis-theme=dark` / `amis-theme=dark` + 文档 dark CSS）。Vamis 使用 shadcn token：弹层底 `rgb(24,34,48)` / 边 `rgb(51,65,85)`、primary `rgb(36,104,242)`、禁用格 `rgb(51,65,85)`、日期范围 cursor `rgb(20,75,204)`、移动面板同 token 深色可读；Amis cxd 深色原值为 `#070d14`、边 `#303640`、primary `#1677ff`、cursor `#2486ff`、rangers `#151c26`，Amis `.CalendarMobile-pop { background:#fff }` 在深色下仍硬编码浅底（上游 SCSS）。两者结构/尺寸/交互一致，色阶差异属于 Vamis shadcn 主题 token 映射（不复制 Amis `cxd-` SCSS），按源码依据记录。

## 3. 与 Amis 的差异表（均给源码/实测依据）
1. **深色色阶**：Vamis token 映射 vs Amis cxd 深色 SCSS 色值（见 §2.3）；浅色像素/计算样式一致，深色结构与可读性通过，色阶不逐值复制。
2. **Escape 关闭**：Vamis 增加键盘 Escape 关闭；Amis `DatePicker`/`DateRangePicker` 无 Escape 监听（Space 打开两站一致）。无障碍扩展，不改变正常鼠标行为。
3. **embed 边框与 1px**：单日期 embed 外层 `vamis-date-picker__popover.is-embed` 加 1px `--border`（Amis `.DateCalendar` 242×291）；范围 embed 外层 449.8 宽 1px 描边、内层 `.vamis-cal` 240（Amis 外层 `.rdt` 被 flex 拉伸 447.8、内层 `.rdtPicker` 240）。范围 embed 高度 613 vs Amis 614/615（Amis 内层 `.rdtPicker` `margin-top:1px` 的首/次面板差异），属 ≤2px 上游盒模型细节。Amis 6.13 的 datetime/time-range embed 日历渲染为空（上游 bug），Vamis 有意渲染真实只读日历/时间列。
4. **日历 cursor 宽度**：Vamis 532 vs Amis 531（同一全局表单宽度差 +2px；颜色/高度/起点一致）。
5. **schedules**：按 Amis 6.13 源码仅 `embed` 渲染；非 embed 不显示日程点（非缺口）。
6. **quarter picker 年列**：按 Amis QuartersView.renderPicker 当前年 ±100、文本不拼年后缀；`InputMonth/InputYear` 仍按对应 Amis 视图带单位/无单位（月 `2021年 / 07月`、年 `2021`）。
7. **CalendarMobile 深色底**：Amis SCSS 固定 `#fff`，Vamis 用 token（浅色一致，深色更可读）。
8. **日历 cell 计算样式**：Vamis other-month span 背景透明 vs Amis `#fff`（白底弹层下同视觉）；其余 selected/between/disabled/today 颜色与尺寸一致。
9. **embed 日期范围快捷条**：Vamis `ul` 33px / padding 0 0 0 10 / ranger 14px、margin-right32，与 Amis 同；移动 range shortcuts 40px 左 padding、space-between、高度49 已对齐。

## 4. 文档与状态
- 12 篇 `website/src/components/form/input-{date,datetime,time,month,quarter,year,date-range,datetime-range,time-range,month-range,quarter-range,year-range}.md` 进度与差异表已更新；章节、属性/事件/动作表沿用 Amis 6.13.0 对齐结果（`docs-schema-audit.json` 记录章节/代码块计数差异：Vamis 每篇多 1 个“与 Amis 文档的差异” H2，其余示例/章节对应）。
- TODO 12 行已更新（96%–98%，均 ≥80 且有双站证据）；CONTEXT 最近交付与后续计划已记。
- 验证证据仅存 `/tmp/vamis-date-family-verify/`（不入库）；回归测试已入库。
