# 组件契约全量执行计划（155 项摸底与批次清单）

- 日期：2026-12-26
- 状态：**执行真源（G0–G3 平台前置已全部验收，下一刀 P-ACT）**；契约迁移范围覆盖组件 TODO 侧栏 **155** 项，不上调任何组件完成度
- **用户确定的优先级：通用框架未验收前，不启动组件批量迁移**。平台阶段 G0 → G1 → G2 → G3 全部验收通过后，才允许启动 P-ACT / P-DIV / P-IT 等任何组件试点；试点与 G4 共享契约验收后再进入批量推广。
- 摸底基线：`a8b7419a`（`dev` 分支基线提交；每次运行脚本均以当前工作区源码实时重算审计数据）
- 生成方式：由 [`scripts/component-contract-plan.mjs`](../../../scripts/component-contract-plan.mjs) 自动生成。**不要手改计数、ID、type、批次列**；修改批次配置后运行 `pnpm contract:plan`，校验运行 `pnpm contract:plan:check`（也可用 `node scripts/component-contract-plan.mjs [--check]`）。重生成会自动保留执行表「状态」列已回写值与 §7.3 批次验收记录块。
- 关联真源：[组件契约单一真源主规格](../specs/2026-12-25-vamis-component-contract-single-source.md)（下称「主规格」，其 CC-07 已链接本计划作为全量执行清单）、[组件 P0 TODO 实现复杂度评估表](../specs/2026-10-20-vamis-component-todo.md)（下称「TODO 主表」）、[155 篇设计文档索引](../../design/component/README.md)。

## 1. 审计口径与图例

### 1.1 数据源与提取方法

| 数据源 | 提取方法 | 角色与边界 |
|---|---|---|
| TODO「实现复杂度评估」表 | 纯 Node 解析表头与 155 个数据行（按表头名定位列，不手抄） | **唯一主清单**：155 项、编号 #1–#155、分类、组件名、type、侧栏档位、等级、Amis LOC、Vamis LOC、依赖数、集成面、设计文档链接。绝不用 163 个注册 type 或 type+alias 总数替代；#16 `action` 与 #18 `button` 两行均保留。 |
| `@maxid-open/vamis/contracts` 的 `getComponentContract` | Vite SSR `ssrLoadModule` 执行真实查询（纯入口无副作用） | **真实组件契约**：本基线仅 `action`（规范契约 `action`，含 `block/label/level/size` 4 属性与 `click/mouseenter/mouseleave` 3 事件，`styles` 当前为 1（G2 仅 className 最小 pilot））与别名 `button` 返回 `found`。其余行标 `契P— / 契S—`，表示**契约尚未接管**，不代表组件没有这些能力。 |
| `packages/vamis-editor/src/event-actions.ts` | Vite SSR 加载后逐 token 调用真实 `resolveEditorEvents({ type, includeGeneric: true/false })` | **编辑器事件来源**：区分 `contract` / `legacy` / `generic` / `none`（同时记录关闭通用回退后的严格来源）。`generic` 只是通用 click/mouseenter/mouseleave 兜底，**绝不算组件事件已迁移**。 |
| `packages/vamis-editor/src/panel-metadata.ts` | Vite SSR 加载（`.vue` 以空组件桩替代，只执行纯面板 Schema 构建器，不渲染 DOM），调用真实 `hasDedicatedPanel` / `buildPanelBody` | **editor 面板摸底**：专用面板有无 + 属性字段 `name` 去重数 + 外观组/字段数。无专用 builder 的行一律记 `待核`（可能由 `builtins.ts` 插件 `panelBody` 或动态 fallback 提供），不伪造精确字段数。 |
| `packages/vamis-core/src/schema-type-catalogs.ts` `TYPE_CATALOGS`（本基线 164 个键） | Vite SSR `ssrLoadModule` 读取（与数据 URL 转译等价的纯模块读取，支持精确键与大小写一致键匹配，不猜测同义词映射） | **运行时自述种子**：统计 `properties` / `events` / `actions` 键数。种子是文档/补全提示，**种子计数不是组件完整能力上限；种子缺失（`种无`）不等于运行时没有该字段或事件**。 |
| `packages/vamis/src/renderers/**/*.vue`（及宿主回退文件） | 纯递归遍历目录 + TypeScript AST 解析 `<script>`：定位 `useCustomStyle` 调用、`classNames` 数组与 `*CUSTOM_STYLE_CLASSES` 常量的 `key`、解构出的 `themeClass`/`wrapperClass` 或 `setThemeClassName` 使用点、`wrapperCustomStyle` 选项 | **运行时样式挂载**：有真实 `useCustomStyle` 消费（挂载）才记 `运行挂k<key数>`；否则记 `运行未发现/待核`（可能是子控件/共享壳/宿主间接消费或尚未实现，**绝不等于 Amis 无样式能力**）。 |
| `packages/vamis/src/renderer-defs.ts` `RENDERER_DEFS`（本基线 163 条注册） | Vite SSR 加载，建立 type 与 alias → 规范 `def.type`、渲染器 `file` 映射 | **规范契约键与共享族依据**：判断哪些行共享同一 canonical `contract.type`、哪些行共享同一 SFC 文件、哪些行未直接注册（宿主/契约行）。 |

> Vite SSR 加载面板构建器时会对 `pipeIn`/`pipeOut` 函数与 `registerListItemsControl()` 等模块初始化做真实执行；统计的字段数是 `buildPanelBody(type)`（含 CC-04a/b 公共分组组装与默认开启的契约属性组装）返回 Schema 树中**非空 `name` 属性去重数**，不包含纯分组容器名。CRUD 顶层为「常规/接口/外观/事件/其他」五页签，其 `面P` 为 `general + api + other` 非外观/非事件页字段合计。

### 1.2 紧凑格式图例

| 列 | 格式 | 含义 |
|---|---|---|
| `P`（属性） | `契P<契约属性> · 种P<种子属性> · 面P<面板字段>(<专/非专>)` | `契P—` = 组件契约未接管属性；`契P4(block/label/level/size)` = 仅 Action 规范契约已声明的 4 个属性。`种P无` = `TYPE_CATALOGS` 无该键；`种P<number>` 为种子属性键数（`*` 多 type 并集，`缺` 行内部分 token 无种子）。`面P` 为有专用面板时的字段去重数（`*` 多 token 并集），无专用面板为 `面P待核(非专)`。 |
| `E`（事件） | `<来源> <事件数> · 种E<数/无> · 种A<数/无>` | 来源为 `contract`（契约已接管，Button 附事件名）/ `legacy`（`input-text`/`form`/`crud`/`page` 等 editor 手写专属中文清单）/ `generic`（仅通用三事件兜底，未迁移）/ `none`（无事件；`includeGeneric: true` 下本表不会落入）。`种E`/`种A` 为自述种子事件/动作键数。 |
| `S`（契约与运行时样式） | `契S<数或—> · 运行挂k<keys>[·w]` 或 `契S<数或—> · 运行未发现/待核` | `契S` 为契约 `styles` 区域数（`契S—` 表示契约未接管，`契S0` 表示契约已接管但尚未声明样式区域，`契S<n>` 为实时声明数；当前 Action 契约仅含 `className` 最小 pilot 1 个区域）。`k` = 该组件映射渲染文件中传给 `useCustomStyle` 的 `classNames` 与 `*CUSTOM_STYLE_CLASSES` 常量的 `key` 并集去重数（`k待核` 表示含无法静态解析的外部表达式，未编造数字）。`w` = 存在未禁用 `wrapperCustomStyle` 的 `useCustomStyle` 调用通道。 |
| `编辑器外观` | `面S<G>组/<F>字段` 或 `面S待核(非专)` | editor 外观页的 `collapse` 分组数（含嵌套）与去重字段 `name` 控件数（`theme-font-control` 等复合控件按 1 个面板控件计）。**属于编辑器现状，与运行时样式契约、运行时真实挂载分开解读**。 |
| `执行 ID` / 单元 | `CCP-NNN` | `NNN` = TODO 主表原 `#` 编号（三位补齐）。同一规范 `contract.type` 的多行属于**同一实施单元**（格内第二行标 `单元 <canonical>`），必须同批同 lane 迁移，单元全部完成前单元内各行不得单独标完成。 |

### 1.3 每刀核对铁律（禁止把摸底计数当全集）

1. **本表不是逐字段清单，只是基线摸底。** 每一刀开工前，执行者必须从三处交叉核出该组件**完整逐字段清单**并写进任务单：
   - 运行时真实消费：对应 `.vue` SFC 及其组合式函数、`packages/vamis-core/src/utils/<type>.ts`、`formContext.ts` / `optionsControl.ts` 等实际读取的 `schema.*` 字段、默认值/动态回退、合法值域与事件派发点；
   - Amis 6.13 对照：本地 `../amis` 入口 `@Renderer` / `@FormItem` / `OptionsControl` 源码 + Amis editor 插件 `panelBody` / `events` / `themeCss` + Amis 文档；
   - 本组件设计文档（每行链接）与既有验证规格（`docs/superpowers/specs/component/`）中的契约表与差异表。
2. **禁止拿 `TYPE_CATALOGS` 种子计数当完整能力。** 种子字段多不代表全部已接入，种子缺键（`种P无`）也不代表运行时无能力（例如 `button` 运行时共享 `action` 实现，但种子表没有 `button` 键）。
3. **禁止把 `generic` 当组件事件迁移。** `generic` 只证明通用鼠标事件兜底存在；组件专有事件（如 `change`/`select`/`itemClick`）若仅出现在运行时、未在契约 `events` 声明，必须在本刀补齐真实派发核对并写进契约。
4. **禁止把编辑器外观面板当运行时样式契约。** 现有外观字段可能写 `themeCss.*` 而目标组件根本没有 `useCustomStyle` 消费点（假配置风险），或运行时挂载了 `className` key 而外观页没暴露。迁移时必须对齐 `className` 键与真实 DOM 计算样式。
5. **别名与规范键不改写业务 Schema。** 契约索引用 `contract.type` 与 `RENDERER_DEFS` 静态 type/alias 建立；`button`→`action`、`input-password`→`input-text`、`input-datetime`/`input-time`→`input-date`、`input-datetime-range`→`input-date-range`、`html`→`tpl` 等场景差异用 overlay/场景策略表达，业务 Schema 的 `type` 字段保持原值。

## 2. 总体摸底统计（脚本实时计算）

### 2.1 主清单与复杂度分布

- 主清单总数：**155** 项；复杂度：**S 轻 7 / M 中 60 / L 重 40 / XL 特重 48**。
- 分类分布：布局 **15** / 功能 **12** / 数据输入 **72** / 数据展示 **44** / 反馈 **5** / 其他 **7**。

### 2.2 契约、种子、面板、事件与运行时样式汇总

| 维度 | 基线统计 | 明细与解读 |
|---|---|---|
| 组件契约已接管 | **2 / 155** 行（#16 action→canonical action；#18 button→canonical action） | 仅 Action.meta.ts 一个真实契约文件；契约 properties = 4（block/label/level/size），events = 3（click/mouseenter/mouseleave），styles = 1，专有 actions 未声明。其余 153 行全部 未接管属性/样式契约。 |
| 自述种子覆盖 | 有种子行 **146**，完全无种子行 **9** | 完全无种子的行：#18(button)、#29(formitem)、#31(options)、#43(input-datetime)、#46(input-datetime-range)、#67(input-password)、#86(input-time)、#113(html)、#155(amis)。其中 `button`（种子在 action 键下）、`input-password`/`input-datetime`/`input-time`（alias 在规范 type 键下）属别名无独立种子键，`html`/`amis` 同理；仍须按运行时核对，不能当无能力。 |
| editor 专用面板（PANEL_BUILDERS） | 静态 builder **55** 个 + 别名映射 **2** 个 = `dedicatedPanelTypes()` **57** 个 | 155 行中任一/全部 token 命中专用 builder 的行 **52** 行（完全专用 **52** 行，部分专用 **0** 行），无专用 builder **103** 行（字段数全部标 `待核`）。 |
| 事件来源（includeGeneric: true） | contract **2** · legacy **4** · generic **149** · none **0** | legacy 行：#1(page)、#28(form)、#84(input-text)、#100(crud)。仅 `generic` 的 **149** 行中，关闭 `includeGeneric` 后解析为 `none`（0 事件）的有 **149** 行——证明它们除通用三鼠标事件外没有 editor 专属事件清单，更没有契约事件。注意 `event-actions.ts` 的 `TYPE_EVENTS` 另有 `crud2`、`submit` 两个非 155 独立行键，CRUD/Button 批次需一并清理核对。 |
| 运行时样式挂载扫描 | `renderers/` 下共扫描 **195** 个 `.vue`，含 `useCustomStyle` 调用 **16** 个、判定真实挂载 **16** 个；映射到 155 行后 `运行挂` **18** 行，`运行未发现/待核` **137** 行 | `运行挂` 行：#1(page)、#2(container)、#4(divider)、#5(flex)、#6(grid)、#11(panel)、#12(tabs)、#15(switch-container)、#16(action)、#18(button)、#28(form)、#29(formitem)、#67(input-password)、#72(radios)、#84(input-text)、#106(cards)、#108(chart)、#112(each)。其余 137 行未发现挂载**不能据此断言 Amis 无样式能力**（不少组件样式在共享子控件或 FormItem 壳消费，或 Vamis 尚未接入该样式管道），必须逐刀查 Amis 源码与设计文档。 |
| 未在 RENDERER_DEFS 直接匹配的 type | **5** 行 | #27(popOver)、#29(formitem)、#31(options)、#148(toast)、#152(badge)。`formitem`/`options` 是共享契约行；`popOver`/`toast`/`badge` 走宿主/包装件（样式回退扫描文件：#27→PopOverHost.vue；#29→FormItem.vue；#148→../ToastHost.vue；#152→BadgeHost.vue）。 |
| 面板构建执行可靠性 | 全部有专用 builder 的面板构建调用均成功返回 | 无伪造字段数；个别未来新增类型若构建失败会自动降级为 `待核` 并在检查中可见 |

### 2.3 共享规范键（canonical）与共享 SFC 关系（决定实施单元边界）

**A. 多行共享同一规范 `contract.type` 的组（必须同批、同实施单元，差异用 overlay）：**

- **规范契约单元 `action`**：#16 `action`（CCP-016）、#18 `button`（CCP-018） → 批次 `P-ACT`
- **规范契约单元 `input-date`**：#42 `input-date`（CCP-042）、#43 `input-datetime`（CCP-043）、#86 `input-time`（CCP-086） → 批次 `B-Date1`
- **规范契约单元 `input-date-range`**：#45 `input-date-range`（CCP-045）、#46 `input-datetime-range`（CCP-046） → 批次 `B-Date2`
- **规范契约单元 `input-text`**：#84 `input-text`（CCP-084）、#67 `input-password`（CCP-067） → 批次 `P-IT`
- **规范契约单元 `tpl`**：#138 `tpl`（CCP-138）、#113 `html`（CCP-113） → 批次 `B-DispText`
- **规范契约单元 `office-viewer`**：#126 `office-viewer`（CCP-126）、#127 `office-viewer`（CCP-127） → 批次 `B-DispMedia`

**B. 共享同一 SFC 渲染文件但各有独立 canonical `type` 的组（共享属性片段模块，各自建独立 `contract.type` 契约）：**

- `form/DateRange.vue`：input-date-range(#45)/input-datetime-range(#46)→`input-date-range`；input-month-range(#47)→`input-month-range`；input-quarter-range(#70)→`input-quarter-range`；input-time-range(#87)→`input-time-range`；input-year-range(#95)→`input-year-range`
- `form/InputDate.vue`：input-date(#42)/input-datetime(#43)/input-time(#86)→`input-date`；input-month(#44)→`input-month`；input-quarter(#69)→`input-quarter`；input-year(#94)→`input-year`
- `form/InputFile.vue`：input-file(#55)→`input-file`；input-image(#59)→`input-image`
- `rest/StaticValue.vue`：color(#110)→`color`；number(#124)→`number`

**C. 单行含多个 type 的特殊行：**
- `#3 collapse/collapse-group`：对应 `Collapse.vue` 与 `CollapseGroup.vue` 两个文件；`#111 date/datetime/time/month`：四个 type 均映射 `rest/StaticValue.vue`（且 `date`/`datetime`/`time`/`month` 各为独立 canonical）。一行保留在 155 表内，内部按各 token 核字段与事件差异。

## 3. 平台前置与共享能力规范（G0–G3 平台、P-ACT/P-DIV/P-IT 试点与 G4 共享契约）

> **用户确定的优先级：通用框架未验收前，不启动组件批量迁移** 平台 G0、G1、G2、G3 四批均已验收通过，下一刀为组件试点 P-ACT（#16/#18 保持进行中直至八项 DoD 全过）；平台批不占用 155 组件行。

### 3.1 G0：审计/协议/locale/冲突校验基座（0 组件行）

- **目标**：在任何组件试点前固化审计器、协议与结构校验、索引冲突拒绝、语言资源完整性校验与真实字段核对模板。
- **任务**：
  1. 交付并维护 `scripts/component-contract-plan.mjs`、`pnpm contract:plan` 与 `pnpm contract:plan:check`；校验 155 完整性、编号/type/批次无遗漏、canonical 单元不拆批、平台先于所有试点/推广、CC-06 顺序、批次总数/单元规模与生成文件无漂移。**不接入根 `pnpm test`**。
  2. 复核 `protocol: 1` 与 `createComponentContractQuery`；**显式拒绝索引冲突**：不同契约条目竞争同一 canonical type 或静态 alias 键（含不同 canonical 争同一 alias、同 canonical 重复不同契约）时，冲突 type/alias 返回 `unsupported` 与含 `type`/`path`/`reason` 诊断，绝不后写覆盖，无冲突其他类型仍 `found`；旧 `ACTION_*` 导出与纯入口边界不变。
  3. `validateContract` 结构校验覆盖 `styles`（数组、`className` 非空唯一、`labelKey` 非空、`states`/`capabilities` 枚举合法去重、`selectors` 的 `labelKey`/`selector` 非空且 selector 唯一）与属性 `options`/`defaultValue`（options 数组、labelKey 非空、值标量不重复、defaultValue 标量；合法 `false`/`0`/`''`/`null` 不误杀）。
  4. 交付纯校验 API `validateComponentContractLocales(contract, locales)`：直接读原始 `zh-CN`/`en-US` 语言包（不走 core 中文回退掩盖英文漏译），检查必需包与非空字符串、键集合一致、插值参数集合一致，必需键至少覆盖 properties `labelKey`/`descriptionKey`/`options[].labelKey`、events `eventLabel`/`description`/`strongDesc`/`dataSchema` 递归 `title`、styles `labelKey`/`selectors[].labelKey`、actions `actionLabel`/`description`。纯函数不注册 locale；`getComponentContractLocales` 保持原有 lookup 与宿主普通字符串事件元数据兼容。
  5. 交付 §7.2 真实字段核对模板与 §7.1 任务单模板。
- **验收**：`pnpm contract:plan:check`、editor 契约定向测试（冲突/styles/options/locale 各有 RED→GREEN 证据）与 `pnpm typecheck` 通过；导入 `contracts` 不注册 locale、不拉 SFC/editor。

### 3.2 G1：通用属性适配与解析（0 组件行；boolean/string/enum/readonly + number）

- **已完成平台基线**：布尔/字符串/标量枚举 `auto` 适配器、`contract-property` 显式引用、「其他属性」自动收集与只读项（含当前值不可表示只读保护）、非顶层路径拒绝 auto、A/B 与 B→A→B 保真。
- **本阶段任务（本刀只做 number 属性适配，不做新组件迁移）**：补顶层 `number` + `edit: 'auto'` → `input-number`（`clearValueOnEmpty: true`、受控默认精度保证小数不被截断或挂载改写）；`defaultValue` 仅在当前值为 `undefined` 时作显示提示、绝不写入 Schema；`0`/负数/小数真实写回，清空写 `undefined`/删除字段而非 `0`，undo/redo 精确恢复；当前值为 `NaN`/字符串/对象等不可表示值走已有只读项不字符串化；`object`/`array`/`schema` 即使误配 `auto` 也继续只读保护。通用能力用测试夹具/宿主契约测试验证，不给 Action 增加 `countDown` 等组件专属属性。

| valueType / 形态 | 默认 edit 策略 | 允许 auto 的条件 | 禁止行为 |
|---|---|---|---|
| 顶层 `string`（无模板/对象混用歧义） | `auto` | 运行时按字符串或模板消费，清空可写 `""` 或删字段（按运行时语义选定并测试） | 把 `label` 求值结果或 `title` 回退填回输入框 |
| 顶层 `boolean` | `auto` | 运行时布尔消费，`defaultValue` 仅作缺省提示 | 覆盖显式 `false`、用 `Boolean(x)` 把字符串 `"false"` 当真值不处理 |
| 顶层 `number` | `auto`（G1） | 运行时数字消费，当前值须为有限数字或 undefined；清空写 undefined/删字段 | 把空串强转为 0 写入 Schema、把 NaN 或字符串静默字符串化后覆盖 |
| 标量枚举 `options` | `auto` | `options` 值域来自契约，未知旧枚举值原样保留显示 | 打开面板即把未知值改写成首项 |
| `object` / `array`（复杂配置） | 默认 `custom` 或 `readonly` | 仅有已验证专用编辑器且路径顶层才可 `custom` | 误配 `auto` 时用文本框/数字框编辑或 `JSON.stringify` 写回 |
| `schema`（`body`/`dialog` 子 Schema） | 默认 `custom` 或 `readonly` | 有专用 Schema 选择/编辑面板时 `custom` | 自动文本框编辑 JSON 字符串覆盖子树 |
| 非顶层路径（`style.width`、`themeCss.*`） | 默认 `custom`/`readonly` 或编辑器显式槽位 | 属性路径读写已由适配器专项测试证明无损 | 按扁平 key 写入 Schema 造成嵌套对象污染 |

- **验收**：`number` 0/正数/负数/小数/清空 undefined/undo/redo/defaultValue 不写 Schema 在真实 `SchemaControls` 与 `VamisEditor` + `input-number` DOM 测试通过；`NaN`/字符串当前值与 `object`/`array`/`schema` 误配 auto 走只读；现有 editor 测试全绿。

### 3.3 G2：通用样式解析/构建（0 组件行；Action 最小 styles pilot 仅证平台）

- **状态**：**已完成（通用样式框架与 Action `className` pilot）**；Button 全量样式（含 `iconClassName`）仍在 P-ACT，#16/#18 行保持 `进行中`，组件 TODO 百分比不上调。
- **已交付平台能力**：`packages/vamis-editor/src/style-contract.ts` 提供 `resolveEditorStyles`（请求 type 宿主显式 `styles` 含动态函数与 `[]` → 通用 canonical 宿主 `styles` → 内建 `contract.styles` → `none`；`unsupported` 空样式+诊断；深拷贝并复用组件词包注册）、`CONTRACT_STYLE_REF_TYPE = 'contract-style'` 显式引用与 `composeStyleContractPanel`（复用 `themeBaseGroup`/`themeBaseFieldsSchema`/`singleCssGroup`，`capabilities` 映射与 `padding`/`margin` 独立隐藏，`selectors` → `wrapperCustomStyle[root或selector]`；只向已有 appearance 页自动收集未放置区域并按契约顺序不重复、支持 `exclude`、重复/丢失/手写冲突诊断与重组合幂等，稳定 `__editorId` 基于 className/用途）与 `localizeStyleContractPanel`（同实例切 locale 更新样式组 title、selector label、能力与状态标题，保持 rightTab/选中/collapse/Schema/undo）。`PluginInterface`/`BasePlugin` 增可选 `styles`，Manager 建 `pluginStyles` 索引并提供 `getPluginStyles`/`getStyleContractDiagnostics`；`buildPanelBody`/`panelBodyForType` 无 Manager 默认组合样式，`composeContractProperties: false` 保持未组合基础布局。`index.ts` 导出公共 API，`contracts` 纯入口边界不变。
- **Action 平台最小 pilot 边界（已执行）**：`ACTION_CONTRACT.styles` 仅声明 `className` 一个区域（`default`/`hover`/`active`、`font`/`background`/`border`/`padding`/`margin`/`radius`、根 `.vamis-button` isRoot 与 `span` 两个 selector，zh-CN/en-US 齐全）。`buildButtonPanel` 已删除对应手写 `themeBaseGroup` 与 `singleCssGroup`，改为携带 `iconSize` 手写 `extra` 的 `contract-style` 引用；`level`/`activeLevel`/`size` 不动，全面板 className 基础组与 `自定义样式` 组、root/span 编辑器各一份。本刀**未迁 `iconClassName`**（仅保留原 `themeCss.iconClassName.iconSize` 附加字段），未改 `Action.vue` 运行时映射，未迁 Button 剩余复杂属性，#16/#18 均保持 `进行中` 并在 P-ACT 收口。
- **验收结果**：通用夹具与 Action 单元/宿主/VamisEditor 测试随 editor 全量 **465/465** 通过（原 446 全保留），`pnpm typecheck` **0**；契约与词包 A/B 实验（仅 B 契约+词包新增未在布局引用的 `accentSurfaceClassName` 区域）在独立 fixture 上验证 A 不出现、B 自动出现一次并中英文切换，`ThemeColorControl` 写 `themeCss` 经真实 `useCustomStyle` 驱动目标 DOM class 与 `<style>` 注入。真实 Chromium（Playwright）实测 `getComputedStyle`：Action 按钮背景 `rgb(255, 255, 255)` → `rgb(26, 43, 60)`、undo 回白且去 class、redo 恢复且保留 `<style>` 规则，切英文组/选择器/能力标题更新而 Schema 与计算样式不变；fixture 背景 `rgba(0, 0, 0, 0)` → `rgb(26, 43, 60)` 同样通过 undo/redo 与 locale 保持验证。最终随通用框架收口复核根 `pnpm test` **3082/3082** 通过。

### 3.4 G3：通用运行时 i18n 与漂移守卫（0 组件行）

- **状态**：**已完成（平台机制与 Action 兜底验证；完整 Button 仍归 P-ACT）**。
- **通用运行时语言资源机制**：`packages/vamis/src/component-runtime-locale.ts` 提供 `registerComponentRuntimeLocales(pack)` 与 `translateComponentRuntime(env, key, options)`，组件显式传同目录语言包，按资源包对象身份 + 规范化 locale（core `normalizeLocale`）去重调用 `extendLocale(locale, messages, false)`；宿主预置键不被覆盖、宿主后续 `extendLocale`（默认 cover=true）可覆盖且再次挂载不复活已删覆盖，`env.translate` 显式优先，支持 `data` `{{}}` 插值与缺失 key 回退（`env.translate` 未命中再经 `makeTranslator(env.locale)` 回退，随后 `fallbackKey`/`fallback`，最终回退 key）。不依赖 editor/`event-locale.ts`、不 import SFC/`register.ts`，`contracts` 纯入口不注册任何语言、不引入 helper，无全量语言包副作用注册。
- **Action 平台验证载体**：`Action.vue` setup 显式调用 `registerComponentRuntimeLocales(ACTION_EVENT_LOCALES)`；两处 catch 的非 `Error` 兜底统一为稳定 key `Action.runtime.failed`（zh-CN「操作失败」、en-US「Operation failed」，均在 `Action.locale.ts`），`Error.message` 原样保留、用户 `confirmText` 不覆盖。独立 Vue `VamisRoot`、SDK `vamis.embed`（初始 en、`updateProps` zh↔en、双实例隔离）、lazy 按需分块（加载 Action 前 key 未注册、加载后自动翻译、无需 editor）与 `VamisEditor` 同实例 zh→en→zh 均已用真实点击与真实 `env.notify` 验证；历史已入队 toast 不做 retroactive 改写声明，仅断言新触发通知跟随语言。未迁 `iconClassName`、P-ACT 复杂属性或 Button 其他运行时文案。
- **漂移守卫**：`scripts/component-contract-drift.mjs` 纯评估器接入 `scripts/component-contract-plan.mjs` 与 `--check`，对真实漂移 `exit 1`；漏 en key、重复面板 auto 字段、失效/重复 `contract-style` 引用、契约 style 指向运行时扫描不到的挂载、事件回退 legacy/generic 均经夹具测试证明失败。覆盖与不能覆盖范围见 §5.3。
- **验收结果**：editor 全量 **476/476**（原 **465** 全保留，新增 11 条）通过，SDK 全量 **1037/1037**（含本刀新增 12 条通用 helper/宿主/embed/lazy 测试）通过，`pnpm typecheck` **0**，`pnpm contract:plan:check` 通过（found canonical 1、内建专用面板类型 2、属性/样式/事件 4/1/3、运行时挂载待核 0）。`pnpm sdk:build` 后真实 Chromium 加载 `dist/sdk.js` 实测：宿主预置 `Browser host preset` 保留、A/B 双实例分别稳定 `操作失败`/`Operation failed`、`updateProps` zh↔en 跟随、`Error` 原样为 `dist-exact-message`、pageerror 0；浏览器脚本经 stdin 执行、本地静态服务与临时目录测试产物均已清理/不入库。最终根 `pnpm test` **3082/3082** 通过。

### 3.5 P-ACT / P-DIV / P-IT：平台之后的三组组件试点（G0–G3 全验收后才允许启动）

- **P-ACT（#16 `action` + #18 `button`，同一 canonical `action` 单元，2 行 1 单元，当前状态 `进行中`）**：平台完成之后收口 Button 组件自身范围：
  1. **CC-04b 复杂属性收尾（原误列平台必需项，现归入 P-ACT）**：迁移 tooltip、badge、二次确认（confirmText/位置/类型）等剩余复杂属性；复用 G1 通用适配，需专用布局的用 `contract-property` 引用并删手写重复清单。
  2. **运行时 i18n 与样式全量收口**：G3 通用运行时 i18n 机制与 `Action.runtime.failed` 兜底已在 VamisRoot/SDK/lazy/双实例/VamisEditor 验证；P-ACT 核对 Button 是否还有其余内置运行时文案需接入并回归 G3 机制，完成 CC-05 全量 `styles`（`iconClassName` 与完整 `styles`、default/hover/active 等真实状态与 selectors，保持 `themeCss`/`wrapperCustomStyle` 形状）。G2/G3 平台验证不等于 Button 收口。
  - **验收**：Button 单元八项 DoD（§5.1）全部通过；此前 #16/#18 始终保持 `进行中`。
- **P-DIV（#4 `divider`，1 实施单元）**：轻/中 M 级非表单项试点。`Divider.vue` 已有 `useCustomStyle` 挂载，验证 G2 通用样式构建器在非 Button 组件上的落地、无 legacy 事件（generic 起步）情况下按 Amis 核对真实事件，以及基线外观面板与契约面板合并去重。实测并记录实际 AI 分钟。
- **P-IT（#84 `input-text` + #67 `input-password`，同一 canonical `input-text` 单元，2 行 1 单元）**：
  - `input-password` 在 `RENDERER_DEFS` 是 `input-text` 的静态 alias，两行共享 `contract.type = 'input-text'` 规范契约；`input-password` 专有 `revealPassword` 等属性与 `review`/`encrypt` 事件用场景 overlay/请求 type 策略限定，不污染普通 `input-text`。
  - 完成 **CC-06 第 1 步 `input-text` 事件契约**：核 `change/focus/blur` 与 `INPUT_TEXT_EVENTS` 中 `review/encrypt` 的真实派发与 payload，补齐真实支持的事件，删除 `TYPE_EVENTS['input-text']` 与 `BUILTIN_PLUGIN_EVENTS['input-text']`，泛化 `event-actions.ts` 写死 `button`/`action` 的 canonical 继承并保留 `submit`/`reset` 回退。
  - 沉淀 FormItem 共享需求（label/description/remark/required/validations/labelWidth/horizontal/size/disabled 等）作为 G4 输入；广泛表单项推广一律等 G4。
- **组件推广放行闸门**：P-IT 验证完成后才执行 **G4 共享 FormItem/Options/Control 契约**；G4 全绿并回归 InputText 后，才允许启动 `B-*` 批量推广。

### 3.6 G4：共享 FormItem / Options / Control 契约（#29 formitem、#31 options、#30 control）

- **`formitem`（#29）**：声明 FormItem 外壳共享属性片段/契约工厂（`name/label/placeholder/description/labelRemark/remark/required/disabled/readonly/visibleOn/disabledOn/validateApi/validateOnChange/size/horizontal/labelWidth/labelAlign` 等，以运行时 `FormItem.vue`/`formContext.ts` 与 Amis FormItem 逐项核对后定稿）；表单项控件的规范契约通过共享片段组装自身 `properties`（每个组件契约仍是完整自包含的 `properties` 数组或经确定性纯函数展开），面板合并公共组按稳定 `__editorId` 去重。`static` 与 `validations` 复杂对象走 `custom`/`readonly`。
- **`options`（#31）**：抽取 Options 共享属性片段（`options`/`source`/`labelField`/`valueField`/`multiple`/`joinValues`/`extractValue`/`delimiter`/`searchable`/`searchApi`/`filterOption`/`clearable` 等，以 `optionsControl.ts`/`options.ts` 与各控件差异核实），形成可被 Select/Checkboxes/Picker/Tree/Transfer 契约复用的纯函数，不建全局可变共享数组引用。
- **`control`（#30）**：表单项包裹控件契约，复用 FormItem 片段并核专属包裹字段。
- **验收**：共享片段在 InputText（P-IT 回归）+ 至少 2 个差异较大的选择器/输入组件夹具上验证无字段重复、无交叉污染；`object`/`array` Options 配置走已验证 `custom` 或只读边界；通过后才放行 `B-*` 批次。

### 3.7 跨阶段共享平台技术规则（所有批次必须遵守）

- **契约文件与出口**：规范组件同目录建 `<Name>.meta.ts`（纯数据、无注册副作用、不 import `.vue`/editor）与 `<Name>.locale.ts`（zh-CN/en-US 与纯本地化函数）；`contracts.ts` 的 `DEFAULT_ENTRIES` 只收录规范契约（如 `contract.type = 'action'` 收录一次，`button` 由 alias 索引命中，不再单独加 `button` 条目）。同一 canonical 的 3 个日期行或 2 个 KV/Office 场景不得产生两份同名 `type` 契约条目。
- **纯入口与包边界**：`contracts` 子路径不得拉入 SFC、`register.ts` 或 editor；组件运行时语言包只随对应组件懒加载注册，不进全量 contracts 首屏索引；不引入新的 i18n 库或第二套 locale 状态。改 exports/构建入口后必须跑 `pnpm build` 与 `pnpm preview:size`。
- **共享事件解析**：`resolveEditorEvents` 的优先级保持「请求 type 宿主显式（含动态函数与显式 `[]`）→ 允许继承的规范 type 宿主显式 → 内建契约 → legacy（含 submit 类型回退）→ generic（仅未接管回退）」。将写死的 `button`/`action` canonical 继承改为按 `getComponentContract` 返回的 `canonicalType` 泛化时，必须保留场景策略（`input-password`/`submit`/`reset` 等不盲目复制全部主类型事件或属性），且已删 legacy 项不得经 `BUILTIN_PLUGIN_EVENTS`、`EVENT_LOOKUP` 或 `GENERIC_EVENTS` 复活成新增可选项。
- **组件专有动作与 `dataSchema`**：通用动作继续由全局动作系统提供；组件专有动作只有运行时真实支持 `doAction` 调用时才写进契约 `actions`（当前全组件未迁，属于每刀核对项）。`dataSchema` 已可本地化但事件 UI 变量提示尚未全消费——契约先保证 `dataSchema` 结构与真实 payload 一致，不声称面板变量提示已自动生效，若面板已支持提示则加真实路径测试。
- **`TYPE_CATALOGS` 与种子定位**：`TYPE_CATALOGS` 服务于 core `registerRenderer` 智能感知/补全与文档提示，不是右侧面板能力真源。本计划只要求删除 **editor 侧** 重复能力清单；不要在某组件契约切片里顺手删除种子表字段导致 schema 补全测试失败（若 G0 决定后续收敛种子与契约的关系，单独立项并跑 core 测试）。

## 4. 批次划分、执行顺序与并行规则

### 4.1 执行总顺序与显式调序理由

```text
G0 平台：审计/协议/locale/冲突校验
  → G1 平台：通用属性适配与解析（boolean/string/enum/readonly + number）
  → G2 平台：通用样式解析/构建（Action 最小 styles pilot 仅证平台，不收口 Button）
  → G3 平台：通用运行时 i18n 与漂移守卫（以上四批全过才放行组件试点）
  → P-ACT 组件试点：Button/Action 同一单元收口（CC-04b 复杂属性 + i18n/样式收口，2 行，保持进行中直至 DoD 全过）
  → P-DIV 组件试点：轻/中 Divider
  → P-IT 组件试点：InputText XL（含 alias input-password 同单元；CC-06 input-text）
  → G4 共享契约：FormItem / Options / Control（P-IT 之后）
  → 布局/功能（B-L01 → B-L02 → B-F01）
  → 基础表单（B-FormCore [CC-06 form] → B-FormB1 → B-FormB2）
  → Options 家族（B-Opt1 → B-Opt2 → B-Opt3）
  → 日期家族（B-Date1 → B-Date2）
  → 展示（B-DispText → B-DispBadge → B-DispChart → B-DispCard → B-DispMedia）
  → 反馈/其他（B-Feed1 → B-Feed2 → B-Overlay Dialog/Drawer）
  → 重型枢纽：页面/服务/应用（B-PageSvc [CC-06 page]）→ 表格族（B-TABLE）→ CRUD（B-CRUD [CC-06 crud]）
    → 重型编辑器 / 上传 / 组合向导 / 键值 / 条件与 Schema 构建器（B-Editor … B-Builder）
```

**相对家族默认顺序的显式调整及理由（均可由 `--check` 验证）：**

0. **用户确定的优先级调序：平台 G0–G3 先于一切组件试点，Button 剩余复杂属性移出平台必需项**：按用户最新指令，先完成 G0（审计/协议/locale/冲突校验）、G1（number 通用属性适配）、G2（通用样式构建，Action 仅最小 styles pilot）、G3（通用运行时 i18n 与漂移守卫）四个 0 组件行平台批，再进入 P-ACT（action/button 同一单元，保持 `进行中`）、P-DIV、P-IT；`P-IT` 之后才进入共享 FormItem/Options/Control（改名 G4，避免与平台 G3 重号）。`--check` 断言批次总数 35、平台批为前四批且 `rows` 为空、所有非平台批均在 G3 之后、推广批均在 G4 之后。
1. **`input-password`（#67）并入 `P-IT` InputText XL 试点批**：按 TODO 分类它原可排后面，但 `RENDERER_DEFS` 将 `input-password` 定义为 `input-text` 的静态 alias，共享规范契约键 `input-text`。若拆到后续批次，一旦 `input-text` 契约入索引，`input-password` 会立刻经 alias 命中部分契约而出现属性/事件半迁移。故将两行作为同一实施单元在 `P-IT` 一次闭环（CC-06 第 1 步 `input-text` 也在此完成）。
2. **`page`（#1）不放在早期「布局/功能」批，而与 `service`/`app` 组成 `B-PageSvc` 重型枢纽批放在 `form` 之后、`crud` 之前**：CC-06 硬约束要求事件契约顺序 `input-text → form → page → crud`，同时要求每组件按垂直切片干净收口、避免长期双真源。把页面/服务/应用三个数据域/容器枢纽作为 heavy 批（3 单元）排在 `B-FormCore`（CC-06 `form`）之后，既严格满足 `form < page`，也让 `page` 与 XL/L 枢纽同组，不拆开 `page` 的属性与事件两半。`page` 批次前置声明 `B-FormCore`，执行表顺序也严格位于 `form` 之后。
3. **表格族 `B-TABLE` 排在 `page` 之后、`B-CRUD` 之前**：`crud` 强依赖表格列模型与分页/选择契约，`table/table2/table-view` 先行共享列契约可减少 CRUD 返工；CC-06 只约束到 `crud`（此时 `input-text < form < page < crud` 依然严格递增）。`Dialog/Drawer`（`B-Overlay`）作为反馈分类的重型弹层容器标 `heavy`（2 单元）放在「反馈/其他」阶段尾部，不受常规批 4–12 下限限制。

### 4.2 批次总览表

- 估算口径（纯 AI 编码执行）：全计划所有批次（含 G0–G3 平台批）统一为 **「审计后待测 / 按批次记录实际 AI 分钟」**，不预填日历工期类数字；实测结果回写到 §7.3 的 `实际 AI 分钟` 列。
- `kind` 规则：`normal` = 常规推广批（每批 **4–12 个实施单元**，本计划全部满足）；`heavy` = 重型批（每批 **1–3 个实施单元**，重型单独或 2–3 个）；`platform`（G0–G3，均 0 组件行）、`pilot`（P-ACT 2 行 / P-DIV 1 行 / P-IT 2 行，各 1 实施单元）、`shared-contract`（G4）为平台、试点与共享契约特例（单元数见下表）。

| 顺序 | 批次 ID | 阶段 | kind | 主题 | 行数 | 实施单元数 | 状态分布（未/进/完/阻） | 前置批次 | 建议 lanes |
|---:|---|---|---|---|---:|---:|---|---|---|
| 1 | G0 | 平台前置 | platform | G0 审计/协议/locale/冲突校验基座 | 0 | 0 | 0/0/0/0 | — | 1（平台基线先行） |
| 2 | G1 | 通用属性适配 | platform | G1 通用属性适配与解析（已有 boolean/string/enum/readonly + number） | 0 | 0 | 0/0/0/0 | G0 | 1（property-contract.ts 串行） |
| 3 | G2 | 通用样式构建 | platform | G2 通用样式解析/构建（已完成：通用框架 + Action 最小 styles pilot） | 0 | 0 | 0/0/0/0 | G1 | 1 |
| 4 | G3 | 通用运行时i18n | platform | G3 通用运行时 i18n 与漂移守卫（已完成：平台机制 + Action 兜底验证） | 0 | 0 | 0/0/0/0 | G2 | 1 |
| 5 | P-ACT | Button/Action试点 | pilot | P-ACT Button/Action 组件试点收口（action/button 同一 canonical 单元） | 2 | 1 | 0/2/0/0 | G3 | 1（同一 canonical 单元不拆 lane） |
| 6 | P-DIV | 轻/中试点 | pilot | 轻/中试点：Divider | 1 | 1 | 1/0/0/0 | G3 | 1 |
| 7 | P-IT | InputText XL 试点 | pilot | InputText XL 试点（含 canonical 别名行 input-password，CC-06 第 1 步） | 2 | 1 | 2/0/0/0 | P-DIV | 1（同 canonical input-text 单元 2 行必须同 lane） |
| 8 | G4 | 共享契约 | shared-contract | 共享 FormItem / Options 契约（含 Control 包裹契约） | 3 | 3 | 3/0/0/0 | P-IT | 1–2（FormItem 与 Options 两族可并行，共享 schema 值片段串行） |
| 9 | B-L01 | 布局/功能 | normal | 布局：基础容器与盒布局 | 8 | 8 | 8/0/0/0 | G4 | 2–3 |
| 10 | B-L02 | 布局/功能 | normal | 布局：折叠/页签/门户/分页 | 5 | 5 | 5/0/0/0 | G4 | 2 |
| 11 | B-F01 | 布局/功能 | normal | 功能：按钮组/工具栏/面包屑/自定义/下拉/导航/浮层提示 | 9 | 9 | 9/0/0/0 | G4 | 2–3 |
| 12 | B-FormCore | 基础表单 | heavy | 基础表单枢纽：Form / FieldSet / Group（CC-06 第 2 步） | 3 | 3 | 3/0/0/0 | G4 | 1–2（Form 契约与布局子件分组串行） |
| 13 | B-FormB1 | 基础表单 | normal | 基础表单：隐藏/UUID/多行/数字/开关/勾选/单选/静态/颜色 | 9 | 9 | 9/0/0/0 | G4 | 2–3 |
| 14 | B-FormB2 | 基础表单 | normal | 基础表单：数组/公式/评分/滑块/频率/签名/验证码/子表单/输入组合 | 10 | 10 | 10/0/0/0 | B-FormCore | 2–3 |
| 15 | B-Opt1 | Options 家族 | normal | Options：Select/复选/单选/按钮点选/列表/图表单选/标签/矩阵勾选 | 8 | 8 | 8/0/0/0 | G4 | 2–3 |
| 16 | B-Opt2 | Options 家族 | normal | Options 延伸：Picker/城市/树选择/级联/嵌套选择/地理位置 | 7 | 7 | 7/0/0/0 | B-Opt1 | 2–3 |
| 17 | B-Opt3 | Options 家族 | normal | Options：穿梭器家族（Transfer / Picker / TabsTransfer） | 4 | 4 | 4/0/0/0 | B-Opt1 | 2 |
| 18 | B-Date1 | 日期家族 | normal | 日期：单日期核心（含 datetime/time alias）与月/季/年 | 6 | 4 | 6/0/0/0 | G4 | 1–2（input-date canonical 组同 lane，月/季/年可第二 lane 串行共享片段） |
| 19 | B-Date2 | 日期家族 | normal | 日期：范围核心（含 datetime-range alias）与月/季/年/时间范围 | 6 | 5 | 6/0/0/0 | B-Date1 | 1–2 |
| 20 | B-DispText | 展示 | normal | 展示：模板(含 html alias)/代码/JSON/Markdown/日期展示/链接/映射/标记/搜索框 | 10 | 9 | 10/0/0/0 | G4 | 2–3 |
| 21 | B-DispBadge | 展示 | normal | 展示：颜色/数字/图标/二维码/条码/标签/状态/进度 | 8 | 8 | 8/0/0/0 | G4 | 2–3 |
| 22 | B-DispChart | 展示 | normal | 展示：图表/迷你图/步骤/属性表/时间线/形状/滑动展示/日历 | 8 | 8 | 8/0/0/0 | G4 | 2–3 |
| 23 | B-DispCard | 展示 | normal | 展示：卡片/卡片组/列表/轮播/循环/宫格导航 | 6 | 6 | 6/0/0/0 | G4 | 2 |
| 24 | B-DispMedia | 展示 | normal | 展示：图片/图片集/视频/iframe/实时日志/Office(双行)/PDF 预览 | 8 | 7 | 8/0/0/0 | G4 | 2 |
| 25 | B-Feed1 | 反馈/其他 | normal | 反馈与其他：Alert/Spinner/Toast/角标/头像 | 5 | 5 | 5/0/0/0 | G4 | 2 |
| 26 | B-Feed2 | 反馈/其他 | normal | 其他：音频/任务操作/自定义元素/Schema 内嵌(amis) | 4 | 4 | 4/0/0/0 | G4 | 2 |
| 27 | B-Overlay | 反馈/其他 | heavy | 重型弹层容器：Dialog / Drawer | 2 | 2 | 2/0/0/0 | G4 | 1–2（共享 Overlay 片段先串行抽取） |
| 28 | B-PageSvc | 重型表格/CRUD/编辑器/枢纽 | heavy | 页面/服务/应用枢纽：Page / Service / App（CC-06 第 3 步） | 3 | 3 | 3/0/0/0 | B-FormCore | 2（page 单 lane；service/app 第二 lane，共享页面区域片段串行） |
| 29 | B-TABLE | 重型表格/CRUD/编辑器/枢纽 | heavy | 表格族：Table / Table2 / TableView | 3 | 3 | 3/0/0/0 | G4, B-FormCore | 2（共享列模型契约先串行，table/table2 与视图分 lane） |
| 30 | B-CRUD | 重型表格/CRUD/编辑器/枢纽 | heavy | CRUD 枢纽（CC-06 第 4 步收口） | 1 | 1 | 1/0/0/0 | B-TABLE, B-PageSvc | 1–2（同一 CRUD 单元内按能力垂直切片串行） |
| 31 | B-Editor | 重型表格/CRUD/编辑器/枢纽 | heavy | 重型编辑器：代码编辑器 / Diff 编辑器 / 富文本 | 3 | 3 | 3/0/0/0 | G4, B-FormCore | 2（editor 与 diff-editor 共享 Monaco 片段串行，富文本另 lane） |
| 32 | B-Upload | 重型表格/CRUD/编辑器/枢纽 | heavy | 重型上传：文件 / 图片 / Excel 解析 | 3 | 3 | 3/0/0/0 | G4 | 2（input-file/input-image 共享上传片段串行，excel 另 lane） |
| 33 | B-Combo | 重型表格/CRUD/编辑器/枢纽 | heavy | 重型组合与向导：Combo / InputTable / Wizard | 3 | 3 | 3/0/0/0 | B-FormCore, B-TABLE | 2–3（各自独立 canonical 单元，共享嵌套行片段先抽） |
| 34 | B-KV | 重型表格/CRUD/编辑器/枢纽 | heavy | 重型键值：InputKV / InputKVS | 2 | 2 | 2/0/0/0 | B-FormCore | 1（共享键值契约片段集中建设） |
| 35 | B-Builder | 重型表格/CRUD/编辑器/枢纽 | heavy | 条件与 JSON Schema 构建器：ConditionBuilder / JsonSchema / JsonSchemaEditor | 3 | 3 | 3/0/0/0 | G4, B-FormCore | 2（condition-builder 单 lane，json-schema 两行共享片段另 lane） |

### 4.3 各批次执行要点与覆盖组件（按批次顺序）

- **G0｜G0 审计/协议/locale/冲突校验基座**（0 行 / 0 单元，前置：无）
  - 组件：平台任务，不占 155 组件行
  - 重点：固化 component-contract-plan.mjs 与 --check、契约 protocol/styles/options/defaultValue 结构校验、索引 type/alias 冲突显式拒绝、zh-CN/en-US locale 完整性纯校验 API 与真实字段核对任务单模板。
- **G1｜G1 通用属性适配与解析（已有 boolean/string/enum/readonly + number）**（0 行 / 0 单元，前置：G0）
  - 组件：平台任务，不占 155 组件行
  - 重点：在已有 boolean/string/enum/readonly 与显式 contract-property 引用之上补顶层 number 自动适配（input-number、defaultValue 仅作 undefined 提示不写 Schema、清空写 undefined/删字段而非 0、NaN/字符串当前值只读保护），object/array/schema 即使误配 auto 也继续只读保护。
- **G2｜G2 通用样式解析/构建（已完成：通用框架 + Action 最小 styles pilot）**（0 行 / 0 单元，前置：G1）
  - 组件：平台任务，不占 155 组件行
  - 重点：已落地通用「styles 契约 → 外观区域/状态/能力控件」解析/组合/本地化（resolveEditorStyles / composeStyleContractPanel / localizeStyleContractPanel、contract-style 引用、Manager/插件 styles 与无 Manager 组装）与 A/B 升级验收；Action 仅声明 className 最小 styles pilot（iconSize extra 经 ref.extra 原位保留），不占 #16/#18 组件行也不改其状态；iconClassName、其余样式选择器与 Button 剩余复杂属性归 P-ACT。
- **G3｜G3 通用运行时 i18n 与漂移守卫（已完成：平台机制 + Action 兜底验证）**（0 行 / 0 单元，前置：G2）
  - 组件：平台任务，不占 155 组件行
  - 重点：已落地 component-runtime-locale.ts（pack 身份+规范化 locale 去重 extendLocale(..., false)、env.translate 优先/插值/缺失回退）与 Action.vue setup 自注册和两处非 Error 兜底 Action.runtime.failed；--check 接入 found canonical 契约/locale/索引/唯一性、真实面板与 Manager、样式挂载/引用、事件 contract 来源与 legacy 去重漂移守卫，并写明覆盖/不能覆盖范围。
- **P-ACT｜P-ACT Button/Action 组件试点收口（action/button 同一 canonical 单元）**（2 行 / 1 单元，前置：G3）
  - 组件：`action`(#16)、`button`(#18)
  - 重点：在 G0–G3 平台阶段全部完成后收口 Button 组件单元：迁移 tooltip、badge、二次确认（confirmText/位置/类型）等剩余复杂属性，核运行时内置文案接入与 CC-05 完整样式契约，八项 DoD 全过后 #16/#18 才一起改为已完成。
- **P-DIV｜轻/中试点：Divider**（1 行 / 1 单元，前置：G3）
  - 组件：`divider`(#4)
  - 重点：M 级非表单项验证通用属性适配与 G2 样式构建器在已有 useCustomStyle 挂载组件上的全闭环，实测非 Button 组件边际 AI 分钟。
- **P-IT｜InputText XL 试点（含 canonical 别名行 input-password，CC-06 第 1 步）**（2 行 / 1 单元，前置：P-DIV）
  - 组件：`input-text`(#84)、`input-password`(#67)
  - 重点：input-text 与 alias input-password 共享 canonical `input-text` 契约并做场景 overlay；完成 CC-06 第 1 步 input-text 事件契约（厘清 INPUT_TEXT_EVENTS 中 review/encrypt 的真实归属），沉淀 FormItem 共享需求供 G4 抽取。
- **G4｜共享 FormItem / Options 契约（含 Control 包裹契约）**（3 行 / 3 单元，前置：P-IT）
  - 组件：`formitem`(#29)、`control`(#30)、`options`(#31)
  - 重点：在平台 G0–G3 与试点 P-ACT/P-IT 验证后抽取共享契约：formitem 外壳/校验/布局契约、options 值序列化/选项/搜索/source 契约、control 包裹契约；对 P-IT 的 input-text 做 FormItem 复用回归。广泛表单项必须在本阶段之后。
- **B-L01｜布局：基础容器与盒布局**（8 行 / 8 单元，前置：G4）
  - 组件：`container`(#2)、`flex`(#5)、`grid`(#6)、`grid-2d`(#7)、`hbox`(#8)、`panel`(#11)、`wrapper`(#13)、`switch-container`(#15)
  - 重点：container/panel 与 flex/grid/grid-2d/hbox/wrapper/switch-container；注意 grid 列、switch-container 等嵌套样式与区域 className 挂载，区分容器 children 子 Schema 为 custom/readonly。
- **B-L02｜布局：折叠/页签/门户/分页**（5 行 / 5 单元，前置：G4）
  - 组件：`collapse/collapse-group`(#3)、`pagination`(#9)、`pagination-wrapper`(#10)、`tabs`(#12)、`portlet`(#14)
  - 重点：collapse/collapse-group 一行含两个 canonical type（共享折叠族但分别建契约键或明确关联）；tabs 含 panelControlClassName 等子项样式；pagination 与 pagination-wrapper 分页属性对齐。
- **B-F01｜功能：按钮组/工具栏/面包屑/自定义/下拉/导航/浮层提示**（9 行 / 9 单元，前置：G4）
  - 组件：`button-group`(#19)、`breadcrumb`(#20)、`custom`(#21)、`dropdown-button`(#22)、`nav`(#24)、`anchor-nav`(#25)、`tooltip-wrapper`(#26)、`popOver`(#27)、`button-toolbar`(#33)
  - 重点：button-group 与 button-toolbar 共享按钮组片段；dropdown-button 复用按钮契约注意 alias/宿主覆盖；nav/breadcrumb/anchor-nav 树形 items 用 custom；tooltip-wrapper/popOver 浮层属性与宿主 DOM 核对；custom 的脚本属性走 readonly/custom 与 trusted 边界。
- **B-FormCore｜基础表单枢纽：Form / FieldSet / Group（CC-06 第 2 步）**（3 行 / 3 单元，前置：G4）
  - 组件：`form`(#28)、`fieldset`(#53)、`group`(#57)
  - 重点：form 为表单枢纽，同步完成 CC-06 第 2 步 form 事件契约（11 个 legacy 事件逐一核对真实派发与 payload 后删 TYPE_EVENTS.form）；fieldset/group 复用 FormItem 组布局片段。
- **B-FormB1｜基础表单：隐藏/UUID/多行/数字/开关/勾选/单选/静态/颜色**（9 行 / 9 单元，前置：G4）
  - 组件：`checkbox`(#36)、`input-color`(#39)、`hidden`(#58)、`uuid`(#63)、`input-number`(#66)、`radio`(#71)、`switch`(#80)、`static`(#81)、`textarea`(#85)
  - 重点：广泛表单项第一批，全面复用 G4 FormItem 契约（label/remark/校验/状态组）；switch/checkbox/radio 的 trueValue/falseValue 与 accepts 哨兵；static 静态展示与 FormItem staticSchema 联动；input-number 精度/单位字符串处理。
- **B-FormB2｜基础表单：数组/公式/评分/滑块/频率/签名/验证码/子表单/输入组合**（10 行 / 10 单元，前置：B-FormCore）
  - 组件：`input-array`(#32)、`input-formula`(#50)、`formula`(#56)、`input-group`(#60)、`input-rating`(#74)、`input-range`(#75)、`input-repeat`(#76)、`input-sub-form`(#79)、`input-signature`(#98)、`input-verification-code`(#99)
  - 重点：input-formula/formula 公式编辑器走 custom 控件；input-range 单/双滑块值类型；input-sub-form 与 input-group 的子 Schema/Form 嵌套用 custom 或路径条件显隐，不字符串化。
- **B-Opt1｜Options：Select/复选/单选/按钮点选/列表/图表单选/标签/矩阵勾选**（8 行 / 8 单元，前置：G4）
  - 组件：`button-group-select`(#34)、`checkboxes`(#37)、`list-select`(#61)、`matrix-checkboxes`(#64)、`radios`(#72)、`chart-radios`(#73)、`select`(#78)、`input-tag`(#83)
  - 重点：全面复用 G4 Options 契约（options/source/valueField/labelField/multiple/joinValues/searchApi 等共享片段）+ FormItem 契约；选项编辑器 list-items 保留专用控件，事件迁移需逐组件核运行时派发（generic 不算已迁）。
- **B-Opt2｜Options 延伸：Picker/城市/树选择/级联/嵌套选择/地理位置**（7 行 / 7 单元，前置：B-Opt1）
  - 组件：`chained-select`(#35)、`input-city`(#38)、`location-picker`(#62)、`nested-select`(#65)、`picker`(#68)、`input-tree`(#92)、`tree-select`(#93)
  - 重点：tree-select/input-tree/nested-select/chained-select 的树与路径值序列化差异；picker 弹窗内嵌 CRUD 是 Schema 嵌套使用（CRUD 面板契约在 B-CRUD 迁）；input-city/location-picker 数据格式对象边界。
- **B-Opt3｜Options：穿梭器家族（Transfer / Picker / TabsTransfer）**（4 行 / 4 单元，前置：B-Opt1）
  - 组件：`transfer`(#88)、`transfer-picker`(#89)、`tabs-transfer`(#90)、`tabs-transfer-picker`(#91)
  - 重点：4 个穿梭器共享穿梭/面板/分页/检索契约片段；Transfer 族与 Options 值契约叠加；picker 型穿梭保留弹层配置 custom 分组。
- **B-Date1｜日期：单日期核心（含 datetime/time alias）与月/季/年**（6 行 / 4 单元，前置：G4）
  - 组件：`input-date`(#42)、`input-datetime`(#43)、`input-time`(#86)、`input-month`(#44)、`input-quarter`(#69)、`input-year`(#94)
  - 重点：42/43/86 三行共享 canonical `input-date` 契约（datetime/time 为 alias + 格式场景 overlay）；44/69/94 各自独立 canonical type 但共用 InputDate.vue，复用日期属性片段；核对 format/valueFormat/日期边界值。
- **B-Date2｜日期：范围核心（含 datetime-range alias）与月/季/年/时间范围**（6 行 / 5 单元，前置：B-Date1）
  - 组件：`input-date-range`(#45)、`input-datetime-range`(#46)、`input-month-range`(#47)、`input-quarter-range`(#70)、`input-time-range`(#87)、`input-year-range`(#95)
  - 重点：45/46 共享 canonical `input-date-range`；其余 4 个独立 canonical 共用 DateRange.vue；数组区间值 format/separator/范围限制与 joins 行为逐字段实测。
- **B-DispText｜展示：模板(含 html alias)/代码/JSON/Markdown/日期展示/链接/映射/标记/搜索框**（10 行 / 9 单元，前置：G4）
  - 组件：`code`(#109)、`date/datetime/time/month`(#111)、`tpl`(#138)、`html`(#113)、`json`(#119)、`link`(#120)、`mapping`(#123)、`markdown`(#125)、`remark`(#134)、`search-box`(#135)
  - 重点：138/113 共享 canonical `tpl` 契约（html 为 alias，禁止另建 html 契约键）；111 一行含 date/datetime/time/month 四 type 同 SFC 合并审计；code/markdown/json 的转义与 trusted 边界；mapping 的映射表 object custom。
- **B-DispBadge｜展示：颜色/数字/图标/二维码/条码/标签/状态/进度**（8 行 / 8 单元，前置：G4）
  - 组件：`color`(#110)、`icon`(#114)、`number`(#124)、`progress`(#129)、`qrcode`(#132)、`barcode`(#133)、`status`(#137)、`tag`(#139)
  - 重点：110 color 与 124 number 共用 rest/StaticValue.vue（与日期展示同 SFC 不同 canonical，复用格式化片段）；icon/tag/status/progress 的状态色与主题 token 样式契约。
- **B-DispChart｜展示：图表/迷你图/步骤/属性表/时间线/形状/滑动展示/日历**（8 行 / 8 单元，前置：G4）
  - 组件：`calendar`(#104)、`chart`(#108)、`steps`(#130)、`property`(#131)、`sparkline`(#136)、`timeline`(#141)、`shape`(#142)、`slider`(#143)
  - 重点：chart 的 echarts option 为 object custom（不自动字符串化），click/mouseover 事件按真实派发核 dataSchema；steps/timeline 的 steps/items 数组 custom；calendar 日程源与视图属性。
- **B-DispCard｜展示：卡片/卡片组/列表/轮播/循环/宫格导航**（6 行 / 6 单元，前置：G4）
  - 组件：`card`(#105)、`cards`(#106)、`carousel`(#107)、`each`(#112)、`grid-nav`(#118)、`list`(#121)
  - 重点：card 与 cards 共享卡片项/header/footer 契约片段；list 项模板与分页 source；carousel 轮播项；each 循环项模板；卡片/列表动作按钮与 title 属性区分 custom/schema。
- **B-DispMedia｜展示：图片/图片集/视频/iframe/实时日志/Office(双行)/PDF 预览**（8 行 / 7 单元，前置：G4）
  - 组件：`iframe`(#115)、`image`(#116)、`images`(#117)、`log`(#122)、`office-viewer`(#126)、`office-viewer`(#127)、`pdf-viewer`(#128)、`video`(#140)
  - 重点：126/127 两行 type 均为 office-viewer，必须同一实施单元同一 contract.type（Word/Excel 差异按场景字段，不可双契约键冲突）；office/pdf 的 src/类型标识核对；log 实时日志 source 轮询属性。
- **B-Feed1｜反馈与其他：Alert/Spinner/Toast/角标/头像**（5 行 / 5 单元，前置：G4）
  - 组件：`alert`(#144)、`spinner`(#147)、`toast`(#148)、`avatar`(#149)、`badge`(#152)
  - 重点：toast 经 env.notify/ToastHost 全局宿主呈现（非普通 renderers 内 useCustomStyle 挂载，按 Host 与动作属性核）；badge 为跨组件角标包装（BadgeHost）需核 schema.badge 契约归属；alert/spinner/avatar 轻量属性。
- **B-Feed2｜其他：音频/任务操作/自定义元素/Schema 内嵌(amis)**（4 行 / 4 单元，前置：G4）
  - 组件：`audio`(#150)、`tasks`(#151)、`web-component`(#154)、`amis`(#155)
  - 重点：audio 播放属性与事件真实派发；tasks 按钮/接口集合数组 custom；web-component 标签与属性透传；amis(type vamis 的 alias) 内嵌 Schema/数据透传与 contract.type 归属。
- **B-Overlay｜重型弹层容器：Dialog / Drawer**（2 行 / 2 单元，前置：G4）
  - 组件：`dialog`(#145)、`drawer`(#146)
  - 重点：Dialog/Drawer 弹层尺寸/位置/遮罩/关闭动作/区域 actions/body 子 Schema 契约；外观 themeCss/wrapperCustomStyle 挂载现状核源码后补真实消费再入契约；事件（cancel/confirm 等）以运行时派发为准。
- **B-PageSvc｜页面/服务/应用枢纽：Page / Service / App（CC-06 第 3 步）**（3 行 / 3 单元，前置：B-FormCore）
  - 组件：`page`(#1)、`app`(#17)、`service`(#23)
  - 重点：CC-06 第 3 步 page 事件契约（必须在 form 之后、crud 之前，完成 init/inited/pullRefresh 对齐后删 TYPE_EVENTS.page）；page 区域（aside/toolbar/header/body）与 PagePlugin 插件面板核对；service/app 数据域与生命周期属性。
- **B-TABLE｜表格族：Table / Table2 / TableView**（3 行 / 3 单元，前置：G4, B-FormCore）
  - 组件：`table`(#101)、`table2`(#102)、`table-view`(#103)
  - 重点：Table 与 Table2 共享列配置契约（columns 数组 custom 编辑器 + 列字段能力片段）与分页/筛选/选择契约；table-view 复用表格列视图配置；与 TableColumnPlugin 列面板职责分界。
- **B-CRUD｜CRUD 枢纽（CC-06 第 4 步收口）**（1 行 / 1 单元，前置：B-TABLE, B-PageSvc）
  - 组件：`crud`(#100)
  - 重点：CC-06 第 4 步 crud 事件契约（在 page 之后；CRUD_EVENTS 8 项 + 动作面板核真实派发/payload），删除 TYPE_EVENTS.crud 并同步清理别名键 TYPE_EVENTS.crud2、回归 crud2；常规/接口/外观/事件/其他五页签手写清单收敛到契约引用。
- **B-Editor｜重型编辑器：代码编辑器 / Diff 编辑器 / 富文本**（3 行 / 3 单元，前置：G4, B-FormCore）
  - 组件：`diff-editor`(#51)、`editor`(#52)、`input-rich-text`(#77)
  - 重点：Monaco 语言/主题/options 对象与富文本工具栏配置走 custom 或明确边界；editorDidMount 等事件按真实回调 payload 核契约；复用 FormItem 契约。
- **B-Upload｜重型上传：文件 / 图片 / Excel 解析**（3 行 / 3 单元，前置：G4）
  - 组件：`input-excel`(#54)、`input-file`(#55)、`input-image`(#59)
  - 重点：input-file 与 input-image 各自独立 canonical type 但共用 InputFile.vue，契约引用共享上传片段并按 type 隔离专有字段；receiver/api/accept/maxSize/拖拽/裁剪属性核真实消费；upload 进度/成功/失败事件 payload。
- **B-Combo｜重型组合与向导：Combo / InputTable / Wizard**（3 行 / 3 单元，前置：B-FormCore, B-TABLE）
  - 组件：`combo`(#40)、`input-table`(#82)、`wizard`(#153)
  - 重点：combo 子表单行域、条件增删/拖拽/标签页/唯一性配置；input-table 行内编辑/列配置/分页；wizard 步骤 steps 与分页/完成状态；三者共享嵌套 FormItem/校验属性片段，事件逐一核真实派发（generic 不算）。
- **B-KV｜重型键值：InputKV / InputKVS**（2 行 / 2 单元，前置：B-FormCore）
  - 组件：`input-kv`(#48)、`input-kvs`(#49)
  - 重点：input-kv（数组结构）与 input-kvs（对象结构）键/值字段配置、默认值、校验、拖拽与样式契约；值序列化结构与 Form 值域联动实测。
- **B-Builder｜条件与 JSON Schema 构建器：ConditionBuilder / JsonSchema / JsonSchemaEditor**（3 行 / 3 单元，前置：G4, B-FormCore）
  - 组件：`condition-builder`(#41)、`json-schema`(#96)、`json-schema-editor`(#97)
  - 重点：消费 G1 的 object/array/schema 适配边界（复杂规则/schema 值 custom 专用编辑器）；condition-builder 字段/运算符/嵌套条件；json-schema 与 json-schema-editor 各自 canonical 区分字段。

### 4.4 并行 lane 适用条件（2–4 条纯 AI 编码 lane）

- **默认 1–2 条 lane**：所有 G0–G3 平台基线阶段（平台批本身串行顺序验收），以及试点阶段与重型批中共享契约片段尚未抽出的阶段。重型的「单独 1 个」批（如 `B-CRUD`）在组件内按「属性组 → 样式 → 事件 → 清理」垂直切片串行，不为凑 lane 并行改同一契约文件。
- **开 3 条 lane 的条件（需同时满足）**：当前批次为 `normal` 且实施单元数 **≥ 8**；拆分后的各 lane 负责的规范契约/词包/组件测试文件互不重叠；**没有任何一个规范共享单元（多行共享同一 canonical）被拆到不同 lane**（例如 `B-Date1` 的 `input-date/input-datetime/input-time` 三行必须整体在 lane A，lane B 只能拿 `input-month` 等独立 canonical，且共享日期片段一旦需改动先由主 lane 串行落盘）。
- **开第 4 条 lane 的条件**：仅当 `normal` 批实施单元数 **≥ 10**、共享属性片段与样式契约 helper 已提前在本批开工前合入稳定基线（lane 只写各自组件的 `*.meta.ts`/`*.locale.ts`/专属测试，不改公共 helper）、且收口人已安排好公共索引文件的串行合并窗口。不满足任一条件时退回 2–3 条 lane。
- **同一 SFC 多 canonical 的 lane 隔离**：如 `input-month` 与 `input-date` 共用 `InputDate.vue`，不同 lane 分别改各自契约时**不得同时改 `InputDate.vue` 的运行时逻辑**；若某字段确需改运行时消费，先在批内协调将该运行时改动归并到单一 lane 提交。

### 4.5 共享文件串行规则（防多 lane 互相覆盖）

以下文件同一时刻只允许 **1 个 lane / 收口人** 编辑，其他 lane 需要变更时排入串行队列或交收口人统一合并：

| 文件 | 串行规则 |
|---|---|
| `packages/vamis/src/contracts.ts`（`DEFAULT_ENTRIES`、导出） | 各 lane 新建各自 `*.meta.ts`/`*.locale.ts`；往 `DEFAULT_ENTRIES` 追加与公共导出修改由批次收口人在合并窗口串行执行（每行一个 entry 减少冲突），并跑 contracts 纯入口边界测试。 |
| `packages/vamis-editor/src/event-actions.ts` | `resolveEditorEvents` canonical 泛化只允许在 P-IT 试点窗口改一次并回归；删除各组件 `TYPE_EVENTS` / `BUILTIN_PLUGIN_EVENTS` 条目由收口 lane 在对应组件契约事件 GREEN 后串行执行，不同时并发改同一对象字面量。 |
| `packages/vamis-editor/src/panel-metadata.ts`、`panels.ts`、`builtins.ts`、`property-contract.ts` | `number` 通用属性适配在 G1 落地、通用样式构建在 G2 落地；各组件手写面板字段删除、改为 `contract-property` 引用或调整 `PANEL_BUILDERS` 映射时，同一文件串行 rebase，禁止两条 lane 同时重写 `withCommonPropertyGroups` 或公共外观函数。 |
| `packages/vamis/src/renderers/*.vue`、`form/*.vue` 等共享运行时 SFC | 同一规范单元/同一 SFC 的多行只在一个 lane 改运行时；其他组件批次不得顺手改公共 SFC 样式或事件派发逻辑（如发现运行时缺口，登记后单独开 RED→GREEN 切片）。 |
| `packages/vamis/src/renderer-defs.ts`、`renderer-loaders.ts` | 生成文件，禁止手改；本契约迁移计划原则上不改注册 type/alias，若宿主需要调整注册，单独运行 `pnpm registry:gen` 并过 `pnpm registry:check`。 |
| `CONTEXT.md`、主规格 §13 状态、本计划生成文件 | lane 内编码者不直接并发改 `CONTEXT.md`；由批次收口人统一写「最近交付」一句、「后续计划」一条，并运行 `pnpm contract:plan` + `pnpm contract:plan:check` 更新本计划。TODO 完成度百分比保持不动。 |

## 5. 每批 Definition of Done（验收门禁）与状态更新规则

### 5.1 统一 Definition of Done（八项缺一不可）

本计划内每个组件实施单元（含批次内所有单元）只有满足以下全部条款才可标 `已完成`。迁移契约**不等于**运行时 Amis 语义已 100% 对齐，因此**本计划执行本身不上调组件 TODO 完成度百分比**；若某刀另按组件任务卡补齐了运行时缺口，须按组件 TODO 独立规则验收，不与契约迁移混为一谈。

1. **真实属性写回 / undo**：在真实 `VamisEditor` / `Manager` 面板通过真实控件交互修改字段，业务 Schema 仅变化目标路径，`pipeIn`/`pipeOut` 各执行一次，`undo`/`redo` 精确恢复；打开面板、切分组、切语言、保存其他字段均不补写 `defaultValue`，不触发多余 `change` 历史；显式 `false`/`0`/`""`/`null` 不被默认值覆盖；动态缺省（如 `primary` 回退、纯图标尺寸）不被写死；未知旧枚举值不被首项覆盖；`custom`/`readonly` 复杂对象不字符串化、不写历史，只读入口可真实展开当前节点源码。
2. **真实事件 payload**：契约事件在编辑器事件下拉出现且只出现一次（Manager 与无 Manager 路径一致）；通过画布/运行时真实用户操作触发一次且仅一次 `onEvent`，执行配置动作并核对 payload 字段/类型与契约 `dataSchema` 一致；`eventName` 与 `onEvent` 键在切语言后完全不变；宿主显式 `events`/`pluginEvents` 与显式 `[]` 覆盖优先级正确；已删除的 legacy 项不再出现在新增可选列表中。
3. **真实计算样式**：外观面板修改样式控件后，写入 `themeCss` / `wrapperCustomStyle` 的键与契约 `styles` 及运行时 `useCustomStyle` 挂载一致；在真实浏览器 DOM 上用计算样式（`getComputedStyle` 或 Playwright 实测）断言目标 DOM 元素、对应 `default`/`hover`/`active`/`focused`/`disabled` 状态与选择器（含 `wrapperCustomStyle` 根/子选择器）生效；卸载或重置后样式清理正确。只断言 JSON 多出键或 `<style>` 标签存在不算通过。
4. **zh-CN / en-US 双语**：直接核对组件原始语言包 `zh-CN` 与 `en-US` 键齐全非空、键集合一致、插值参数集合一致；同一已挂载实例切语言后字段名、选项标签、事件名显示、事件说明、`dataSchema` 标题、样式区域标签与运行时内置提示同步变化，而 Schema/事件名/选择器/`className`/撤销栈/选中节点/未提交输入不变；宿主 `translate` 与预置/后续 `registerLocale` 覆盖优先，内建注册用 `extendLocale(..., false)` 不覆盖宿主预置，缺键回退正常。若组件无内置运行时文案，须在源码核实后在任务单注明「运行时内置文案：无」，不伪造提示字符串。
5. **A/B 或等效升级**：按主规格 §12.1 思路，用**同一套 editor 生产代码、布局和宿主配置**分别挂 A（旧契约/词包）与 B（新契约/词包）证明：B 仅改组件契约与语言资源即可让新增真实属性、枚举值、事件或样式区域出现并真实生效，A 不出现；覆盖带未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 保真。轻组件若使用等效证明（例如基于通用升级夹具 + 本组件契约差量快照与真实面板注入），必须在任务单写明等效理由并经复核确认覆盖「editor 零源码改动即升级」判据。
6. **旧清单删除**：已迁入契约的属性字段、枚举 options、默认值和事件清单从 editor 旧手写处删除（`panel-metadata.ts` 对应手写控件或插件 `panelBody`/`typeProps` 重复项、`event-actions.ts` 的 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 及 `builtins.ts` 中对应预填列表）；保留的布局槽位用 `contract-property` 引用契约，不再复制 label/options/defaultValue 真源。CRUD 批同时清理 `TYPE_EVENTS.crud2` 并回归；Button/InputText/日期/模板等 alias 相关回退逐项回归（`submit`/`reset`/`multi-select`/`static-table` 等不在误删范围的要保留）。
7. **根 test / typecheck 与边界门禁**：每个垂直切片遵循 RED → 最小实现 → GREEN；单组件收口运行相关定向测试与 `pnpm typecheck`（必须 **0 错误**）；**批次收口必须跑根 `pnpm test`（全绿，含 `version:check`、`registry:check`）与 `git diff --check`**。修改包 exports、`contracts` 入口、Vite alias 或 lazy 入口时加跑 `pnpm build` 与 `pnpm preview:size`；`package-boundary` 与 contracts 纯入口依赖检查通过。面板结构、样式或交互有可见变化时按 `.cursor/rules/amis-visual-verify.mdc` 补 Amis + Vamis 双站真实浏览器验证与截图。
8. **计划状态回写**：批次收口人把本计划执行表中该单元所有行「状态」统一更新（全单元过八项才一起改 `已完成`），填写 §7.3 实际 AI 分钟与证据链接，运行 `pnpm contract:plan`（同步批次状态汇总）和 `pnpm contract:plan:check` 通过后交付，并在 `CONTEXT.md` 更新「最近交付」一句与「后续计划」一条（TODO 百分比不动）。

### 5.2 状态流转与回写规则

- 状态词只允许：**`未开始`**、**`进行中`**、**`已完成`**、**`阻塞`**。
- **初始状态**：除 `action`（#16）与 `button`（#18）为 **`进行中`** 外，其余 153 行全部为 **`未开始`**。Button 已完成的事件/部分属性契约已在摘要写明，但整体仍 `进行中`。
- **认领与推进**：某实施单元开始编码时将单元内所有行改为 `进行中`；同一 `unitKey` 的多行（如 `action`/`button`、`input-text`/`input-password`、`input-date`/`input-datetime`/`input-time`、`html`/`tpl`、`office-viewer` 双行）状态必须一致推进、同时完成，不得单独标完成。
- **阻塞**：外部契约/平台缺口确实阻塞时保持或改为 `阻塞`，并在 §7.3 或当轮说明中写明阻塞原因（遵循 AGENTS「未合入的项保持原状态并注明阻塞」，不虚报完成）。
- **刷新与校验**：`pnpm contract:plan` 重算实时审计数据（若其他主线代码变动导致计数变化，表格摘要会随之更新）并保留磁盘上已有的合法状态与 §7.3 记录块；`pnpm contract:plan:check` 校验 155 完整、编号/type/批次/链接/状态合法、批次规则与 CC-06 顺序，以及文件与实时生成结果一致。
- 本脚本命令**刻意不接入根 `test`**：在全部 155 项迁移完成前，旧组件仍有手写面板与 `generic` 事件，契约覆盖率本身不作为每次 `pnpm test` 的阻断条件；各迁移组件的行为门禁由包测试、根 `pnpm test` 和 `pnpm typecheck` 把关。

### 5.3 漂移守卫覆盖范围 / 不能覆盖范围

- **覆盖范围（只对 `getComponentContract` 返回 `found` 的 canonical 契约生效，不强求未迁移旧组件完整）**：
  1. **契约与语言包**：所有 found canonical 的 `getComponentContract(canonical)` 为 `found`（含 `protocol: 1` 与属性/事件/样式结构查询有效）、`canonicalType` 与 `contract.type` 一致、`getComponentContractLocales` 为 `found`、`validateComponentContractLocales` 直接对原始 `zh-CN`/`en-US` 词包校验零诊断；规范 `type` 与 `RENDERER_DEFS` 静态 alias 索引全部命中同一 `canonicalType` 且无 `unsupported` 冲突；契约 `properties.name`、`styles.className`（含 selector 与生成 `wrapperCustomStyle` key）、`events.eventName`、`actions.actionType` 内部唯一（`actions` 唯一性由本守卫补齐，`validateContract` 本身不查 actions 唯一）。
  2. **真实面板与 Manager 双路径**：对 found canonical 的 `indexTypes` 中有内建专用面板（`hasDedicatedPanel`）的类型，采集真实 `buildPanelBody`（默认组合结果与 `composeContractProperties:false/composeContractStyles:false` 原始布局）与真实 `EditorManager`（注册最小运行时渲染器桩后加载 `builtins`，读取 `config` 面板与 `getPluginProperties`/`getPluginStyles`/`getPluginEvents`）。断言 `composePropertyContractPanel`/`composeStyleContractPanel`（`strict:false`）诊断与 Manager 记录的属性/样式/事件契约诊断全为空；每个 `contract-style` 引用可解析且无重复、无未解析残留 ref；每个 `styles.className` 均被 consume，基础组/`theme-base-fields` 成对且无重复、CSS 组数量与 selector 字段（`wrapperCustomStyle[...]` 名称与 `selector` 值）恰好各一份；`edit:"auto"` 属性在组合后与 Manager 面板中无同名字段重复，手写原始面板字段（不经 `collectTopLevelFields` 的 `seen` 去重掩盖）对契约属性也不重复。
  3. **运行时样式挂载核对**：契约 `styles[].className` 对照 canonical 直接映射 `.vue` 文件 AST 扫描出的 `useCustomStyle` `classNames`/`*CUSTOM_STYLE_CLASSES` key。可直接映射且扫描确定（`canDetermine`）时未找到 key 报 `[style.runtime.mount]` 明确错误并列出实际挂载键与文件；未直接注册映射（host/共享壳）或含无法静态解析的外部 `classNames` 表达式时列入 `待核`（`pending` 输出），不报失败、不误报。
  4. **事件来源与 legacy 去重**：对 canonical `contract.type` 本体与 `indexTypes` 中 `hasDedicatedPanel(type)` 为真的已迁专用面板类型，`resolveEditorEvents({ includeGeneric: true })` 来源必须为 `contract`（不得回退 `legacy`/`generic` 提供新增能力），解析事件名无重复且集合与契约 `events` 完全一致；`eventsForType` 菜单项无重复且无 legacy/generic 额外混入；`Manager.getPluginEvents` 事件集合与契约一致。`legacyFieldsForPanel`、`typeProps`、`fieldsForType` 键无重复。
- **不能覆盖范围（仍需每批 DoD 与运行时/浏览器测试）**：
  1. **不证明运行时逐字段消费或完整能力全集**：静态面板/source 检查不能证明所有运行时 `schema.*` 字段都被真实消费、默认值/动态回退语义正确或没有运行时额外支持但未声明的字段/事件；`TYPE_CATALOGS` 种子计数不参与契约完整判定。运行时逐字段写回、清空/undo/redo、复杂对象不字符串化仍是每批 DoD。
  2. **不证明事件真实派发与 payload**：来源为 `contract` 只说明编辑器事件清单来源已接管，不证明 `eventName` 在运行时用户操作中恰好派发一次、`payload` 字段与类型和 `dataSchema` 一致或专有 `actions` 支持 `doAction`；这些必须靠真实组件交互测试核对。
  3. **不证明计算样式与状态视觉**：AST 挂载只证明 `useCustomStyle` 声明了该 key，不证明 `themeCss`/`wrapperCustomStyle` 写到正确 DOM 后 `getComputedStyle` 在 `default/hover/active` 等状态真实生效，也不证明 `states`/`capabilities` 配置完整。样式计算值与卸载清理仍需浏览器计算样式测试。
  4. **`待核`、场景回退别名与宿主接管边界**：共享子组件、父壳或宿主间接消费样式的场景在静态扫描中只列 `待核` 不误报，需当批人工核源码并记录；脚本事件检查走无宿主显式 `events` 覆盖的内建路径，宿主显式 `pluginEvents`/`properties`/`styles`（含 `[]`）接管属于设计优先级，不在脚本中判为漂移。`submit`/`reset` 等无内建专用面板、按计划 §8.6 保留场景 legacy/generic 回退的静态 alias 仍纳入契约索引无冲突检查，但其事件来源不在 G3 强制判 `contract`（避免误删 `submit`/`reset` 回退），留 P-ACT 回归核对。
  5. **未迁移组件与执行方式**：未迁移 `absent` 组件的 legacy 事件/手写面板/外观组不做完整性阻断，其 `generic` 计数不算契约迁移。脚本刻意不接入根 `pnpm test`，独立以 `pnpm contract:plan` / `pnpm contract:plan:check` 运行。

## 6. 155 行逐项执行列表（按执行顺序排列）

> 速查图例：`契P/契S` 组件契约已接管项（`—` 未接管 ≠ 无能力）；`种P/种E/种A` `TYPE_CATALOGS` 自述种子键数（`无` 种子缺键 ≠ 运行时无能力，`*` 多 token 并集，`缺` 部分 token 无种子）；`面P/面S` editor `PANEL_BUILDERS` 专用面板字段/外观统计（`待核` = 无专用 builder，字段需实测右栏，`专`/`非专` 标识）；E 来源 `contract`（已迁移）/ `legacy`（手写专属清单未入契约）/ `generic`（仅通用鼠标三事件兜底，未迁移）/ `none`（无事件）；`S` 列 `运行挂k<n>·w` 表示运行时真实 `useCustomStyle` 挂载、`className` key 数与 wrapper 通道，`运行未发现/待核` 不断言 Amis 无样式。完整口径见 §1。每刀必须先按 §1.3 核出逐字段清单再写代码。设计文档链接在每行组件名上（`../../design/component/...`）。

| 执行 ID | 组件 / type / 设计 | 分类 / 复杂度 | P（属性） | E（事件） | S（样式契约 / 运行时） | 编辑器外观 | 共享族 / 主要前置 | 批次 | 状态 |
|---|---|---|---|---|---|---|---|---|---|
| `CCP-016`<br>单元 `action` | [Action 行为按钮](../../design/component/functional/action.md)<br>`action` | 功能 · **XL**<br>A781/V391·依5·P0 | 契P4(block/label/level/size) · 种P40 · 面P13(专) | contract 3(click/mouseenter/mouseleave) · 种E3 · 种A0 | 契S1 · 运行挂k2·w | 面S3组/5字段 | 规范共享单元(action，与 #18 同单元)；Action 按钮规范族（action/button 同一 canonical）<br>前置：批次前置 G3<br>已完成事件 3 项契约化/i18n、属性 block/label/level/size（CC-04a/b 部分）、G2 className 样式区域 pilot（契S1）及 G3 平台运行时兜底 Action.runtime.failed（setup 自注册、zh/en 切换与宿主优先已验证）；iconClassName 样式区域/图标选择器、其余 CC-05 全量样式、剩余 CC-04b 复杂属性与 Button 完整运行时文案收口仍留 P-ACT，行保持进行中<br>集成：数据域/浮层/动作/子 Schema | P-ACT | 进行中 |
| `CCP-018`<br>单元 `action` | [Button 按钮](../../design/component/functional/button.md)<br>`button` | 功能 · **XL**<br>A1005/V391·依1·P1 | 契P4(block/label/level/size) · 种P无 · 面P13(专) | contract 3(click/mouseenter/mouseleave) · 种E无 · 种A无 | 契S1 · 运行挂k2·w | 面S3组/5字段 | 规范共享单元(action，与 #16 同单元)；Action 按钮规范族（action/button 同一 canonical）<br>前置：批次前置 G3<br>与 #16 action 共享 canonical action 契约（button 为 RENDERER_DEFS alias），className 样式区域已随 G2 pilot 入契约（契S1），G3 平台 Action.runtime.failed 兜底双语已验证；iconClassName 与全量样式、剩余复杂属性未迁，整体随 P-ACT 单元收口后才标完成<br>集成：数据域/浮层/动作/子 Schema | P-ACT | 进行中 |
| `CCP-004` | [Divider 分割线](../../design/component/layout/divider.md)<br>`divider` | 布局 · **M**<br>A194/V57·依1·P2 | 契P— · 种P7 · 面P6(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行挂k2·w | 面S2组/6字段 | 基础分割线（独立 canonical）<br>前置：批次前置 G3<br>集成：数据域/子 Schema | P-DIV | 未开始 |
| `CCP-084`<br>单元 `input-text` | [InputText 输入框](../../design/component/form/input-text.md)<br>`input-text` | 数据输入 · **XL**<br>A1387/V656·依3·P1 | 契P— · 种P26 · 面P21(专) | legacy 5 · 种E6 · 种A5 | 契S— · 运行挂k3·w | 面S6组/13字段 | 规范共享单元(input-text，与 #67 同单元)；InputText.vue 共享规范契约（input-text 主条目）<br>前置：G4 FormItem 契约 + 批次前置 P-DIV<br>当前事件为 legacy 5（含密码相关 review/encrypt），而 alias input-password 仅 generic 3；CC-06 第 1 步须核运行时真实派发，把密码专属事件/字段与 input-text 本体在共享契约上用场景策略分清<br>集成：表单/数据域/浮层/API/动作/子 Schema | P-IT | 未开始 |
| `CCP-067`<br>单元 `input-text` | [InputPassword 密码](../../design/component/form/input-password.md)<br>`input-password` | 数据输入 · **XL**<br>A1387/V656·依1·P2 | 契P— · 种P无 · 面P22(专) | generic 3 · 种E无 · 种A无 | 契S— · 运行挂k3·w | 面S6组/13字段 | 规范共享单元(input-text，与 #84 同单元)；InputText.vue 共享规范契约（input-password 为 input-text 的 alias）<br>前置：G4 FormItem 契约 + 批次前置 P-DIV<br>在 RENDERER_DEFS 是 input-text 的 alias（同 canonical input-text），但 PANEL_BUILDERS 有独立 input-password 构建器（含 revealPassword 等 22 字段）且事件走 generic 3 而 input-text 走 legacy 5——必须同批同 lane 处理事件继承与属性场景差异<br>集成：表单/数据域/浮层/API/动作/子 Schema | P-IT | 未开始 |
| `CCP-029` | [FormItem 表单项通用](../../design/component/form/formitem.md)<br>`formitem` | 数据输入 · **XL**<br>A2438/V196·依0·P0 | 契P— · 种P无 · 面P待核(非专) | generic 3 · 种E无 · 种A无 | 契S— · 运行挂k1·w | 面S待核(非专) | 表单项/选项共享契约层（kernel 契约行）<br>前置：批次前置 P-IT<br>kernel 表单项外壳契约（非 RENDERER_DEFS 注册业务 type），样式扫描参考 FormItem.vue（含 descriptionClassName 与 wrapperCustomStyle）<br>集成：表单/数据域/子 Schema | G4 | 未开始 |
| `CCP-030` | [Control 表单项包裹](../../design/component/form/control.md)<br>`control` | 数据输入 · **S**<br>A53/V29·依1·P2 | 契P— · 种P3 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 表单项/选项共享契约层（kernel 契约行）<br>前置：批次前置 P-IT<br>表单项包裹基础控件，与 G4 FormItem 外壳契约协同验证，不复制 FormItem 字段清单<br>集成：子 Schema | G4 | 未开始 |
| `CCP-031` | [Options 选择器表单项](../../design/component/form/options.md)<br>`options` | 数据输入 · **XL**<br>A1487/V791·依0·P0 | 契P— · 种P无 · 面P待核(非专) | generic 3 · 种E无 · 种A无 | 契S— · 运行未发现/待核 | 面S待核(非专) | 表单项/选项共享契约层（kernel 契约行）<br>前置：批次前置 P-IT<br>kernel 选择器共享契约（非独立业务 type，核心为 optionsControl.ts + options.ts 无独立 SFC），样式在各 Options 控件自身 SFC 消费<br>集成：表单/数据域/浮层/API/动作/子 Schema | G4 | 未开始 |
| `CCP-002` | [Container 容器](../../design/component/layout/container.md)<br>`container` | 布局 · **L**<br>A275/V54·依1·P0 | 契P— · 种P4 · 面P3(专) | generic 3 · 种E3 · 种A0 | 契S— · 运行挂k1·w | 面S2组/2字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>集成：数据域/子 Schema | B-L01 | 未开始 |
| `CCP-005` | [Flex 布局](../../design/component/layout/flex.md)<br>`flex` | 布局 · **M**<br>A252/V45·依1·P1 | 契P— · 种P8 · 面P6(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行挂k1·w | 面S1组/5字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>集成：子 Schema | B-L01 | 未开始 |
| `CCP-006` | [Grid 水平分栏](../../design/component/layout/grid.md)<br>`grid` | 布局 · **L**<br>A333/V58·依1·P1 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行挂k1·w | 面S待核(非专) | 盒布局与基础容器族<br>前置：批次前置 G4<br>集成：数据域/子 Schema | B-L01 | 未开始 |
| `CCP-007` | [Grid 2D 布局](../../design/component/layout/grid-2d.md)<br>`grid-2d` | 布局 · **M**<br>A232/V34·依1·P2 | 契P— · 种P7 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 盒布局与基础容器族<br>前置：批次前置 G4<br>集成：数据域/子 Schema | B-L01 | 未开始 |
| `CCP-008` | [HBox 布局](../../design/component/layout/hbox.md)<br>`hbox` | 布局 · **M**<br>A226/V94·依1·P2 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 盒布局与基础容器族<br>前置：批次前置 G4<br>集成：数据域/子 Schema | B-L01 | 未开始 |
| `CCP-011` | [Panel 面板](../../design/component/layout/panel.md)<br>`panel` | 布局 · **L**<br>A435/V99·依3·P1 | 契P— · 种P12 · 面P6(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行挂k5·w | 面S6组/7字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>集成：数据域/子 Schema | B-L01 | 未开始 |
| `CCP-013` | [Wrapper 包裹容器](../../design/component/layout/wrapper.md)<br>`wrapper` | 布局 · **M**<br>A84/V35·依1·P2 | 契P— · 种P4 · 面P3(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>集成：数据域/子 Schema | B-L01 | 未开始 |
| `CCP-015` | [switch-container 状态容器](../../design/component/layout/switch-container.md)<br>`switch-container` | 布局 · **M**<br>A200/V25·依1·P2 | 契P— · 种P2 · 面P待核(非专) | generic 3 · 种E3 · 种A0 | 契S— · 运行挂k1·w | 面S待核(非专) | 盒布局与基础容器族<br>前置：批次前置 G4<br>集成：数据域/子 Schema | B-L01 | 未开始 |
| `CCP-003` | [Collapse 折叠器](../../design/component/layout/collapse.md)<br>`collapse/collapse-group` | 布局 · **L**<br>A537/V264·依2·P2 | 契P— · 种P17* · 面P12*(专) | generic 3 · 种E3* · 种A2* | 契S— · 运行未发现/待核 | 面S4组/7字段 | 折叠/页签/门户/分页容器族<br>前置：批次前置 G4<br>单行含 collapse/collapse-group 两个规范 type，对应 Collapse.vue 与 CollapseGroup.vue 两份渲染文件，分别建契约或明确引用关系<br>集成：数据域/浮层/动作/子 Schema | B-L02 | 未开始 |
| `CCP-009` | [Pagination 分页](../../design/component/layout/pagination.md)<br>`pagination` | 布局 · **M**<br>A143/V235·依1·P1 | 契P— · 种P15 · 面P待核(非专) | generic 3 · 种E1 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 折叠/页签/门户/分页容器族<br>前置：批次前置 G4<br>集成：数据域/浮层/动作 | B-L02 | 未开始 |
| `CCP-010` | [PaginationWrapper 分页容器](../../design/component/layout/pagination-wrapper.md)<br>`pagination-wrapper` | 布局 · **M**<br>A143/V78·依2·P2 | 契P— · 种P9 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 折叠/页签/门户/分页容器族<br>前置：批次前置 G4<br>集成：数据域/子 Schema | B-L02 | 未开始 |
| `CCP-012` | [Tabs 选项卡](../../design/component/layout/tabs.md)<br>`tabs` | 布局 · **XL**<br>A1182/V780·依3·P1 | 契P— · 种P10 · 面P12(专) | generic 3 · 种E1 · 种A0 | 契S— · 运行挂k4·w | 面S4组/11字段 | 折叠/页签/门户/分页容器族<br>前置：批次前置 G4<br>集成：数据域/浮层/动作/子 Schema | B-L02 | 未开始 |
| `CCP-014` | [Portlet 门户栏目](../../design/component/layout/portlet.md)<br>`portlet` | 布局 · **L**<br>A424/V180·依3·P2 | 契P— · 种P10 · 面P待核(非专) | generic 3 · 种E1 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 折叠/页签/门户/分页容器族<br>前置：批次前置 G4<br>集成：数据域/浮层/动作/子 Schema | B-L02 | 未开始 |
| `CCP-019` | [ButtonGroup 按钮组](../../design/component/functional/button-group.md)<br>`button-group` | 功能 · **M**<br>A94/V29·依2·P1 | 契P— · 种P7 · 面P5(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 按钮组/导航/浮层提示功能族<br>前置：批次前置 G4<br>集成：子 Schema | B-F01 | 未开始 |
| `CCP-020` | [Breadcrumb 面包屑](../../design/component/functional/breadcrumb.md)<br>`breadcrumb` | 功能 · **M**<br>A168/V121·依2·P2 | 契P— · 种P8 · 面P5(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S2组/7字段 | 按钮组/导航/浮层提示功能族<br>前置：批次前置 G4<br>集成：数据域 | B-F01 | 未开始 |
| `CCP-021` | [Custom 自定义组件](../../design/component/functional/custom.md)<br>`custom` | 功能 · **M**<br>A235/V252·依1·P2 | 契P— · 种P3 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 按钮组/导航/浮层提示功能族<br>前置：批次前置 G4<br>集成：子 Schema | B-F01 | 未开始 |
| `CCP-022` | [DropDownButton 下拉按钮](../../design/component/functional/dropdown-button.md)<br>`dropdown-button` | 功能 · **L**<br>A608/V251·依4·P2 | 契P— · 种P9 · 面P17(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 按钮组/导航/浮层提示功能族<br>前置：批次前置 G4<br>集成：数据域/浮层/子 Schema | B-F01 | 未开始 |
| `CCP-024` | [Nav 导航](../../design/component/functional/nav.md)<br>`nav` | 功能 · **XL**<br>A1688/V80·依5·P1 | 契P— · 种P5 · 面P13(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 按钮组/导航/浮层提示功能族<br>前置：批次前置 G4<br>集成：数据域 | B-F01 | 未开始 |
| `CCP-025` | [AnchorNav 锚点导航](../../design/component/functional/anchor-nav.md)<br>`anchor-nav` | 功能 · **L**<br>A252/V65·依2·P2 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 按钮组/导航/浮层提示功能族<br>前置：批次前置 G4<br>集成：数据域/子 Schema | B-F01 | 未开始 |
| `CCP-026` | [TooltipWrapper 文字提示容器](../../design/component/functional/tooltip.md)<br>`tooltip-wrapper` | 功能 · **L**<br>A338/V146·依1·P0 | 契P— · 种P16 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 按钮组/导航/浮层提示功能族<br>前置：批次前置 G4<br>集成：数据域/浮层/子 Schema | B-F01 | 未开始 |
| `CCP-027` | [PopOver 弹出提示](../../design/component/functional/popover.md)<br>`popOver` | 功能 · **L**<br>A356/V448·依1·P1 | 契P— · 种P13 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 按钮组/导航/浮层提示功能族<br>前置：批次前置 G4<br>type 为 popOver（大写 O），未直接出现在 RENDERER_DEFS type/alias；浮层经宿主机制承载，事件与样式挂载按真实 DOM 核<br>集成：数据域/浮层/子 Schema | B-F01 | 未开始 |
| `CCP-033` | [ButtonToolbar 按钮工具栏](../../design/component/form/button-toolbar.md)<br>`button-toolbar` | 数据输入 · **M**<br>A72/V19·依2·P2 | 契P— · 种P2 · 面P3(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 按钮组/导航/浮层提示功能族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：子 Schema | B-F01 | 未开始 |
| `CCP-028` | [Form 表单](../../design/component/form/form.md)<br>`form` | 数据输入 · **XL**<br>A2657/V761·依18·P1 | 契P— · 种P39 · 面P23(专) | legacy 11 · 种E8 · 种A4 | 契S— · 运行挂k8·w | 面S9组/18字段 | 表单容器与分组布局族<br>前置：批次前置 G4<br>集成：数据域/浮层/API/动作/子 Schema | B-FormCore | 未开始 |
| `CCP-053` | [FieldSet 表单项集合](../../design/component/form/fieldset.md)<br>`fieldset` | 数据输入 · **M**<br>A164/V30·依2·P2 | 契P— · 种P6 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 表单容器与分组布局族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单/子 Schema | B-FormCore | 未开始 |
| `CCP-057` | [Group 表单项组](../../design/component/form/group.md)<br>`group` | 数据输入 · **M**<br>A277/V43·依2·P2 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 表单容器与分组布局族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单/子 Schema | B-FormCore | 未开始 |
| `CCP-036` | [Checkbox 勾选框](../../design/component/form/checkbox.md)<br>`checkbox` | 数据输入 · **L**<br>A316/V219·依1·P1 | 契P— · 种P8 · 面P16(专) | generic 3 · 种E1 · 种A3 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 基础标量与选择开关表单项族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单/数据域/浮层/动作/子 Schema | B-FormB1 | 未开始 |
| `CCP-039` | [InputColor 颜色选择器](../../design/component/form/input-color.md)<br>`input-color` | 数据输入 · **M**<br>A118/V48·依1·P2 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 基础标量与选择开关表单项族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单 | B-FormB1 | 未开始 |
| `CCP-058` | [Hidden 隐藏字段](../../design/component/form/hidden.md)<br>`hidden` | 数据输入 · **M**<br>A35/V9·依1·P1 | 契P— · 种P2 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 基础标量与选择开关表单项族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单 | B-FormB1 | 未开始 |
| `CCP-063` | [UUID 随机 ID](../../design/component/form/uuid.md)<br>`uuid` | 数据输入 · **M**<br>A54/V24·依2·P2 | 契P— · 种P1 · 面P4(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 基础标量与选择开关表单项族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单 | B-FormB1 | 未开始 |
| `CCP-066` | [InputNumber 数字输入](../../design/component/form/input-number.md)<br>`input-number` | 数据输入 · **L**<br>A703/V549·依1·P1 | 契P— · 种P18 · 面P26(专) | generic 3 · 种E3 · 种A3 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 基础标量与选择开关表单项族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单/数据域/浮层/动作 | B-FormB1 | 未开始 |
| `CCP-071` | [Radio 单选框](../../design/component/form/radio.md)<br>`radio` | 数据输入 · **M**<br>A186/V219·依1·P1 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 基础标量与选择开关表单项族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单/数据域/浮层/动作/子 Schema | B-FormB1 | 未开始 |
| `CCP-080` | [Switch 开关](../../design/component/form/switch.md)<br>`switch` | 数据输入 · **M**<br>A207/V260·依1·P1 | 契P— · 种P9 · 面P18(专) | generic 3 · 种E1 · 种A3 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 基础标量与选择开关表单项族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单/数据域/浮层/动作/子 Schema | B-FormB1 | 未开始 |
| `CCP-081` | [Static 静态展示](../../design/component/form/static.md)<br>`static` | 数据输入 · **M**<br>A236/V139·依3·P1 | 契P— · 种P8 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 基础标量与选择开关表单项族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单/数据域/浮层/子 Schema | B-FormB1 | 未开始 |
| `CCP-085` | [Textarea 多行输入框](../../design/component/form/textarea.md)<br>`textarea` | 数据输入 · **L**<br>A258/V320·依1·P1 | 契P— · 种P10 · 面P21(专) | generic 3 · 种E3 · 种A4 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 基础标量与选择开关表单项族<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单/数据域/浮层/动作 | B-FormB1 | 未开始 |
| `CCP-032` | [InputArray 数组输入框](../../design/component/form/input-array.md)<br>`input-array` | 数据输入 · **M**<br>A70/V97·依4·P2 | 契P— · 种P6 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 复合输入与辅助表单项族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单/子 Schema | B-FormB2 | 未开始 |
| `CCP-050` | [InputFormula 公式编辑器](../../design/component/form/input-formula.md)<br>`input-formula` | 数据输入 · **L**<br>A257/V79·依2·P2 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 复合输入与辅助表单项族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单/数据域/动作 | B-FormB2 | 未开始 |
| `CCP-056` | [Formula 公式](../../design/component/form/formula.md)<br>`formula` | 数据输入 · **M**<br>A181/V79·依1·P1 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 复合输入与辅助表单项族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单/数据域/动作 | B-FormB2 | 未开始 |
| `CCP-060` | [InputGroup 输入框组合](../../design/component/form/input-group.md)<br>`input-group` | 数据输入 · **M**<br>A297/V30·依2·P2 | 契P— · 种P2 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 复合输入与辅助表单项族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单/子 Schema | B-FormB2 | 未开始 |
| `CCP-074` | [InputRating 评分](../../design/component/form/input-rating.md)<br>`input-rating` | 数据输入 · **M**<br>A240/V36·依2·P2 | 契P— · 种P11 · 面P18(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 复合输入与辅助表单项族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单 | B-FormB2 | 未开始 |
| `CCP-075` | [InputRange 滑块](../../design/component/form/input-range.md)<br>`input-range` | 数据输入 · **XL**<br>A803/V93·依1·P2 | 契P— · 种P16 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 复合输入与辅助表单项族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单 | B-FormB2 | 未开始 |
| `CCP-076` | [InputRepeat 重复频率](../../design/component/form/input-repeat.md)<br>`input-repeat` | 数据输入 · **M**<br>A252/V32·依2·P2 | 契P— · 种P2 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 复合输入与辅助表单项族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单 | B-FormB2 | 未开始 |
| `CCP-079` | [InputSubForm 子表单](../../design/component/form/input-sub-form.md)<br>`input-sub-form` | 数据输入 · **L**<br>A648/V71·依4·P2 | 契P— · 种P15 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 复合输入与辅助表单项族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单/子 Schema | B-FormB2 | 未开始 |
| `CCP-098` | [InputSignature 签名面板](../../design/component/form/input-signature.md)<br>`input-signature` | 数据输入 · **M**<br>A219/V68·依1·P2 | 契P— · 种P7 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 复合输入与辅助表单项族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单 | B-FormB2 | 未开始 |
| `CCP-099` | [InputVerificationCode 验证码](../../design/component/form/input-verification-code.md)<br>`input-verification-code` | 数据输入 · **M**<br>A103/V37·依2·P2 | 契P— · 种P3 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 复合输入与辅助表单项族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单 | B-FormB2 | 未开始 |
| `CCP-034` | [ButtonGroupSelect 按钮点选](../../design/component/form/button-group-select.md)<br>`button-group-select` | 数据输入 · **M**<br>A219/V96·依3·P2 | 契P— · 种P11 · 面P19(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | Options 基础选择器族（共享 Options 契约）<br>前置：G4 FormItem 契约 + G4 Options 契约 + 批次前置 G4<br>集成：表单 | B-Opt1 | 未开始 |
| `CCP-037` | [Checkboxes 复选框](../../design/component/form/checkboxes.md)<br>`checkboxes` | 数据输入 · **L**<br>A544/V52·依3·P2 | 契P— · 种P11 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | Options 基础选择器族（共享 Options 契约）<br>前置：G4 FormItem 契约 + G4 Options 契约 + 批次前置 G4<br>集成：表单 | B-Opt1 | 未开始 |
| `CCP-061` | [ListSelect 选择器](../../design/component/form/list-select.md)<br>`list-select` | 数据输入 · **M**<br>A272/V45·依2·P2 | 契P— · 种P11 · 面P16(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | Options 基础选择器族（共享 Options 契约）<br>前置：G4 FormItem 契约 + G4 Options 契约 + 批次前置 G4<br>集成：表单 | B-Opt1 | 未开始 |
| `CCP-064` | [MatrixCheckboxes 矩阵勾选](../../design/component/form/matrix-checkboxes.md)<br>`matrix-checkboxes` | 数据输入 · **L**<br>A587/V54·依1·P2 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | Options 基础选择器族（共享 Options 契约）<br>前置：G4 FormItem 契约 + 同批 Options 选择器共享片段 + 批次前置 G4<br>集成：表单 | B-Opt1 | 未开始 |
| `CCP-072` | [Radios 单选框](../../design/component/form/radios.md)<br>`radios` | 数据输入 · **L**<br>A300/V49·依2·P1 | 契P— · 种P12 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行挂k6·w | 面S待核(非专) | Options 基础选择器族（共享 Options 契约）<br>前置：G4 FormItem 契约 + G4 Options 契约 + 批次前置 G4<br>集成：表单/数据域 | B-Opt1 | 未开始 |
| `CCP-073` | [ChartRadios 图表单选框](../../design/component/form/chart-radios.md)<br>`chart-radios` | 数据输入 · **L**<br>A183/V10·依2·P2 | 契P— · 种P7 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | Options 基础选择器族（共享 Options 契约）<br>前置：G4 FormItem 契约 + G4 Options 契约 + 批次前置 G4<br>集成：表单 | B-Opt1 | 未开始 |
| `CCP-078` | [Select 下拉框](../../design/component/form/select.md)<br>`select` | 数据输入 · **XL**<br>A812/V832·依3·P1 | 契P— · 种P37 · 面P28(专) | generic 3 · 种E4 · 种A4 | 契S— · 运行未发现/待核 | 面S1组/5字段 | Options 基础选择器族（共享 Options 契约）<br>前置：G4 FormItem 契约 + G4 Options 契约 + 批次前置 G4<br>集成：表单/数据域/浮层/子 Schema | B-Opt1 | 未开始 |
| `CCP-083` | [InputTag 标签选择器](../../design/component/form/input-tag.md)<br>`input-tag` | 数据输入 · **L**<br>A786/V91·依2·P2 | 契P— · 种P17 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | Options 基础选择器族（共享 Options 契约）<br>前置：G4 FormItem 契约 + G4 Options 契约 + 批次前置 G4<br>集成：表单 | B-Opt1 | 未开始 |
| `CCP-035` | [ChainedSelect 链式下拉框](../../design/component/form/chain-select.md)<br>`chained-select` | 数据输入 · **L**<br>A491/V93·依1·P2 | 契P— · 种P10 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 树/级联/Picker/定位选择器族<br>前置：G4 FormItem 契约 + 同批 Options 选择器共享片段 + 批次前置 B-Opt1<br>集成：表单 | B-Opt2 | 未开始 |
| `CCP-038` | [InputCity 城市选择器](../../design/component/form/input-city.md)<br>`input-city` | 数据输入 · **L**<br>A633/V50·依2·P2 | 契P— · 种P4 · 面P18(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 树/级联/Picker/定位选择器族<br>前置：G4 FormItem 契约 + 同批 Options 选择器共享片段 + 批次前置 B-Opt1<br>集成：表单 | B-Opt2 | 未开始 |
| `CCP-062` | [LocationPicker 地理位置](../../design/component/form/location-picker.md)<br>`location-picker` | 数据输入 · **L**<br>A216/V29·依2·P2 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 树/级联/Picker/定位选择器族<br>前置：G4 FormItem 契约 + 同批 Options 选择器共享片段 + 批次前置 B-Opt1<br>集成：表单 | B-Opt2 | 未开始 |
| `CCP-065` | [NestedSelect 级联选择器](../../design/component/form/nestedselect.md)<br>`nested-select` | 数据输入 · **XL**<br>A1120/V81·依1·P2 | 契P— · 种P11 · 面P27(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 树/级联/Picker/定位选择器族<br>前置：G4 FormItem 契约 + G4 Options 契约 + 批次前置 B-Opt1<br>集成：表单 | B-Opt2 | 未开始 |
| `CCP-068` | [Picker 列表选择器](../../design/component/form/picker.md)<br>`picker` | 数据输入 · **XL**<br>A911/V280·依2·P1 | 契P— · 种P11 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 树/级联/Picker/定位选择器族<br>前置：G4 FormItem 契约 + G4 Options 契约 + 批次前置 B-Opt1<br>集成：表单/数据域/浮层/API/子 Schema | B-Opt2 | 未开始 |
| `CCP-092` | [InputTree 树形选择框](../../design/component/form/input-tree.md)<br>`input-tree` | 数据输入 · **XL**<br>A744/V64·依3·P1 | 契P— · 种P11 · 面P28(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 树/级联/Picker/定位选择器族<br>前置：G4 FormItem 契约 + G4 Options 契约 + 批次前置 B-Opt1<br>集成：表单 | B-Opt2 | 未开始 |
| `CCP-093` | [TreeSelect 树形选择器](../../design/component/form/treeselect.md)<br>`tree-select` | 数据输入 · **XL**<br>A970/V260·依2·P2 | 契P— · 种P11 · 面P26(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 树/级联/Picker/定位选择器族<br>前置：G4 FormItem 契约 + G4 Options 契约 + 批次前置 B-Opt1<br>集成：表单/浮层 | B-Opt2 | 未开始 |
| `CCP-088` | [Transfer 穿梭器](../../design/component/form/transfer.md)<br>`transfer` | 数据输入 · **XL**<br>A773/V204·依3·P1 | 契P— · 种P41 · 面P29(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 穿梭器族（Transfer 族共享片段）<br>前置：G4 FormItem 契约 + G4 Options 契约 + Transfer 值契约 + 批次前置 B-Opt1<br>集成：表单/API | B-Opt3 | 未开始 |
| `CCP-089` | [TransferPicker 穿梭选择器](../../design/component/form/transfer-picker.md)<br>`transfer-picker` | 数据输入 · **L**<br>A230/V26·依2·P2 | 契P— · 种P20 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 穿梭器族（Transfer 族共享片段）<br>前置：G4 FormItem 契约 + G4 Options 契约 + Transfer 值契约 + 批次前置 B-Opt1<br>集成：表单/浮层 | B-Opt3 | 未开始 |
| `CCP-090` | [TabsTransfer 组合穿梭器](../../design/component/form/tabs-transfer.md)<br>`tabs-transfer` | 数据输入 · **L**<br>A377/V30·依2·P1 | 契P— · 种P15 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 穿梭器族（Transfer 族共享片段）<br>前置：G4 FormItem 契约 + G4 Options 契约 + Transfer 值契约 + 批次前置 B-Opt1<br>集成：表单 | B-Opt3 | 未开始 |
| `CCP-091` | [TabsTransferPicker](../../design/component/form/tabs-transfer-picker.md)<br>`tabs-transfer-picker` | 数据输入 · **L**<br>A177/V30·依2·P2 | 契P— · 种P11 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 穿梭器族（Transfer 族共享片段）<br>前置：G4 FormItem 契约 + G4 Options 契约 + Transfer 值契约 + 批次前置 B-Opt1<br>集成：表单 | B-Opt3 | 未开始 |
| `CCP-042`<br>单元 `input-date` | [InputDate 日期选择器](../../design/component/form/input-date.md)<br>`input-date` | 数据输入 · **XL**<br>A824/V552·依1·P1 | 契P— · 种P17 · 面P21(专) | generic 3 · 种E3 · 种A3 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 规范共享单元(input-date，与 #43/#86 同单元)；单值日期输入族（InputDate.vue）<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单/数据域/浮层/动作 | B-Date1 | 未开始 |
| `CCP-043`<br>单元 `input-date` | [InputDatetime 日期时间](../../design/component/form/input-datetime.md)<br>`input-datetime` | 数据输入 · **XL**<br>A824/V552·依1·P1 | 契P— · 种P无 · 面P待核(非专) | generic 3 · 种E无 · 种A无 | 契S— · 运行未发现/待核 | 面S待核(非专) | 规范共享单元(input-date，与 #42/#86 同单元)；单值日期输入族（InputDate.vue）<br>前置：G4 FormItem 契约 + 同批日期主契约片段 + 批次前置 G4<br>在 RENDERER_DEFS 是 input-date 的静态 alias（canonical input-date），但 PANEL_ALIASES 未映射该键，PANEL_BUILDERS 直查为非专——须实测右栏是否经插件/规范类型回退拿到日期面板<br>集成：表单/数据域/浮层/动作 | B-Date1 | 未开始 |
| `CCP-086`<br>单元 `input-date` | [InputTime 时间](../../design/component/form/input-time.md)<br>`input-time` | 数据输入 · **XL**<br>A824/V552·依1·P1 | 契P— · 种P无 · 面P待核(非专) | generic 3 · 种E无 · 种A无 | 契S— · 运行未发现/待核 | 面S待核(非专) | 规范共享单元(input-date，与 #42/#43 同单元)；单值日期输入族（InputDate.vue）<br>前置：G4 FormItem 契约 + 同批日期主契约片段 + 批次前置 G4<br>在 RENDERER_DEFS 是 input-date 的静态 alias（canonical input-date），PANEL_ALIASES 未含 time 映射（非专/待核），与 #42/#43 同单元验证 time 格式 overlay<br>集成：表单/数据域/浮层/动作 | B-Date1 | 未开始 |
| `CCP-044` | [InputMonth 月份选择器](../../design/component/form/input-month.md)<br>`input-month` | 数据输入 · **XL**<br>A824/V77·依1·P1 | 契P— · 种P2 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | InputDate.vue 同 SFC 族（独立 canonical input-month）<br>前置：G4 FormItem 契约 + 同批日期主契约片段 + 批次前置 G4<br>集成：表单 | B-Date1 | 未开始 |
| `CCP-069` | [InputQuarter 季度](../../design/component/form/input-quarter.md)<br>`input-quarter` | 数据输入 · **XL**<br>A824/V77·依1·P1 | 契P— · 种P2 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | InputDate.vue 同 SFC 族（独立 canonical input-quarter）<br>前置：G4 FormItem 契约 + 同批日期主契约片段 + 批次前置 G4<br>集成：表单 | B-Date1 | 未开始 |
| `CCP-094` | [InputYear 年输入](../../design/component/form/input-year.md)<br>`input-year` | 数据输入 · **XL**<br>A824/V77·依1·P1 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | InputDate.vue 同 SFC 族（独立 canonical input-year）<br>前置：G4 FormItem 契约 + 同批日期主契约片段 + 批次前置 G4<br>集成：表单 | B-Date1 | 未开始 |
| `CCP-045`<br>单元 `input-date-range` | [InputDateRange 日期范围](../../design/component/form/input-date-range.md)<br>`input-date-range` | 数据输入 · **L**<br>A408/V711·依2·P1 | 契P— · 种P7 · 面P25(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 规范共享单元(input-date-range，与 #46 同单元)；范围日期输入族（DateRange.vue）<br>前置：G4 FormItem 契约 + 批次前置 B-Date1<br>集成：表单/数据域/浮层/动作 | B-Date2 | 未开始 |
| `CCP-046`<br>单元 `input-date-range` | [InputDatetimeRange 日期时间范围](../../design/component/form/input-datetime-range.md)<br>`input-datetime-range` | 数据输入 · **L**<br>A408/V711·依2·P2 | 契P— · 种P无 · 面P待核(非专) | generic 3 · 种E无 · 种A无 | 契S— · 运行未发现/待核 | 面S待核(非专) | 规范共享单元(input-date-range，与 #45 同单元)；范围日期输入族（DateRange.vue）<br>前置：G4 FormItem 契约 + 同批日期主契约片段 + 批次前置 B-Date1<br>在 RENDERER_DEFS 是 input-date-range 的静态 alias，PANEL_ALIASES 未含该键（非专/待核），与 #45 同 canonical 单元一起收口并验证别名右栏一致<br>集成：表单/数据域/浮层/动作 | B-Date2 | 未开始 |
| `CCP-047` | [InputMonthRange 月份范围](../../design/component/form/input-month-range.md)<br>`input-month-range` | 数据输入 · **M**<br>A95/V116·依2·P2 | 契P— · 种P2 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | DateRange.vue 同 SFC 族（独立 canonical input-month-range）<br>前置：G4 FormItem 契约 + 同批日期主契约片段 + 批次前置 B-Date1<br>集成：表单 | B-Date2 | 未开始 |
| `CCP-070` | [InputQuarterRange 季度范围](../../design/component/form/input-quarter-range.md)<br>`input-quarter-range` | 数据输入 · **M**<br>A93/V116·依2·P2 | 契P— · 种P2 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | DateRange.vue 同 SFC 族（独立 canonical input-quarter-range）<br>前置：G4 FormItem 契约 + 同批日期主契约片段 + 批次前置 B-Date1<br>集成：表单 | B-Date2 | 未开始 |
| `CCP-087` | [InputTimeRange 时间范围](../../design/component/form/input-time-range.md)<br>`input-time-range` | 数据输入 · **L**<br>A408/V25·依2·P2 | 契P— · 种P3 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | DateRange.vue 同 SFC 族（独立 canonical input-time-range）<br>前置：G4 FormItem 契约 + 同批日期主契约片段 + 批次前置 B-Date1<br>集成：表单 | B-Date2 | 未开始 |
| `CCP-095` | [InputYearRange 年份范围](../../design/component/form/input-year-range.md)<br>`input-year-range` | 数据输入 · **M**<br>A91/V116·依2·P2 | 契P— · 种P2 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | DateRange.vue 同 SFC 族（独立 canonical input-year-range）<br>前置：G4 FormItem 契约 + 同批日期主契约片段 + 批次前置 B-Date1<br>集成：表单 | B-Date2 | 未开始 |
| `CCP-109` | [Code 代码高亮](../../design/component/display/code.md)<br>`code` | 数据展示 · **M**<br>A377/V159·依1·P2 | 契P— · 种P9 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 文本/模板/数据映射展示族<br>前置：批次前置 G4<br>集成：— | B-DispText | 未开始 |
| `CCP-111` | [Date 日期时间](../../design/component/display/date.md)<br>`date/datetime/time/month` | 数据展示 · **M**<br>A250/V51·依1·P2 | 契P— · 种P5* · 面P待核(非专) | generic 3 · 种E0* · 种A0* | 契S— · 运行未发现/待核 | 面S待核(非专) | 文本/模板/数据映射展示族<br>前置：批次前置 G4<br>单行含 date/datetime/time/month 四个 type，均映射 rest/StaticValue.vue；每个 token 是独立 canonical，契约入口按 type 场景格式化<br>集成：— | B-DispText | 未开始 |
| `CCP-138`<br>单元 `tpl` | [Tpl 模板](../../design/component/display/tpl.md)<br>`tpl` | 数据展示 · **L**<br>A284/V74·依1·P0 | 契P— · 种P9 · 面P5(专) | generic 3 · 种E3 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 规范共享单元(tpl，与 #113 同单元)；文本/模板/数据映射展示族<br>前置：批次前置 G4<br>集成：浮层 | B-DispText | 未开始 |
| `CCP-113`<br>单元 `tpl` | [Html](../../design/component/display/html.md)<br>`html` | 数据展示 · **L**<br>A284/V74·依1·P2 | 契P— · 种P无 · 面P待核(非专) | generic 3 · 种E无 · 种A无 | 契S— · 运行未发现/待核 | 面S待核(非专) | 规范共享单元(tpl，与 #138 同单元)；文本/模板/数据映射展示族<br>前置：批次前置 G4<br>集成：浮层 | B-DispText | 未开始 |
| `CCP-119` | [Json](../../design/component/display/json.md)<br>`json` | 数据展示 · **M**<br>A199/V54·依1·P2 | 契P— · 种P7 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 文本/模板/数据映射展示族<br>前置：批次前置 G4<br>集成：— | B-DispText | 未开始 |
| `CCP-120` | [Link 链接](../../design/component/display/link.md)<br>`link` | 数据展示 · **M**<br>A131/V76·依2·P1 | 契P— · 种P7 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 文本/模板/数据映射展示族<br>前置：批次前置 G4<br>集成：子 Schema | B-DispText | 未开始 |
| `CCP-123` | [Mapping 映射](../../design/component/display/mapping.md)<br>`mapping` | 数据展示 · **M**<br>A362/V195·依1·P1 | 契P— · 种P5 · 面P9(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 文本/模板/数据映射展示族<br>前置：批次前置 G4<br>集成：API/子 Schema | B-DispText | 未开始 |
| `CCP-125` | [Markdown 渲染](../../design/component/display/markdown.md)<br>`markdown` | 数据展示 · **M**<br>A118/V43·依1·P2 | 契P— · 种P3 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 文本/模板/数据映射展示族<br>前置：批次前置 G4<br>集成：API | B-DispText | 未开始 |
| `CCP-134` | [Remark 标记](../../design/component/display/remark.md)<br>`remark` | 数据展示 · **M**<br>A182/V179·依3·P0 | 契P— · 种P11 · 面P8(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 文本/模板/数据映射展示族<br>前置：批次前置 G4<br>集成：数据域/浮层 | B-DispText | 未开始 |
| `CCP-135` | [SearchBox 搜索框](../../design/component/display/search-box.md)<br>`search-box` | 数据展示 · **M**<br>A255/V47·依2·P2 | 契P— · 种P5 · 面P12(专) | generic 3 · 种E2 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 文本/模板/数据映射展示族<br>前置：批次前置 G4<br>集成：— | B-DispText | 未开始 |
| `CCP-110` | [Color 颜色](../../design/component/display/color.md)<br>`color` | 数据展示 · **S**<br>A71/V51·依1·P2 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | StaticValue.vue 格式化展示族（独立 canonical）<br>前置：批次前置 G4<br>集成：— | B-DispBadge | 未开始 |
| `CCP-114` | [Icon 图标](../../design/component/display/icon.md)<br>`icon` | 数据展示 · **M**<br>A129/V33·依1·P0 | 契P— · 种P3 · 面P待核(非专) | generic 3 · 种E3 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 符号/数值/状态徽标展示族<br>前置：批次前置 G4<br>集成：数据域 | B-DispBadge | 未开始 |
| `CCP-124` | [Number 展示](../../design/component/display/number.md)<br>`number` | 数据展示 · **M**<br>A163/V51·依1·P2 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | StaticValue.vue 格式化展示族（独立 canonical）<br>前置：批次前置 G4<br>集成：— | B-DispBadge | 未开始 |
| `CCP-129` | [Progress 进度条](../../design/component/display/progress.md)<br>`progress` | 数据展示 · **L**<br>A263/V135·依1·P1 | 契P— · 种P5 · 面P11(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 符号/数值/状态徽标展示族<br>前置：批次前置 G4<br>集成：数据域/动作 | B-DispBadge | 未开始 |
| `CCP-132` | [QRCode 二维码](../../design/component/display/qrcode.md)<br>`qrcode` | 数据展示 · **M**<br>A318/V58·依1·P2 | 契P— · 种P7 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 符号/数值/状态徽标展示族<br>前置：批次前置 G4<br>集成：— | B-DispBadge | 未开始 |
| `CCP-133` | [BarCode 条形码](../../design/component/display/barcode.md)<br>`barcode` | 数据展示 · **S**<br>A73/V29·依1·P2 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 符号/数值/状态徽标展示族<br>前置：批次前置 G4<br>集成：— | B-DispBadge | 未开始 |
| `CCP-137` | [Status 状态](../../design/component/display/status.md)<br>`status` | 数据展示 · **M**<br>A239/V85·依1·P1 | 契P— · 种P4 · 面P8(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 符号/数值/状态徽标展示族<br>前置：批次前置 G4<br>集成：— | B-DispBadge | 未开始 |
| `CCP-139` | [Tag 标签](../../design/component/display/tag.md)<br>`tag` | 数据展示 · **M**<br>A205/V152·依1·P1 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 符号/数值/状态徽标展示族<br>前置：批次前置 G4<br>集成：动作 | B-DispBadge | 未开始 |
| `CCP-104` | [Calendar 日历日程](../../design/component/display/calendar.md)<br>`calendar` | 数据展示 · **M**<br>A59/V188·依2·P2 | 契P— · 种P6 · 面P待核(非专) | generic 3 · 种E4 · 种A3 | 契S— · 运行未发现/待核 | 面S待核(非专) | 可视化/步骤/属性/日历展示族<br>前置：批次前置 G4<br>集成：数据域/浮层 | B-DispChart | 未开始 |
| `CCP-108` | [Chart 图表](../../design/component/display/chart.md)<br>`chart` | 数据展示 · **XL**<br>A935/V164·依1·P1 | 契P— · 种P7 · 面P11(专) | generic 3 · 种E1 · 种A2 | 契S— · 运行挂k1·w | 面S1组/5字段 | 可视化/步骤/属性/日历展示族<br>前置：批次前置 G4<br>集成：API/动作 | B-DispChart | 未开始 |
| `CCP-130` | [Steps 步骤条](../../design/component/display/steps.md)<br>`steps` | 数据展示 · **L**<br>A493/V22·依2·P2 | 契P— · 种P6 · 面P9(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 可视化/步骤/属性/日历展示族<br>前置：批次前置 G4<br>集成：— | B-DispChart | 未开始 |
| `CCP-131` | [Property 属性表](../../design/component/display/property.md)<br>`property` | 数据展示 · **M**<br>A253/V31·依2·P2 | 契P— · 种P4 · 面P8(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 可视化/步骤/属性/日历展示族<br>前置：批次前置 G4<br>集成：— | B-DispChart | 未开始 |
| `CCP-136` | [Sparkline 走势图](../../design/component/display/sparkline.md)<br>`sparkline` | 数据展示 · **M**<br>A134/V56·依1·P2 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 可视化/步骤/属性/日历展示族<br>前置：批次前置 G4<br>集成：— | B-DispChart | 未开始 |
| `CCP-141` | [Timeline 时间轴](../../design/component/display/timeline.md)<br>`timeline` | 数据展示 · **M**<br>A312/V68·依3·P2 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 可视化/步骤/属性/日历展示族<br>前置：批次前置 G4<br>集成：子 Schema | B-DispChart | 未开始 |
| `CCP-142` | [Shape 形状](../../design/component/display/shape.md)<br>`shape` | 数据展示 · **S**<br>A92/V15·依1·P2 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 可视化/步骤/属性/日历展示族<br>前置：批次前置 G4<br>集成：— | B-DispChart | 未开始 |
| `CCP-143` | [Slider 滑动条](../../design/component/display/slider.md)<br>`slider` | 数据展示 · **S**<br>A106/V35·依1·P2 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 可视化/步骤/属性/日历展示族<br>前置：批次前置 G4<br>集成：子 Schema | B-DispChart | 未开始 |
| `CCP-105` | [Card 卡片](../../design/component/display/card.md)<br>`card` | 数据展示 · **XL**<br>A940/V319·依5·P1 | 契P— · 种P13 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 卡片/列表/循环容器展示族<br>前置：批次前置 G4<br>集成：浮层/子 Schema | B-DispCard | 未开始 |
| `CCP-106` | [Cards 卡片组](../../design/component/display/cards.md)<br>`cards` | 数据展示 · **XL**<br>A1318/V500·依3·P1 | 契P— · 种P9 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行挂k1·w | 面S待核(非专) | 卡片/列表/循环容器展示族<br>前置：批次前置 G4<br>集成：动作/子 Schema | B-DispCard | 未开始 |
| `CCP-107` | [Carousel 轮播图](../../design/component/display/carousel.md)<br>`carousel` | 数据展示 · **XL**<br>A976/V127·依3·P2 | 契P— · 种P11 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 卡片/列表/循环容器展示族<br>前置：批次前置 G4<br>集成：子 Schema | B-DispCard | 未开始 |
| `CCP-112` | [Each 循环渲染器](../../design/component/display/each.md)<br>`each` | 数据展示 · **M**<br>A193/V43·依1·P1 | 契P— · 种P10 · 面P9(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行挂k1·w | 面S1组/5字段 | 卡片/列表/循环容器展示族<br>前置：批次前置 G4<br>集成：子 Schema | B-DispCard | 未开始 |
| `CCP-118` | [GridNav 宫格导航](../../design/component/display/grid-nav.md)<br>`grid-nav` | 数据展示 · **M**<br>A224/V76·依3·P2 | 契P— · 种P10 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 卡片/列表/循环容器展示族<br>前置：批次前置 G4<br>集成：— | B-DispCard | 未开始 |
| `CCP-121` | [List 列表](../../design/component/display/list.md)<br>`list` | 数据展示 · **XL**<br>A1882/V504·依4·P1 | 契P— · 种P13 · 面P待核(非专) | generic 3 · 种E1 · 种A6 | 契S— · 运行未发现/待核 | 面S待核(非专) | 卡片/列表/循环容器展示族<br>前置：批次前置 G4<br>集成：浮层/动作/子 Schema | B-DispCard | 未开始 |
| `CCP-115` | [iFrame](../../design/component/display/iframe.md)<br>`iframe` | 数据展示 · **M**<br>A329/V40·依1·P2 | 契P— · 种P7 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 图片/媒体/文档预览族<br>前置：批次前置 G4<br>集成：— | B-DispMedia | 未开始 |
| `CCP-116` | [Image 图片](../../design/component/display/image.md)<br>`image` | 数据展示 · **L**<br>A798/V212·依1·P1 | 契P— · 种P24 · 面P14(专) | generic 3 · 种E3 · 种A2 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 图片/媒体/文档预览族<br>前置：批次前置 G4<br>集成：数据域/浮层/动作 | B-DispMedia | 未开始 |
| `CCP-117` | [Images 图片集](../../design/component/display/images.md)<br>`images` | 数据展示 · **XL**<br>A998/V32·依1·P2 | 契P— · 种P6 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 图片/媒体/文档预览族<br>前置：批次前置 G4<br>集成：— | B-DispMedia | 未开始 |
| `CCP-122` | [Log 实时日志](../../design/component/display/log.md)<br>`log` | 数据展示 · **L**<br>A555/V20·依1·P2 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 图片/媒体/文档预览族<br>前置：批次前置 G4<br>集成：— | B-DispMedia | 未开始 |
| `CCP-126`<br>单元 `office-viewer` | [OfficeViewer Word 渲染](../../design/component/display/office-viewer.md)<br>`office-viewer` | 数据展示 · **M**<br>A396/V14·依1·P2 | 契P— · 种P2 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 规范共享单元(office-viewer，与 #127 同单元)；图片/媒体/文档预览族<br>前置：批次前置 G4<br>与 #127 同为 type `office-viewer`，共用同一 contract.type，禁止建两个同名契约对象互相覆盖索引<br>集成：— | B-DispMedia | 未开始 |
| `CCP-127`<br>单元 `office-viewer` | [OfficeViewer Excel 渲染](../../design/component/display/office-viewer-excel.md)<br>`office-viewer` | 数据展示 · **M**<br>A396/V14·依1·P2 | 契P— · 种P2 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 规范共享单元(office-viewer，与 #126 同单元)；图片/媒体/文档预览族<br>前置：批次前置 G4<br>Excel 渲染场景行：与 #126 同一 canonical `office-viewer` 实施单元，场景差异用 overlay/字段条件表达<br>集成：— | B-DispMedia | 未开始 |
| `CCP-128` | [PDFViewer 渲染](../../design/component/display/pdf-viewer.md)<br>`pdf-viewer` | 数据展示 · **M**<br>A315/V14·依1·P2 | 契P— · 种P3 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 图片/媒体/文档预览族<br>前置：批次前置 G4<br>集成：— | B-DispMedia | 未开始 |
| `CCP-140` | [Video 视频](../../design/component/display/video.md)<br>`video` | 数据展示 · **XL**<br>A863/V25·依1·P2 | 契P— · 种P6 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 图片/媒体/文档预览族<br>前置：批次前置 G4<br>集成：— | B-DispMedia | 未开始 |
| `CCP-144` | [Alert 提示](../../design/component/feedback/alert.md)<br>`alert` | 反馈 · **M**<br>A109/V82·依2·P2 | 契P— · 种P11 · 面P7(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 轻反馈与角标头像族<br>前置：批次前置 G4<br>集成：数据域/子 Schema | B-Feed1 | 未开始 |
| `CCP-147` | [Spinner 加载中](../../design/component/feedback/spinner.md)<br>`spinner` | 反馈 · **M**<br>A96/V190·依1·P1 | 契P— · 种P12 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 轻反馈与角标头像族<br>前置：批次前置 G4<br>集成：数据域/浮层/子 Schema | B-Feed1 | 未开始 |
| `CCP-148` | [Toast 轻提示](../../design/component/feedback/toast.md)<br>`toast` | 反馈 · **L**<br>A433/V133·依2·P0 | 契P— · 种P9 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 轻反馈与角标头像族<br>前置：批次前置 G4<br>toast 属全局通知（ToastHost.vue 承载，schema type toast 非普通注册渲染器）；事件/样式契约需按真实 Host 与通知动作路径验收<br>集成：— | B-Feed1 | 未开始 |
| `CCP-149` | [Avatar 头像](../../design/component/other/avatar.md)<br>`avatar` | 其他 · **M**<br>A194/V150·依3·P1 | 契P— · 种P13 · 面P待核(非专) | generic 3 · 种E3 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 轻反馈与角标头像族<br>前置：批次前置 G4<br>集成：数据域 | B-Feed1 | 未开始 |
| `CCP-152` | [Badge 角标](../../design/component/other/badge.md)<br>`badge` | 其他 · **L**<br>A253/V100·依1·P0 | 契P— · 种P11 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 轻反馈与角标头像族<br>前置：批次前置 G4<br>badge 常作跨组件角标属性由 BadgeHost.vue 消费，独立 type 入口与包装属性入口需在设计文档中核清边界<br>集成：数据域 | B-Feed1 | 未开始 |
| `CCP-150` | [Audio 音频](../../design/component/other/audio.md)<br>`audio` | 其他 · **L**<br>A510/V172·依1·P2 | 契P— · 种P6 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 媒体任务与外部嵌入族<br>前置：批次前置 G4<br>集成：数据域 | B-Feed2 | 未开始 |
| `CCP-151` | [Tasks 任务操作集合](../../design/component/other/tasks.md)<br>`tasks` | 其他 · **L**<br>A480/V82·依3·P2 | 契P— · 种P11 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 媒体任务与外部嵌入族<br>前置：批次前置 G4<br>集成：数据域 | B-Feed2 | 未开始 |
| `CCP-154` | [Web Component](../../design/component/other/web-component.md)<br>`web-component` | 其他 · **S**<br>A71/V34·依1·P2 | 契P— · 种P3 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 媒体任务与外部嵌入族<br>前置：批次前置 G4<br>集成：子 Schema | B-Feed2 | 未开始 |
| `CCP-155` | [Schema 内嵌渲染器](../../design/component/other/amis.md)<br>`amis` | 其他 · **S**<br>A58/V11·依1·P2 | 契P— · 种P无 · 面P待核(非专) | generic 3 · 种E无 · 种A无 | 契S— · 运行未发现/待核 | 面S待核(非专) | 媒体任务与外部嵌入族<br>前置：批次前置 G4<br>type `amis` 是 Vamis 注册表内 `vamis`（rest/VamisEmbed.vue）的 alias，契约规范 type 用 vamis，面板保持 type 字段原值不改写<br>集成：子 Schema | B-Feed2 | 未开始 |
| `CCP-145` | [Dialog 对话框](../../design/component/feedback/dialog.md)<br>`dialog` | 反馈 · **XL**<br>A1226/V34·依5·P1 | 契P— · 种P15 · 面P待核(非专) | generic 3 · 种E2 · 种A3 | 契S— · 运行未发现/待核 | 面S待核(非专) | 模态/抽屉弹层容器族<br>前置：批次前置 G4<br>集成：浮层/子 Schema | B-Overlay | 未开始 |
| `CCP-146` | [Drawer 抽屉](../../design/component/feedback/drawer.md)<br>`drawer` | 反馈 · **XL**<br>A1059/V34·依5·P1 | 契P— · 种P12 · 面P待核(非专) | generic 3 · 种E2 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 模态/抽屉弹层容器族<br>前置：批次前置 G4<br>集成：浮层/子 Schema | B-Overlay | 未开始 |
| `CCP-001` | [Page 页面](../../design/component/layout/page.md)<br>`page` | 布局 · **XL**<br>A1329/V355·依14·P1 | 契P— · 种P15 · 面P待核(非专) | legacy 3 · 种E3 · 种A2 | 契S— · 运行挂k6·w | 面S待核(非专) | 页面/数据服务/多页应用枢纽族<br>前置：批次前置 B-FormCore<br>PagePlugin 插件面板（pagePanel）需与契约引用合并核对，页面区域 body/aside/toolbar/header 走子 Schema 边界<br>集成：数据域/浮层/API/动作/子 Schema | B-PageSvc | 未开始 |
| `CCP-017` | [App 多页应用](../../design/component/functional/app.md)<br>`app` | 功能 · **L**<br>A582/V95·依3·P2 | 契P— · 种P8 · 面P待核(非专) | generic 3 · 种E0 · 种A2 | 契S— · 运行未发现/待核 | 面S待核(非专) | 页面/数据服务/多页应用枢纽族<br>前置：批次前置 B-FormCore<br>集成：数据域/子 Schema | B-PageSvc | 未开始 |
| `CCP-023` | [Service 功能型容器](../../design/component/functional/service.md)<br>`service` | 功能 · **XL**<br>A932/V303·依4·P1 | 契P— · 种P11 · 面P待核(非专) | generic 3 · 种E3 · 种A2 | 契S— · 运行未发现/待核 | 面S待核(非专) | 页面/数据服务/多页应用枢纽族<br>前置：批次前置 B-FormCore<br>集成：数据域/浮层/API/动作/子 Schema | B-PageSvc | 未开始 |
| `CCP-101` | [Table 表格](../../design/component/display/table.md)<br>`table` | 数据展示 · **XL**<br>A3223/V2074·依5·P1 | 契P— · 种P2 · 面P15(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S5组/10字段 | 表格列模型族（Table/Table2 共享列契约）<br>前置：批次前置 G4,B-FormCore<br>集成：浮层/API/动作/子 Schema | B-TABLE | 未开始 |
| `CCP-102` | [Table2 表格](../../design/component/display/table2.md)<br>`table2` | 数据展示 · **XL**<br>A2352/V387·依6·P2 | 契P— · 种P19 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 表格列模型族（Table/Table2 共享列契约）<br>前置：批次前置 G4,B-FormCore<br>集成：子 Schema | B-TABLE | 未开始 |
| `CCP-103` | [Table View 表格视图](../../design/component/display/table-view.md)<br>`table-view` | 数据展示 · **M**<br>A352/V59·依3·P2 | 契P— · 种P8 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 表格列模型族（Table/Table2 共享列契约）<br>前置：批次前置 G4,B-FormCore<br>集成：子 Schema | B-TABLE | 未开始 |
| `CCP-100` | [CRUD 增删改查](../../design/component/display/crud.md)<br>`crud` | 数据展示 · **XL**<br>A3359/V692·依11·P1 | 契P— · 种P15 · 面P25(专) | legacy 8 · 种E1 · 种A2 | 契S— · 运行未发现/待核 | 面S3组/13字段 | CRUD 增删改查枢纽<br>前置：批次前置 B-TABLE,B-PageSvc<br>集成：浮层/API/动作/子 Schema | B-CRUD | 未开始 |
| `CCP-051` | [DiffEditor 对比编辑器](../../design/component/form/diff-editor.md)<br>`diff-editor` | 数据输入 · **XL**<br>A265/V207·依1·P2 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E3 · 种A4 | 契S— · 运行未发现/待核 | 面S待核(非专) | 代码/富文本编辑器族<br>前置：G4 FormItem 契约 + 批次前置 G4,B-FormCore<br>集成：表单/数据域/浮层/动作 | B-Editor | 未开始 |
| `CCP-052` | [Editor 代码编辑器](../../design/component/form/editor.md)<br>`editor` | 数据输入 · **XL**<br>A455/V283·依1·P2 | 契P— · 种P10 · 面P待核(非专) | generic 3 · 种E3 · 种A4 | 契S— · 运行未发现/待核 | 面S待核(非专) | 代码/富文本编辑器族<br>前置：G4 FormItem 契约 + 批次前置 G4,B-FormCore<br>集成：表单/数据域/浮层/动作 | B-Editor | 未开始 |
| `CCP-077` | [InputRichText 富文本](../../design/component/form/input-rich-text.md)<br>`input-rich-text` | 数据输入 · **XL**<br>A464/V27·依1·P2 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 代码/富文本编辑器族<br>前置：G4 FormItem 契约 + 批次前置 G4,B-FormCore<br>集成：表单 | B-Editor | 未开始 |
| `CCP-054` | [InputExcel Excel 解析](../../design/component/form/input-excel.md)<br>`input-excel` | 数据输入 · **XL**<br>A975/V22·依2·P2 | 契P— · 种P3 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 文件上传族（InputFile.vue 共享基础）<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单 | B-Upload | 未开始 |
| `CCP-055` | [InputFile 文件上传](../../design/component/form/input-file.md)<br>`input-file` | 数据输入 · **XL**<br>A1657/V938·依1·P1 | 契P— · 种P17 · 面P20(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | InputFile.vue 同 SFC 上传族（独立 canonical）<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单/数据域/浮层/API/动作 | B-Upload | 未开始 |
| `CCP-059` | [InputImage 图片](../../design/component/form/input-image.md)<br>`input-image` | 数据输入 · **XL**<br>A2187/V938·依2·P1 | 契P— · 种P29 · 面P21(专) | generic 3 · 种E4 · 种A1 | 契S— · 运行未发现/待核 | 面S1组/5字段 | InputFile.vue 同 SFC 上传族（独立 canonical）<br>前置：G4 FormItem 契约 + 批次前置 G4<br>集成：表单/数据域/浮层/API/动作 | B-Upload | 未开始 |
| `CCP-040` | [Combo 组合](../../design/component/form/combo.md)<br>`combo` | 数据输入 · **XL**<br>A2154/V829·依3·P2 | 契P— · 种P13 · 面P27(专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 嵌套组合/表格输入/向导族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore,B-TABLE<br>集成：表单/子 Schema | B-Combo | 未开始 |
| `CCP-082` | [InputTable 表格](../../design/component/form/input-table.md)<br>`input-table` | 数据输入 · **XL**<br>A2412/V392·依6·P2 | 契P— · 种P39 · 面P28(专) | generic 3 · 种E4 · 种A0 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 嵌套组合/表格输入/向导族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore,B-TABLE<br>集成：表单/子 Schema | B-Combo | 未开始 |
| `CCP-153` | [Wizard 向导](../../design/component/other/wizard.md)<br>`wizard` | 其他 · **XL**<br>A1369/V120·依3·P2 | 契P— · 种P9 · 面P13(专) | generic 3 · 种E2 · 种A3 | 契S— · 运行未发现/待核 | 面S1组/5字段 | 嵌套组合/表格输入/向导族<br>前置：批次前置 B-FormCore,B-TABLE<br>集成：数据域/子 Schema | B-Combo | 未开始 |
| `CCP-048` | [InputKV 键值对](../../design/component/form/input-kv.md)<br>`input-kv` | 数据输入 · **XL**<br>A2154/V57·依3·P1 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 键值对输入族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单 | B-KV | 未开始 |
| `CCP-049` | [InputKVS 键值对象](../../design/component/form/input-kvs.md)<br>`input-kvs` | 数据输入 · **XL**<br>A2154/V31·依2·P2 | 契P— · 种P3 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 键值对输入族<br>前置：G4 FormItem 契约 + 批次前置 B-FormCore<br>集成：表单 | B-KV | 未开始 |
| `CCP-041` | [ConditionBuilder 条件组合](../../design/component/form/condition-builder.md)<br>`condition-builder` | 数据输入 · **XL**<br>A257/V121·依5·P2 | 契P— · 种P4 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 条件规则与 JSON Schema 构建器族<br>前置：G4 FormItem 契约 + 批次前置 G4,B-FormCore<br>集成：表单 | B-Builder | 未开始 |
| `CCP-096` | [JsonSchema](../../design/component/form/json-schema.md)<br>`json-schema` | 数据输入 · **L**<br>A77/V43·依6·P1 | 契P— · 种P3 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 条件规则与 JSON Schema 构建器族<br>前置：G4 FormItem 契约 + 批次前置 G4,B-FormCore<br>集成：表单 | B-Builder | 未开始 |
| `CCP-097` | [JsonSchema Editor](../../design/component/form/json-schema-editor.md)<br>`json-schema-editor` | 数据输入 · **M**<br>A156/V43·依3·P2 | 契P— · 种P5 · 面P待核(非专) | generic 3 · 种E0 · 种A0 | 契S— · 运行未发现/待核 | 面S待核(非专) | 条件规则与 JSON Schema 构建器族<br>前置：G4 FormItem 契约 + 批次前置 G4,B-FormCore<br>集成：表单 | B-Builder | 未开始 |

> 列说明：`分类 / 复杂度` 格内 `A/V` 为 Amis/Vamis LOC，`依` 为依赖数，末尾为侧栏档位（P0/P1/P2）；`集成` 为 TODO 主表集成面原文。

## 7. 每刀任务单模板、真实字段核对模板与验收记录

### 7.1 任务单模板（交给每个编码 lane 前填写）

```markdown
- 任务编号：CCP-NNN（及同 canonical 单元关联行 CCP-NNN） / 批次：<批次 ID>
- 主规格：docs/superpowers/specs/2026-12-25-vamis-component-contract-single-source.md；执行计划：docs/superpowers/plans/2026-12-26-vamis-component-contract-execution-plan.md
- 工作目录/分支/基线：<路径与分支>（保留基线，不碰未授权工作区；不 commit/push 除非用户明确要求）
- 规范 contract.type 与别名/场景 overlay：<canonical、包含哪些 alias、场景差异字段>
- 本次唯一能力范围（P/E/S/专有 actions 子集）：<列出本切片具体字段名/事件名/className>
- 明确不迁移项（保留手写/回退）：<逐项列出，禁止顺手扩大>
- 逐字段核对表：附下方 §7.2 已填表（三方出处：运行时文件行号、Amis 源码/文档、设计文档）
- 公共接口与真实用户验收路径：VamisEditor / SchemaControls / EventEditorRenderer / Manager / VamisRoot / SDK embed（按适用项勾选）
- RED → GREEN 切片顺序：<每个可观察行为一条测试名>
- 回归要求：宿主覆盖与显式 []、zh/en 与宿主 locale 优先级、Schema 与事件键不被翻译污染、undo/redo、B→A→B 保真
- 门禁命令：定向包测试 + pnpm typecheck；批次收口根 pnpm test + git diff --check（涉及构建入口另加 pnpm build / preview:size）
- 收工回写：删除的旧清单路径清单、本计划状态列更新、§7.3 实际 AI 分钟；CONTEXT 由收口人写，组件 TODO 百分比不动
```

### 7.2 真实字段核对表模板（每刀必填，不拿种子/面板计数顶替）

**属性逐字段核对表**（`edit` 策略只填 `auto` / `custom` / `readonly` / 本刀排除）：

| Schema 字段路径 | 运行时读取点（文件:行/函数） | Amis 契约/插件面板出处 | 运行时默认值与动态回退 | valueType 与 accepts | edit 策略与理由 | 面板槽位/布局（__editorId/组） | 写回与 undo 测试点 | zh-CN key / en-US key |
|---|---|---|---|---|---|---|---|---|
| `<字段名>` | `<文件与行号>` | `<Amis 文件/文档章节>` | `<缺省行为，区分 undefined 与 false/0/空串>` | `<string/number/boolean/object/array/schema；哨兵值>` | `<auto 或 custom/readonly 理由>` | `<properties.basic 等>` | `<改值→画布→undo>` | `<组件.property.xxx>` |

**事件与专有动作核对表**（迁移的事件清单一次迁完整，不多不少；payload 与真实派发一致）：

| 事件/动作标识（稳定不翻译） | 运行时真实派发位置与触发方式 | Amis events/actions 声明 | payload/dataSchema 字段与类型 | 现有 editor 来源（contract/legacy/generic/none） | 是否本刀迁移 | labelKey / descriptionKey / zh-CN / en-US | 真实交互触发测试点 |
|---|---|---|---|---|---|---|---|
| `<eventName / actionType>` | `<dispatchEvent 位置>` | `<Amis 声明位置>` | `<context/字段类型>` | `<当前来源>` | `<是/否>` | `<键与中英文原文>` | `<真实操作→onEvent 一次>` |

**样式区域核对表**（契约 `styles` 与运行时 `useCustomStyle` 挂载双向核对，未挂载不声明可编辑假区域）：

| className（themeCss 区域键） | 运行时 useCustomStyle 数组与 weights/状态后缀 | 真实挂载 DOM（选择器/模板位置） | wrapperCustomStyle / selectors 目标 | states 与 capabilities | 外观页现有字段与迁移后去向 | labelKey / zh-CN / en-US | 计算样式断言（DOM+状态+CSS 属性） |
|---|---|---|---|---|---|---|---|
| `<className 键>` | `<文件:行与 weights>` | `<真实 class 落点>` | `<wrapper 或 selector>` | `<default,hover... / font,bg...>` | `<删除/引用/新建>` | `<键与文案>` | `<getComputedStyle 值>` |

### 7.3 批次验收与实际 AI 分钟记录（人工回写区，脚本重生成原样保留）

> 填写说明：`实际 AI 分钟` 记录该批次从开工到全部 DoD 门禁全绿的有效 AI 执行总耗时（多 lane 并行时同时记录墙钟分钟与合计 AI 分钟，格式如 `合计 320（墙钟 95，3 lanes）`）；G0–G3 平台批同样在「实际 AI 分钟」列标记实测分钟数，「AI 耗时估算口径」列保持「审计后待测 / 按批次记录实际 AI 分钟」，不预填日历工期单位。重生成按批次 ID 对齐保留各行已填记录。

<!-- batch-records:start -->
| 批次 | AI 耗时估算口径 | 实际 AI 分钟 | 根 test / typecheck | 证据（提交/报告/截图路径） | 收口日期 |
|------|-----------------|--------------|----------------------|---------------------------|----------|
| G0 | 审计后待测 | 未完整计时 | 根 test 3082/3082、typecheck 0、contract:plan:check + 漂移守卫通过 | contract-g0-validation.test.ts、component-contract-plan.mjs、155 项执行计划 | 2026-12-26 |
| G1 | 审计后待测 | 未完整计时 | 根 test 3082/3082、typecheck 0、contract:plan:check + 漂移守卫通过 | contract-number-property.test.ts、property-contract.ts | 2026-12-26 |
| G2 | 审计后待测 / 按批次记录实际 AI 分钟 | 未完整计时 | 根 test 3082/3082、editor 465/465、typecheck 0、contract:plan:check 通过 | packages/vamis-editor/src/style-contract.test.ts、style-contract-manager.test.ts、style-contract-pilot.test.ts、style-contract-upgrade-a.test.ts、style-contract-upgrade-b.test.ts；真实 Chromium Playwright 实测 getComputedStyle（Action 背景 rgb(255,255,255)→rgb(26,43,60) 与 undo/redo 往返，fixture A=0/B=1、rgba(0,0,0,0)→rgb(26,43,60)；临时验证产物已清理） | 2026-12-26 |
| G3 | 审计后待测 | 合计 25（墙钟 25，1 lane） | 根 test 3082/3082、editor 476/476（原 465 全保留）、SDK 1037/1037、typecheck 0 | component-runtime-locale.ts、contract-drift-guard.test.ts、action-runtime-locale-editor.test.ts、SDK 4 个 i18n 测试文件、dist SDK Chromium 实测（临时产物已清理） | 2026-12-26 |
| P-ACT | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| P-DIV | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| P-IT | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| G4 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-L01 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-L02 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-F01 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-FormCore | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-FormB1 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-FormB2 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Opt1 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Opt2 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Opt3 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Date1 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Date2 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-DispText | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-DispBadge | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-DispChart | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-DispCard | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-DispMedia | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Feed1 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Feed2 | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Overlay | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-PageSvc | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-TABLE | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-CRUD | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Editor | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Upload | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Combo | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-KV | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
| B-Builder | 审计后待测 | 待测 | 待测 | 待补 | 待填 |
<!-- batch-records:end -->

## 8. 已知边界与风险清单（执行时必须正视）

1. **无专用 builder 的 103 行 editor 字段为 `待核`**：这些类型的右栏可能由 `builtins.ts` 插件 `panelBody`（如 PagePlugin 的 `pagePanel()`、TableColumnPlugin 等）、宿主插件或 `fallback-plugin.ts` 按现有 schema 键动态生成。开工必须用真实编辑器实例核实当前右栏面板结构（含公共状态/校验组与插件区域），不能因 `buildPanelBody` 返回 `undefined` 就当面板为空。
2. **种子表不是全集且别名键不齐**：`button`、`input-password`、`input-datetime`、`input-time`、`html`、`amis` 等在 `TYPE_CATALOGS` 无同名键（部分对应规范 type 或别名另有键）；`action` 有 40 个种子属性，但 Button 面板手写项与 Amis 契约并不止这些。种子只作查漏线索，逐字段真源按 §1.3 三方核对。
3. **运行时样式 `运行未发现/待核`（137 行）不等于无样式能力**：许多表单项的输入框/标签/错误态样式在共享子组件或 `FormItem.vue` 消费，部分组件通过子 `SchemaRenderer` 透传 `themeCss` 或 CSS 类，而 `options` 是无独立 SFC 的共享状态机。设计 `styles` 契约前必须查运行时真实 DOM class 落点与 Amis `themeCss` 区域定义；若运行时尚未消费 `themeCss` 对应键，按主规格 §9.2 先补运行时真实消费再进契约（属运行时行为补齐，需独立行为测试，不顺手改 TODO 百分比）。
4. **canonical / alias 冲突与场景污染**：`input-password`（→`input-text`）、`input-datetime`/`input-time`（→`input-date`）、`input-datetime-range`（→`input-date-range`）、`html`（→`tpl`）、`button`（→`action`）在 `RENDERER_DEFS` 是静态 alias；`input-month`/`input-quarter`/`input-year` 等则是共用 SFC 但独立 canonical。契约索引按规范 type 注册，绝不为 alias 另建不同 `contract.type` 或重复键条目；`event-actions.ts` 目前把 canonical 事件继承写死在 `button`/`action`，推广 alias 前必须先泛化并测试 `submit`/`reset` 等回退。多契约同键冲突拒绝已列入 G0 基座并由查询索引显式拒绝（冲突键返回 `unsupported`）。
5. **特殊 155 行结构**：`#3 collapse/collapse-group` 与 `#111 date/datetime/time/month` 是一行多 type；`#126/#127` 是两行同为 `office-viewer`（Word 与 Excel 入口）。同一 `contract.type` 只能有一份规范契约对象；多 type 行的种子/外观汇总标 `*`，审计摘要内的计数不能直接当成某个单 type 的独立字段数。
6. **非 155 行但必须同步处理的 legacy 键**：`event-actions.ts` 的 `TYPE_EVENTS` 还有 `crud2`（复用 `CRUD_EVENTS`）和 `submit`（`LEGACY_SUBMIT_EVENTS` 引用 Action 翻译键）。`B-CRUD` 清理 CRUD legacy 时必须一并处理 `crud2` 键与 `BUILTIN_PLUGIN_EVENTS`；`submit` 作为 `action` alias 的遗留类型回退在 P-ACT/Button 事件回归时核对，不盲目删除导致提交按钮事件回退变化。
7. **编辑器现有兼容快照与外壳翻译**：主规格 §13 明确 `typeProps`/`fieldsForType` 标签仍是中文兼容快照，`Editor.*` 外壳语言包未全做，`dataSchema` 尚未被事件 UI 用于变量提示，组件专有 `actions` 未按契约迁移。各刀验收范围以主规格边界为准，不把「组件契约已迁移」夸大为「编辑器全外壳已双语」或「事件变量提示已完成」。
8. **对照与截图纪律**：契约迁移若只改内部元数据且面板视觉不变，按主规格 §12 不机械跑全量 SDK 对照；若外观组/属性槽位/事件页结构或计算样式发生变化，按 `.cursor/rules/amis-visual-verify.mdc` 做双站同状态实测与截图，批次级 `compare` 仍按 `.cursor/rules/compare.mdc` 的批次口径执行。
