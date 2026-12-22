# FormItem：table 路径级报错 / autoFill 参照录入族 / staticClassName 双站核验（2026-12-22）

> 任务：`t-mxuknwjh-6s9wh4` · `11｜FormItem：补齐 table 路径级报错、autoFill 建议族与 staticClassName`
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://localhost:8888/zh-CN/components/form/formitem`）
> Vamis：`http://127.0.0.1:5173/components/form/formitem`；进度 **91% → 95%**（余 `themeCss` / `wrapperCustomStyle` 归全局管道任务）

## 1. Amis 6.13.0 契约核对

| 契约 | Amis 源码 / 文档依据 | Vamis 落点 |
|---|---|---|
| 服务端 `errors` 路径 key | `FormStore.setFormItemErrors`（`form.ts` 503-556）按 `getItemById` → `getItemsByName` → `getItemsByPath` 找子项；未命中进 `restError`。文档「Combo 校验」「Table 校验」：`combo1[1].a` / `combo2.b` / `table[0].a` / `combo.table[0].b` | `form-path-errors.ts` 剥前缀 / 行分发 / `formErrorPathResolved`；`Form.vue` 在 FormItem 错误之外列 `.vamis-form-rest-error`；`Combo.vue` / `InputTable.vue` 通过 NestedFormScope `field-errors` 下发行内错误 |
| `autoFill.showSuggestion` | `Item.tsx` 781/796 focus/blur；881 syncApiAutoFill 分流；930-980 `loadAutoUpdateData`；1030-1100 `buildAutoFillSchema`（popOver / dialog / drawer、`trigger` / `defaultSelection` / `multiple` / `labelField` / `valueField` / `position` / `size` / `columns` / `filter`）；`updateAutoFillData` 用 `fillMapping ?? {}` | `formAutoFill.ts` 共享执行器；`FormItem.vue` 监听 focus / blur / change（250ms）；`AutoFillSuggestion.vue` 复用 Vamis `Dialog` / `Sheet` / `VamisOverlay` + `AutoFillSuggestionPanel.vue` 内嵌 `picker`（CRUD 列 / 筛选 / 分页 / 多选） |
| `autoFill.silent` | 文档属性表列出 `autoFill.silent`；源码 `Item.tsx:898` 实际只读 `autoFill.api.silent`，传给 `loadAutoUpdateData(api, ctx, silent)`，失败 / 多条不匹配时非静默提示 `FormItem.autoFillLoadFailed` | `autoFillConfig`：`autoFill.silent === true` 或 `autoFill.api.silent === true` 都静默；默认（均未写）对齐源码提示一次 `接口返回错误，请仔细检查`（zh / en locale） |
| `staticClassName` / `staticLabelClassName` / `staticInputClassName` | `Item.tsx` 1295/1321、1470/1484、1658/1672、1794/1807、1929/1946：`isStatic && staticClassName ? staticClassName : className`；`getItemLabelClassName` / `getItemInputClassName` 同理 | `FormItem.vue` 静态根节点 / label / value 换类；`SchemaRenderer.vue` 静态态去掉 `.vamis-node` 上的 `className`；`Form.vue` FormApi 增加 `isStatic()`；表单级 `static: true` 同样生效 |
| 静态展示默认皮肤 | Amis `.Form-static`：`min-height: --Form-input-height`、`padding-top/bottom: --Form-label-paddingTop`、`color: --Form-static-color`、移动端 padding 变化 | `.vamis-form-static` 补上下 padding（`--form-label-padding-top`）与独立 `--text-color`，移动端 padding 4px、min-height 0 对齐 Amis 375 计算值；label 基础字重交回 Label 原语 + Amis helper（`.font-bold` 等 utilities 可覆盖） |

## 2. 改动文件

- core：`packages/vamis-core/src/utils/form-path-errors.ts`（新增，index 导出）、`utils/form-item.ts`（`autoFillConfig` / `autoFillSuggestionMapping`、silent 解析）、`form-api.ts`、`SchemaRenderer.vue`（`isStatic` / 静态类名替换）、`locale.ts`（`FormItem.autoFillLoadFailed` / `autoFillSuggest` 中英）。
- vamis：`src/formAutoFill.ts`（新增，Form / NestedFormScope / FormItem 共用 API + 映射 + 事件）、`src/formContext.ts`（`setValues`）、`src/NestedFormScope.vue`（共享执行器 + `setValues` + `isStatic`）、`src/renderers/Form.vue`（bulk `setValues`、共享 runner、`isStatic`、restError 列表）、`src/renderers/FormItem.vue`（focus/blur/change 参照录入触发、静态类名、弹层、关闭后焦点抑制）、`src/NestedFormScope.vue`、`src/renderers/FormItem.vue`。
- 新增：`src/renderers/form/AutoFillSuggestion.vue`、`AutoFillSuggestionPanel.vue`；`src/renderers/form/InputTable.vue`、`form/Combo.vue`、`form/Picker.vue`（embed 跳过重复 outer source 请求）。
- UI：`packages/vamis-ui/src/styles.css`（参照录入 popOver/dialog/drawer 盒模型、桌面 / 375 响应式、静态展示值；不改默认皮，仅补默认 `.vamis-form-static` 的 Amis padding / 颜色）。
- 文档：`website/src/components/form/formitem.md`（Combo/Table 服务端校验、配置参照录入、静态展示类名、属性表、与 Amis 差异）、`docs/design/component/form/formitem.md`、`docs/superpowers/specs/2026-10-20-vamis-component-todo.md`、`CONTEXT.md`。
- 测试：`packages/vamis-core/__tests__/form-path-errors.test.ts`（6 条）、`packages/vamis-sdk/__tests__/formitem-gaps-ui.test.ts`（10 条）；`packages/vamis-sdk/src` UI 回归覆盖 Form / InputTable / Combo / NestedFormScope 与 change 事件。
- playground mock：`playground/src/mock/handler.ts` 补 `/api/mock2/form/saveFormFailedCombo`、`saveFormFailedTable`（与 Amis mock/cfc 响应逐字一致）。

## 3. 自动化门禁

- `pnpm typecheck`：**0**。
- `pnpm test`：**2031 passed**（formula 185 + core 1172 + editor 8 + sdk 666；含本任务新增 core 6 / SDK 10）。
- 新增 core 回归：路径剥离（bracket / dot）、Combo multiple / single、InputTable 行内 / `quickEdit` inline 落 restError、`getItemsByPath` 可解析性、`autoFillConfig` showSuggestion / silent / api.silent。
- 新增 SDK 回归：table path errors 行内 / restError、combo 路径错误、`autoFill.silent` / `api.silent` toast 与默认提示、showSuggestion focus dialog（API → Picker 选择 → fillMapping → change 事件 → 关闭）、change trigger popOver + defaultSelection、staticClassName / staticLabelClassName / staticInputClassName（含 form 级 static）。

## 4. 双站真实浏览器实测

**方法**：两站文档页真实打开（Amis 8888 / Vamis 5173），以相同 schema / 数据 / API 同页注入固定宿主（桌面宽 760、375px 宽 375，padding 16；页面外部文档壳不作为组件盒模型依据），并另跑两站原生文档示例（`site-native-verify.mjs`）。配置 4 组：`desktop-light`（1440×1000）、`desktop-dark`、`mobile-light`（375×812）、`mobile-dark`；浅 / 深分别用两站主题存储（`amis-theme=cxd|dark`、`vamis-theme=light|dark`）并重新加载。每页收集元素 bounding box / 计算样式 / 文本 / console，截图存 `.gstack/formitem-verify-2026-12-22/shots/`，原始数据存 `metrics/{config}.json`、`metrics/suggestion-modes.json`、`metrics/site-native.json`。复跑脚本：`node .gstack/formitem-verify-2026-12-22/site-verify.mjs`、`site-native-verify.mjs`、`suggestion-modes.mjs`（`.gstack/` 已 gitignore，不入库）。

### 4.1 原生文档示例

- Amis 与 Vamis 原生 `formitem` 页的 Combo 校验 / Table 校验：点击提交后 4 条 / 1+4 条报错文本与错误项数完全一致（4 / 1），Vamis 页无 console error。
- Amis 原生页「配置参照录入」popOver：738×593、6 行、文本含平台 / 版本 / 搜索 / 取消 / 确认；Vamis 原生同示例：826×593（内容宽随本站预览宽，minWidth = FormItem 宽 826），6 行、文本一致；同宽注入时盒模型完全相等（见 4.2）。
- Vamis 原生「静态展示类名」示例：静态 item class `text-destructive`、label `font-weight:700`、static 值 `padding:5.5px 0`、文字色 `rgb(21,27,38)`（浅）/ `rgb(247,248,250)`（深）；Amis 6.13.0 文档无该活示例（仅属性表），以同 schema 注入 Amis 实测（见 4.3）。

### 4.2 showSuggestion（同页同 schema 同数据）

| 场景 | 状态 / 配置 | Amis 盒模型 | Vamis 盒模型 | 结论 |
|---|---|---|---|---|
| popOver（docs 主例：filter + columns + 多选） | desktop-light / desktop-dark | root 702×593；panel-body 700×542；footer 700×49；form 676×518；filter 676×144；table 676×308；按钮 54×32 ×2（x=602 / 664, y=681） | 完全相等（702×593 / 700×542 / 700×49 / 676×518 / 676×144 / 676×308 / 按钮同坐标） | 0 偏差（除首列 50 vs 51，见差异 #6） |
| popOver | mobile-light / mobile-dark | root 343×547；body 343×503；table 319×301；thead/th 43；td 51×43；按钮 155.5×32 ×2（x=28 / 191.5, y=623） | root 343×547；body 343×503；table 319×301；th 43；td 50×43；按钮同坐标 / 尺寸 | 0 偏差（首列 50 vs 51；footer 结构等价，Vamis footer 合并了 Amis footerWrap 的 12px 底垫，按钮坐标相同） |
| dialog | 4 配置 | desktop 500×506，title 450×21，table 450×308，按钮 72×32；mobile 375×527，title 325×21，table 325×301 | 4 配置盒模型逐项相等；确认后 version=1 且弹层关闭（remains=0） | 0 偏差 |
| drawer | 4 配置 | Amis 外层 `.cxd-Drawer` 为全屏壳，内容 panel 500px（desktop）/375（mobile）；title 451×21 / 326×21；table 451×308 / 326×301；按钮 54×32（desktop x=1296 / 1370, y=956）/ mobile x=231 / 305,y=768 | Vamis `.vamis-picker__drawer` 即 500 / 375 宽 panel；title / table / 按钮坐标尺寸相等；确认后 version=1、remains=0 | 内容 0 偏差；仅 Amis 外层壳与 Vamis 单层 DOM 结构不同（差异 #8） |
| 请求次数 | popOver | CRUD 一次 `autoUpdate?items=1&page=1&perPage=10` | 同一次（修复 embed Picker 外层重复 loadSource） | 对齐 buildAutoFillSchema 只由 CRUD 拉取 |

### 4.3 staticClassName

| 项 | desktop-light | desktop-dark | mobile-light / mobile-dark |
|---|---|---|---|
| item 根盒 | Amis / Vamis 702×32（y=64） | 同 | 343×48（y=68）同 |
| staticClassName 生效 | 根 class `text-danger` / Vamis `text-destructive`（helper 映射差异 #3） | 同 | 同 |
| staticLabelClassName `font-bold` | label font-weight 700 / 700 | 700 / 700 | 700 / 700 |
| static value 盒 | 466×32；padding 5.5px 0；文字色 `rgb(21,27,38)` | 569×32（Amis dark label 列 117 vs Vamis label 220，差异 #5）；文字色 `rgb(247,248,250)` 两边一致 | 246.97×29 / 246.95×29，padding 4px 0，文字色浅 `rgb(21,27,38)` / 深 `rgb(247,248,250)` 一致 |
| 标签盒高 | Amis 32 / Vamis 26.5（既有 FormItem label flex vs block，差异 #4） | 同 | 32 / 32（移动端既不撑满也一致） |

### 4.4 Combo / Table 路径级服务端错误

| 项 | Amis | Vamis | 结论 |
|---|---|---|---|
| Combo 错误文本 | combo1 整体 + combo1[1].a + combo2 整体 + combo2.b | 同 4 条逐字一致 | 0 偏差 |
| Combo 错误盒（desktop-light） | 274×18 / 588×18 / 283×18 / 588×18；x=143/143/436/143 | 同 x / w / h；y 比 Amis 少 8px | 8px 来自 `debug:true` 的既有 Json 渲染器高度差异（差异 #7）；错误相对行内位置一致 |
| Table 错误 | 表格 FormItem 1 条「表格有问题」+ restError 4 条（表格两项 + Combo 内 Table 两项） | 同；restError 盒 702×72 与 Amis 相等 | 文案 / 盒尺寸一致；y 同样偏移 8px（debug Json） |
| 行内可编辑 InputTable（`needConfirm:false` + input-text 列） | SDK 对照：`table[0].a` → 第 1 行 a；`table[1].b` → 第 2 行 b | core 路径映射 + SDK UI 断言已覆盖 | 与 Amis `FormStore.setFormItemErrors` 一致 |
| dark / mobile | dark：错误文案一致，y 偏移 8；Amis dark label 列宽 quirk 造成 x 偏移（差异 #5）；mobile：Amis 错误字号 16/24（移动端基础字号）换行，Vamis 12/18（差异 #4） | 文案一致；盒高差异随字体 token | 记录于差异表 |

## 5. 与 Amis 的差异（源码依据）

| # | 差异 | 源码依据 / 归属 | 处置 |
|---|---|---|---|
| 1 | `autoFill.silent` 被 Vamis 真正接入；Amis 6.13.0 `Item.tsx:898` 只读 `autoFill.api.silent` | Amis `Item.tsx` 与文档属性表不一致；Vamis 以属性表文档为准并兼容 `api.silent`，两者任一 true 静默 | 写入 formitem 文档「与 Amis 的差异」 |
| 2 | 文档主路径新增 `autoFill.silent` 说明与 Vamis 侧静态类名活示例；Amis 原文档只有属性表 staticClassName；复制 Combo/Table/参照录入 JSON 时去掉尾逗号使 JSON 合法 | Amis `docs/zh-CN/components/form/formitem.md` 1358/1441/1669/1810 | 记录在规格；字段 / 结构 / 表达式一致 |
| 3 | helper `text-danger` 颜色：Amis light `rgb(220,53,69)` / dark `rgb(255,66,66)`；Vamis 走 `--destructive`（light `rgb(242,61,61)` / dark `oklch(0.65 0.19 25)`） | 全局 helper 色板映射到 shadcn token（`.cursor/rules/style.mdc` / helpers-palette.css）；非本卡 | 静态值本身文字色已与 Amis 逐值一致；根 helper 颜色差异记表 |
| 4 | 375px：Amis 移动端基础字号 16/24，Form feedback 16/24；Vamis 全局移动 token 仍 14，`.vamis-form__error` 用 `--fontSizeSm` 12/18；Classic FormItem 水平 label Amis block 高 32，Vamis flex 高 26.5（padding-top 5.5 相同） | 全局移动 typography token（Panel 验证规格已记录）；FormItem label 既有 flex 布局（Panel spec #8） | 已把静态值 padding / min-height 按 Amis 375 计算值对齐；其余全局 token 不在本卡改 |
| 5 | Amis dark 主题 horizontal 默认 label column 用 `.dark-Form-itemColumn--2`（flex-basis 16.67%）压过 inline `labelWidth:220`，出现 117px label；light `.cxd-Form-itemColumn--normal` 为 220px；Vamis light/dark 均按 schema 220px | Amis `_form.scss` `.Form-itemColumn--#{$i} { flex: 0 0 percentage(...) }` 与 dark theme classPrefix；Amis 6.13.0 dark 主题行为 quirk | 按要求以 schema 语义保留 220；验证规格记录 dark 的 x 偏移原因 |
| 6 | CRUD / Table 首列宽度 50 vs 51（1px）；其余 table 总宽 / 高 / 行高已通过 scoped CSS（desktop th 44 / mobile th 43、mobile td padding 10.5）对齐 | Vamis 手写 Table 列宽分配与 Amis div 级 dragLine 的既有 1px 差异（CRUD / Table verify specs 已记录） | 记为既有 Table chrome 差异 |
| 7 | `debug: true` 时 Amis Json 渲染器比 Vamis 高 8px，导致 Combo/Table 验证示例整体 y 偏移 8px（错误盒尺寸 / 相对间距相同） | 既有 Json 渲染器差异（Json 对照 8/9） | 保持 debug 示例；记录偏移来源 |
| 8 | Drawer 外层：Amis `.cxd-Drawer` 全屏壳包 panel，Vamis `.vamis-picker__drawer` 是 panel 自身 | Amis `Drawer.tsx` 与 Vamis Picker/Sheet 结构；内容盒模型逐项相等 | 仅结构差异，不涉及字段能力 |
| 9 | 作者 `className` 落 Vamis `.vamis-node` 包装层（全仓约定）；`staticClassName` 落 `.vamis-form-item` 根并在静态态替换包装层 className | `.cursor/rules/style-standard.md` / `SchemaRenderer.vue`；Amis 直接落 Form-item 根 | 记录在 formitem 文档差异节 |
| 10 | 参照录入弹层复用 Vamis Picker / CRUD，未搬 Amis React `buildAutoFillSchema`；embed Picker 跳过外层重复 source 请求 | Amis `Item.tsx:1030-1100` 只由 pickerSchema CRUD 拉；Vamis Picker `embed` 走共享 Picker | 共享设施复用，无重复请求 |

## 6. 剩余与风险

- `themeCss` / `wrapperCustomStyle` 未在本卡（全局管道任务负责）；FormItem 余此两项。
- 深色 helper 色 / 移动字号 / FormItem label 高度 / Table 1px 列宽 / debug Json 8px / Amis dark labelWidth quirk 均为既有全局或 Amis 侧差异，已按上表列明；若后续全局 token / Table 任务统一，可重新归零。
- Popover 的 `position` / `placement` / `offset` / 容器 selector 已接入并复用 `VamisOverlay`；`drawer` 的 `position`（Amis Item.tsx 类型注释提到但 `buildAutoFillSchema` 未传给 Drawer）按 Amis 实现固定 right，不额外扩展。
- `autoFill.showSuggestion` 默认 trigger 在 Amis 源码中若不写则 focus/change 都不触发（`trigger === type`）；Vamis `autoFillConfig` 按 Amis 类型注释默认 `change`，更符合文档描述，若需严格 1:1 可后续在差异确认。

## 7. 证据文件（`.gstack/`，不入库）

- `.gstack/formitem-verify-2026-12-22/metrics/desktop-light.json`、`desktop-dark.json`、`mobile-light.json`、`mobile-dark.json`（同页注入 metrics）
- `.gstack/formitem-verify-2026-12-22/metrics/suggestion-modes.json`（dialog / drawer × 4 配置 × 2 站）
- `.gstack/formitem-verify-2026-12-22/metrics/site-native.json`（两站原生文档示例 desktop-light）
- `.gstack/formitem-verify-2026-12-22/shots/`（两站 × 4 配置 × suggestion-popover / static-class / combo-validation / table-validation / dialog / drawer 截图与 native 截图）
- `.gstack/formitem-verify-2026-12-22/site-verify.mjs`、`suggestion-modes.mjs`、`site-native-verify.mjs`（复跑脚本）
