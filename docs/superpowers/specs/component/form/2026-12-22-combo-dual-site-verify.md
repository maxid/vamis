# Combo：逐章节双站核与 80%

> 日期：2026-12-22 · 任务：`10｜Combo：逐章节双站核并确认 80%`（`t-mxuknk7j-o2u0md`）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/components/form/combo`）
> Vamis：`http://127.0.0.1:5173/components/form/combo`

## 1. 契约核对（Amis 文档 + 源码）

对照 `../amis/docs/zh-CN/components/form/combo.md`、`../amis/packages/amis/src/renderers/Form/Combo.tsx`、`../amis/packages/amis-ui/scss/components/form/_combo.scss`、`_tabs.scss`、`_form.scss`、`_button.scss`、`../amis/packages/amis-core/src/actions/Action.ts` 与 `Scoped.tsx`。

| 章节 / 契约 | Amis 6.13.0 行为（源码） | Vamis 落点 |
|---|---|---|
| 基本使用 | `multiple:false`；`handleSingleFormInit` 在 `syncDefaultValue!==false && !nullable` 时回写内嵌表单默认值（空值 `{}`）；行内表单 `mode: row`；`.Form-label` 的 `margin-bottom: var(--Form-mode-default-labelGap)` 8px 在 row 模式仍生效 → Combo 高 34.5 | 单值 `onMounted` 回写 `withRowDefaults`；`Combo.vue` 行模式 label 保留 8px 底缝；Combo 高 34.5 |
| 多行展示模式 | `.Combo--ver:not(.Combo--noBorder)` item 1px dashed + 10px padding + `position:relative`；删除钮绝对定位右上、默认透明 hover 显示；拖拽把手绝对 left -30；`.is-draggable` item margin-left 35 / toolbar padding-left 25；`subFormMode` 默认 `normal` | `.vamis-combo--ver:not(.vamis-combo--no-border)` 同规则；删除钮高 21、svg 偏移 2.75；拖拽 16×22；`comboItemMode` |
| 多选模式 | `multiple` 空数组显示 `placeholder.empty`（`<空>`）；新增 / 删除 | 已接；单值不渲染新增 |
| 限制个数 | `minLength` / `maxLength` 数字或表达式；达到 max 隐藏新增、达到 min 隐藏删除；提交校验 `Combo.minLength` / `Combo.maxLength` | `resolveLimit` + `canAdd` / `canRemove` + `validate.ts` |
| 值格式 / 打平值 | `flat` 仅 `multiple + items.length===1`；`joinValues` 默认 true、`delimiter` 拼接 | `flat` / `joinValues` / `delimiter` |
| 增加层级 | 行对象嵌套 name / `scaffold` | `NestedFormScope` 行域 + `comboRowScaffold` |
| 唯一验证 | `items[x].unique`：行内错误「当前值不唯一」；Combo.validate 返回 `validateFailed`（「表单验证失败」）；Select / NestedSelect 在 resolved options 上禁用其它行已选值 | `syncUniqueErrors` + `validateMembers` 返回 `validateFailed`；unique options resolved |
| 拖拽排序 | SortableJS handle `.Combo-itemDrager`；toolbar padding-left 24；`dragEnd` payload（index / oldIndex / item / value / oldValue / name） | `useSortableDrag` + `comboDragIndexes` 映射完整数组 + 稳定 row key；CSS 24px；payload 同 |
| 显示分页 | `perPage` 只 slice 展示；共享 Pagination；新增跳末页、删除回夹 | `rowEntries` + `Pagination` |
| 条件分支 | `conditions[].test / items / scaffold`；新增按钮 `dropdown-button`（info / sm / plus-fine / closeOnClick / btnClassName）；`typeSwitchable` 行内切换 | `conditionAddSchema` + `addCondition`；`typeSwitchable` |
| Tabs 模式 | `.ComboTabs` 左右下 1px；card links 48 / tab 41 / padding 10 / margin-right 10 / radius 4；tab 内容 = 文本 + 8px + 删除 14 + 3px；新增项在 links 列表内；`mountOnEnter={!hasUnique}` / `unmountOnExit={false}` | 共享 Tabs + unlayered CSS；`keepComboTab`；新增独立 `.vamis-combo-tabs-add`（41 高）；tab 宽 52.8 |
| 获取父级数据 / 同步更新 | `canAccessSuperData` 快照；`strictMode`；`syncFields` 只在 `strictMode:false` 时同步 | `NestedFormScope` inheritedData + syncFields watch |
| 设置序号 | 每行注入 `index` / `__index`，Tpl / FormItem / 事件可读，不写回表单值 | `rowDataAt` / `syncRowData` |
| 自定义删除按钮 | `deleteBtn` string / Button；`disabledOn` 行上下文；`onClick(e,index,props)`；桌面 tooltip；`deleteApi` / `deleteConfirmText` | `customDeleteSchema` + `isDisabled`；`runDeleteBtnOnClick` |
| 自定义新增按钮 | `addBtn` Button；`block` 与 toolbar / Action 外壳同宽 | `customAddSchema` |
| 事件 add / delete / tabsChange | `add` 在 push 前派发，`value` 为新增前值，可 `preventDefault`；条件分支 `addItemWith` 不派发；`delete` 可 prevent；`tabsChange` key / item / name，prevent 时不切 activeKey | `insertRow({emitAdd})`、`remove`、`selectTab` |
| 动作 addItem / clear / reset / setValue | `addItem` 不派发 add；`clear` 写 `''`；`reset` pristine → `resetValue`；`setValue` 支持整体替换 / index / condition / `dataMergeMode`；`condition` 按 `CmptIgnoreMap` 保留原始表达式 | `comboApi.doAction` / `setComboValue` / `applySetValue` |
| 属性表余项 | `addattop`、`nullable`、`subFormMode` / `subFormHorizontal`、`formClassName` / `itemClassName` / `itemsWrapperClassName` / `addButtonClassName`、`draggableTip` | 见 §1.1 |

### 1.1 本次修复的真实差异

1. **行模式 label 底缝**：Vamis 旧 `.vamis-form-item--row .vamis-form-item__label { margin-bottom: 0 }` 让 Combo 行高 32；Amis `.Form-label` 默认 8px 在 row 模式仍生效 → 改为 `var(--form-mode-default-label-gap)`，Combo 高 34.5，多行 / 分页 / 动作五例行高全部对齐。
2. **Combo-itemInner 右边距**：Amis `.Combo-itemInner { margin-right: 12px }` 无条件生效；Vamis 旧用 `:has(.vamis-combo-del)` 门控，导致单值模式 itemInner 736 vs Amis 726、formItem 363 vs 358。改为始终 12px，移除 `:has` 规则。
3. **item 背景 / 对齐 / 垂直盒**：补 `.vamis-combo-item { background: var(--combo-bg-color) }`（Amis `--combo-bg-color: var(--colors-neutral-fill-11)`，Vamis token 走 `--card`）；横向 item 去掉多余 `align-items:flex-start`（Amis `normal`）；竖向（有边框）item 改 `display:block`（Amis 同）。
4. **条件分支新增按钮**：旧 Vamis 渲染 `Select + Button`，Amis 是 `dropdown-button`（`label` / `level:info` / `size:sm` / `plus-fine` / `closeOnClick` / `btnClassName`，`buttons` 为各 condition label）。改为 `conditionAddSchema()` + `addCondition()`，Tabs 模式同路径；默认按钮 / `addItem` 不再走旧 Select。
5. **属性表缺口**：补 `addattop`（新增置顶，页码回 1 / Tabs 激活 0）、`nullable`（单值显示「清空」`clear` 文案，写 `null` 并清错；空值跳过子项校验；`syncDefaultValue:false` 跳过单值默认回写）、`subFormMode` / `subFormHorizontal`（`comboItemMode`：multiLine / tabsMode 走 `subFormMode`；NestedFormScope 提供 FormLayout 覆盖祖先 Panel 排版）、`formClassName` / `itemClassName` / `itemsWrapperClassName` / `addButtonClassName`（`resolveClassName` 挂点）、`draggableTip`（toolbar `.vamis-combo-dragable-tip`，拖拽把手 tooltip 固定 `Combo.dragDropSort`）。
6. **add 事件**：旧 Vamis 在新增后派发且 value 为新增后的值、忽略 `preventDefault`，`addItem` 也派发 add；改为与 Amis 一致：默认新增在插入前派发新增前值、可 prevent；`addItem` 动作与条件分支 `addItemWith` 不派发。`tabsChange` 先派发、prevent 时不切 activeKey。
7. **动态 componentId / id**：Amis `Action.ts` 先 `dataMapping(componentId)`，`Scoped.getComponentById` 用 `filter(cmpt.props.id, cmpt.props.data)` 匹配；Vamis 旧直接拿原始 `select_2_${index}` 查不到。`runAction` 解析 `componentId` / `componentName` 表达式；`visibility` / `usability` 的 `args.value` 先按数据映射（`condition` 按 Amis `CmptIgnoreMap` 保留）；`optionsControl` 的组件名用 `filterTpl(id, data)`；`status-store` 读取时解析 `id` / `name` 模板，SchemaRenderer / FormItem / Form / Radio / Checkbox / Switch / DateRange / InputDate / ListSelect 传入当前数据。
8. **unique 校验文案**：Amis 行内错误保留「当前值不唯一」，Combo.validate 返回 `validateFailed` → FormItem 显示「表单验证失败」。Vamis 旧把 FormItem 错误也写成「当前值不唯一」；改为 `validateUnique()` 返回 boolean，`validateMembers()` 统一把 FormItem 错误设为 `validateFailed`（行错误仍由 memberErrors 画在行内）。
9. **单值初始化**：补 `onMounted` 单值默认回写（`{}` 或 items 默认值），对齐 `handleSingleFormInit`；debug 表单数据从「0 items」对齐为含 `user: {}`。
10. **竖向删除 / 拖拽盒模型**：补 `.Combo--ver` 删除钮绝对定位（右上、opacity 0 hover 1、高 21、svg 14 偏移 2.75）、拖拽把手绝对 left -30（16×22）、`.is-draggable` item margin-left 35 / toolbar padding-left 25（并放到 multiple margin 规则之后避免被覆盖）；横向 `.is-draggable` toolbar padding-left 24、拖拽把手 22×32（padding 4px 6px 0 0、svg 16）；单值 `.vamis-combo--hor:not(--multiple) > .vamis-combo-items` 去底距（否则 nullable 链接多 8px）。
11. **InputTable 表格下距**：Amis `.Form-control > .Table { margin-bottom: var(--gap-sm) }`；Vamis 旧 `.vamis-table-wrap` 默认 16px，导致 Combo 第 30 例嵌套 InputTable 每行 +8、Combo 高 334 vs 318。补 `.vamis-input-table-wrap > .vamis-table-wrap { margin-bottom: var(--gap-sm) }`，318 对齐。
12. **Tabs 标签宽度**：Vamis TabsTrigger 原语 `gap-1.5`（6px）+ Tailwind `[&_svg:not([class*='size-'])]:size-4` 使 tab 宽 55.8（Amis 52.8）、删除 svg 16（Amis 14）。unlayered `.vamis-combo-tabs .vamis-combo-tab` 补 `gap: 0`，`.vamis-combo-tab-del` 补 `margin-right: 3px`，svg 固定 `var(--icon-size)`；tab 52.8、删除 x 偏移 25.8 全等。
13. **locale**：补 `clear`（清空 / Clear）与 `Combo.dragDropSort`（拖拽排序 / Drag to sort）。

14. **375px row 模式 FormItem**：Amis `@media (max-width:767px) .Form-item { display:flex; padding:8px 0 }` 的 `.Form-rowInner` 改 `display:block` → row 模式 label 在上、控件在下（label line-height 32 + control 32 + padding 16 = 80）。Vamis 旧 `.vamis-form-item--row` 仍 flex 行内并排（高 48）→ 移动 Combo 基本例 160 vs 96。补 `.vamis-form-item--row { display:block }`（unlayered 移动块），Vamis 80 / row 160 与 Amis 对齐；同时把移动 `.vamis-combo .vamis-combo-item { align-items:center }` 应用到全部 Combo（Amis `.Combo.is-mobile .Combo-item`），覆盖 multiLine / 条件 / 拖拽示例。

## 2. 实现改动文件

| 文件 | 改动 |
|---|---|
| `packages/vamis/src/renderers/form/Combo.vue` | 属性补齐 / 条件 dropdown / add 事件前值 / tabsChange prevent / nullable / 单值初始化 / unique validateFailed / 类名 / 动态 componentId 挂点 |
| `packages/vamis-core/src/utils/form-group.ts` | `comboItemMode`：tabsMode 与 multiLine 都走 `subFormMode` |
| `packages/vamis/src/NestedFormScope.vue` | `horizontal` prop + `provideFormLayout`（有 mode / horizontal 才提供） |
| `packages/vamis-core/src/actions/run.ts` | `resolveActionTargets` / `resolveActionArgs`（visibility / usability args 映射，condition 保留） |
| `packages/vamis-core/src/status-store.ts` | `resolvedKey` 解析 id / name 模板；读取函数接受 data |
| `packages/vamis-core/src/SchemaRenderer.vue` / `packages/vamis/src/renderers/FormItem.vue` / `Form.vue` / `renderers/form/{Checkbox,Radio,Switch,DateRange,InputDate,ListSelect}.vue` | 传当前数据给 status 查询 |
| `packages/vamis/src/optionsControl.ts` | 组件名 `filterTpl(id, data)` |
| `packages/vamis/src/renderers/rest/DropdownButton.vue` | 触发按钮支持 `btnClassName` |
| `packages/vamis-core/src/locale.ts` | `clear` / `Combo.dragDropSort` |
| `packages/vamis-ui/src/styles.css` | 行 label 8px、Combo item / itemInner / 竖向删除拖拽 / 横向拖拽 toolbar / nullable / Tabs 宽度 / InputTable 下距 |
| `packages/vamis-core/__tests__/{actions,form-item,combo}.test.ts` | +1 动态 componentId；+2 comboItemMode；切片锚点修正 |
| `packages/vamis-sdk/__tests__/combo-ui.test.ts` | +9 条：addattop / add 事件前值 + prevent / 类名 / nullable / subFormMode / 单值初始化 / tabsChange prevent / 动态 componentId visibility / unique 文案 |
| `website/src/components/form/combo.md` | 80% banner；末尾新增 2 个 Vamis 属性活示例；差异节 |
| `website/src/components/form/index.md` | Form 不进 100% 说明更新 |
| `docs/design/component/form/combo.md` / `form.md` | 状态 80% / 契约 / 修复 / 差异 / 后续 |
| `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` | Combo 80%；汇总 ≥80 74；Form 说明 |
| `CONTEXT.md` | 最近交付 / 后续计划 / 汇总 |
| `docs/superpowers/specs/2026-10-20-amis-sync-status.md` | ≥80 74 |
| 本文件 | 双站核验规格与差异表 |

## 3. 回归与命令

- `pnpm typecheck` = **0**。
- `pnpm test`：**formula 185 + core 1172 + editor 8 + sdk 666 = **2031** 全绿（含同工作区其它任务未提交用例；本任务新增 core 1 + SDK 9，HEAD 基线 1968 + 10 = 1978）**（日志 `.gstack/combo-verify-2026-12-22/pnpm-test.log`）。
- `pnpm sdk:build` 成功；`compare-cases.js` 收割 2280（Combo 32 例：30 个 Amis 文档去重后 + 2 个 Vamis 活示例）。
- `pnpm compare --page combo`：**23/32，fail 9，P0 0**；`--mobile`：**23/32，fail 9，P0 0**（日志 `.gstack/.../compare-combo*.log`）。
- 真实双站：`site-verify.mjs` 33 例 × 4 配置 × 2 站 = **264 次采集 / 264 张截图**；`site-compare.mjs` → `site-compare-report.json`（见 §4）。

## 4. 真实双站浏览器核对（强制证据）

**工具**：Playwright Chromium headless。
- 站点：Amis 文档站 `http://127.0.0.1:8888/zh-CN/components/form/combo`（`../amis` 6.13.0）vs Vamis 文档站 `http://127.0.0.1:5173/components/form/combo`。
- 桌面：viewport 1350×1000；移动：Amis `localStorage amis-viewMode=mobile` 的 `iframe.mobile-frame`、Vamis `vamis-doc-viewport=mobile` 的共享 `iframe.doc-play__mobile-frame`（375×812）。
- 主题：Amis `amis-theme=dark` / `cxd`；Vamis `vamis-theme=dark` / `light`。桌面 / 移动 × 浅 / 深 = 4 组。
- 示例：Amis 文档 31 个原生示例（0–30）+ 2 个 Vamis 文档末尾新增活示例（`props-nullable-addattop`、`props-subform-draggable`，通过 Amis 文档「编辑代码」注入同一 `{type:'page', body:schema}`）；Vamis 33 个原生示例。两站同 schema / 同数据 / 同状态。
- 采集：每个示例的 scope 文本（去掉 Form debug 区）、`cleanText`、combo 根 / items / item / itemInner / toolbar / placeholder / add / del / tabsList / tab / pane / drag / itemTag / dragTip / setNull / dropdown / formItem / label / button 的 bounding box 与 62 项计算样式；截图存 `shots/`，逐配置 metrics 存 `metrics/`。
- 交互补核（Amis 8888 / Vamis 5173，真实 mock API）：多选新增 / 删除 / `<空>`、min / max 门控与变量表达式、唯一验证（行内「当前值不唯一」+ Combo FormItem「表单验证失败」）、分页翻页、父级数据 / syncFields、行序号 Tpl、字符串 / Button 删除按钮与 `disabledOn`、自定义新增按钮、add / delete / tabsChange toast（add 事件值新增前为空数组 `[]`）、clear / reset / setValue 五个动作例、行内 select 联动（componentName setValue、动态 componentId visibility）、嵌套 InputTable 修改弹框；另对 Vamis 新增的两个活示例在 Amis 注入同 schema 后点击「清空」「新增」「拖拽把手」核对。

**结果（`.gstack/combo-verify-2026-12-22/site-compare-report.json`）**：
- 采集失败：**0（264 次采集 / 264 张截图，`failures: []`）**。
- 成对比较 **4 配置 × 33 例 = 132 对**；差异全部归入已记录桶，**UNEXPLAINED = 0**（`site-compare.out`）。
- 差异桶汇总：**desktop/light 3483（docs-host-border 243 / zero-width-border 2140 / zero-width-outline 7 / flex-min-size 53 / form-item-primitive 508 / button-skin 307 / icon-button-internal 24 / structural-dom 15 / tabs-primitive 34 / input-table-primitive 152）；desktop/dark 4728（另 dark-global-token 536 / dark-form-label-column 464 / zero-width-outline 307，余同上）；mobile/light 4608（mobile-host-layout 639 / mobile-font-token 611 / text-whitespace-shared 1，余同桌面浅色）；mobile/dark 5130（mobile-host-layout 639 / mobile-font-token 611 / dark-global-token 321 / text-whitespace-shared 1 / zero-width-outline 92，余同桌面深色）；四配置 unexplained 均 **0****。
- 实测一致要点：
  - 行高：doc0 基本 34.5 = 34.5；doc1 多行 34.5 / 168；doc10 条件 206 = 206；doc26 3 行 151.5 = 151.5；doc27 5 行 228.5 = 228.5；doc28/29 2 行 111 = 111；doc30 嵌套 InputTable 318 = 318；`props-nullable-addattop` 59.5 = 59.5；`props-subform-draggable` 268 = 268（Amis 注入后）。
  - 宽度：doc0 单值 itemInner 726 = 726、formItem 358 = 358；doc8 拖拽把手 22×32 = 22×32、toolbar 左内距 24 = 24；doc10 竖向删除 14×21、位置相对 item top 4 / right 4、svg 14；doc11 tab 52.8×41、删除 svg 14×14、tab 内删除偏移 25.8；doc18 itemInner 宽度差 4 = Button 原语 `delete` 宽 62.38 vs 64.38 的派生（见 §5）。
  - 文本：`cleanText` 除 doc30 的品牌值 `amis`→`vamis` 外全等；新增活示例的「清空」「拖动调整顺序」两站都出现。
  - 深色 / 375px：两边都成功切到对应主题 / 窄屏 iframe（Amis dark 前缀 `dark-*` 的 Combo 选择器已纳入采集）；差异只落在 §5 的全局 token / 移动字号 / Button / FormItem 原语桶。`themeCss` / `wrapperCustomStyle` 在 Amis 是 FormItem 源码能力（文档未列），Vamis 未接，见 §5 #18。
  - 交互：上述所有交互两站结果一致（唯一验证的 Combo FormItem 文案由「当前值不唯一」修为「表单验证失败」；add 事件 toast 由 Vamis 旧 `[{}]` 修为与 Amis 相同的 `[]`；doc29 行内 `visibility` 在 Vamis 由旧「第二列仍显示 C」修为隐藏，与 Amis 一致；doc22 点 tab 文本两站都 toast `1` 且第 2 个 tab active；doc18 自定义 deleteBtn `disabledOn` 两站第 2 行禁用；doc25 复制数值两站弹框打开、点「复制」后都回填首行 engine（mock 随机行不同）；doc10 条件 dropdown 两站菜单都是「文本 / 数字」，选「数字」都新增条件行；`props-nullable-addattop` 两站「清空」都清空且链接消失、`addattop` 新增都插到最前 `["", "已有"]`）。
  - 唯一未一致的可见初值：`props-nullable-addattop` 的 nullable 单值输入 Amis 初始为空、Vamis 显示 `Vamis`，见 §5 #17（Amis `handleSingleFormInit` 跳过 nullable 的源码行为，非 Combo 字段缺口；清空 / 校验 / 新增交互一致）。

**证据路径（`.gstack/` 已 gitignore，不入库）**：`.gstack/combo-verify-2026-12-22/`
- `site-verify.mjs`、`site-compare.mjs`、`site-raw.json`、`site-compare-report.json`、`site-compare.out`、`site-verify.out`
- `metrics/` 8 份逐配置 JSON、`shots/` 264 张双站截图（`desktop-light-amis-doc0.png` … `mobile-dark-vamis-props-subform-draggable.png`）
- `interact-*.json` / `interact-chapters.out` / `interact-linkage.json` / `interact-events.json`
- `pnpm-test.log`、`compare-combo*.log`、`sdk-build*.log`

## 5. 与 Amis 的差异表（实测，均有源码依据）

| # | 项 | Amis 6.13.0 计算值 / 行为 | Vamis | 源码依据 / 归属 | 处理 |
|---|---|---|---|---|---|
| 1 | 文档预览宿主边框 | 预览区 788 宽、无边框；Combo 根宽 738 / x 25 | 预览区 788 含 1px 边框 → Combo 根宽 736 / x 26（差 2 / 1） | 两站文档预览壳（`Playgroud-preview` vs `.doc-play__preview` border），非组件 | 不改；按宿主宽度归一化 |
| 2 | 文档移动宿主宽度 | 移动 iframe 内容根宽 365（Page padding 12） | 375（Page padding 16） | 两站官方移动预览壳 padding（Amis `mobile.html` vs Vamis `preview-frame.html`） | 不改；记录 |
| 3 | Form debug JSON 树 | `debug: true` 用 `react-json-view`（`.cxd-Form--debug`），树高与 Vamis 不同 → 同页 Combo 根 y 偏移（doc0 182 vs 175） | 用 Vamis Json 树（`.vamis-form-debug` / `[data-slot=json]`）；文本树格式不同 | Form debug 渲染器（Amis `JsonField` / react-json-view vs Vamis `Json`），非 Combo | 不改；对比用 combo 相对坐标 + `cleanText` 去掉 debug 区 |
| 4 | 深色全局 token | Amis dark：底 `rgb(7,13,20)`、边线 `rgb(92,96,102)`、文字 `rgb(255,255,255)` 等 | Vamis dark：底 `rgb(24,34,48)`、边线 `rgb(70,83,106)`、文字 `rgb(247,248,250)` 等 | Amis `themes/_dark-variables.scss`；Vamis `themes.css` dark 档（同 Panel / Cards 验证 #1–#3） | 不改；全局深色任务 |
| 5 | 375px 全局字号 | `16px / 24px`（Amis `@media(max-width:767px) :root --fontSizeBase: lg`） | `14px / 21px`（`.vamis-root` 固定 14） | Amis cxd 响应式 token vs Vamis 既有 `--fontSizeBase`；移动高度 / y 偏移均由此派生 | 不改；记录 |
| 6 | Button / DropdownButton 原语 | `.cxd-Button--size-sm` padding 4×10、font 12、gap normal、`display:flex`、icon 14、caret margin-left 8；`delete` 宽 62.38、`增加` 64、条件 dropdown 82 | shadcn Button `display:inline-flex`、gap 4、icon 16、padding 4×12（或 sm 8）、`delete` 64.38、`增加` 66、dropdown 88；cursor / white-space / text-align 默认不同 | Amis `_button.scss` / `DropDownButton.tsx` vs Vamis `ui/button` / `DropdownButton.vue`（既有原语差异，非 Combo） | 不改；Combo 按钮槽位、x / 高度 / 文案一致；doc18 itemInner 4px 是 `delete` 按钮宽 +2 与宿主 +2 的派生 |
| 7 | FormItem 原语 | `.Form-item` `display:block`；`.Form-label` `display:block; position:relative; white-space:normal`；`margin-bottom:8px`（normal / row 同样） | `display:grid/flex`；label `display:flex; gap:4px; white-space:nowrap`；normal 模式用 grid gap 8 代替 margin-bottom；`min-width:0` | Amis `_form.scss` vs Vamis `FormItem.vue` / `styles.css`（既有 FormItem 实现差异；Panel 验证已记） | 不改；label / 值 / 控件盒与列宽（margin 修复后）对齐 |
| 8 | Tabs 原语 / 新增项结构 | `.cxd-Tabs-links`（UL）背景透明，卡片灰底在 `.cxd-Tabs-linksContainer`；新增项是 `LI.cxd-Tabs-link.cxd-ComboTabs-addLink`；tab 内 `<a>` + 删除 div | Vamis `.vamis-combo-tabs-list`（DIV）自身带 `bg-muted` 灰底；新增项是 `.vamis-combo-tabs-add` DIV + Button；tab 是 Button + span；`Tabs` root 仍保留 `flex-col` 的 flexDirection（display 已被 unlayered 改 block） | Amis `_tabs.scss` vs Vamis `ui/tabs` + `Combo.vue` unlayered `.vamis-combo-tabs` | 不改；tab / 新增项 / 灰底 / 边框的可见盒与颜色一致（tab 52.8×41、新增 68×41 vs 69×41）；结构差异记录 |
| 9 | 单值模式 `.Combo-items` 包装层 | 单值 `renderSingle` 没有 `.Combo-items` 容器；多值才有 | Vamis 始终有 `.vamis-combo-items`；单值已去 margin-bottom | Vamis `Combo.vue` 模板结构 | 不改；无可见高度差（34.5 = 34.5）；记录 |
| 10 | Amis Select 内部搜索 input | 每个 `.cxd-Select` 内有一个 `h=0` 的 `<input>`（探针计入） | Vamis 自定义 `.vamis-select` 无该 input；可见值与显示文本一致 | Amis `Select.tsx` vs Vamis `optionsControl.ts` | 不改；对照探针 input 计数噪声 |
| 11 | 自定义删除 / 新增按钮包装层 | `deleteBtn` / `addBtn` 的 `Combo-delController` / block 类直接落在 Button | Vamis 多一层 `.vamis-node`（`.vamis-combo-del-controller` / `.vamis-combo-add-controller`）承载 margin / block；内部 Button margin 0 | Vamis `SchemaRenderer.vue` 统一 `.vamis-node` 包装层 | 不改；按钮 x / 宽 / 高一致（doc17 54×32、doc19 624=624-2 宿主） |
| 12 | 图标按钮内部盒 | 删除 `<a>`（`position:relative`、`text-align:start`、`justify-content:normal`）、拖拽 `<div>`（color 继承文本色，内部 `<a>` 才是 `--icon-color`） | `<button>` flex（`justify-content:center`、`text-align:center`、color `--icon-color`） | Amis `_combo.scss`（`<a>` / `.Combo-itemDrager`）vs Vamis `<button>` 可访问实现 | 不改；14×30 / 14×21、22×32 / 16×22 盒与图标位置一致 |
| 13 | 嵌套 InputTable chrome（doc30） | 修改钮 24 宽、`display:flex` 等 Amis InputTable 操作列样式 | 修改钮 44 宽、Button 原语样式 | Amis `Form/InputTable.tsx` / `_input-table.scss` vs Vamis `InputTable.vue`（既有 InputTable 范围） | 不改；Combo 根 / 行高 318 = 318；记录为 InputTable 余项 |
| 14 | `formClassName` 挂点 | `.Combo-form`（内嵌 Form 根） | Vamis 无内嵌 Form 元素 → 挂 `.vamis-combo-item-inner` | Amis `Combo.tsx renderItems` vs Vamis 行模板（NestedFormScope + FormRow） | 已接；文档差异节说明 |
| 15 | 对照探针噪声（9 条） | `components-form-combo-0` 嵌套 input `rendered:false`（Amis 输入不挂 `name`，探针 `[name=text]` 只能命中 Vamis）；case 22–29 `combo.rendered` / `.value`（Amis Combo 不把 id / name 落 DOM，Vamis `.vamis-node` 带 id；Vamis 的 scoped `getData()` 可读，Amis 探针读不到）；case 24 复制数值弹框内 CRUD 请求 `/api/mock2/sample` 在静态对照服 404 → Amis 弹 error toast，Vamis 弹框不报 toast | 见左 | `packages/vamis-sdk/embed-case.html`（`findNodeEl` / `readNodeValue` / `probeTree`）与 `compare/run.mjs`；真实文档站 mock API 可用，交互补核 doc25 复制数值一致 | 不改探针；失败已逐条分类，真实双站交互与截图证明行为对齐 |
| 16 | `form` debug 表单数据文本 | `react-json-view` 文本 `{1 item "user":{}0 items }` | Json 树 `{ 1 item "user" : { ... } 0 items }` | 同 #3（Form debug 渲染器） | 不改；`cleanText` 去掉 debug 后一致 |
| 17 | `nullable` 单值初始显示 | Amis 6.13.0 `handleSingleFormInit`（`Combo.tsx` L980-989）在 `nullable` 时跳过 `setPrinstineValue`；嵌套 Form 只拿 `formatValue(props.value)`，schema / form 初始 `value` 不会回写 → 初始输入为空（`value` 仍真值，所以显示「清空」链接）；`value` 为 `null` 时 `handleSingleFormChange` 忽略清空后的变更。 | Vamis 表单初始化收集 schema / form `value` → 初始输入显示 `Vamis`，清空后写 `null`；空值跳过子项校验。 | Amis `Combo.tsx handleSingleFormInit` / `renderSingle`；Vamis `Combo.vue` `rows` / `onMounted` / `setNull` | 记录为 Amis 源码行为差异；两站「清空 → 空值 / 跳过校验 → 新增置顶」交互一致；示例 `props-nullable-addattop` 的初值显示差即此条，非 Combo 字段缺口 |
| 18 | `themeCss` / `wrapperCustomStyle`（FormItem 基础皮肤） | Amis FormItem `Item.tsx` 经 `CustomStyle` HOC 接收 `themeCss` / `wrapperCustomStyle`（Combo 作为 FormItem 继承；Combo 文档属性表与 formitem 文档均未列）；主题 token 经 `.dark` 前缀切换 | Vamis FormItem / Combo 未接 `themeCss` / `wrapperCustomStyle` 皮肤管道（全局 custom-style 任务覆盖 Panel / Cards / Tabs / Grid / Flex / Container / Each / Divider / SwitchContainer）；Combo 的 token / 边框 / 背景在浅 / 深切换路径下均走 CSS 变量 | Amis `Item.tsx` L639 / L1248-1332 / L1434；Vamis `FormItem.vue` / `Combo.vue` 未引入 `CustomStyle`；文档未列 | 记录为 FormItem 级余项（非 Combo 文档主路径字段缺口）；本卡不实现，留给 FormItem / 全局皮肤任务 |
| 19 | Amis 深色主题 Form 标签列宽 | Amis `themes/cxd.ts` 给 Form horizontal 默认 `leftFixed: true`（`Form-itemColumn--normal` 98px）；`themes/dark.ts` 未设 → 用 Form 默认 `{left:2,right:10}`（`Form-itemColumn--2` 2/12=123px）。dark 下横向 Form 的 Combo 宽 599 / x +24（vs 浅色 624） | Vamis 浅 / 深统一 98px（28% 移动），Combo 622 | Amis `packages/amis-ui/src/themes/cxd.ts` L19 / `themes/dark.ts`；Form 默认见 `amis-core/src/renderers/Form.tsx` L456-460 | 记录为 Amis 主题默认差异（非 Combo）；dark 宽度桶 `dark-form-label-column` |
| 20 | 分页跳转文本间距（共享 Pagination） | Amis 移动分页 `新增/3` | Vamis `新增/ 3`（斜杠后多一个空格） | 共享 `Pagination` 组件（非 Combo；mobile 文本 `cleanText` 去空白后一致） | 记录；`text-whitespace-shared` 桶，不改 Combo |

## 6. 剩余缺口 / 后续

- Combo **无未接文档主路径字段**：31 个 Amis 文档示例 + 2 个 Vamis 活示例的 schema / 默认值 / 表达式 / 事件动作 / 初始与交互后状态均已双站核对；剩余差异均为 §5 的全局主题 / 移动字号 / Button / FormItem / Tabs / InputTable / 文档宿主 / Form debug 渲染器项。
- 若推进 Combo 100%：需先做全局深色 token、移动字号、Button 原语、FormItem/Tabs 原语与 Form debug JSON 树的统一任务（另开全局任务，不在本卡范围）。
- 对照 `pnpm compare --page combo` 的 9 条失败均为 Amis 侧探针噪声（§5 #15）；未改探针。

## 7. 复跑方式

```bash
# 需先起 Amis 文档站 8888（../amis npm start / vite）与 Vamis 5173（pnpm dev -- --host 127.0.0.1）
pnpm sdk:build
pnpm typecheck
pnpm test
pnpm compare --page combo
pnpm compare --page combo --mobile
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" \
  node .gstack/combo-verify-2026-12-22/site-verify.mjs
node .gstack/combo-verify-2026-12-22/site-compare.mjs
```
