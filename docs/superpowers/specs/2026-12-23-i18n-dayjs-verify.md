# i18n 余项与 dayjs 区域格式化验证

> 日期：2026-12-23 · 任务：`t-mxuko97h-flpvsw`（18｜i18n：抽取剩余硬编码中文并补 dayjs 区域格式化）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/...`）
> Vamis：`http://127.0.0.1:5173/...`（`pnpm dev` 已在运行；Amis 8888 与 Vamis 5173 均 200）

## 1. 交付范围

- 优先抽取共享浮层 / 日期移动滚轮 / 快捷选项 / Confirm / Dialog 硬编码中文；相邻共享控件（Pagination / Select aria / InputNumber / InputTag / Switch / SearchBox / Panel / Tabs / Tag / Alert）顺带抽出。
- `packages/vamis-core/src/locale.ts` 补齐 zh-CN / en-US 的 `Date.*`、`DateRange.*`、`Calendar.*`、`Alert.*`、`Dialog.*`、`Image.*`、`Select.*` 等 key；保留 `当前 locale → 默认 locale → zh-CN → key` 回退链与 `{{var}}` 插值。
- `utils/input-date.ts`：快捷预设与 `N小时/天/周/月/季度前/后`、日期选择器标题、移动滚轮年月日单位全部接入 `TranslateFn`；单位由 `Date.unitYear` / `Date.unitMonth` / `Date.unitDay` 控制（zh-CN 带年/月/日，en-US 无后缀，对齐 Amis `DaysView.tsx:303-311` / `MonthsView.tsx:147-155` 只在 `locale === 'zh-CN'` 时加单位）。
- `utils/calendar.ts`：`calendarMonthLabel` 走 dayjs `MMM`（中文 `12月`、英文 `Dec`）；`calendarWeekStart` / `calendarWeekdays` / `calendarMonthShort` 取 dayjs 区域数据（zh-CN 周一起始，en-US 周日起始）；滚轮年月选项、默认日程弹框（`Schedule` / `Time` / `Content`）走 translate；`calendarMonthCells` / `calendarWeekLanes` 支持 `weekStart`。
- `utils/dayjs.ts`：加载 `zh-cn / zh-tw / zh-hk / en / de / ja / ko / fr / es / it / ru / pt / pt-br / nl / pl / tr / ar / hi / vi / th / id` 区域数据；导出 `resolveDayjsLocale` / `syncDayjsLocale` / `dayjsLocaleData` / `formatDayjsDate` / `hasDayjsLocaleData`；`VamisRoot.vue` 初始化及 `watch(currentLocale)` 时同步，未加载区域回退默认语言，再回退 `zh-cn` / `en`。
- `confirm-store.ts` / `env.ts`：`confirmTitleOf(title, translate)`、`openConfirm(..., translate)` 默认文案按调用 env 翻译；`env.alert` / `env.confirm` 使用 `this.translate`，修复 VamisRoot 展开 embed env 后默认方法闭包仍读旧 env（浏览器中最初复现 Confirm 仍中文，修复后通过）。
- `utils/dialog.ts` / `drawer.ts`、`OverlayHost.vue`、`ConfirmHost.vue`、`VamisPopUp.vue`、`ImageGallery.vue`、`Picker.vue`、`AutoFillSuggestion.vue`、`Alert.vue`；`@vamis/ui` 的 `DialogCloseButton` / `DialogContent` / `DialogFooter` / `DialogScrollContent` / `SheetContent` 增加可选 label（默认中文，独立使用兼容；共享调用方传翻译后的 `Dialog.close` / `Alert.close`）。
- UI 对齐顺手修复：DateRange 同月区间初始右侧月份取 `end` 月（Amis `DateRangePicker.tsx` 右侧 Calendar `value={endDate}`，原 Vamis 固定 `start+1月`）；Dialog footer 按钮 `min-width:72px`（Amis `_modal.scss` `.Modal-footer .Button`）；Dialog header `min-height:22px` 与 close `top:24px`（Amis `.Modal-header` clearfix 与 close 在 header 内位置）；移动日期滚轮 `__bar` 50px、按钮 inline padding 0 16 / 高 50（Amis `_picker-columns.scss` `.PickerColumns-header` / `-cancel` / `-confirm`）。
- 新增 [剩余硬编码中文清单](../../design/extend/i18n-hardcoded-inventory.md)：本轮后 406 行 / 111 文件（排除语言资源表与 schema 文档数据），按行数列出 InputFile / CRUD / Table / TreeBranch / useTreeField / CRUD2 / Cards 等后续优先级；RTL 单独立项，不在本卡。

## 2. 单测 / 类型 / 构建

- `pnpm typecheck` = **0**。
- `pnpm test` 全绿 **2080**：formula **185** + core **1202**（+9：新增 i18n / confirm / dialog / drawer 断言）+ editor **8** + sdk **685**（+1 真实 embed 中英切换）。
- `packages/vamis-core/__tests__/i18n.test.ts` 新增覆盖：新 key 的中英资源、缺失 key 回退、日期快捷项、移动 picker 标题与单位、图片工具栏、默认日程、dayjs 区域解析/同步/回退、`MMMM dddd`、`fromNow`、显示格式、日历周首/星期/月短名、滚轮选项。
- `confirm.test.ts`：新增 en-US 默认标题/按钮、显式文案优先、env 展开到 VamisRoot 后仍按当前 locale；`dialog.test.ts` / `drawer.test.ts` 新增英文默认动作断言。
- SDK `__tests__/i18n.test.ts`：真实 embed 中 `inputFormat: 'MMMM D, YYYY'`、`fromNow`、嵌入快捷项随 `updateProps({ locale })` 即时切换（June 11, 2026 ↔ 六月 11, 2026；Yesterday/Today/Tomorrow ↔ 昨天/今天/明天）。
- 未改 SDK 构建产物 / 对照目录；本单未跑 `pnpm compare --page`（i18n 探针不覆盖 Confirm / 对话框默认动作 / 移动日期滚轮）。验证以真实双站浏览器注入为准。

## 3. 真实浏览器双站实测

**工具**：Playwright Chromium（`PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright"`）。两站均真实打开对应文档页后再同源注入**同一 schema / 同一数据 / 同一状态**：

- Vamis：`http://127.0.0.1:5173/components/form/input-date` → 清空 body 注入 `#verify-root`，动态 `import('/@fs/.../packages/vamis-sdk/src/embed.ts')` + `vamis.embed(..., { locale }, { trusted: true, parseLocation: false })`；主题由 localStorage `vamis-theme=light|dark` + `html.dark` 切换。
- Amis：`http://127.0.0.1:8888/zh-CN/components/form/input-date` → 清空 body 注入 `#verify-root`，动态 `import('/packages/amis/src/index.tsx')` + `react-dom/client` `createRoot`，`amis.render(schema, { locale, theme: dark ? 'dark' : 'cxd' }, {})`；主题由 localStorage `amis-theme` / `body.dark` 与 `theme` 类前缀切换。
- 矩阵：桌面 **1440×900** / 移动 **375×812** × 浅色 / 深色 × `zh-CN` / `en-US` × 2 站 × 5 场景 = **80 次运行**；保存 **80 张组件截图**（`/tmp/vamis-i18n-verify/screenshots/{vamis|amis}-{desktop|mobile}-{light|dark}-{zh-CN|en-US}-{date|range|calendar|dialog|confirm}.png`）、`report.json`（每字段 bounding box + 54 项 computed style + 文本 + aria/tooltip attrs）、`summary.json`（逐属性差异）。临时证据不入库。
- 场景与同数据状态：
  1. `date`：`input-date name=date format/inputFormat=YYYY-MM-DD value=2021-12-11 shortcuts=[yesterday,today,tomorrow,thisweek]`，打开选择器；桌面弹层 / 375 滚轮 sheet。
  2. `range`：`input-date-range format=YYYY-MM-DD value=2021-12-01,2021-12-11`，打开选择器。
  3. `calendar`：`type=calendar value=1638288000` + 两条日程，静态态。
  4. `dialog`：按钮 `Open dialog` → `dialog:{ title:'Dialog', body:'Dialog body' }`（未写 actions，走默认取消/确认）。
  5. `confirm`：按钮 `Delete` → `actionType:ajax confirmText:'Delete this item?'`，触发 `env.confirm`。
- 错误：Vamis 8 配置 × 5 场景 `pageerror` / console error **0**；Amis 仅其既有 React 18 `findDOMNode` / key-spread 开发 warning（非页面错误）。
- 文档页：Vamis `/docs/extend/i18n` 与 Amis `/zh-CN/docs/extend/i18n` 各跑 桌面/375 × 浅/深（8 次），Vamis `pageerror` / console error 0，均含「多语言」「replaceText」；Vamis 新增「日期区域格式化」章节（screenshots `docs-vamis-*`，`docs-report.json`）。

### 3.1 区域文案与行为结果（texts）

| 场景 / 配置 | Vamis zh-CN | Vamis en-US | 与 Amis 对比 |
|---|---|---|---|
| InputDate 桌面快捷项 | 昨天 / 今天 / 明天 / 本周一 | Yesterday / Today / Tomorrow / Monday | 两站四项逐字相同 |
| InputDate 桌面月标题 / 星期 / 选中日 | 2021年 / 12月；一…日；11 | 2021 / Dec；Su Mo Tu We Th Fr Sa；11 | 两站逐字相同（en 月 Dec、周日起始） |
| InputDate 移动滚轮标题 / 选项 | 选择年月日；2021年 / 12月 / 11日；取消 / 确认 | select month, year and day；2021 / 12 / 11；Cancel / Confirm | 两站逐字相同（en 无单位后缀） |
| InputDateRange 桌面快捷项 | 昨天 / 最近7天 / 上周 / 这个月 / 上个月 / 上个季度 | Yesterday / 7 days ago / Last week / This month / Last month / Last quarter | 两站逐字相同 |
| InputDateRange 桌面双月标题 / 星期 / 按钮 | 2021年 12月 / 2021年 12月；一…日；取消 / 确认 | 2021 Dec / 2021 Dec；Su…Sa；Cancel / Confirm | 两站逐字相同（同月数据右侧均显示 12 月；已修复旧 Vamis 显示次年 1 月） |
| Calendar 静态标题 / 星期 | 2021年 12月；一…日 | 2021 Dec；Su…Sa | 两站逐字相同 |
| Dialog 默认标题 / 按钮 | Dialog；取消 / 确认 | Dialog；Cancel / Confirm | 两站逐字相同 |
| Confirm 默认标题 / 按钮 | 系统消息；取消 / 确认 | System Info；Cancel / Confirm | zh 两站相同；en **Amis 仍为系统消息 / 取消 / 确认**（Amis 单例未带走调用方 locale） |

### 3.2 盒模型结果（最终 `summary.json`）

- **Dialog**：桌面/375 × 浅/深 × zh/en 全部 **box=0**（content/header/title/close/footer/button 6 项）。桌面 500×165 @ (470,60)，375 为 375×177 @ (0,60)；close 16×22 @ (929,85) / (334,85)，均与 Amis 相等。
- **移动 InputDate 滚轮**：标题/取消/确认/columns/3 个滚轮列/选中项盒模型全部与 Amis 相等（sheet 375×320 @ y=492、bar 373×50、cancel/ok 64×50 中文 / 67.56×50 与 73.8×50 英文、columns 373×240 @ y=543、选中行 y=649）；剩余 **5 项 input 外壳**差异（Vamis 185.91×23 @ y=44.5 vs Amis 179.91×32 @ y=40，既有控件壳差异）。
- **Confirm**：zh 桌面 box=0；zh 移动按钮 1px 分配差（Vamis 158.5+158.5，Amis 159.5+157.5，gap8 均分 vs Amis `margin-left:8` + flex 内容分配）；en 桌面/移动 box=4 来自 Vamis 英文标签自然宽度（Cancel 72、Confirm 75.8）对比 Amis 中文 72/72。
- **Date/DateRange/Calendar 壳层**：文本 0 差异；盒模型剩余差异均为既有皮肤（InputDate 控件输入区宽高/clear 尺寸、popover 242×321 vs Amis 248×324 zh / 321.38×324 en、shortcut 高 20 vs 33、日历 240×291 vs 246×289；DateRange 输入高 32 vs 30、rangers/ranger 像素、日历壳；Calendar 240×293 vs 246×289 与 weekday 行位置）。移动 InputDateRange 为既有 `CalendarMobile` 缺口（见差异表）。

## 4. 与 Amis 的差异表

| # | 项 | Amis 6.13.0 | Vamis | Amis 源码依据 / 处理 |
|---|---|---|---|---|
| 1 | en-US Confirm 文案 | 注入的 Amis `env.confirm` 弹窗标题/按钮仍为「系统消息 / 取消 / 确认」，只有消息体是英文 | 当前 locale 为 `System Info / Cancel / Confirm` | Amis `amis-ui/src/components/Alert.tsx:58-75, 373-399`：`Alert.getInstance()` 在独立 div `render(<FinnalAlert />)`，`localeable` 无调用方 locale/translate，默认回退 zh-CN；Vamis `env.confirm` 传 `this.translate`（`env.ts` + `confirm-store.ts`）并新增测试。**有意改进**；en 盒差异由英文标签宽度引起，zh 对齐。 |
| 2 | 移动 InputDateRange | 375px 进入 `CalendarMobile` 底部日历（年导航/区间卡/底部快捷与 Confirm） | 仍使用桌面 popover，375px 下内容横向溢出 | Amis `amis-ui/src/components/DateRangePicker.tsx:29, 2022-2074, 2169-2176` 使用 `CalendarMobile`；Vamis 既有缺口已在 `2026-10-20-vamis-component-todo.md` input-date-range 行登记，不在 i18n 卡扩大实现。 |
| 3 | dayjs 区域来源 | 使用 moment，全局 `moment.locale(momentLocaleMap[locale] ?? locale)`，映射仅 zh-CN/en-US/de-DE；Calendar 额外引入 zh-cn/de moment 包 | dayjs，21 个内置区域数据 + 宿主可自行加载其他 `dayjs/locale/*`；`VamisRoot` 同步全局、组件内显式按 `env.locale` | Amis `amis-core/src/locale.tsx:158-166`、`amis-ui/src/components/calendar/Calendar.tsx:15-16,305`；Vamis `utils/dayjs.ts`。en/zh 可见结果一致；Vamis 额外支持多区域且不改变默认回退链。 |
| 4 | 英文滚轮单位 / 月名 / 周首 | DaysView / MonthsView 仅 zh-CN 追加年月日（`getColumnsWithUnit`），Calendar 用 `date.format(__('MMM'))`、`localeData().firstDayOfWeek()` | `Date.unit*` 翻译 key：zh 带单位、en 无单位；`Calendar.month='MMM'`；weekStart 取 dayjs 区域 | Amis `DaysView.tsx:125-136,303-311,895,921-927`、`MonthsView.tsx:147-155,167`；Vamis 结果与 Amis en/zh 逐字一致（见 §3.1）。 |
| 5 | Date/DateRange/Calendar 既有壳层像素 | `_date.scss` / `_date-range.scss` / `_calendar.scss` / `react-datetime.scss` 的 input/shortcut/popover/rdt 规则 | Vamis 既有 Token + 紧凑圆角/快捷键条；本轮未改这些壳层尺寸，只改文案与区域数据；文本 0 差异 | 既有 InputDate / DateRange / Calendar 皮肤差异（历史 docs / 对照已记：InputDate 92%、InputDateRange 90%、Calendar 88%），非本轮 i18n 引入；差异数值见 §3.2。 |
| 6 | Dialog 壳层实现/主题 | `.Modal-content` relative + margin auto 居中；深色 `dark-Modal-*` 前缀、`--Modal-header-bg` 白/深底、primary 按钮 `--colors-brand-5` (#1677ff 暗) | `.dialog-content` fixed left50% translate(-50%)；header 透明继承 card；dark token `#182230` / `#2468f2`；box 尺寸经本轮修正后全等 | 两站盒模型 6 项全等；计算样式 position/margin、header 背景透明 vs 白（浅色视觉同为白底）、dark token 与按钮显示 inline-flex vs flex / padding 0 vs 4 等为 Vamis shadcn 原语与既有主题策略（`_modal.scss` 对比 `packages/vamis-ui/src/styles.css`），不影响盒模型与可见文案；非本轮引入。 |
| 7 | Confirm 移动按钮 1px 分配 | `Alert` 按钮 flex 分配（Cancel 159.5 / Confirm 157.5 + margin-left 8） | gap 8 均分 158.5 / 158.5 | Amis `_modal.scss:263-286`（移动 `> .Button { flex:1 }` + footer 按钮 `margin-left`）；Vamis `styles.css` `[data-vamis-confirm]` flex gap；视觉不可辨，记录 1px。 |
| 8 | 移动 InputDate 输入框壳 | input 179.91×32 @ y=40 | input 185.91×23 @ y=44.5 | 既有 FormItem/Input 原语移动字号与壳尺寸差异（`_date.scss` vs Vamis `.vamis-text-control__native`），本轮未改；popup/滚轮/按钮已对齐。 |
| 9 | i18n 文档内容 | Amis 文档无「日期区域格式化」章节 | Vamis 新增该章节并更新 90% 进度与剩余清单链接 | 文档为 Vamis 自有内容；`replaceText` 活示例 schema 与 Amis 同构（仅品牌词 `AMIS_HOST → VAMIS_HOST`，原有差异）；本轮未新增/改动示例 schema。 |
| 10 | 文档语言 | Amis zh-CN 文档主路径；Vamis `/docs/extend/i18n` | 两站文档页桌面/375 × 浅/深各 4 次无 Vamis 错误；Amis 有既有 React 开发 warning | 文档页截图见 `/tmp/vamis-i18n-verify/screenshots/docs-*.png`，不入库。 |

## 5. 未做 / 边界

- 不宣称所有组件已完成 i18n；剩余硬编码中文按 [清单](../../design/extend/i18n-hardcoded-inventory.md) 留待后续任务，InputDateRange 的 `CalendarMobile` 仍属既有组件缺口。
- RTL 单独立项，未在本卡改任何 RTL 逻辑。
- 未修改 `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` 百分比；i18n 文档域 85% → 90%，其余组件进度不因本卡背书。
- 未执行任何网络/云端子代理；本机仅运行本地 Vite dev server（已在 5173/8888 运行）与本地 Playwright。
