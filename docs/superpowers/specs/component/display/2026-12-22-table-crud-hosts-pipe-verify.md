# Table / CRUD / Static：CopyableHost、QuickEditHost 迁移与 pipeIn / pipeOut 双站实测

> 日期：2026-12-22 · 任务：`15｜表单与表格高级能力：CopyableHost、QuickEditHost 迁移与 pipeIn/pipeOut`（`t-mxuknwl0-gkjlpf`）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://127.0.0.1:8888`）
> Vamis：`http://localhost:5173`
> 证据目录（`.gstack/` 已忽略，不入库）：`.gstack/table-crud-hosts-verify-2026-12-22/`
> 关联：[HOC 映射](../../../specs/2026-12-03-vamis-amis-hoc-mapping.md)、[运行时语义 D3/D6/D10](../../../specs/2026-10-20-vamis-runtime-semantics-design.md)、[CRUD verify spec](./2026-12-22-crud-match-quicksave-toolbar-verify.md)

## 1. 契约核对（Amis 6.13.0 源码）

| 契约点 | Amis 6.13.0 行为（源码） | Vamis 落点 |
|---|---|---|
| `pipeIn` 读侧 | `wrapControl.tsx` `getValue()`：取 `model.tmpValue`（或 `control.value`），`pipeIn(value, formStore, data)`；**每次读都转换，不写回 store** | `useFieldValue(schema)` 的 `getValue(name)`：仅 `name === schema.name` 且声明 `pipeIn` 时 `applyPipeIn`，`store = form?.store`、`data = useData().value`；不写回 |
| `pipeOut` 写侧 | `wrapControl.tsx` `handleChange()`：`oldValue = model.value`，`pipeOut(value, oldValue, data)` 后再 `changeTmpValue`；`setPristineValue()` 同样走 `pipeOut` | `setValue(name, value, reason)`：先读底层 `base.getValue(name)` 作 `oldValue`，`applyPipeOut` 后写；250ms 去抖 / 行写回等底层写域语义不变 |
| 字符串函数 | `callStrFunction` → `str2function(body, ...argNames)`（`new Function(value, store, data, body)` / `(value, oldValue, data, body)`） | `resolveValuePipe`：函数直接用；字符串先查 `registerValuePipe` 注册名（宿主显式注册，不受 untrusted 限制），未命中才在 `env.trusted === true` 时按同参数表编译；解析失败 / 不可信返回原值 |
| Combo / input-kv / input-kvs | `input-kv` / `input-kvs` 在 `schemaExtend.ts` 生成 Combo schema，靠 `pipeIn` / `pipeOut` 在 object ↔ rows 间转换；事件 `value` 用 `props.getValue()`（`pipeIn` 后形状） | `form-extra.ts` 的 schema 保持 `pipeIn` / `pipeOut`；Combo 删除私有调用，`rows` 用 `fieldApi.getValue`（已 `pipeIn`），`serializeRows` 只输出未转换行值再由 `setValue` 统一 `pipeOut`；事件 payload 为 rows 形状（同 Amis `getValueAsArray`） |
| `Copyable` HOC | `Copyable.tsx`：`copyable && !noHoc` 且 `filter(copyable.content || '${' + name + ' | raw }', data)` 非空才渲染；外层 `Field--copyable`，内容 + `TooltipWrapper(placement=right, tooltip=copyable.tooltip ?? __('Copyable.tip'))` + `<a class=Field-copyBtn><Icon icon="copy"/></a>` | `renderers/CopyableHost.vue`：`copyable` / `name` / `data` / `fallbackContent`；默认内容 `${name | raw}`；空内容不画按钮；`<span class="vamis-field--copyable"><slot/><a class="vamis-field-copy-btn">…</a></span>`；`copyToClipboard`；`Copyable.tip` 进 zh-CN/en-US locale；`copyable.icon` 是 Vamis 扩展（Amis 6.13 类型有 icon 但实现固定 copy） |
| `Copyable` 样式 | `_copyable.scss` `.Field-copyBtn`（`--Copyable-iconColor`=`--icon-color`、margin-left `gap-xs`=4、inline-block、hover `--icon-onHover-color`=`brand-5`）；`_popoverable.scss` `.Field--copyable{white-space:nowrap}`；`Tooltip.tsx` 默认 `tooltipTheme: 'light'`、`showArrow: true` | `styles.css` `.vamis-field--copyable` / `.vamis-field-copy-btn` 同值（`--icon-color`、hover `--primary`、14/21 行盒、svg 1em 基线微调）；CopyableHost 按钮带 `data-tooltip-theme="light"` + `data-tooltip-arrow`，走全局 `DataTooltipHost` → 与 Amis light tooltip 同尺寸/配色/箭头 |
| `QuickEdit` HOC | `QuickEdit.tsx`：`quickEdit true/对象`、`mode:inline`、`saveImmediately`、`icon`、`focusable`、`popOverClassName`、`resetOnFailed`；非 inline 渲染内容 + `Field-quickEditBtn`（`Button--link` 14/21）+ PopOver Panel（body + footer 取消/确认） | `renderers/QuickEditHost.vue` + `QuickEditPane.vue`（前序已落地）；本卡删除 Table 私有 `input/select/textarea` 编辑器，TableCellBody 改包 `QuickEditHost`；footer 补 Amis `Panel-footer` 的 1px 顶边；按钮补 `Button--size-default` 的 14/21 字号行高；Table `onQuickEdit` 消费 `values` 对象 + `saveImmediately`，`discard` / `submitQuickEdit` 后 `quickEditResetVersion` 重挂 inline draft |
| HOC 组合顺序 | 实测 Amis `TableCellRenderer` 同时开 `copyable` + `quickEdit`：`td` class `cxd-Field--copyable cxd-Field--quickEditable`，子节点顺序 `PlainField` → `quickEditBtn` → `copyBtn`（`Copyable.tsx` 包在 QuickEdit 外） | TableCellBody / CRUD 改为 `CopyableHost` 包 `QuickEditHost`：内容 → 编辑铅笔 → 复制按钮；同一列相对单元格偏移与 Amis 相等 |
| 移动端 | Amis `mobileUI` 的 FormItem 多包一层 `.Form-item-controlBox`（`Item.tsx` L1522），使 `td > .Form-item > .Form-control` 的 200px 地板失效；Table 根带 `is-mobile`；`_panel.scss` 移动媒体查询把 Panel-footer 按钮 `flex:1`、去顶边 | Table 根加 `is-mobile`（`env.mobileUI === true`）；inline QuickEdit 的 control 200px 地板限定 `:not(.is-mobile)`；移动 Popover 仍沿用 QuickEditHost 桌面壳（见 §5 差异 #6） |

## 2. 实现改动文件

| 文件 | 改动 |
|---|---|
| `packages/vamis-core/src/utils/value-pipe.ts`（新） | `registerValuePipe` / `clearValuePipes` / `resolveValuePipe` / `applyPipeIn` / `applyPipeOut`；函数 / 注册名 / trusted 函数体三种形式 |
| `packages/vamis-core/src/index.ts` | 导出 `utils/value-pipe` |
| `packages/vamis-core/src/locale.ts` | zh-CN / en-US `Copyable.tip`（点击复制 / Copy） |
| `packages/vamis/src/formContext.ts` | `useFieldValue(schema?)` 接受 schema（MaybeRefOrGetter），`getValue` 应用 `pipeIn`、`setValue` 应用 `pipeOut`（`oldValue` = 转换前底层值）；导出语义不变 |
| `packages/vamis/src/renderers/form/*.vue`、`SearchBox.vue`、`optionsControl.ts`、`useTreeField.ts`（44+3 处） | 控件一律 `useFieldValue(() => props.schema)` / `useFieldValue(schema)`，使 Amis wrapControl 值适配对全部表单项生效 |
| `packages/vamis/src/renderers/form/Combo.vue` | 删除私有 `pipeIn` / `pipeOut` 调用，统一走共享管线（events 保持 rows 形状） |
| `packages/vamis/src/renderers/CopyableHost.vue`（新） | Amis `HocCopyable` 共享 Host（内容模板 / tooltip / 默认 copy SVG / icon 扩展 / light tooltip 属性 / 剪贴板统一） |
| `packages/vamis/src/renderers/form/Static.vue` | 复制按钮迁 `CopyableHost`（去掉手写 `vamis-static__copy` / FA 图标 / `navigator.clipboard`） |
| `packages/vamis/src/renderers/table/TableCellBody.vue` | 删除私有 `input/select/textarea` 快速编辑与复制 link；`CopyableHost` → `QuickEditHost` → PopOver/Renderer |
| `packages/vamis/src/renderers/Table.vue` | `onQuickEdit(values, saveImmediately)` 多字段写回 + `asPristine`；`quickEditResetVersion`；根 `is-mobile`；点击排除选择器换 `.vamis-field--quick-editable` |
| `packages/vamis/src/renderers/CRUD.vue` | 单元格 `CopyableHost` 包 `QuickEditHost`（顺序对齐 Amis，与 `quickEdit` 同格时内容→编辑→复制） |
| `packages/vamis-ui/src/styles.css` | `.vamis-field--copyable` / `.vamis-field-copy-btn`（替代 `vamis-table__copy` / `vamis-static__copy`）；删除 `vamis-table__edit*` / `vamis-table__quick`；quickEdit 按钮 14/21；popover footer 1px 顶边；Table inline quickEdit control 地板（非移动）+ FormItem 去底距；`is-mobile` 例外 |
| `packages/vamis-core/__tests__/value-pipe.test.ts`（新） | 5 条：参数/上下文、注册名 untrusted、字符串仅 trusted、缺省/非法回原值、清理注册表 |
| `packages/vamis-core/__tests__/table.test.ts` | 1 条守卫：Table / CRUD / Static 必须引用共享 Host、无私有 `vamis-table__edit-btn` / `copyToClipboard` / `navigator.clipboard` |
| `packages/vamis-core/__tests__/static.test.ts` | 把 `vamis-static__copy` 断言改为 `CopyableHost` |
| `packages/vamis-sdk/__tests__/value-pipe-ui.test.ts`（新） | 5 条：InputText 读写 pipe、字符串 body untrusted/trusted、注册名、Combo 共享管线、input-kv object↔rows 回归 |
| `packages/vamis-sdk/__tests__/table-host-ui.test.ts`（新） | 6 条：Table Copyable（内容/提示/剪贴板）、Table QuickEditHost PopOver/未提交栏、Table inline + 放弃还原、saveImmediately 不进修改栏、CRUD Copyable+QuickEdit 顺序/交互、Static Copyable 名称/模板/兜底 |
| 文档 | `docs/superpowers/specs/2026-12-03-vamis-amis-hoc-mapping.md`、`2026-10-20-vamis-runtime-semantics-design.md`、`2026-10-20-vamis-component-todo.md`、`2026-10-20-amis-sync-status.md`、`docs/design/component/display/{table,crud}.md`、`docs/design/component/form/static.md`、`website/src/components/table.md`（快速编辑/属性/差异 + inline 活示例）、`website/src/components/crud.md`（新增「可复制」两段与 Amis table.md 同 schema 活示例 + 差异）、`website/src/components/form/formitem.md`（`pipeIn`/`pipeOut` 属性）、`website/src/components/form/static.md`（差异）、`CONTEXT.md` |

## 3. 回归与命令

- `pnpm typecheck` = **0**。
- `pnpm test` 全绿：formula 185 + core **1172**（本卡 +5 新文件 +1 守卫，其余为并行 WIP）+ editor 8 + sdk **666**（本卡 +5 +6）= **2031**（含并行 WIP）。
- `pnpm compare` 本刀未跑（按 `compare.mdc` 属交互/盒模型修正，不做批次对照）；本刀可见 UI 以 §4 双站实拍 + 计算样式实测为准。

## 4. 真实双站浏览器核对

**工具**：Playwright Chromium headless（`site-verify.mjs`），4 个配置 × 3 个场景 × 2 站 = **24 次运行**，`failures: 0`。
**配置**：桌面 1350×1000 / 移动文档预览（各站原生移动视口：Amis `iframe.mobile-frame` 375×500 可见、Vamis 共享 `iframe.doc-play__mobile-frame` 375×812）× 浅色 / 深色（Amis `amis-theme=cxd|dark`，Vamis `vamis-theme=light|dark`，均 localStorage 切换后重新加载实测）。

**同页同数据同 schema**：在 Amis 与 Vamis 同路径页 `/zh-CN/components/table`（Vamis `/components/table`）第一个示例用各自“编辑 Schema”注入同一份 JSON，并拦截 `/api/mock2/sample*` 返回同一份固定两行数据（`Trident +99 / WebKit +88` 等），等待数据初始化渲染完成后采集；Static 页原生示例另做补充核对。

**场景**：
1. `copyable`：page → service → table（4 列，id / engine `copyable: true` / browser `copyable: { content: '复制的内容是：${engine}', tooltip: '复制引擎' }` / grade）
2. `quickedit`：page → service → table（id / browser `quickEdit: true` / grade `{ type: 'select', options: [...] }` / engine `{ mode: 'inline' }`）
3. `crudhosts`：page → crud（`syncLocation:false`、本地同 API；id / engine `copyable:true` / browser `copyable + quickEdit:true` 同格 / grade `mode:'inline'`）

**采集状态**：`initial`（数据初始化后）、`copyHover`（真实 hover tooltip）、点击复制（桌面剪贴板读回）、`popoverOpen`（打开 QuickEdit 浮层）、`modified`（改值确认）、`inlineEdited`（inline 改值）、`discarded`（放弃还原）。截图 97 张在 `shots/`，原始数据 `raw-all-all-both.json`，对比摘要 `compare-final.txt`，指标提取 `final-metrics.txt`。

### 4.1 关键实测（均为双站同 schema、同数据）

**Copyable（desktop-light）**
- 行高 / 单元格高：Amis **44 / 44**，Vamis **44 / 44**；copy 按钮 **14×21**、`display:inline-block`、`margin-left:4px`、`color:rgb(132,135,140)`、`font-size:14px`、`line-height:21px`、`vertical-align:middle` 两站一致；svg **14×14**，`top:1.75px`，y 坐标相同（57.75）。
- 按钮相对单元格偏移：Amis 74.35 / Vamis 74.34（0.01px 来自宿主根宽 764 vs 762，x 差 0.43 = 2px × 列宽比例）。
- hover tooltip：两站均 82×39、箭头 4×8（y 61.5）、body 80×37（y 47），文案「点击复制」，light 背景 `rgb(255,255,255)`、边框 `1px rgb(242,243,245)`、圆角 4px、阴影一致；自定义第二列 tooltip `复制引擎` 与 content 模板过滤正确。
- 点击复制后剪贴板：两站均读回 **`Trident +99`**；自定义列内容模板一致。

**Copyable（mobile-light / mobile-dark，375）**
- copy 按钮 **14×21**（x 同为 172.28）、svg 14×14、颜色浅色 `rgb(132,135,140)` 两站一致；row 43、cell 43。
- dark：按钮尺寸/位置一致，颜色 token 差见 §5 #4。
- tooltip：Amis 90×42（16/24）、Vamis 82×39（14/21）→ §5 #5。

**QuickEdit（desktop-light / desktop-dark）**
- 行 / 单元格高：Amis **55 / 55**，Vamis **55 / 55**；列宽 Amis `131.83 / 200.97 / 122 / 309.2` vs Vamis `131.48 / 200.44 / 121.69 / 308.39`（差 ≤0.9，随根宽 762 vs 764）。
- 编辑按钮 **14×14**、`color: rgb(36,104,242)`、`font-size:14px`、`line-height:21px`、`vertical-align:text-bottom` 两站一致；相对单元格 x 偏移相同（Amis 254.73−131.83=122.90；Vamis 254.39−131.48=122.91），暗色下尺寸/位置相同。
- inline 输入框：高 23 两站，相对单元格 x 21 相同，y 16 vs 15.5（§5 #7）。
- Popover：两站 **320×107**（footer 补 1px 顶边后）、输入框 **272×23**、两按钮 **54×32**，文案「取消 / 确认」，背景/圆角/阴影一致；修改栏高 44.38 vs 44（§5 #8）。
- 交互：两站 quickEdit 打开/确认/inline 改值/放弃还原均成功；`modified` / `inlineEdited` / `discarded` 后行文本逐字相同（`textEqual=true`），修改栏出现与清空一致。

**QuickEdit（mobile-light / mobile-dark，375）**
- 行高 76 两站；编辑按钮 14×14、14/21 两站一致，Amis 与 Vamis 相对单元格 x 分别 −47.80 / −42.14（因列宽分配差 §5 #9）。
- inline 输入框现在不再被 200px 地板撑开：Vamis 38.8×23 fit 在 64.8 列内（Amis 32.95×21 fit 在 68.95 列）→ 两站都无横向溢出/行高一致（`is-mobile` 修复前 Vamis 表内容 484px 溢出）；交互四步全部成功。
- Popover 320×118 vs 320×123（§5 #6）。

**CRUD hosts（desktop-light / desktop-dark）**
- 行 / 单元格 55；复制按钮 14×21；编辑按钮 14×14 14/21。
- 同格顺序：`content → quickEditBtn → copyBtn` 两站一致；相对单元格：copy 74.34 / 74.34（engine 列）、copy 140.9 / 140.91、quickEdit 122.90 / 122.91（browser 列）、inline 输入 x 21 / 21；点击复制、打开 quickEdit、确认改值两站一致，`modified` 文本相同且无修改栏（两站均无 `quickSaveApi`）。
- CRUD 列宽差（Amis 131.05/158.83/200/274.13 vs Vamis 133.91/156.7/198.84/272.55）为既有手写表自动布局差异（§5 #10）。

**CRUD hosts（mobile-light / mobile-dark，375）**
- 复制按钮 14×21、编辑按钮 14×14 两站一致；编辑按钮相对单元格 x 122.91 / 122.90、复制按钮 140.91 / 140.90；交互一致（copy 点击 / quickEdit 打开 / 确认）。列宽分配与根宽差见 §5 #10。

**Static 页原生示例（桌面浅色 + 移动浅色）**
- `static-native-verify.mjs`：Amis `/zh-CN/components/form/static` vs Vamis `/components/form/static` 第 5 个「表单项静态展示」示例：copy 按钮 **14×21**、14/21、`rgb(132,135,140)`、svg 14×14；quickEdit 按钮 **14×14**、14/21；hover tooltip 桌面两站均 **82×39**「点击复制」；移动浅色 Amis 90×42 vs Vamis 表格/CRUD 实测 82×39（同一移动字号 token 差，见 §5 #5）。Vamis 桌面深色实测按钮 `rgb(154,166,180)`，与 §5 #4 的 dark token 相同；Amis 深色静态页在该脚本中示例懒加载未命中（用同 schema 注入矩阵的 dark copyable 数据 `rgb(212,214,217)` 对照）。
- 证据：`static-native-raw.json`、`shots/static-native-*.png`。

**主题 / 切换路径**：浅 / 深均通过两站各自 localStorage 主题开关重新加载实测（桌面 + 移动 8 种组合），token 读取自实际 `getComputedStyle`；`themeCss` / `wrapperCustomStyle` / `JS registerTheme` 不属于 Copyable HOC / QuickEdit HOC 列级字段，本卡未新增此面（Host 内不读 schema.themeCss；沿用工厂/全局既有能力）。

## 5. 与 Amis 的差异表（实测 + 源码依据）

| # | 项 | Amis 6.13.0 实测 / 源码 | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | 文档预览宿主宽度 | 桌面预览根宽 764px；移动 iframe 内容宽 333px | 桌面 762px；移动 311px | 文档站预览壳既有差异（之前 Panel/Page/Drawer 规格已记）。copy/quickEdit 按钮相对单元格的 x 偏移差 ≤0.01px；仅绝对 x / 根宽随宿主 |
| 2 | Copyable / QuickEdit 包装元素 | HOC 把 `Field--copyable` / `Field--quickEditable` 类加在 TableCell 的 `<td>` 上，子节点直接是内容 + 按钮 | `Table` 原语的 `<td>` 不动，Host 以 `span.vamis-field--copyable` / `span.vamis-field--quick-editable` 包 slot；QuickEdit 内部按钮都是同一 `span` 的子节点 | Table 的 td 由 shadcn/Table 原语生成，子渲染器不能改 td class；实测按钮盒模型/相对位置与 Amis 一致（§4.1）。属于实现结构差，不是视觉差 |
| 3 | tooltip 实现载体 / 属性 | React `TooltipWrapper` → portal `div.cxd-Tooltip--light`（带 arrow）；按钮无 `data-tooltip` | 全局 `DataTooltipHost` → Teleport `div.vamis-tooltip--light`（带 arrow）；按钮带 `data-tooltip="点击复制"` 等属性 | 两站 tooltip 盒模型与计算样式一致（§4.1）；`data-tooltip` 是 Vamis 共享机制（Combo/InputFile 等一致），不改变视觉 |
| 4 | 深色 token | Amis dark：`--icon-color` = `rgb(212,214,217)`、tooltip/popover 背景 `rgb(7,13,20)`、边框 `rgb(48,54,64)` | Vamis dark：`--icon-color` = `rgb(154,166,180)`、背景 `rgb(15,21,30)` / popover `rgb(24,34,48)`（卡）、边框 `rgb(70,83,106)` / `rgb(51,65,85)` | Vamis 既有 dark 色阶（`themes.css`）全局 token 差，之前 CRUD/Panel/Page 验证规格已记录；Host 尺寸/间距/字体/圆角/阴影在深色一致 |
| 5 | 移动端字号 / 控件高度 | `mobileUI` 下 Amis 移动媒体查询：`--fontSizeBase:16px; --lineHeightBase:24px`；Tooltip 90×42（16/24），inline 输入高 21 | Vamis `.vamis-root` 移动仍 14px/21px：Tooltip 82×39（14/21），inline 输入高 23 | 既有全局移动字号 token 差（Page/Drawer/Panel 验证规格同条）；copy 按钮两站都 14×21（显式 CSS） |
| 6 | 移动端 QuickEdit Popover | Amis 移动 `mobileUI`：FormItem 外层 `Form-item-controlBox`（`Item.tsx` L1522）、移动 Panel-footer `display:flex; border-top:none; > .Button{flex:1}`（`_panel.scss` 移动媒体查询）、Popover 带 `isMobile` 遮罩类（`_popover.scss`）；实测 320×118、输入框 308×21、按钮 155×32 各占半行，且 Popover 左对齐 td（x=96 → 溢出 375 视口可视区裁切） | Vamis QuickEditHost 移动仍是桌面 320×123 浮层（输入 272×23、按钮 54×32 靠右），Overlay 自动钳制到视口内（x=23） | **既有共享 QuickEditHost 的移动端缺口**（Static/CRUD 之前的 QuickEdit 实现即如此，不是本卡新增）；记录待后续单独立项按 Amis 移动 Form/Panel footer 规则补，不在本卡改共享浮层布局以免破坏已核 Static/CRUD 桌面 |
| 7 | 桌面 inline 输入框 0.5px 垂直差 | Amis 输入框 y = cell + 16（cell 55） | Vamis y = cell + 15.5 | Vamis `TextControl` 内部 flex 居中（32 高容器内 23 输入 = (32−23)/2 = 4.5）与 Amis 5px 取整差；既有 InputText 盒模型，不是 QuickEditHost 引入；两站输入高均 23 |
| 8 | Table / CRUD 标题栏高度 | Amis modified 标题栏 44.38 / 静态 43 | Vamis 44 / 40 | 既有 Table 标题栏 chrome 差（本卡未改）；修改栏出现/清空与文案顺序两站一致 |
| 9 | 移动端 Table 列宽 | Amis 列 `78.48 / 89.19 / 68.95`（quickedit 场景） | Vamis `72.83 / 89.19 / 64.8`（根宽 311 vs 333） | 宿主宽度差 + 自动表格布局对移动换行文本的分配差；`is-mobile` 修复后两站都 fit 在容器内、行高均 76；inline 输入盒 38.8×23 vs 32.95×21（§5 #5 控件） |
| 10 | CRUD 手写表列宽（桌面 ±1–3px / 移动更明显） | Amis CRUD 走 Table 原语（移动端 FormItem controlBox 等）；列宽按 Amis Table 自适应 | Vamis CRUD 仍是手写 table DOM（设计中已记长期应复用 Table）；移动列宽分配不同、行 70 vs 71 | 既有 CRUD 架构差异（见 CRUD 设计文档/CRUD verify spec），不是 CopyableHost/QuickEditHost 本身；Host 内部按钮相对单元格偏移与尺寸均与 Amis 一致（§4.1） |
| 11 | 移动端 Amis DOM 隐藏列名 label | Amis 移动 Table DOM 内额外有无可见像素的列名辅助文本（其 innerText 含重复表头） | Vamis 无这些辅助节点 | 仅影响 `textContent` 采集；截图无可视差异，非本卡引入 |
| 12 | 移动端剪贴板读回 | 浏览器 Clipboard API 在 iframe 未聚焦时抛 `Document is not focused`（两站一致） | 同左 | 桌面已读回两站均为 `Trident +99`；移动端按钮点击 handler 均触发且两站同样受浏览器聚焦限制 |

## 6. 示例级 schema 对标

| 页面 | Amis 6.13.0 文档主路径 | Vamis 活示例 | 核对结论 |
|---|---|---|---|
| Table `可复制` | `table.md` 两段：`type: crud, api: /api/mock2/sample?waitSeconds=1, columns:[id, engine(copyable:true)]` 与 `copyable:{content:'复制的内容是：${engine}'}` | `website/src/components/table.md` 两段（`service` + `table`，`source: $rows`，同列 id/engine 与 copyable / content 模板） | 字段/结构/默认值/表达式一致；仅外框由 crud 换 service+table（文档差异节既有说明）。`copyable.icon` 为 Vamis 扩展；`tooltip` 默认「点击复制」与 Amis `Copyable.tip` 一致 |
| CRUD `可复制` | 同上 Amis `table.md` 示例（Amis `crud.md` 无 copyable 章节） | `website/src/components/crud.md` 新增 `### 可复制` 两段，逐字段同 Amis schema（`type: crud`、`api: /api/mock2/sample?waitSeconds=1`、`id` / `engine`、`copyable: true` 与 `copyable: { content: '复制的内容是：${engine}' }`） | 同 schema 活示例；差异节新增说明 amis 文档位置与 `copyable.icon` |
| Table `快速编辑` | Amis `crud.md` 快速编辑章节（Table 页无 quickEdit 示例）：`quickEdit: true`、`type: select`+`options`、`mode: inline` 等 | `website/src/components/table.md` 原有 `quickEdit: true` + `select` 示例保留；新增 `mode: inline` 活示例；属性表补 `quickEdit` 对象字段；差异节更新为共享 QuickEditHost + Table 仍不请求 quickSaveApi | schema 字段/结构/事件同 Amis；Table 页承载 QuickEdit 为 Vamis 文档扩展（差异节已记） |
| CRUD `快速编辑` | `crud.md` 指定类型/多个/内联/即时保存/启动条件示例（前序已对齐） | `website/src/components/crud.md` 同序保留，脚本 `quickEditSchemaFor` / `applyQuickEdit` 本卡未破坏 | 回归通过（SDK `crud-api-ui` 既有测试 + 本卡 crudhosts 双站动作一致） |
| Static `可复制` / `快速编辑` | `form/static.md` 示例：`copyable: true` / `copyable:{content:'内容，支持变量 ${id}'}`；`quickEdit: true` | `website/src/components/form/static.md` 同示例；属性/差异节更新为共享 CopyableHost（Amis 同款 copy SVG、`点击复制` tooltip） | 原生页面实测（桌面浅/移动浅/桌面深色 token），见 §4.1 |
| FormItem `pipeIn` / `pipeOut` | Amis 文档仅在 `extend/editor.md` / `addon.md` 提及（表单文档无属性表条目）；`wrapControl.tsx` 源码定义 `(value, store, data)` / `(value, oldValue, data)` | `website/src/components/form/formitem.md` 属性表新增 `pipeIn` / `pipeOut` 两行（说明函数 / 注册名 / trusted 函数体）；运行时语义 D6 与 HOC 映射同步 | 属性语义按 Amis 源码，文档补充并注明 trust 边界 |
| 属性 / 事件 / 动作 | copyable 无事件；quickEdit 派发 `quickEdit` / `quickEditSubmit`（Table）与 CRUD quickSave*（前序） | `table.md` 属性/事件表保持，`quickEdit` 行补 `body/mode/icon/resetOnFailed`；`crud.md` 差异节补 copyable | 本卡不新增/改名任何事件动作 |

## 7. 复跑方式

```bash
# 需起 Amis 文档站 8888 与 Vamis 5173（pnpm dev）
pnpm typecheck
pnpm test
# 双站注入矩阵（4 配置 × 3 场景，约 6 分钟）
node .gstack/table-crud-hosts-verify-2026-12-22/site-verify.mjs --skip statichosts
node .gstack/table-crud-hosts-verify-2026-12-22/compare.mjs raw-all-all-both.json --styles
# Static 原生示例补充
node .gstack/table-crud-hosts-verify-2026-12-22/static-native-verify.mjs
```

> 备注：`.gstack/` 不入库；证据截图/原始 JSON 仅本机留存。脚本里 `--config <desktop-light|desktop-dark|mobile-light|mobile-dark> --scenario <copyable|quickedit|crudhosts>` 可单跑定位。
