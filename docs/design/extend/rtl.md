# 从右到左（RTL）设计

> 状态：**已完成（单独立项）** · 站点页：[从右到左（RTL）](../../../website/src/extend/rtl.md) · 验收：[RTL 支持验证规格](../../superpowers/specs/2026-12-24-rtl-support-verify.md)
>
> 背景：CONTEXT 后续计划 0b 原先把 RTL 与 i18n 混在一起；本任务单独立项，不改变 i18n 的 90% 进度，也不把「主路径英文已接」写成所有组件 100%。

## 0. 一页结论

- **Amis 6.13.0 没有全局 RTL**：`amis-core` 不设置根 `dir`，`locale` 不推导方向；`amis-ui/src/components/menu/index.tsx:98` 的 `direction?: 'rtl' | 'ltr'` 只控制菜单箭头边距 / 子菜单弹出边（`MenuItem.tsx:228`），不是页面方向 API。因此 RTL 作为 **Vamis 扩展**实现，差异写入下方差异表；默认 LTR 与 Amis 保持字节级一致的 computed style（验证见 §4）。
- **方向入口**：`VamisRoot` / `VamisApp` 的 `direction?: 'ltr' | 'rtl' | 'auto'`、SDK `EmbedProps.direction` 与 `updateProps`、根 schema `direction`（`ltr` / `rtl`）。缺省 `auto`：RTL 语种 locale（`ar/he/fa/ur/ps/ug/yi/ckb/dv/sd/iw`）→ `rtl`；否则不写 `dir`，继承宿主 `dir`。显式 prop > 根 schema > locale > 宿主继承。
- **`env.direction`**：`VamisRoot` 解析出的 `'ltr' | 'rtl'`，既做 CSS 根属性，也供 JS 逻辑（浮层镜像、滚动边缘、拖拽、文本对齐）与 Teleport 浮层继承。
- **样式**：`packages/vamis-ui/src/styles.css` 的物理方向声明批量迁为 CSS 逻辑属性；LTR computed style 完全不变。`text-align` 单独用 `:dir(rtl)` 覆盖，避免 Chrome 把 `left` 的计算值报成 `start` 而破坏 LTR 逐项对比。
- **组件**：Teleport 浮层（VamisOverlay / Popup / Dialog / Drawer / Confirm / Toast / Spinner / 日期 sheet / Editor 全屏 / Select 条件面板）挂 `dir`；横向 placement 在 RTL 镜像并保留自动翻边；表格固定列与滚动阴影、RangeSlider 拖拽 / 键盘、Tabs 墨条、日期 / 分页 / 树 / Transfer / ImageGallery / Carousel 图标、日历范围底色、抽屉滑入方向逐一适配。
- **边界**：图表画布、Monaco / CodeMirror、图片 / 视频画面、iframe、Office 预览等第三方内容保持自身方向；复杂跑马灯与拖拽排序未逐组件全量适配，见 §3.3。

## 1. 方向 API 与解析

新增 [`packages/vamis-core/src/direction.ts`](../../../packages/vamis-core/src/direction.ts)：

| 函数 / 类型 | 语义 |
| --- | --- |
| `Direction = 'ltr' \| 'rtl'`、`DirectionInput = Direction \| 'auto'` | 对外类型，Vue / SDK / 根 schema 共用 |
| `normalizeDirection(value)` | 只接受 `ltr` / `rtl`，大小写 / 空白归一；其它值（`auto`、`row` 等）返回 `undefined` |
| `languageOfLocale(locale)` / `isRtlLocale(locale)` | 取语言主标签判断 RTL 语种（`ar_EG` → `ar`） |
| `resolveDirection(direction, locale)` | 显式 → 方向，`auto` / 空值 → RTL locale 或 `undefined`（继承宿主） |
| `readElementDirection(el)` | 读取 `getComputedStyle(el).direction`，无 DOM 时回退 `ltr` |
| `scrollEdges(el, direction)` | 把 `scrollLeft` 归一成距 inline-start / inline-end 的像素数（RTL 负值模型与旧 WebKit 正值模型） |
| `textAlignForDirection(value, direction)` | LTR 原样返回；RTL 时 `left/right`、`start/end` 互换 |

[`VamisRoot.vue`](../../../packages/vamis-core/src/VamisRoot.vue)：

- props：`direction?: DirectionInput`；`rootDir = explicitDirection ?? schemaDirection ?? (isRtlLocale(locale) ? 'rtl' : undefined)`；根节点 `:dir="rootDir"`。
- `env.direction` 由 `rootDir` 同步；继承宿主时在 mount 后读取实际计算方向，并用 `MutationObserver` 监听 `documentElement` 子树 `dir` 变化。
- `VamisApp.vue` 透传 `direction`；[`packages/vamis-sdk/src/embed.ts`](../../../packages/vamis-sdk/src/embed.ts) 的 `EmbedProps.direction` 进入响应式 state，`updateProps` / `updateSchema` 可动态更新。
- 根 schema `direction` 由 VamisRoot 直接读取（不进入渲染器语义）；文档活示例因此可只写 `"direction": "rtl"` 就展示 RTL。

## 2. 盘点与实现

### 2.1 CSS 逻辑属性迁移

`styles.css` 一次性迁移（脚本统计：1,250 处声明改写）：

| 类别 | 数量 | 处理 |
| --- | ---: | --- |
| 单值方向属性（`margin/padding-left/right`、`border-left/right(-color/-width/-style)`、`left/right`） | 742 | → `margin-inline-*` / `padding-inline-*` / `border-inline-*` / `inset-inline-*` |
| 四角圆角（`border-*-left/right-radius`） | 42 | → `border-start-start-radius` 等 |
| 多值 shorthand（`margin` 124、`padding` 298、`border-width` 9） | 431 | 拆为 `*-block` + `*-inline`（保持 LTR 等价） |
| 多值 `border-radius` | 31 | → 四角逻辑圆角 |
| `text-align: left/right` | 55 条规则 | 保留物理值，另外在规则后生成 `:dir(rtl)` 镜像覆盖（LTR computed `textAlign` 不变） |
| 物理 `float` | 4 | → `inline-start/end` |
| 保留物理的规则 | 50 条 | tooltip 箭头（依赖物理 placement 侧）、popover-fixed 角位、range-slider label 的 `pos-left/right`、居中 `left:50% + translate(-50%)` 等；逐项验证 |

额外手写覆盖（追加在 `styles.css` 末尾）：

- `.vamis-tabs__ink` 保留物理 `left: 0`（JS 用 `getBoundingClientRect` 算物理位移）；RTL 下墨条跟随镜像后的 tab。
- RTL 图标镜像：日期翻月箭头（`date-icon-arrow-left` / `date-icon-arrow` 互换旋转）、`vamis-caret--tree`（展开保持向下）、分页 prev/next/ellipsis、Transfer 移动箭头、NestedSelect 选项箭头、json-schema caret、Carousel 左右箭头、ImageGallery 前后 / 滚动箭头。
- 表格固定列滚动阴影 `translateX` 在 RTL 反向（`last-left` → -100%，`first-right` → +100%）。
- 日历范围底色渐变在 RTL 用 `to left`。
- 抽屉 RTL 开合关键帧（右侧 logical end 面板从左滑入、左侧面板从右滑入）；选择器用 `.vamis-drawer-panel:dir(rtl)`（Teleport 根节点自身带 `dir`，不能被 `:dir(rtl) 后代` 选中）。
- 横向表单 `--form-horizontal-justify-label-align / value-align` 在 `:dir(rtl)` 下互换。

模板里的物理工具类：`text-left→text-start`、`pr-8/pl-2→pe-8/ps-2`、`right-4/right-2→end-4/end-2`、`border-l/border-r→border-s/border-e`、`-ml-1/[&>*]:ml-1→-ms-1/ms-1`、`ml-1→ms-1`、`-left-1→-start-1`。`TableHead` 默认 `text-left` 保留（LTR computed 对齐），Table 渲染器改为显式 `textAlignForDirection('left', env.direction)` 的 inline 样式；Table2 的 `text-left/text-right` 类按方向互换。

### 2.2 JS 方向逻辑

| 文件 | 变更 |
| --- | --- |
| [`utils/overlay-layer.ts`](../../../packages/vamis-core/src/utils/overlay-layer.ts) | `OverlayPositionOpts.rtl`：`auto` 候选、显式 `top/right/bottom/left` 与 `x-y` placement 全量镜像；返回的 `activePlacement` 是实际物理方位，箭头 / 翻转正确 |
| [`overlay/VamisOverlay.vue`](../../../packages/vamis/src/overlay/VamisOverlay.vue) | 传入 `rtl: env.direction === 'rtl'`；浮层根写 `:dir="env.direction"` |
| Teleport 根 | `VamisPopUp` / `DatePickerSheet` / `CalendarMobileSheet` / `PopOverHost` local / `ImageGallery` / `VamisEditor` 全屏 / `Editor` / `OverlayHost` Dialog+Drawer / `ConfirmHost` / `ToastHost` / `Spinner` / `Combo` SelectContent 都带 `:dir="env.direction"` |
| [`Table.vue`](../../../packages/vamis/src/renderers/Table.vue) / [`Table2.vue`](../../../packages/vamis/src/renderers/data/Table2.vue) | 固定列 inline 偏移由 `left/right` 改 `insetInlineStart/End`；滚动状态 RTL 走 `scrollEdges`（`is-scrolled-left/right` 对应距 start/end）；单元格 / 表头 textAlign 按方向换算 |
| [`RangeSlider.vue`](../../../packages/vamis/src/renderers/form/RangeSlider.vue) | 指针位置在 RTL 按 `rect.right - clientX` 反推；轨道 / 手柄 / 刻度改用 `insetInlineStart`；`ArrowLeft` 在 RTL 增大、`ArrowRight` 减小；marks RTL 偏移覆盖 |
| [`Nav.vue`](../../../packages/vamis/src/renderers/Nav.vue) | 横向 swipe 的起止箭头状态用 `scrollEdges`；RTL 下 `scrollBy` 方向取反、滚轮增减取反 |
| [`ImageGallery.vue`](../../../packages/vamis/src/overlay/ImageGallery.vue) | 底部缩略条滚动起止用 `scrollEdges`；RTL 长按滚动方向取反 |
| 模板内联样式 | `Progress` 阈值 `left→insetInlineStart`；`Transfer` / `InputTable` / `CRUD` / `Table` / `App` / `NavItem` 的树缩进 `paddingLeft→paddingInlineStart`；`Carousel` 多图 `float:'left'→'inline-start'` |
| `CustomStyle` / `DebugPanel` | 不在此次 RTL 范围（调试面板固定 LTR 工具浮层；`themeCss` 是作者自定义物理样式） |

### 2.3 组件影响面清单

| 范围 | 状态 |
| --- | --- |
| Page / Form / FormItem / Panel / Flex / Grid / HBox / Collapse / Steps / Timeline / Tabs / Breadcrumb / Pagination / Portlet / Card / Cards / List | ✅ CSS 逻辑属性 + 文本对齐覆盖；Tabs 墨条、步骤连接线、分页箭头已实测 |
| InputText / Textarea / InputNumber / Select / Checkboxes / Radios / Switch / InputRange / InputDate / DateRange / Date / Calendar / Transfer / NestedSelect / TreeSelect / Combo / InputTable / InputGroup / InputTag / InputSignature / MatrixCheckboxes | ✅ 主要交互与布局；RangeSlider 拖拽 / 键盘、Switch 滑块、日期翻月、Select / Dropdown 浮层已实测 |
| Table / Table2 / CRUD | ✅ 列序镜像、固定列逻辑 inset、RTL 滚动边缘 / 阴影、对齐换算；宽表 375 实测 |
| Dialog / Drawer / Confirm / Toast / Tooltip / PopOver / DropdownButton / ImageGallery | ✅ Teleport 方向、placement 镜像、抽屉方向与动画、关闭钮位置；对话框 / 抽屉 / 提示实测 |
| Chart / Code / Markdown 代码块 / Video / Audio / iframe / Office 预览 / Custom | ⚠️ 第三方内容保持自身方向，不镜像画布 / 编辑器内部 |
| Carousel 多图跑马灯、横向拖拽排序、复杂自由拖拽 | ⚠️ 基本翻页与图标已镜像；多图跑马灯像素位移与拖拽排序未逐组件全量适配 |

## 3. 与 Amis 6.13.0 的差异

| # | 项 | Amis 6.13.0 源码依据 | Vamis 处理 |
| --- | --- | --- | --- |
| 1 | 全局 RTL API | `packages/amis-core/src/Root.tsx` / `SchemaRenderer.tsx` 没有 `dir` 属性或 setAttribute；`packages/amis-core/src/locale.tsx` 无方向判断 | 新增 `direction` prop / SDK / 根 schema / `env.direction`（Vamis 扩展） |
| 2 | Menu 的方向字段 | `amis-ui/src/components/menu/index.tsx:98`、`:254` 默认 `'ltr'`；`MenuItem.tsx:228` `placement = direction==='rtl' ? 'left' : 'right'`；`_menu.scss:607+` 仅箭头边距 | 与页面 `direction` 独立；不把 Menu 的 `rtl` 当全局方向 |
| 3 | 原生 `dir="rtl"` 下的 Amis | 组件 SCSS 用物理 `margin-left/right`、`left/right`，只靠浏览器 flex 顺序与文本方向得到部分镜像 | Vamis 迁移逻辑属性，RTL 下完整镜像（差异为扩展设计，LTR 下与 Amis 计算样式一致） |
| 4 | 文本对齐 | Amis 主要 `text-align: left/right` 固定物理值 | LTR 保留 `left/right` 计算值；RTL 用 `:dir(rtl)` 覆盖为镜像；schema `align` 在 RTL 按逻辑方向 |
| 5 | Teleport 浮层 | Amis 弹层 / Popover 不带方向；宿主 `dir=rtl` 时 Teleport 到 body 的内容仍按 ltr 定位 | Vamis 浮层根写 `dir`，placement 镜像，自动翻边仍按视口 |
| 6 | 抽屉方向 | Amis 无方向镜像，默认 `position: right` 物理右侧 | RTL 下 `right` 是逻辑终点（位于左侧）并按左侧滑入；LTR 不变 |
| 7 | 扩展点边界 | Amis 没有 API | 记录在站点页「已知边界」与验收规格差异表 |

LTR 对齐基准仍是 Amis 6.13.0：本次 `styles.css` 迁移后，4 个配置（桌面 1440 / 移动 375 × 浅 / 深）× 4 组场景（form / table / navigation / controls）共 2,000+ 元素的 50 项 computed style 对比为 **0 差异**（基线 → 改后）。

## 4. 验证

- 单元测试：`packages/vamis-core/__tests__/direction.test.ts`（8）、`overlay-layer.test.ts`（19，含 RTL 镜像 1 条）、`packages/vamis-sdk/__tests__/rtl-ui.test.ts`（4）。
- `pnpm typecheck` 0；`pnpm test` 见验收规格。
- 真实浏览器（Playwright Chromium 156，本机）：Vamis `127.0.0.1:5173` 注入 SDK schema 与 Amis `127.0.0.1:8888` 注入同 schema，桌面 1440×900 / 移动 375×812 × 浅 / 深 × LTR / RTL；截图与计算样式落盘 `.gstack/rtl-verify-2026-12-24/`。详细矩阵与差异见 [验证规格](../../superpowers/specs/2026-12-24-rtl-support-verify.md)。

## 5. 后续

1. 多图跑马灯、横向拖拽排序逐组件补齐，并补对应双站 / 375 回归。
2. 第三方组件（图表、编辑器）在 RTL 下的宿主提示与 `dir` 透传约定（若需要由扩展层提供）。
3. `DebugPanel` 等工具面保持 LTR 的工具 UI，如需 RTL 单列。
