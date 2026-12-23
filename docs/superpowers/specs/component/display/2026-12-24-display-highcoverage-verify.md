# 数据展示高覆盖余项（List / Image / Images / Calendar / Json / Progress / TableView / Icon / Status）双站验收规格

> 日期：2026-12-24 · 任务：`t-mxukpw1j-ncdx0x`（33｜数据展示高覆盖余项）
> 基准：Amis **6.13.0**（`../amis`）；依赖 svg / rc-progress 3.4.2 / react-json-view 1.x。
> Vamis：`http://127.0.0.1:5173/components/{type}`；Amis：`http://127.0.0.1:8888/zh-CN/components/{type}`

## 1. 实现契约与落点

| 能力 | Vamis 落点 | 对齐依据 |
|---|---|---|
| Icon registerIcon 表 | `packages/vamis-core/src/utils/icon.ts` `AMIS_REGISTERED_ICON_KEYS` / `iconRegisteredKey`；`packages/vamis/src/icon-registry.ts` `resolveVamisIcon` / `registeredIconSvg` | Amis UI `src/components/icons.tsx` 109 条 registerIcon → 107 个唯一名 → 103 份 `vamis-ui/src/ui/vamis-icons.ts` 同源 SVG |
| Icon iconfont / iconContent | `packages/vamis-ui/src/iconfont.css` + `iconfont.woff/ttf`（`styles.css` 顶层引入）；`Icon.vue` 读计算样式 `content` 注入 `<svg>`；`.vamis-icon-content` 块级规则 | Amis `examples/static/iconfont.css`；IconUI `refFn` 的 iconContent 通道 |
| Status 默认图标 | `Status.vue` `DEFAULT_MAP` / `DEFAULT_LABEL_MAP`、rolling 双点；`styles.css` `.vamis-status__*` | Amis `Status.tsx defaultProps` + `_status.scss`（30×10 rolling、icon 14、label 12/4、success/fail/warning/schedule 配色） |
| Calendar 写值与事件 | `Calendar.vue` `currentRaw` / `onPickDay` / `onHoverDay` / `dispatchDateEvent` / `calendarApi.setData`；`DateCalendarPanel.vue` `hover-day` emit；core `calendarFormatValue` | Amis `InputDate.tsx` `DateControl.handleChange/handleClick/handleMouseEnter/handleMouseLeave/setData`（`valueFormat || format || 'X'`）与 `CalendarRenderer extends DateControlRenderer` |
| Progress 精确弧线 | core `progressCircleGeometry` + `Progress.vue` 双 circle SVG + `.vamis-progress__circle*` | Amis `Progress.tsx` → rc-progress@3.4.2 `Circle`：viewBox `-50 -50 100 100`、radius、gapPosition、round cap offset、0% opacity、`strokeWidth×10` |
| Json 编辑 / 搜索 / 路径复制 / 虚拟化 | core `utils/json-tree.ts`（get/set/remove/add/path/search/virtualWindow）；`Json.vue` / `JsonNode.vue` / `json-context.ts` | Amis `Json.tsx` → react-json-view `onEdit/onDelete/onAdd`（`name && mutable` 门控；勾选存原文、Ctrl/Cmd+Enter 解析）；搜索 / 路径复制 / 虚拟化是 Vamis 扩展（RJV 无） |
| List quickEdit / submitQuickEdit | `List.vue` `quickPristine` / `onRowQuickEdit` / `submitListQuickEdit` / `resetListQuickEdit`、`listApi.doAction`；`utils/list-utils.ts` 已有；`rest/TableCell.vue` QuickEdit/Copy/Copyable；`RowValueHost.vue` + `rowQuickEdit.ts` 行级事件；`CRUD.vue` listItem 分支走 `List` 并接 `quickEditSubmit` → `submitQuickEdit` | Amis `List.tsx` `handleQuickChange/handleSave/handleSaveOrder` + `ListItemFieldRenderer(@QuickEdit)`；`CRUD.handleSave`（rows/rowsDiff/indexes/rowsOrigin/unModifiedItems） |
| Image hoverMode / 跨行图集 | `Image.vue` mask + hoverMode 类 / `openGallery` 注入 `ImageGalleryHostKey`；`CRUD.vue` `crudGallery` provider 按列聚合 store.items；`image.ts` `imagesItem*` | Amis `Image.tsx ThemedImageThumb` mask / hoverMode 类 + `_images.scss`；Table `handleImageEnlarge` / ImageGallery provider（`preset.tsx`） |
| Images full / sortType / hoverMode | `Images.vue` `displayMode:full` 拖动 / 触摸 50px 循环、Transition slide、`sortType` 裁切 + core `imagesSortItemStyle`、`hoverMode || 'text-style-4'`；`image.ts` `imagesSortTypeLimit` / `imageBoxSize` 小数；`styles.css` full / sortType 规则 | Amis `Images.tsx` `transitFramesTowards/handleSwipe/generateHeight/generateWidth/generateTranslate` + `_images.scss ImagesField--full` |
| TableView 编辑器拖格子 | `packages/vamis-core/src/schema-path.ts` `childCollections` 支持 table-view `trs` / `tds`；`packages/vamis-editor/src/preview.ts` 单元格占位；`tree.ts` 行/单元格标签；manager 路径 `trs.N.tds.M.body.K` | Amis editor `TableView.tsx` `regions: [{key:'body', renderMethod:'renderTdBody'}]` + `TableViewEditor` 的基础可编辑单元格能力；不复制 resize/拆分 |

### 1.1 器件复用与边界

- 未新增平行图标实现：`VAMIS_ICONS` 继续是唯一 SVG 资产表；`icon.ts` 只存名字 → 文件键映射。
- 行内 quickEdit 复用 `QuickEditHost` / `CopyableHost` / `PopOverHost`；行写回复用 `RowValueHost`，不再写第二套行 host。
- 图集复用 `overlay/ImageGallery.vue`；CRUD 聚合器只做多行收集与打开，不复制预览 UI。
- Json 树操作全部走 core 纯函数，组件不直接改对象；`JsonNode` 只消费注入 host。
- CSS 全部落 `@vamis/ui/styles.css` / `themes.css`，无 `<style>`、无 fetch；样式守卫（hex、字号、图标名）保持全绿。

## 2. 文档、示例与 TODO

- 9 篇网站文档 + 9 篇设计文档改进度 / 差异；Json 增加 `searchable` / `enablePathCopy` / `virtualThreshold` 属性与 Vamis 扩展章节；Progress 同步缺失的 Amis 示例（颜色映射第 2 个 circle、设置线条宽度 6 条）。
- TODO 9 行核销：List 90→95、Image 90→95、Images 58→85、Calendar 88→95、Json 50→80、Progress 85→95、TableView 65→80、Icon 90→96、Status 80→95；同一主表口径均值 76.5→77.4%，≥80 96→99，≥50 125，已完成 17；数据展示分类均 63→67%。
- 示例 schema 差异：已把 Progress 颜色映射的第二个 circle 与「设置线条宽度」6 条同步为 Amis 6.13.0 示例；剩余编排差（Vamis 自定义格式拆 2 例、示例章节顺序）与 Icon v5/v6 精简示例（仅 address-book 4 例 vs Amis bell/plus/question-circle 等）已写入各自「与 Amis 的差异」；List / Status 部分示例数据文案为 Vamis 品牌数据并记录。
- Amis 6.13.0 `Images.tsx` / `images.md` **没有删除 / 排序交互**（只有 `sortType` 排版）；Vamis 不新增伪功能，原 TODO 的「删除 / 排序」按源码依据核销。

## 3. 回归与门禁

| 项 | 结果 |
|---|---|
| `pnpm typecheck` | **0** |
| `pnpm --filter @vamis/formula test` | **185/185** |
| `pnpm --filter @vamis/core test` | **1310/1311**（仅既有 `spec-layout` GLOBAL_SPECS 白名单基线，非本任务） |
| `pnpm --filter @vamis/editor test` | **25/25**（新增 preview / manager table-view cell 2 条） |
| `pnpm --filter @vamis/sdk test` | **897/899**（仅既有 `i18n`、`input-table-highlight` 两条基线） |
| 新增回归 | core `display-highcoverage.test.ts` 10 条（registerIcon 107 名、progress 几何 3 条、json-tree 3 条、images sortType 2 条、calendarFormatValue）；SDK `display-highcoverage-ui.test.ts` 13 条（Icon registerIcon/iconContent/iconfont×2、Status 默认/source×2、Calendar 交互 + setValue、Progress 几何、Json 编辑与搜索/路径/虚拟化×2、Images full/sortType/hoverMode×2、List quickEdit + CRUD list 联动×2、CRUD 跨行图集）；editor preview/manager 2 条。 |

## 4. 真实浏览器双站证据

方法：Playwright Chromium，打开两端**对应组件文档页**；同一 `page.route('**/api/mock2/sample*')` 返回固定 5 行数据（保证 List 示例同文案），其余静态示例同页同状态。桌面文档预览宽度归一：Vamis `.doc-play__preview` 790px（内容 788），Amis `.Playgroud-preview` 788px。工具与原始产物在 `.gstack/display-highcoverage-verify-2026-12-24/`（`.gstack/` 不入 git）。

### 4.1 桌面浅色（1440×1000）

- `verify-native.mjs`（不设 DARK）→ `desktop-light/metrics.json` + 68 个示例×2 站截图（136 张）+ `desktop-light-summary.txt`。
- 9 组件 68 例：Status 4、Icon 5、Calendar 6、Progress 9、Json 6、List 7、Image 9、Images 15、TableView 7。
- 关键匹配（双边相对 / 尺寸 / 样式，由 `summarize-native.mjs` 比较，容差 1px）：
  - **Status 默认状态 7 项**：root 14×14/42×18/70×18/54×18 等全等；icon 14×14、iconColor（success `rgb(48,191,19)` / fail `rgb(242,61,61)` / warning `rgb(255,147,38)` / schedule `rgb(21,27,38)`）、label 12px + margin-left 4px、rolling 30×10 全部相等。
  - **TableView**：67/567 项中只有 7 处 `borderTopColor`（布局法示例）相差；其余 560 项边框 / 内边距 / 对齐 / 字重 / 文本全等；无 Vamis console error。
  - **Images sortType** 9 种布局：items 的 width/height/transform 逐项相等（含 `sm-ss-sss-m` 63.328125/131.65625/53.75、`even-R-C`、`sss-ss-sm-ss` 保留 Amis index 4 源码缺右括号的 transform 行为）；hoverMode 10 例的 thumb 类、mask 框 / 背景 / opacity / title 文本相等；full 模式 1 例 index `1/3`、img 764×300（自然宽度探针）形状一致。
  - **Progress**：圆 / 仪表盘半径、strokeWidth、dasharray/dashoffset（值精确到 3 位小数）与 label 12px 全等（详见交互 4.3 注入同 schema）；native 的差异来自示例 schema 本身不太一致（见 §5.6）。
  - **Json**：节点数 / 折叠 / 类型色 / 文本（除 DOM 文本空白外）一致；固定数据下无 console error。
- 差异集中在 §5：全局调色板 / 深色 token / 移动字号、既有 Json / Image / List 基础排版、文档示例 schema 与文档嵌套 Page。

### 4.2 桌面深色（1440×1000）

- `DARK=1 verify-native.mjs` → `desktop-dark/metrics.json` + 136 张截图 + `desktop-dark-summary.txt`。
- 深色 Amis 用 `dark-` 前缀类名（实查），收集器按 `.cxd-* / .dark-*` 双查询；几何与浅色一致（Status 14/18/70、Progress 圆/仪表盘几何、TableView 边框/内边距全等）。
- 色值差异为全局 dark 主题 token（Vamis `.dark` `rgb(247,248,250)` vs Amis `rgb(255,255,255)`；text-info 等），按 §5.1 记录；不把深色伪报为全等。
- Vamis 两端页面均无 pageerror；Amis 的 React `findDOMNode` 废弃 / List letter / TableView key 警告为 Amis 6.13.0 文档站既有 warning。

### 4.3 注入同 schema 的交互实测（桌面浅色，两端同代码）

`verify-interactions.mjs` 用各自文档的「编辑 Schema / 编辑代码」把**同一份 schema** 注入后操作；`interactions.json` 与 `interactions/*.png`：

| 场景 | Vamis | Amis | 结论 |
|---|---|---|---|
| Calendar：点 11 日 → change/click；按钮 setValue 2021-12-21 | active 1→11；change/click 事件派发；setValue→21 | active 1→11；click 生效；setValue 目标 id 在此裸页 schema 下未落值（仍 11） | Vamis 事件 / setValue 按文档契约通过；Amis 裸页注入差异记录（其 DateControl 依赖 FormItem store） |
| Progress：circle strokeWidth4 + dashboard gapPosition top/bottom/left/right（value 60） | svg 40×40/80×80；transform rotate(-90 / 307.5 / 127.5 / 217.5 / 37.5deg)；r=48/46；dasharray `228.813px 289.027`、dashoffset `95.5251` 全等 | 同左（transition 字符串格式不同：Amis 省略部分时间，不影响样式） | **几何 5/5 全等** |
| Icon：success / plus / prev / cloud(fa) / heart(iconfont) / iconContent | registerIcon SVG intrinsic 全宽方块（与 Amis 相同 quirk），success 绿；cloud fa 17.5×14；iconfont 类 + 字体名一致；iconContent div 注入 `<svg>` | 同左（success 色 #28a745 vs Vamis #30bf13 属全局色盘） | 行为 / 类 / 盒全等；颜色差异见 §5.1 |
| Json mutable：hover 编辑 a 1→42 | 值更新为 `"42"`（勾选原文，与 RJV 一致） | 值更新为 `"42"` | **存储类型 / 文本语义一致**；UI 图标 / modal 几何差异见 §5.4 |
| CRUD 表格 Image 列 `enlargeWithGallary:true`（固定 3 行） | 3 行 overlay；点击打开图集：主图 + 3 张底栏缩略图；面板 1010×940 与 Amis 截图对齐 | 3 行 overlay；点击打开：主图 + 3 张底栏缩略图；Modal 内容 1010×940 | **跨行聚合结果一致**（imgs=4，两边均 3 缩略图；根容器量法差见 §5.8） |
| Images full（文档例 #2）拖动左滑 | 1/3→2/3 | 1/3→2/3 | **循环轮播一致** |

### 4.4 375px 移动（`verify-mobile.mjs`，doc 移动预览 iframe）

- 9 组件 20 个代表例，`mobile-light/metrics.json` + 40 张 iframe 截图：Status 2、Icon 2、Calendar 2、Progress 2、Json 3、List 2、Image 2、Images 3、TableView 2。
- 结果：Vamis 375 内宽 vs Amis 365 内宽（Amis 移动 iframe 文档流差 10px，既有壳层差）；Vamis 全局字号 14 vs Amis 移动 16；数据展示组件的移动盒子总体缩到 311 vs 333（容器宽度差），组件内部（图标 / 圆 / 日历格 / 表格边框）与桌面同构。截图保存在 `mobile-light/`，差异见 §5.1 / §5.9。
- 本批单侧可测的浏览器交互（Vamis 扩展 / 编辑器）：Json 搜索 / 路径复制 / 大对象虚拟化由 SDK UI 测试（happy-dom）覆盖，编辑器拖格子由 editor `preview.test.ts` / `manager.test.ts` 覆盖；Amis 6.13.0 无对应前端接口（RJV 无搜索/路径复制、editor TableView 的 resize 另项），不伪造双站对照。

## 5. 差异表（含 Amis 源码依据）

| # | 现象 / 度量 | Amis 6.13.0 依据 | 判定 / 处理 |
|---|---|---|---|
| 1 | 全局色盘 / 深色 / 移动字号：`text-info` Vamis `rgb(36,104,242)` vs Amis `rgb(0,123,255)`；深色正文 `rgb(247,248,250)` vs `rgb(255,255,255)`；移动 font-size 14 vs 16 | Amis cxd `_properties.scss` / `.dark` token；Vamis `themes.css` 云舍色阶与全局移动字阶 | 全局主题任务，不在本卡修；两站交互几何与组件盒不受影响。已写入各组件文档差异节 |
| 2 | Status：Amis dark 用 `dark-StatusField` 前缀；Vamis 仍 `vamis-status` | Amis `themeable` 换前缀；Vamis 不搬 `cxd-`/`dark-` 前缀（AGENTS 约定） | 结构命名差，视觉由 token 对齐；收集器两端双查已排除误报 |
| 3 | Status 示例数据 / 文案不同（`动态数据` Amis 值 `任务成功` vs Vamis pending；`map` 示例不同） | 两端文档示例是独立维护的 schema；Amis `status.md` 示例有 6 个、Vamis 重新编排 | 文档示例债；组件默认值 / map / labelMap / source 行为一致（SDK 13 条断言 + 默认列表 7 态双站 metrics） |
| 4 | Json 基础排版：Vamis 12px 等宽行 / `key : value` 空格 / 外层 `rounded-md border` vs RJV 继承 14px、无外框、`: ` 由 CSS margin；根高度 134 vs 123；空态 44 vs 21 | Amis `Json.tsx` 渲染 `react-json-view`，`.JsonField` 无边框；Vamis `.vamis-json` 既有皮肤；RJV theme `rjv-default` | 既有 Json 基础差异；本轮不改只读外观（避免影响 8/9 既有对照及 Form debug）。已写入 json.md 与 §4。可后续单列视觉收口 |
| 5 | Icon 图标放在 `.vamis-node` 外层而不是 `<i>/<svg>` 本元素：`text-xs…text-9xl` 行高用 CSS `:is(...)` 让直系 `i` 继承已对齐 `text-xl` 32px；非 helper 情况 FA `.fa { line-height:1 }` 与 Amis 相同；颜色/font 继承 | Amis `Icon.tsx` 直接把 `className` 加到 IconUI；Vamis SchemaRenderer 统一包 `.vamis-node` | 已用定向 CSS 抵消行盒差；`className` 落点差记录。全局 `text-info` 色见 #1 |
| 6 | Icon `registerIcon` 裸 `type:'icon'` 的 SVG 在两端都按 intrinsic 100% 展开成大图（Amis 764×764，Vamis 852×852 @878 preview）；`iconContent` Amis div 高 770（含 line box）Vamis 852 | Amis `IconUI` registered 分支不给 `.icon` 1em 类；IconContent 读 computed content | 行为一致；尺寸值差异由两端文档预览宽度（878 vs 788）与字体行高造成；组件使用方可用 className 约束。属 Amis 6.13.0 既有 quirk，非回归 |
| 7 | Icon iconfont `heart` 在两站都是宽 0 / 高 16（iconfont.css 无该字形或字体未加载），`cloud` FA 17.5×14 一致 | Amis docs `examples/static/iconfont.css` 与 Vamis 搬运的同一份 CSS；Amis 页只加载 docs 公共 font | 字体表一致，缺字形非实现差；可选择宿主自备 glyph |
| 8 | Calendar 根宽 240 vs 242；largeMode 高度 727.5 vs 744.5、条数 12 vs 22；今日高亮 active 选择器不同（`is-active` vs `.rdtActive`/今日 span） | Amis `.rdt` 含 border 1px、DatePicker embed 宽度；Vamis `.vamis-cal` 240 token；Amis largeMode 用 Calendar 的 grid 绘制 | 既有 Calendar 基础差；本轮只补事件 / setValue，不改月历皮肤。已登记 |
| 9 | Progress 文档示例编排 / 数量仍不完全相同（自定义格式 Vamis 拆 2 例、阈值示例顺序不同；颜色映射与设置线条宽度已同步 Amis 6.13.0 schema） | Amis `docs/zh-CN/components/progress.md` 与 Vamis 改写版独立 | 仅剩文档组织差（字段 / 结构一致）；实现侧 gapPosition/几何已用注入同 schema 证明 5/5 全等 |
| 10 | Progress transition 字符串：Amis `stroke-dashoffset, stroke-dasharray, stroke, stroke-width 0.3s, opacity`（React 省略单位写法）vs Vamis 全写 `0.3s ease 0s…` | rc-progress `getCircleStyle` 的 inline transition；Vamis 直接写同一段完整字符串 | 等价动画（duration 0.3s）；视觉实测一致；记录避免误判 |
| 11 | Json 编辑 UI 图标：Vamis 用内置 chrome SVG（pencil/remove/plus/check/close/new-edit），Amis RJV 用 react-icons Material 图标；键 modal 几何近似；`jsonTheme`（twilight/eighties）未切 | Amis RJV components（`FaEdit`/`FaTrash`/`MdAdd` 等）；`jsonTheme` 文档 | 功能一致（编辑 / 加键 / 删除 / 原文 vs Ctrl 解析提交），视觉图标不同；`jsonTheme` 明确未接，不抬 100%。搜索 / 路径复制 / 虚拟化为 Vamis 扩展（RJV README 无此能力） |
| 12 | List 基础行高：同数据下 docs `基本用法` item 37 vs 46、root 199 vs 244；Amis ListItem 行内 hbox 高度取决于 Amis `Field` 纵向 padding + 文字行高 | Amis `ListItem.tsx` renderChild → `field` / `hbox` 行盒；Vamis ListItem/hbox 原实现；此前 SDK 对照 20/20 用固定容器 | 既有 List 基础视觉差，非本卡 quickEdit 引入；quickEdit / CRUD 联动以 SDK 13 条 + 注入 List 单测核。新 UI 的未提交栏 / 确认面板共用既有 token |
| 13 | Image / Images 基础盒：Image final root 120 vs 126（Amis `.Image` padding 7+border 1 vs Vamis `--image-pad` 4+border1）；Images 缩略图 root 高度差 6–8px；full 模式根高 300 vs 292；`displayMode:full` item transform 空格（`translateX(0px)` vs matrix(1,0,0,1,0,0)，视觉等价） | Amis `_images.scss .Image` / `.ImagesField--full`；Vamis 既有 token 与 `.vamis-images` margin -4 | 既有 Image / Images 基础差未动；本轮 hoverMask / sortType / full / 图集 新逻辑用注入同 schema 实测（mask 几何、transform 全等）；列差异 |
| 14 | Images sortType 文档示例：Amis schema 顶层还嵌一层 `type: page`（预览内两个 Page），Vamis 没有 → 所有 item 相对 preview 左/上多 24 vs 13（差 11px）；Vamis 多 `.vamis-images-field` 包装，Amis 容器类即 sortType | Amis `images.md` 主辅并排式等示例 JSON；Vamis 改写成 YAML | 文档示例结构差（非组件实现）；items 内部 width/height/transform 已全等。已写入文档差异 |
| 15 | Images **删除 / 排序**在 Amis 6.13.0 不存在 | Amis `Images.tsx` 只有 `displayMode` / `sortType` / `enlargeWithGallary` / `hoverMode`，全文件无 delete / drag 排序监听；`images.md` 目录也无相关章节 | 不实现；TODO 核销并记录。`themeCss` 走全局 |
| 16 | ImageGallery 根矩形容器量法：Vamis `.vamis-image-gallery` 是 fixed inset 0 全屏 wrapper（1440×1000），Amis `.cxd-ImageGallery` 是 Modal 内容区 (1010×940)；Vamis `.vamis-image-gallery__panel` 视觉与 Amis 1010×940 对齐（截图） | Vamis ImageGallery 自研 overlay 结构；Amis `amis-ui ImageGallery` 包在 Modal 内 | 结构差、视觉面板一致；聚合结果 imgs=4 / 3 缩略图两边一致 |
| 17 | TableView：Amis 编辑器有 `TableViewEditor` 的单元格 resize / 水平垂直拆分 / 跨行跨列维护；Vamis 本轮只接区域拖放（节点树 + 占位导入 + 删/移/复制） | Amis editor `component/TableViewEditor.tsx`（drag resize、split）；`TableView.tsx` 注释写明列删除未实现 | 未接的 editor 高级交互保持缺口（80% 不进 100）；`trs/tds` 节点加入编辑器节点树属 Vamis 增强，表头和 cells 渲染不变 |
| 18 | TableView `作为布局方法` 单元格 borderTopColor Vamis `rgb(232,233,235)`（`--borderColor`）vs Amis `rgb(21,27,38)`（cxd `$borderColor` dark text? 该例 borderColor 未写走 defaultProps var(--borderColor) 解析差异） | Amis `TableView.defaultProps.borderColor = 'var(--borderColor)'`（runtime `--borderColor` 在 cxd 未定义时会继承文字色，故呈深色） | 实查为 Amis CSS 变量缺省回落；Vamis 定义 `--borderColor` 为浅灰。记录源码依据，不复制该 fallback bug |
| 19 | 文档壳：Vamis `.doc-play__preview` 默认 878px，Amis `.Playgroud-preview` 788px；桌面 metrics 已把 Vamis 设 790（内容 788）归一；移动 Amis iframe innerWidth 365 vs Vamis 375；Amis 深色/移动用 `dark-` 前缀活示例壳 | 各自 docs 壳实现；`examples/mobile.html` 365 viewport | 已归一后比较；移动以截图 + 根宽差记录，不当作组件差异 |

## 6. 证据索引（本地 `.gstack/`，不入库）

- 桌面浅 `desktop-light/`（68 例 ×2 站 PNG + `metrics.json`）、`desktop-light-summary.txt`
- 桌面深 `desktop-dark/`（68 例 ×2 站 PNG + `metrics.json`）、`desktop-dark-summary.txt`
- 移动 `mobile-light/`（20 例 ×2 站 iframe PNG + `metrics.json`）
- 注入交互 `interactions.json` + `interactions/`：`calendar-after-click/setvalue-*`、`progress-gap-position-*`、`icon-registry-iconfont-content-*`、`json-mutable-initial/edited-*`、`crud-image-gallery-open-*`、`images-full-before/after-*`
- 脚本：`verify-native.mjs`、`verify-mobile.mjs`、`verify-interactions.mjs`、`summarize-native.mjs`
- 回归：`packages/vamis-core/__tests__/display-highcoverage.test.ts`、`packages/vamis-sdk/__tests__/display-highcoverage-ui.test.ts`、`packages/vamis-editor/src/{preview,manager}.test.ts`
