# 输入控件中段收口（任务 28）双站验证规格

> 日期：2026-12-23 · 看板任务：`t-mxukpfaa-5kphaq`（28｜输入控件中段收口）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`）
> Vamis：`http://127.0.0.1:5173`；Amis：`http://127.0.0.1:8888`

## 1. 范围与 Amis 6.13.0 源码依据

覆盖组件：`input-array`、`button-group-select`、`chained-select`、`checkboxes`、`fieldset`、`input-kv` / `input-kvs`、`input-color`、`list-select`、`input-text`、`input-file`、`uuid`、`control`。`themeCss` / `wrapperCustomStyle` 归全局皮肤任务，本任务不重复实现。

| 契约 | Amis 6.13.0 源码 | Vamis 落点 |
|---|---|---|
| InputArray = 扁平 Combo 别名，`items` 仅首项 | `packages/amis/src/renderers/Form/InputArray.tsx`（`items.length>1 ? items.slice(0,1)`、`flat` / `multiple` / `multiLine={false}`） | `form-extra.ts` `inputArrayComboSchema`；`InputArray.vue` 复用 `Combo.vue`（draggable / draggableTip / min/max / scaffold / inline 全套继承） |
| ButtonGroupSelect `buttons` / 类名级别 / option icon-label | `ButtonGroupSelect.tsx`（`buttons.map(render button)`、`getLevelFromClassName(btnClassName)`、`option.icon`、`filter(label)`）；`amis-core/src/utils/helper.ts:1471` | `ButtonGroupSelect.vue` + core `levelFromClassName`；`buttons` 走 SchemaRenderer（Badge / activeLevel / className 合并） |
| ChainedSelect autoComplete / 底栏 | `ChainedSelect.tsx` 仅 `source` 级联；`autoComplete` 出现在文档属性表，但源码无消费（grep 0 次；实测菜单无检索框） | `ChainedSelect.vue` 已有 autoComplete（`$term` 请求 + 菜单过滤）和 `VamisPopUp` 底栏；本次双站核并与 Amis 差异入表 |
| Checkboxes 分组 / menuTpl / 新增 | `Checkboxes.tsx` `renderGroup`、`menuTpl`（option 作 data）、`creatable` 新增按钮；`_checks.scss` 分组与 `Checkboxes-addBtn`；`columnsSplit.tsx` Grid 16px gutter | `Checkboxes.vue`（分组、menuTpl、creatable 走 optionsControl 对话框、Grid 等效负 margin/8px padding/5.5px margin-top、inline 新增链接） |
| FieldSet = Collapse 别名（fieldset/legend，标题 SchemaNode，mount/unmount/图标） | `FieldSet.tsx`（`wrapperComponent="fieldset"`、`headingComponent` legend/div、`titlePosition:bottom`）→ `Collapse.tsx` / `amis-ui Collapse.tsx`（`mountOnEnter` / `unmountOnExit`、`expandIcon`、`showArrow`、`finalHeader = collapsed ? header : collapseHeader||header`） | `FieldSet.vue`（mount/unmount + 0.2s 过渡、expandIcon/showArrow、title schema、collapseTitle 展开态、装饰 legend 样式） |
| InputKV / InputKVS 事件载荷 | `schemaExtend.ts`（pipeIn/pipeOut 缓存 raw array）+ `Combo.tsx:666/731`（add 插入前值、delete key/value/item，resolveEventData 加 `[name]`） | `Combo.vue` emitComboEvent + `form-extra.ts` `pipeOut` 缓存原始数组（空新增行事件值 `{}`，与 Amis 一致） |
| InputColor = SketchPicker + 移动 PopUp | `ColorPicker.tsx`（react-color 2.19.3 `SketchPicker`、`disableAlpha` 仅 rgb/hex、`mobileUI` 用 PopUp 草稿、`_color.scss` `.ColorPicker-popup` 500px、预设 18px/16×10） | `InputColor.vue` 复刻 Sketch DOM/内联样式；`VamisPopUp` 500px 草稿确认/取消；触发器 padding 4×10、16px 预览、输入、清除、箭头 |
| ListSelect activeItemSchema / 双击提交 | `ListSelect.tsx`（`itemSchema ? render(active ? activeItemSchema ?? itemSchema : itemSchema)`；`handleDBClick → onToggle(option,false,true) + onAction submit`） | `ListSelect.vue`（`schemaItem` 要求 `itemSchema`、`submitOnDBClick` toggle 后 `form.submit()`、`itemClassName`） |
| InputText creatable:false 单选 focus 显示 value | `InputText.tsx:888`（单选非 creatable 且 `(inputValue && isOpen) || creatable!==false` 为假时渲染 `TextControl-value`） | `form-extra` / `utils/input-text.ts` `showTextSelectedMarks`（draft 为空或未输入时显示）+ `InputText.vue` |
| InputFile 独立 validate 动作异步契约 | `InputFile.tsx:1301 validate()`（pending 上传返回 Promise，完成后 errorRetry 或 null）；`CmptAction.ts:116-149 validateFormItem` 先 `onValidate()` 再 `component.validate()` | `FormItem.vue` `validateFormItem` async + `InputFile.vue` `validateControl`；`run.ts` await 结果 |
| UUID 不可见 / length / 路径写入 | `UUID.tsx`（render null、constructor / componentDidUpdate 生成、`length` 截断、onChange 走 formItem 路径） | `Uuid.vue`（无 FormItem/Input DOM，mounted 生成，watch 清空重生成，`length`，`fieldApi.setValue(name)` 支持嵌套路径） |
| Control value 作为子节点 props | `Control.tsx` `render('inner', body, { value: resolveVariable(name,data) })`；`wrapControl.tsx` propValue 受控同步 | `SchemaRenderer.vue` 新增 `value` prop → `FieldValueOverrideKey` 受控覆盖；`formContext.ts` `useFieldValue` get/set 消费；`Control.vue` 不再注入数据域 `${value}` |
| FormItem `inline` 不是排版模式 | `Item.tsx`（`mode` 选择 layout；`inline` 仅控制 `Form-control is-inline`） | `FormItem.vue` 去掉 `schema.inline === true → layout inline`；加 `is-inline` class；`Combo.vue` 横向项 inner 不撑满、根满宽（InputArray inline 对齐） |
| Combo draggable 仅 >1 行挂 `is-draggable` | `Combo.tsx:1728`（`Array.isArray(value) && value.length > 1`） | `Combo.vue` class 条件 `rows.length > 1`（KV/KVS 单行工具栏/添加钮不再左移） |

## 2. 实现改动文件

| 文件 | 改动 |
|---|---|
| `packages/vamis/src/renderers/form/InputArray.vue` | 改为 Combo 委托（`inputArrayComboSchema`） |
| `packages/vamis-core/src/form-extra.ts` | 新增 `inputArrayComboSchema`；KV `pipeOut` 事件缓存保留 raw array |
| `packages/vamis/src/renderers/form/ButtonGroupSelect.vue` / `vamis-core/src/utils/button-group.ts` | buttons 动作组、btnClassName/btnActiveClassName level 推导、option icon/label 模板、`levelFromClassName` |
| `packages/vamis/src/renderers/form/ChainedSelect.vue` | 修复 ref 位于 v-for 内被收成数组导致 autoComplete 检索框 focus 抛错；保留检索/底栏实现 |
| `packages/vamis/src/renderers/form/FieldSet.vue` / `vamis-ui/src/styles.css` | mountOnEnter/unmountOnExit、expandIcon/showArrow、title schema、collapseTitle 顺序、legend/bottom/mobile 盒模型 |
| `packages/vamis/src/renderers/form/Checkboxes.vue` / `vamis-ui/src/styles.css` / `themes.css` | 分组 children、menuTpl、creatable、Grid gutter/margin-top、inline 新增链接、group label token |
| `packages/vamis/src/renderers/form/InputColor.vue` / `vamis-ui/src/styles.css` | SketchPicker DOM/内联样式、精确 HSV、空值默认黑、触发器盒模型、移动端 VamisPopUp 500px/草稿/预设 18px |
| `packages/vamis/src/renderers/form/ListSelect.vue` | activeItemSchema 条件、itemClassName、双击提交回归 |
| `packages/vamis/src/renderers/form/Uuid.vue` | 不可见生成、length、路径写入、清空重生成 |
| `packages/vamis/src/renderers/rest/Control.vue` / `vamis-core/src/SchemaRenderer.vue` / `context.ts` / `vamis/src/formContext.ts` | value prop 受控覆盖（不注入数据域） |
| `packages/vamis/src/renderers/form/InputFile.vue` / `FormItem.vue` / `vamis-core/src/scoped.ts` / `actions/run.ts` | validateFormItem await 组件 `validateControl`（pending 上传契约） |
| `packages/vamis/src/renderers/FormItem.vue` / `Combo.vue` / `CombinedFormScope` CSS (`styles.css`) | inline 语义对齐 Amis；Combo inline itemInner；disabled 透传到行内控件；`is-draggable` 条件 |
| SDK tests | 新增 `uuid-ui.test.ts`、`input-kv-events-ui.test.ts`；扩充 input-array / fieldset-color / list-select / button-group-select / checkboxes / control / input-file-submit 用例 |

## 3. 回归与命令

- `pnpm typecheck` = **0**（`vue-tsc --noEmit`）
- `pnpm test` 分包结果（2026-12-23）：
  - `@vamis/formula` **185/185** 通过
  - `@vamis/core` **1288/1289** 通过；1 条既有 `spec-layout.test.ts` GLOBAL_SPECS 白名单失败（HEAD 其它任务新增 `2026-12-23-amis-upstream-3-commits-eval.md` 未登记，非本任务）
  - `@vamis/editor` **23/23** 通过
  - `@vamis/sdk` **821/823** 通过；2 条既有失败：`input-table-highlight-ui.test.ts`（extraName 行内时间输入，开工基线已复现）与 `i18n.test.ts`（`input-date embed shortcuts` 文本，本任务未触碰 InputDate/i18n；模板 embed 分支未渲染 shortcuts，属既有缺陷）；本任务修改/新增的 9 个 SDK 测试文件全过
  - 合计 **2317/2320** 通过，3 条既有失败与本次改动无关
- 新增/更新用例（本任务）：SDK 新增 UUID 2、InputKV 事件 2；更新 InputArray 4、FieldSet/InputColor 7、ListSelect 7、ButtonGroupSelect 6、Checkboxes 6、Control 2、InputFile submit 6；`classname-ui.test.ts` 的 BGS 断言改为 Amis 源码语义（`btnActiveClassName` 推导 level，激活类固定 `ButtonGroup-button--active`）。
- 守卫：`@vamis/core __tests__/style-system.test.ts` **31/31** 通过（InputColor 的 Sketch 样式改由 `styles.css` 类 + CSS 变量承载、动态几何走 `:style`，无 hex/style="" 违规）。

## 4. 真实双站浏览器核对（强制证据）

**工具**：Playwright Chromium headless；`verify.mjs` 把同一组 schema 同页注入 Vamis 组件页与 Amis 对应组件页（首个示例），每个页面注入 `page.body = [tpl, ...forms]`，以第 i 个 form 为根做控件目标采集；`interactions.mjs` 做同页注入后的 10 个真实交互。证据目录 `.gstack/mid-input-verify-2026-12-23/`（gitignored，不入库）。

**配置**：`desktop-light`（1350×1000，浅）、`desktop-dark`（深）、`mobile-light`（375×812 文档移动 iframe，浅）、`mobile-dark`（深）。Amis dark 使用 `dark-*` 前缀，采集器自动解析前缀；Vamis 使用 `data-vamis-theme`。移动验证取 Amis `iframe.mobile-frame` 与 Vamis `iframe.doc-play__mobile-frame`。

**场景（13 页 × 43 例，4 配置 × 2 站）**：
- fieldset：基本 / 可折叠 / 底部折叠标题 / mountOnEnter+unmountOnExit+自定义 ★ 图标
- input-array：基本 / scaffold / draggable+draggableTip / 多 items 仅首项 / 空数组
- checkboxes：基本 / columnsCount 2 / 数组列 [1,2,3] / 分组 children+checkAll / menuTpl / button / creatable
- button-group-select：基本 / vertical / tiled / 主题 level / buttons 动作组 / option icon+模板 label+btnClassName
- list-select：基本 / 图片 / activeItemSchema -> itemSchema / submitOnDBClick 界面
- control：value 子节点 props / 包裹 qr-code
- input-color：基本（打开 Sketch）/ 自定义预设 / rgba / hexa（打开 Sketch，含移动 PopUp）
- chain-select：source 级联 / autoComplete 界面
- input-text：creatable:false 聚焦显示选中 value
- input-kv：基本 / 关闭拖拽；input-kvs：基本
- uuid：基本 / length 8 / 嵌套路径
- input-file：基本 / 拖拽

**采集**：每例保存双站 form 截图 `shots/{config}-{site}-{page}-{scenario}.png`；颜色 Sketch 弹出/底栏截图 `...-*-sketch/popupShell.png`；逐目标 bounding box（相对 form 与绝对）、计算样式 55 项、文本、input 数写入 `metrics/{config}-{site}-{page}.json`；`analyze.mjs` 输出逐目标盒差与样式差。`interactions.json` + `interactions.log` 保存 12 个交互结果与 `shots/interact-*.png`。

**交互（`interactions.mjs`，双站逐一）**：
| 交互 | Amis | Vamis | 结果 |
|---|---|---|---|
| FieldSet mountOnEnter/unmountOnExit + expandIcon ★ | 初始未挂载 / 点开挂载 / 收起卸载 | 同 | 全等 |
| Control value props + 编辑回写 | 初始 Alice → Carol，`DATA:Carol` | 同 | 全等 |
| InputText creatable:false 聚焦 | `.TextControl-value=OptionA`，input 为空 | 同（盒 51.36×21） | 全等 |
| ListSelect submitOnDBClick 双击 | 选中 b，`/api/save` 1 次 | 同 | 全等 |
| UUID 生成 / length 8 / 嵌套路径 | UUID 格式、8 位、`user.token` 嵌套，无可见 input | 同（Amis 多 form 隐藏 submit input） | 语义全等 |
| InputKV add/delete 事件 | add 前值；delete `key,item,value`；preventDefault | 同（JSON 空白格式随 json filter） | 载荷全等 |
| InputKVS add/delete 事件 | `_key`；空行 `{}` | 同 | 载荷全等 |
| ChainedSelect 移动底栏 | PopUp 320 高，文案 `取消 确认 A B` | 同 320 高、同文案 | 全等（宽度 365 vs 375 宿主差） |
| ChainedSelect autoComplete | 6.13 源码/实测不支持（无检索框/无请求） | 输入 `hit` 请求 `autoComplete?term=hit`，菜单 Hit A / Hit B；顺带修复 v-for ref 数组 `focus` 抛错，最终 errors=[] | Vamis 增强，见差异表 |
| InputFile 独立 validateFormItem 异步 | 上传失败 → 结果 `error:""`（源码 boolean 折返缺陷） | 等待后结果 `error:"上传失败"` | Vamis 给出真实错误，见差异表 |
| FieldSet 自定义图标/标题 schema | 文本 `★ 高级设置` | 同 | 全等 |

**最终结果**：104 份 metrics（4 配置 × 2 站 × 13 页）覆盖 **344** 个场景，`errors=0`、`fatal=0`；`shots/` 保存每场景根截图与 Sketch/PopUp 截图；`interactions.json` 保存 10 个双站交互结果。`verify-all.log` 与 `verify-final-patch.log` 为运行日志（后者在 InputColor 样式类化与深色选择器修正后复跑 input-color/input-text 全 4 配置，均 0 error；metrics 已覆盖为最终结果）。

## 5. 与 Amis 的差异表（实测 + 源码依据）

| # | 项 | Amis 6.13.0 实测 / 源码 | Vamis | 依据 / 归属 | 处理 |
|---|---|---|---|---|---|
| 1 | 文档预览宿主宽 | 注入裸 form 宽 764（文档预览井 788，无边框） | 762（预览井 1px 边框 + 宿主 padding 差） | 文档壳 `doc-play__preview` vs Amis `Playgroud-preview`；非组件 | 记录；组件相对尺寸按同一 form 归一；全部表格基准外 2px（InputArray/Checkboxes/BGS/ListSelect/FieldSet 等可见盒宽仅差 2） |
| 2 | 移动宿主宽/字阶 | 移动 iframe 内容 365；375px 字号 16/24 | 375；14/21 | Amis `themes/_cxd-variables` 响应式 token vs Vamis 文档全局移动字号 | 记录；组件同比例缩放；375 字阶差计入移动比较 |
| 3 | 深色全局 token | Amis dark 底 `rgb(7,13,20)` / 边 `rgb(92,96,102)` / 字白 | Vamis dark token 不同 | 全局主题 `themes.css`（同 Panel / Cards 等验证） | 记录；结构/尺寸不受影响 |
| 4 | FormItem 原语（label 列宽/display/内嵌横向宽度） | label display block、height 撑满行；horizontal 宽 114 列 | Vamis label flex/内容高、列宽不同（如 Control ctrl-value Amis form 884 vs Vamis 762，输入 634 vs 512） | FormItem 91→95% 另有任务（`Item.tsx` vs `FormItem.vue`）；Control/InputArray 横向示例 | 记录；本任务只改 `inline` 语义（不再把 boolean 当 layout） |
| 5 | Button 原语 icon/尺寸 | Button icon 14（`_button.scss`） | 16（shadcn Button `size-4`） | Button 原语既有差（Combo 验证 #6） | 记录；BGS option-icon 宽 145.67 vs 143.67（+2） |
| 6 | Form debug JSON 树 | react-json-view（`JsonField`），文本/高度不同 | Vamis `Json` 树 | Form debug 原语既有差；本任务注入场景不启用 debug | 记录 |
| 7 | 焦点 glow | 采集时 Amis 无 3px box-shadow（`--Form-input-boxShadow` 为空） | Vamis `box-shadow: var(--control-focus-glow)`（3px） | Vamis 全局 focus token（InputText/Color 等） | 记录；未改组件皮肤 |
| 8 | InputArray 多字段 items | 源码仅取首项（`slice(0,1)`） | 同（委托 Combo，仅首项） | Amis `InputArray.tsx` | 非差异；TODO 的“多字段 items”按源码口径为仅首项，已写回 TODO/文档 |
| 9 | Control `value` 传递 | `render(inner, body, {value})` 作为子节点 props；`tpl` 不消费 props.value | `SchemaRenderer value` → `FieldValueOverride` 受控（命名 form item 显示/编辑回写），不写数据域；验证 tpl 同为无值、input 初值 Alice | Amis `Control.tsx` + `wrapControl.tsx:418` | 已修复；Vamis 用字段值覆盖实现等效 props 受控语义 |
| 10 | FieldSet bottom 文本 DOM 顺序 | headingComponent 为 div 且 `headerPosition: bottom` 反转 DOM（contentWrapper 在前） | CSS `order` 把 legend 放底部，DOM 先后相反 | 视觉盒 140×53 完全一致；`innerText` 提取顺序差 | 记录；视觉优先 |
| 11 | FieldSet 内容/移动字阶 | `.cxd-Collapse-content` 12/18；移动 legend 16 字号 | 14/20；移动 legend 14（但 padding-left 4、箭头 margin-right 0 已对齐） | 全局排版/移动字阶 | 记录；盒高 124/124、bottom 56 vs 53 因行高 |
| 12 | ChainedSelect autoComplete | Amis 6.13 `ChainedSelect.tsx` 无 `autoComplete` 消费（grep 0，实测菜单无检索输入/无请求） | Vamis 有检索输入、`autoComplete?term=hit` 请求与结果 Hit A/Hit B | Amis 源码未接；文档属性表列出字段 | 保留 Vamis 增强并在差异表说明 |
| 13 | ChainedSelect 首级 `level` | 首个 `chainedOptions` 请求 `level=`（空），后续 1/2 | 首个 `level=0`，后续 1/2 | `ChainedSelect.tsx` loadMore `level: idx+1` 前的基础请求 | 记录；页面标签/级联层数相同 |
| 14 | InputKV/KVS 事件 JSON 空白 | `|json` filter 带空格（`[ { "key": ... } ]`） | Vamis json filter 紧凑输出 | Vamis `filterTpl` `json` filter（全局）；载荷对象语义相同；空新增行已对齐 `{}` | 记录；差异表说明，非组件事件差异 |
| 15 | InputFile validateFormItem 错误文案 | `CmptAction.ts:121` 把 `component.validate()` 返回的 error 字符串用 `!` 折成 boolean，最终 `valid=false` → `error` 落到 `formItem.errors.join(',')` 为空串（实测 `{error:""}`） | 等待上传队列完成后 `validateControl` 返回 error 字符串 → `{error:"上传失败"}` | Amis `CmptAction.ts` boolean 折返缺陷；契约（异步等待 / 结果结构）一致 | 保留 Vamis 可诊断错误，记差异 |
| 16 | InputColor 移动 PopUp 宽度 | 底栏 365、Sketch 363×438（375 iframe 下 Amis 内容 365） | 底栏 375、Sketch 373×438；高度 500 一致；Fields 均为 48.5，预设 67 vs 63（随宽度成比例），平面高 257.25 vs 264.75（+7.5=宽度差 ×0.75），总高一致 | 宿主宽度差（#2）+ `.ColorPicker-popup` 500px / 预设 18px 已按 `_color.scss` 实现；Sketch 字段 `line-height: normal` 对齐 Amis 19.64 高输入 | 记录；桌面 Sketch 220×289.5（hex）/303.5（rgba、hexa）与 Amis 全等，字段 200×48.5 全等 |
| 17 | InputColor 移动触发器 input | 移动下 input 占满 32 高（Amis 样式） | Vamis input 高 21（与桌面一致），trigger 32 高 | Amis 移动 color input 样式无显式 mobile 规则，来自全局输入盒；本任务只收口 Sketch/PopUp | 记录；后续全局移动表单间距任务 |
| 18 | UUID 隐藏 submit input | Amis 原生 form 带 `input[type=submit] display:none` | Vamis form 无隐藏 submit input | Form 原语（非 UUID）；UUID 两侧均 render null | 记录；UUID 无可见节点 |
| 19 | InputText 弹层挂载位置 | Amis 建议下拉在 `.TextControl` 内 / 文档文本包含菜单项 | Vamis Teleport 到 body；form 文本不含菜单 | Vamis Overlay 全局策略（既有）；值盒 51.36×21 对齐 | 记录；截图对比可见状态一致 |
| 20 | themeCss / wrapperCustomStyle | Amis 多数组件支持 | 归全局皮肤任务 | AGENTS 任务边界（themeCss-only 项交全局皮肤任务） | 不重复；进度到 80–85%（不标 100%） |

## 6. 实测汇总

| 配置 | 页数 × 站 | 场景数 | 关键可见盒结果（相对 form 归一） |
|---|---|---|---|
| desktop-light | 13 × 2 | 86 | FieldSet basic/collapsable/mount-icon：174/28 等高，legend 74×16、箭头 16×16、custom 图标 heading 94×16 全等；Checkboxes 7 例 root 高 26.5/53/79.5/183/26.5/37.5、item ×3 宽 75.36/75.88/76.39 全等，add 74×16 同 x=98.67；BGS 6 例 root/按钮全等（option-icon +2px 见 #5）；ListSelect root 764×45、图片 218×124.75、标签 198×21 全等；InputArray Combo/item/add 72×32、删除 14×30@x157、拖拽 22×32、tip 72×18 全等；InputKVS add 86×32、KVS 单行不位移；InputColor Sketch 220×289.5/303.5、Fields 200×48.5 全等；ChainSelect 764×32 vs 762×32；InputText value 51.36×21 vs 51.36×21；UUID/InputFile/Control 行为与文本一致 |
| desktop-dark | 13 × 2 | 86 | 盒尺寸同 desk-light；差异全部是全局 dark token 颜色（Amis `rgb(255,255,255)` / 边 `rgb(70,83,106)` vs Vamis `rgb(247,248,250)` / 暗描边），以及全局 FormItem dark labelWidth 差异（cb-groups/A内嵌横向项 x 偏移，见 #4）；组件新增类（Sketch/Checkbox group/FieldSet）在深色下走固定数据色或 token，无结构差异 |
| mobile-light | 13 × 2 | 86 | 宿主宽度差 15.8/22（365 vs 375 与移动 padding，见 #2）；Checkboxes/FieldSet/InputArray/InputKVS 等高度与相对内部几何一致（如 InputArray 88/140/192，KVS 48 行）；FieldSet legend padding-left 4、箭头 margin-right 0 已对齐，heading 宽差源于移动字阶 16 vs 14；Color PopUp 500 高、Sketch 373×438 vs 363×438（宽 +10 宿主）；chain PopUp 高 320 同 |
| mobile-dark | 13 × 2 | 86 | 同 mobile-light 尺寸关系 + 全局 dark token 颜色差；无新增结构/定位差 |

**结论**：组件自身可核对盒模型（root/item/控件/按钮/取色器/Focus/分组/新增/空态）在四配置逐目标比对中达到 0–2px（仅宿主/字阶/全局 token 造成的已知差，全部入差异表并附 Amis 源码依据）；无未解释的组件级像素偏差。`themeCss` / `wrapperCustomStyle` 未在本次重复（全局皮肤任务）；进度按 80–95% 核定，不标 100%。
