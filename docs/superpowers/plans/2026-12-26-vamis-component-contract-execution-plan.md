# 组件契约全量执行计划（155 项摸底与批次清单）

- 日期：2026-12-26
- 状态：**执行真源（G0–G3 平台前置已验收；G3D 设计器一致性/i18n 验收后继续推进组件批，当前 P-ACT、P-DIV、P-IT、G4、B-L01 与 B-L02 已完成，下一阶段为 B-F01**；契约迁移范围覆盖组件 TODO 侧栏 **155** 项，不上调任何组件完成度
- **用户确定的优先级：通用框架与设计器一致性（i18n）验收前，不启动或继续组件批量迁移**。平台阶段 G0 → G1 → G2 → G3 与设计器一致性平台批 G3D 全部验收通过后，才允许启动或继续推进 P-ACT / P-DIV / P-IT 等组件批；试点与 G4 共享契约验收后再进入批量推广。
- 摸底基线：`a8b7419a`（`dev` 分支基线提交；每次运行脚本均以当前工作区源码实时重算审计数据）
- 生成方式：由 [`scripts/component-contract-plan.mjs`](../../../scripts/component-contract-plan.mjs) 自动生成。**不要手改计数、ID、type、批次列或 checklist 的 item ID/说明结构**；修改批次配置或 checklist 模板后运行 `pnpm contract:plan`，校验运行 `pnpm contract:plan:check`（也可用 `node scripts/component-contract-plan.mjs [--check] [--out <路径>]`）。重生成会自动保留执行表「状态」列、§7.4 Checklist 所有手动勾选状态与 §7.3 批次验收记录块。
- **验收勾选速查（§7.4）**：直接手改 §7.4 的 `- [ ]` ↔ `- [x]`（保持 ``- [x] `itemId` 说明`` 格式与 item ID 不变）。批次 Checklist 允许部分维度先勾且状态保持 `进行中`；最终单元验收勾选与 §6 状态列强绑定——**收口时同一笔编辑把该单元所有行状态改为 `已完成` 并勾对应 `unit:*` 行，回退时同一笔取消勾选并改回 `进行中`**，然后再依次跑 `pnpm contract:plan`（按批次 ID + item ID / 单元 ID 对齐保留，不靠行号或标题）和 `pnpm contract:plan:check`。
- 关联真源：[组件契约单一真源主规格](../specs/2026-12-25-vamis-component-contract-single-source.md)（下称「主规格」，其 CC-07 已链接本计划作为全量执行清单）、[组件 P0 TODO 实现复杂度评估表](../specs/2026-10-20-vamis-component-todo.md)（下称「TODO 主表」）、[155 篇设计文档索引](../../design/component/README.md)。

## 1. 审计口径与图例

### 1.1 数据源与提取方法

| 数据源 | 提取方法 | 角色与边界 |
|---|---|---|
| TODO「实现复杂度评估」表 | 纯 Node 解析表头与 155 个数据行（按表头名定位列，不手抄） | **唯一主清单**：155 项、编号 #1–#155、分类、组件名、type、侧栏档位、等级、Amis LOC、Vamis LOC、依赖数、集成面、设计文档链接。绝不用 163 个注册 type 或 type+alias 总数替代；#16 `action` 与 #18 `button` 两行均保留。 |
| `@maxid-open/vamis/contracts` 的 `getComponentContract` | Vite SSR `ssrLoadModule` 执行真实查询（纯入口无副作用） | **真实组件契约**：当前已接管 canonical 为 `container`（properties=4、styles=1）、`divider`（properties=7、styles=2）、`flex`（properties=7、styles=1）、`grid`（properties=5、styles=1）、`grid-2d`（properties=7、styles=0）、`hbox`（properties=7、styles=0）、`pagination`（properties=19、styles=0）、`pagination-wrapper`（properties=9、styles=0）、`panel`（properties=20、styles=5）、`tabs`（properties=24、styles=3）、`wrapper`（properties=4、styles=0）、`portlet`（properties=12、styles=0）、`switch-container`（properties=1、styles=1）、`action`（properties=48、styles=2）、`formitem`（properties=36、styles=1）、`control`（properties=37、styles=1）、`options`（properties=18、styles=0）、`input-text`（properties=65、styles=3），属性/事件/样式明细以各 meta 与 §6 契P/契S 实时审计列为准，别名按 `RENDERER_DEFS` 命中对应 canonical。其余行标 `契P— / 契S—`，表示**契约尚未接管**，不代表组件没有这些能力。 |
| `packages/vamis-editor/src/event-actions.ts` | Vite SSR 加载后逐 token 调用真实 `resolveEditorEvents({ type, includeGeneric: true/false })` | **编辑器事件来源**：区分 `contract` / `legacy` / `generic` / `none`（同时记录关闭通用回退后的严格来源）。`generic` 只是通用 click/mouseenter/mouseleave 兜底，**绝不算组件事件已迁移**。 |
| `packages/vamis-editor/src/panel-metadata.ts` | Vite SSR 加载（`.vue` 以空组件桩替代，只执行纯面板 Schema 构建器，不渲染 DOM），调用真实 `hasDedicatedPanel` / `buildPanelBody` | **editor 面板摸底**：专用面板有无 + 属性字段 `name` 去重数 + 外观组/字段数。无专用 builder 的行一律记 `待核`（可能由 `builtins.ts` 插件 `panelBody` 或动态 fallback 提供），不伪造精确字段数。 |
| `packages/vamis-core/src/schema-type-catalogs.ts` `TYPE_CATALOGS`（本基线 165 个键） | Vite SSR `ssrLoadModule` 读取（与数据 URL 转译等价的纯模块读取，支持精确键与大小写一致键匹配，不猜测同义词映射） | **运行时自述种子**：统计 `properties` / `events` / `actions` 键数。种子是文档/补全提示，**种子计数不是组件完整能力上限；种子缺失（`种无`）不等于运行时没有该字段或事件**。 |
| `packages/vamis/src/renderers/**/*.vue`（及宿主回退文件） | 纯递归遍历目录 + TypeScript AST 解析 `<script>`：定位 `useCustomStyle` 调用、`classNames` 数组与 `*CUSTOM_STYLE_CLASSES` 常量的 `key`、解构出的 `themeClass`/`wrapperClass` 或 `setThemeClassName` 使用点、`wrapperCustomStyle` 选项 | **运行时样式挂载**：有真实 `useCustomStyle` 消费（挂载）才记 `运行挂k<key数>`；否则记 `运行未发现/待核`（可能是子控件/共享壳/宿主间接消费或尚未实现，**绝不等于 Amis 无样式能力**）。 |
| `packages/vamis/src/renderer-defs.ts` `RENDERER_DEFS`（本基线 164 条注册） | Vite SSR 加载，建立 type 与 alias → 规范 `def.type`、渲染器 `file` 映射 | **规范契约键与共享族依据**：判断哪些行共享同一 canonical `contract.type`、哪些行共享同一 SFC 文件、哪些行未直接注册（宿主/契约行）。 |

> Vite SSR 加载面板构建器时会对 `pipeIn`/`pipeOut` 函数与 `registerListItemsControl()` 等模块初始化做真实执行；统计的字段数是 `buildPanelBody(type)`（含 CC-04a/b 公共分组组装与默认开启的契约属性组装）返回 Schema 树中**非空 `name` 属性去重数**，不包含纯分组容器名。CRUD 顶层为「常规/接口/外观/事件/其他」五页签，其 `面P` 为 `general + api + other` 非外观/非事件页字段合计。

### 1.2 紧凑格式图例

| 列 | 格式 | 含义 |
|---|---|---|
| `P`（属性） | `契P<契约属性> · 种P<种子属性> · 面P<面板字段>(<专/非专>)` | `契P—` = 组件契约未接管属性；`契P4(block/label/level/size)` 为格式图例示例（Action 实时契约属性数以实时审计 `契P<n>` 与 §2.2 数值为准）。`种P无` = `TYPE_CATALOGS` 无该键；`种P<number>` 为种子属性键数（`*` 多 type 并集，`缺` 行内部分 token 无种子）。`面P` 为有专用面板时的字段去重数（`*` 多 token 并集），无专用面板为 `面P待核(非专)`。 |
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
| 组件契约已接管 | **20 / 155** 行（#2 container→canonical container；#4 divider→canonical divider；#5 flex→canonical flex；#6 grid→canonical grid；#7 grid-2d→canonical grid-2d；#8 hbox→canonical hbox；#9 pagination→canonical pagination；#10 pagination-wrapper→canonical pagination-wrapper；#11 panel→canonical panel；#12 tabs→canonical tabs；#13 wrapper→canonical wrapper；#14 portlet→canonical portlet；#15 switch-container→canonical switch-container；#16 action→canonical action；#18 button→canonical action；#29 formitem→canonical formitem；#30 control→canonical control；#31 options→canonical options；#67 input-password→canonical input-text；#84 input-text→canonical input-text） | 共 18 个真实契约 meta 文件（Container.meta.ts、Divider.meta.ts、Flex.meta.ts、Grid.meta.ts、Grid-2d.meta.ts、Hbox.meta.ts、Pagination.meta.ts、PaginationWrapper.meta.ts、Panel.meta.ts、Tabs.meta.ts、Wrapper.meta.ts、Portlet.meta.ts、SwitchContainer.meta.ts、Action.meta.ts、Formitem.meta.ts、Control.meta.ts、Options.meta.ts、InputText.meta.ts），canonical 分别为 `container`（properties=4、styles=1）、`divider`（properties=7、styles=2）、`flex`（properties=7、styles=1）、`grid`（properties=5、styles=1）、`grid-2d`（properties=7、styles=0）、`hbox`（properties=7、styles=0）、`pagination`（properties=19、styles=0）、`pagination-wrapper`（properties=9、styles=0）、`panel`（properties=20、styles=5）、`tabs`（properties=24、styles=3）、`wrapper`（properties=4、styles=0）、`portlet`（properties=12、styles=0）、`switch-container`（properties=1、styles=1）、`action`（properties=48、styles=2）、`formitem`（properties=36、styles=1）、`control`（properties=37、styles=1）、`options`（properties=18、styles=0）、`input-text`（properties=65、styles=3）；契约事件均为 click/mouseenter/mouseleave 3 个（Divider 为宿主通用事件契约接管），专有 actions 未声明。其余 135 行全部 未接管属性/样式契约。 |
| 自述种子覆盖 | 有种子行 **146**，完全无种子行 **9** | 完全无种子的行：#18(button)、#29(formitem)、#31(options)、#43(input-datetime)、#46(input-datetime-range)、#67(input-password)、#86(input-time)、#113(html)、#155(amis)。其中 `button`（种子在 action 键下）、`input-password`/`input-datetime`/`input-time`（alias 在规范 type 键下）属别名无独立种子键，`html`/`amis` 同理；仍须按运行时核对，不能当无能力。 |
| editor 专用面板（PANEL_BUILDERS） | 静态 builder **65** 个 + 别名映射 **2** 个 = `dedicatedPanelTypes()` **67** 个 | 155 行中任一/全部 token 命中专用 builder 的行 **62** 行（完全专用 **62** 行，部分专用 **0** 行），无专用 builder **93** 行（字段数全部标 `待核`）。 |
| 事件来源（includeGeneric: true） | contract **21** · legacy **3** · generic **131** · none **0** | legacy 行：#1(page)、#28(form)、#100(crud)。仅 `generic` 的 **131** 行中，关闭 `includeGeneric` 后解析为 `none`（0 事件）的有 **131** 行——证明它们除通用三鼠标事件外没有 editor 专属事件清单，更没有契约事件。注意 `event-actions.ts` 的 `TYPE_EVENTS` 另有 `crud2`、`submit` 两个非 155 独立行键，CRUD/Button 批次需一并清理核对。 |
| 运行时样式挂载扫描 | `renderers/` 下共扫描 **196** 个 `.vue`，含 `useCustomStyle` 调用 **16** 个、判定真实挂载 **16** 个；映射到 155 行后 `运行挂` **18** 行，`运行未发现/待核` **137** 行 | `运行挂` 行：#1(page)、#2(container)、#4(divider)、#5(flex)、#6(grid)、#11(panel)、#12(tabs)、#15(switch-container)、#16(action)、#18(button)、#28(form)、#29(formitem)、#67(input-password)、#72(radios)、#84(input-text)、#106(cards)、#108(chart)、#112(each)。其余 137 行未发现挂载**不能据此断言 Amis 无样式能力**（不少组件样式在共享子控件或 FormItem 壳消费，或 Vamis 尚未接入该样式管道），必须逐刀查 Amis 源码与设计文档。 |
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

## 3. 平台前置、设计器一致性与共享能力规范（G0–G3 平台、G3D 设计器一致性、P-ACT/P-DIV/P-IT 试点与 G4 共享契约）

> **用户确定的优先级：通用框架与设计器一致性（i18n）验收前，不启动或继续组件批量迁移** 平台 G0、G1、G2、G3 四批均已验收通过；G3D（Designer consistency / i18n）平台批验收后才继续推进组件试点与推广（当前工作区 P-ACT #16/#18 保持 `进行中` 直至八项 DoD 全过，不因计划重生成改变状态）。平台批不占用 155 组件行。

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

- **状态**：**已完成（通用样式框架与 Action `className` pilot）**；Button 全量样式随后已在 P-ACT 收口，#16/#18 已完成；本 G2 平台记录不代表当时的组件完成态，组件 TODO 百分比不上调。
- **已交付平台能力**：`packages/vamis-editor/src/style-contract.ts` 提供 `resolveEditorStyles`（请求 type 宿主显式 `styles` 含动态函数与 `[]` → 通用 canonical 宿主 `styles` → 内建 `contract.styles` → `none`；`unsupported` 空样式+诊断；深拷贝并复用组件词包注册）、`CONTRACT_STYLE_REF_TYPE = 'contract-style'` 显式引用与 `composeStyleContractPanel`（复用 `themeBaseGroup`/`themeBaseFieldsSchema`/`singleCssGroup`，`capabilities` 映射与 `padding`/`margin` 独立隐藏，`selectors` → `wrapperCustomStyle[root或selector]`；只向已有 appearance 页自动收集未放置区域并按契约顺序不重复、支持 `exclude`、重复/丢失/手写冲突诊断与重组合幂等，稳定 `__editorId` 基于 className/用途）与 `localizeStyleContractPanel`（同实例切 locale 更新样式组 title、selector label、能力与状态标题，保持 rightTab/选中/collapse/Schema/undo）。`PluginInterface`/`BasePlugin` 增可选 `styles`，Manager 建 `pluginStyles` 索引并提供 `getPluginStyles`/`getStyleContractDiagnostics`；`buildPanelBody`/`panelBodyForType` 无 Manager 默认组合样式，`composeContractProperties: false` 保持未组合基础布局。`index.ts` 导出公共 API，`contracts` 纯入口边界不变。
- **Action 平台最小 pilot 边界（已执行）**：`ACTION_CONTRACT.styles` 仅声明 `className` 一个区域（`default`/`hover`/`active`、`font`/`background`/`border`/`padding`/`margin`/`radius`、根 `.vamis-button` isRoot 与 `span` 两个 selector，zh-CN/en-US 齐全）。`buildButtonPanel` 已删除对应手写 `themeBaseGroup` 与 `singleCssGroup`，改为携带 `iconSize` 手写 `extra` 的 `contract-style` 引用；`level`/`activeLevel`/`size` 不动，全面板 className 基础组与 `自定义样式` 组、root/span 编辑器各一份。本刀**未迁 `iconClassName`**（仅保留原 `themeCss.iconClassName.iconSize` 附加字段），未改 `Action.vue` 运行时映射，未迁 Button 剩余复杂属性，#16/#18 均保持 `进行中` 并在 P-ACT 收口。
- **验收结果**：通用夹具与 Action 单元/宿主/VamisEditor 测试随 editor 全量 **465/465** 通过（原 446 全保留），`pnpm typecheck` **0**；契约与词包 A/B 实验（仅 B 契约+词包新增未在布局引用的 `accentSurfaceClassName` 区域）在独立 fixture 上验证 A 不出现、B 自动出现一次并中英文切换，`ThemeColorControl` 写 `themeCss` 经真实 `useCustomStyle` 驱动目标 DOM class 与 `<style>` 注入。真实 Chromium（Playwright）实测 `getComputedStyle`：Action 按钮背景 `rgb(255, 255, 255)` → `rgb(26, 43, 60)`、undo 回白且去 class、redo 恢复且保留 `<style>` 规则，切英文组/选择器/能力标题更新而 Schema 与计算样式不变；fixture 背景 `rgba(0, 0, 0, 0)` → `rgb(26, 43, 60)` 同样通过 undo/redo 与 locale 保持验证。最终随通用框架收口复核根 `pnpm test` **3082/3082** 通过。

### 3.4 G3：通用运行时 i18n 与漂移守卫（0 组件行）

- **状态**：**已完成（平台机制与 Action 兜底验证；完整 Button 仍归 P-ACT）**。
- **通用运行时语言资源机制**：`packages/vamis/src/component-runtime-locale.ts` 提供 `registerComponentRuntimeLocales(pack)`（委托 core 统一 `registerLocalePack`，按资源包对象身份 + 规范化 locale `normalizeLocale` 去重并调用 `extendLocale(locale, messages, false)`；G3D-a 起 editor `registerComponentContractLocales` 与新 `registerEditorLocales` 同样委托该 core API）与 `translateComponentRuntime(env, key, options)`；宿主预置键不被覆盖、宿主后续 `extendLocale`（默认 cover=true）可覆盖且再次挂载不复活已删覆盖，`env.translate` 显式优先，支持 `data` `{{}}` 插值与缺失 key 回退（`env.translate` 未命中再经 `makeTranslator(env.locale)` 回退，随后 `fallbackKey`/`fallback`，最终回退 key）。不依赖 editor/`event-locale.ts`、不 import SFC/`register.ts`，`contracts` 纯入口不注册任何语言、不引入 helper，无全量语言包副作用注册。
- **Action 平台验证载体**：`Action.vue` setup 显式调用 `registerComponentRuntimeLocales(ACTION_EVENT_LOCALES)`；两处 catch 的非 `Error` 兜底统一为稳定 key `Action.runtime.failed`（zh-CN「操作失败」、en-US「Operation failed」，均在 `Action.locale.ts`），`Error.message` 原样保留、用户 `confirmText` 不覆盖。独立 Vue `VamisRoot`、SDK `vamis.embed`（初始 en、`updateProps` zh↔en、双实例隔离）、lazy 按需分块（加载 Action 前 key 未注册、加载后自动翻译、无需 editor）与 `VamisEditor` 同实例 zh→en→zh 均已用真实点击与真实 `env.notify` 验证；历史已入队 toast 不做 retroactive 改写声明，仅断言新触发通知跟随语言。未迁 `iconClassName`、P-ACT 复杂属性或 Button 其他运行时文案。
- **漂移守卫**：`scripts/component-contract-drift.mjs` 纯评估器接入 `scripts/component-contract-plan.mjs` 与 `--check`，对真实漂移 `exit 1`；漏 en key、重复面板 auto 字段、失效/重复 `contract-style` 引用、契约 style 指向运行时扫描不到的挂载、事件回退 legacy/generic 均经夹具测试证明失败。覆盖与不能覆盖范围见 §5.3。
- **验收结果**：editor 全量 **476/476**（原 **465** 全保留，新增 11 条）通过，SDK 全量 **1037/1037**（含本刀新增 12 条通用 helper/宿主/embed/lazy 测试）通过，`pnpm typecheck` **0**，`pnpm contract:plan:check` 通过（found canonical 1、内建专用面板类型 2、属性/样式/事件 4/1/3、运行时挂载待核 0）。`pnpm sdk:build` 后真实 Chromium 加载 `dist/sdk.js` 实测：宿主预置 `Browser host preset` 保留、A/B 双实例分别稳定 `操作失败`/`Operation failed`、`updateProps` zh↔en 跟随、`Error` 原样为 `dist-exact-message`、pageerror 0；浏览器脚本经 stdin 执行、本地静态服务与临时目录测试产物均已清理/不入库。最终根 `pnpm test` **3082/3082** 通过。

### 3.5 G3D：设计器一致性 / i18n（Designer consistency / i18n，0 组件行）

- **目标**：core 运行时、组件契约与 `vamis-editor` 外壳 / 共享控件 / 嵌套 `SchemaRenderer` 遵循同一 i18n 标准：稳定 key、core `registerLocalePack` / `makeTranslator` 注册与回退、宿主 `translate` 与预置/后续 `registerLocale`/`extendLocale` 覆盖优先、实例 `locale` 响应式、展示副本与业务 Schema / 稳定 ID 分离；禁止新增私有翻译器、初始化中文 `env` 覆盖宿主环境、硬编码新界面文案。
- **G3D-a（基座 + 主壳公共页签，已交付子切片）**：core `registerLocalePack` 统一去重注册，`registerComponentRuntimeLocales` 与 `registerComponentContractLocales` 委托同一实现；editor `registerEditorLocales`（`Editor.*` 词包走同一 core API）、唯一 computed `editorTranslate` 与 `useEditorTranslate`（`EditorEventTranslateKey` 保留兼容 alias），`editorPanelEnv.translate`/`locale` 响应式同步；`SchemaControls`（及小范围同类 `MobileDeviceToolbar`/`EventSchemaForm`）不再无条件 provide 初始化中文 env；主壳左面板标题（组件/视图结构/源码/全局变量）、右侧普通 `properties/appearance/events` 与 CRUD `general/api/other` 页签显示、预览/编辑及公共组展示副本翻译。G3D-a 的证据已纳入 G3D 整批验收。
- **G3D-b 已完成子切片（共享弹窗 + 事件/动作公共界面 + 主壳工具与通知首切片）**：`EventEditor`（添加事件、已添加提示、动作行工具提示/aria、拖拽提示、温馨提示前缀、空态、事件配置弹窗标题/说明/防重/埋点字段与校验错误/确认取消）、`EventActionDialog`（标题/说明/常用动作标签/执行动作/搜索与清空/未匹配/空态/动作说明/基础设置/高级设置/无配置内容/错误忽略选项与说明/阻断·执行·确认文案与 placeholder/提交校验、内置通用动作 label/description/group/field/options 展示副本经 `localizeActionOption` 与 `translateBuiltinActionText` 翻译而 `value`/`defaultValue`/`actionType` 不变、常用动作 localStorage `value` 不变、确认/取消写回语义不变）、`JsonValueInput` JSON 校验提示（供 `EventJsonFieldControl`/`EventSchemaForm` 复用）、`ContextDataDialog`（标题、当前/上层/上 N 层层级标签按 index 展示副本、确认取消）、`EditorScaffoldDialog`（缺省标题、向导步骤 aria、skip/prev/next/confirm/cancel 按钮与必填错误文案随语言即时更新，Schema 字段 label/title 不动）、`EditorSourcePanel`（内层 `VamisRoot` 显式 `:locale`/`:translate` 转发 + 源码解析错误展示文案可选 translator，无上下文调用默认中文不变）、`EditorInsertDrawer`/`EditorSubRendererPicker`（抽屉标题、系统/自定义页签、搜索 placeholder/aria、全部标签显示文案、详情、空态、替换/插入/取消/关闭 label）、`EditorQuickEditPopover`（关闭/加粗/斜体/段落标签 aria、内容/文字内容/文字格式标签与格式选项展示副本）、`VamisEditor` 主壳品牌/桌面移动 aria 与 tooltip/快捷键触发与弹窗/左轨工具提示（区分 `大纲`/`代码` 轨提示与 `视图结构`/`源码` 面板标题）/悬浮与折叠按钮/面板与画布拖拽提示/空页提示/系统与自定义组件与搜索/大纲查询与弹窗列表、`Manager` copy/cut/空剪贴板 paste 通知经 `EditorManagerConfig.translate` 实例 hook 解析（`VamisEditor` 注入当前 computed translator，无上下文 `new EditorManager` 保持中文）。`EditorPaletteItem` 默认中文 `previewEnv` 与 `EditorSourcePanel` 内层 `VamisRoot` 已修复显式转发祖先 `locale` 与统一 `translate`。以上随原始词包校验、同实例 zh→en→zh 全链路（不写 Schema/undo/选中/rightTab/未提交输入）与双实例弹窗隔离/宿主覆盖测试验收，相关证据已纳入 G3D 整批验收。
- **G3D-b remainder（已完成并纳入整批验收，含 `editor-remainder-i18n.test.ts` 21 条新测试）**：主题/样式公共控件（`ThemeColorControl`/`theme-color.ts`/`theme-color-tokens.ts`、`ThemeBoxModelControl`/`theme-box-model.ts`、`ThemeShadowControl`/`theme-shadow.ts`、`ThemeFontControl`、`ThemeBaseFields`、`CssCodeEditor`，及 `theme-base-builder.ts` 尺寸/默认标签展示副本）与 `ScaffoldFetchColumns`、`MobileDeviceToolbarControl` 公共文案；API 配置三组件与 `api-config.ts`（`buildApiErrorKeys` 存稳定 `Editor.api.*` 键，确认时才构建值，`urlRequired`/`cacheInvalid`/`jsonInvalid`/`jsonNotObject` 随语言即时切换，`method`/`dataType`/URL/用户 messages/adaptor 代码原值不变）；remark 三选项与设置弹窗公共文案；`KvDataEditor`/`ListItemsEditor` 固定文案（用户 `fields[].label`/`options`/`addText`/`emptyText` 自定义值不动）；`JsonValueInput` 沿用首切片 JSON 校验提示。词包层面 `EDITOR_LOCALES` 扩至 548 键并把 `style-contract.ts` 的 `Editor.styleContract.*`（13 键）与 `panel-special-controls.ts` 的 `Editor.contractProperty.*`（2 键）从私有 `extendLocale` 迁入统一 `registerLocalePack` 注册。env 审查结论：`EditorFrame` 独立 `createApp` 现显式安装独立 `createPinia` 并给 `VamisRoot` 传响应式 `:locale` 与 `:translate`（优先 `env.translate`），修复宿主 `env.translate` 后续变更到不了 iframe 内层运行时的断链；`VamisEditor` `previewEnv` 显式补 `locale`/`translate` 且桌面画布 `VamisRoot` 显式传 `:locale`/`:translate`（`VamisRoot` 本身不消费 `env.translate` 变更，必须走 prop），`MiniEditor` 独立入口与主画布一致；业务 label/title 不做键翻译，节点级 `en-US` schema 覆盖与 `env.replaceText` 按 core 原语义生效（均有测试实证）。
- **G3D-c（已完成并纳入整批验收）**：1）硬编码中文/私有通道存量守卫与少量公共 chrome 清理：`scripts/editor-i18n-guard.mjs`（+ `.d.mts` 与 Vitest 9 条）用 TS AST + `@vue/compiler-sfc` template AST 统计 UI 字符串字面量/模板文本/属性（排除注释、属性键、`value`/`defaultValue` 子树与标识符字段、测试/fixtures/词包中文），基线 JSON `packages/vamis-editor/test-fixtures/editor-i18n-baseline.json` 冻结为 100 个扫描生产文件、49 个含中文文件、2278 处上限（逐文件只减不增，新文件含中文即失败）；`makeTranslator` 按文件白名单上限、`extendLocale` 生产白名单 `{}`（统一走 `registerLocalePack`）、`provideEnv` 仅白名单两处且内联 `provideEnv(createDefaultEnv(...))` 全禁；负例（新中文文件/超上限/私有 extend/makeTranslator/默认 env 覆盖及真源内存副本注入）均失败，减少计数通过。`EditorNodeToolbar`「更多」、`GlobalVariablesPanel`、`EditorOutlineDrop` 提示、`ContextJsonTreeNode` aria/计数与 `preview.ts` 内置画布占位已清理（自定义 `region.placeholder`/`label` 与业务值不动），剩余 `panel-metadata.ts`/`event-actions.ts`/`scaffold-forms.ts` 等存量基线由 CCP 批递减。2）事件 `dataSchema` 变量提示最小真实实现：`EditorEventOption.dataSchema` 深拷贝并递归翻译 `title`（函数型保留不调用），`flattenEventVariables` 展平路径（`context`、`context.nativeEvent`，数组项 `rows[].name`），`EventEditor` 按 `draftEventName` 传 `EventActionDialog` 只读变量区（中文 `可用事件变量`/`上下文`/`鼠标事件对象`，英文 `Available event variables`/`Context`/`Mouse event object`；无 dataSchema 不渲染空框）；真实 Action click 契约测试与运行时 `${event.context.nativeEvent.type}` → `click` 验证路径与 payload 对应，弹窗取消不改 Schema/undo、确认写回并可 undo。3）并排双实例 Chromium 验收：宿主页并排两个独立 document iframe 各挂一个 `VamisEditor`（避免同 document 模态遮罩互挡），覆盖主壳页签/公共组、同时打开的动作弹窗（含变量提示与切语言）、ThemeColor popover、Remark 设置弹窗与未提交 title 草稿、已迁 Action 面板、桌面与移动 EditorFrame iframe 画布内置运行时提示（`操作失败`/`Operation failed`）、宿主 `translate` 只作用目标实例、业务 label/title（`添加事件`/`属性`）不被当键翻译，19/19 通过、0 pageerror（`/tmp/vamis-g3d-c-verify/report.json`）。
- **Checklist 与状态（已完成）**：G3D-a/b/c 全部交付，根 `pnpm test` **3140/3140**、editor **560/560**、typecheck 0、i18n guard 与 Chromium 双实例矩阵 **19/19** 通过；§7.4.1 `G3D:*` 八项统一勾选，§7.3 已记录整批验收，下一阶段恢复 P-ACT。

### 3.6 P-ACT / P-DIV / P-IT：平台之后的三组组件试点（G0–G3 与 G3D 验收后才允许启动/继续）

- **P-ACT（#16 `action` + #18 `button`，同一 canonical `action` 单元，2 行 1 单元，已完成）**：G0–G3 与 G3D 验收之后继续收口 Button 组件自身范围：
  1. **CC-04b 属性迁移收口（48 项 + 显式 owner 边界）**：`ACTION_PROPERTIES` 共 48 项（31 auto + 17 custom），覆盖 39/40 `TYPE_CATALOGS` 种子属性与 `iconOnly`/`tooltipRootClose`/`vendor`/`popOverContainerSelector`/`reload`/`tooltipTrigger`/`args`/`messages`/`onClick` 9 个非种子运行时字段；`actionType` 保持面板原 10 项子集与 unknown 旧值保真，`activeLevel` 与 `level` 共用 options。唯一未入契约种子键 `link` 由 `url` 字段（`actionType=url/link` 条件显示）与 `actionJumpUrl` 的 `rec.url || rec.link` 回退覆盖；`target`/`copy`/`content`/`onEvent`/`componentId`/`componentName`/`disabled`/`visible`/`visibleOn`/样式通道等不进入 `ACTION_PROPERTIES` 的字段全部由 `ACTION_NON_PROPERTY_FIELDS` 给出 owner 与理由。复合/联合 `custom` 字段无专用编辑器时统一走 `contract-property-readonly` 只读提示 + 当前节点源码入口，不字符串化。
  2. **运行时 i18n、样式与升级收口**：`Action.runtime.failed` 与倒计时默认模板 `Action.runtime.countDown`（组件词包）、`Toast.fallback`/`Action.requestFailed`（core 词包）均已双语接入并经 SDK `updateProps` 验证；样式 `className`/`iconClassName` 2 区域、hover/active `:not(:disabled):not(.is-disabled)` 权重守卫与 CSS 编辑器 `wrapperCustomStyle` 真实改写/undo/redo 通过 Vitest 与真实 Chromium `getComputedStyle` 自检（`/tmp/vamis-pact-final-verify/report.json` 9/9）。完整 Action A/B（B 仅契约/词包新增字段与样式区域）与真 `Action.vue` B→A→B 深等保真通过；`P-ACT` 八项 Checklist 与 `unit:action` 已全部勾选，标准根 `pnpm test` **3208/3208** 通过。
  - **验收**：Button 单元八项 DoD（§5.1）全部通过，#16/#18 已同步标记 `已完成`，`unit:action` 已勾。
- **P-DIV（#4 `divider`，1 实施单元，已完成）**：Divider 独立 canonical 契约已落地：7 种子属性全入契约（6 auto + `title` `schema/custom`+customField 字符串/数字编辑与对象/数组只读源码，全部无 `defaultValue` 由 core 动态回退）；样式 `titleWrapperControlClassName`/`titleControlClassName` 2 个仅 `default` 区域（运行时 weights 仅 default `important`，不伪造 hover），均不声明 `selectors`（`wrapperClass` 未挂 DOM）；`click`/`mouseenter`/`mouseleave` 3 宿主事件契约接管，`resolveEditorEvents` 泛化到 canonical 自身并保留 `submit`/`reset` 回退；运行时内置文案审计为无、纯入口零词包注册；A/B 与 B→A→B 深等保真、真实 Chromium **14/14** 与标准根 `pnpm test` **3264/3264** 通过。八项 Checklist 与 `unit:divider` 全部勾选，#4 已完成，下一阶段为 P-IT。
- **P-IT（#84 `input-text` + #67 `input-password`，同一 canonical `input-text` 单元，2 行 1 单元，已完成）**：
  - `input-password` 在 `RENDERER_DEFS` 是 `input-text` 的静态 alias，两行共享 `contract.type = 'input-text'` 规范契约；`input-password` 专有 `revealPassword` 等属性与 `review`/`encrypt` 事件用场景 overlay/请求 type 策略限定，不污染普通 `input-text`。
  - 完成 **CC-06 第 1 步 `input-text` 事件契约**：核 `change/focus/blur` 与 `INPUT_TEXT_EVENTS` 中 `review/encrypt` 的真实派发与 payload，补齐真实支持的事件，删除 `TYPE_EVENTS['input-text']` 与 `BUILTIN_PLUGIN_EVENTS['input-text']`，泛化 `event-actions.ts` 写死 `button`/`action` 的 canonical 继承并保留 `submit`/`reset` 回退。
  - 沉淀 FormItem 共享需求（label/description/remark/required/validations/labelWidth/horizontal/size/disabled 等）作为 G4 输入；广泛表单项推广一律等 G4。
  - **验收**：30 属性（26 auto + 4 custom）、3 样式区域、8 场景事件与 8 个运行时文案键已落地，旧清单已删除；A/B 与 B→A→B、标准根 `pnpm test` **3311/3311**、Chromium **20/20**、`pnpm build` 与 preview:size 均通过。P-IT 八项 Checklist 与 `unit:input-text` 全部勾选，CCP-084/CCP-067 同步完成，下一阶段为 G4。
- **组件推广放行闸门**：P-IT 验证完成后才执行 **G4 共享 FormItem/Options/Control 契约**；G4 全绿并回归 InputText 后，才允许启动 `B-*` 批量推广。

### 3.7 G4：共享 FormItem / Options / Control 契约（#29 formitem、#31 options、#30 control）

- **`formitem`（#29）**：声明 FormItem 外壳共享属性片段/契约工厂（`name/label/placeholder/description/labelRemark/remark/required/disabled/readonly/visibleOn/disabledOn/validateApi/validateOnChange/size/horizontal/labelWidth/labelAlign` 等，以运行时 `FormItem.vue`/`formContext.ts` 与 Amis FormItem 逐项核对后定稿）；表单项控件的规范契约通过共享片段组装自身 `properties`（每个组件契约仍是完整自包含的 `properties` 数组或经确定性纯函数展开），面板合并公共组按稳定 `__editorId` 去重。`static` 与 `validations` 复杂对象走 `custom`/`readonly`。
- **`options`（#31）**：抽取 Options 共享属性片段（`options`/`source`/`labelField`/`valueField`/`multiple`/`joinValues`/`extractValue`/`delimiter`/`searchable`/`searchApi`/`filterOption`/`clearable` 等，以 `optionsControl.ts`/`options.ts` 与各控件差异核实），形成可被 Select/Checkboxes/Picker/Tree/Transfer 契约复用的纯函数，不建全局可变共享数组引用。
- **`control`（#30）**：表单项包裹控件契约，复用 FormItem 片段并核专属包裹字段。
- **验收**：共享片段在 InputText（P-IT 回归）+ 至少 2 个差异较大的选择器/输入组件夹具上验证无字段重复、无交叉污染；`object`/`array` Options 配置走已验证 `custom` 或只读边界；通过后才放行 `B-*` 批次。
- **G4 最终验收（已完成）**：三个 canonical（`formitem`/`options` 的最终单元 ID 为 `unit:contract:formitem`/`unit:contract:options`，`control` 为 `unit:control`）代码、测试与 Chromium 证据完整；标准根 `pnpm test` **3362/3362**、Chromium **17/17**、构建与 preview:size 全过。§6 三行与三个最终单元已同步完成，G4 八项 Checklist 全勾，后续 B-* 批次按执行顺序推进。完整证据见主规格 §13 G4 记录与 `/tmp/vamis-g4-verify/`。

### 3.8 跨阶段共享平台技术规则（所有批次必须遵守）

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
  → G3 平台：通用运行时 i18n 与漂移守卫
  → G3D 平台：设计器一致性 / i18n（G3D-a 基座+主壳页签 → G3D-b 公共控件 → G3D-c 存量守卫与双实例全工作区验收；全部验收后才继续组件批）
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

0. **用户确定的优先级调序：平台 G0–G3 与设计器一致性 G3D 先于一切组件批继续推进，Button 剩余复杂属性移出平台必需项**：先完成 G0（审计/协议/locale/冲突校验）、G1（number 通用属性适配）、G2（通用样式构建，Action 仅最小 styles pilot）、G3（通用运行时 i18n 与漂移守卫）四个 0 组件行平台批，并在 G3 与 P-ACT 之间插入 G3D（Designer consistency / i18n，0 组件行平台批，分 a/b/c 三阶段验收）；G3D 验收后已完成 P-ACT、P-DIV 与 P-IT（根 3311/3311、Chromium 20/20 与八项 Checklist 全过）；下一阶段进入共享 FormItem/Options/Control（G4，名称保持共享 FormItem/Options，避免与平台 G3 重号）。`--check` 断言批次总数 36、平台批为前五批（G0/G1/G2/G3/G3D）且 `rows` 为空、P-ACT 与所有后续非平台批均在 G3D 之后、推广批均在 G4 之后。
1. **`input-password`（#67）并入 `P-IT` InputText XL 试点批**：按 TODO 分类它原可排后面，但 `RENDERER_DEFS` 将 `input-password` 定义为 `input-text` 的静态 alias，共享规范契约键 `input-text`。若拆到后续批次，一旦 `input-text` 契约入索引，`input-password` 会立刻经 alias 命中部分契约而出现属性/事件半迁移。故将两行作为同一实施单元在 `P-IT` 一次闭环（CC-06 第 1 步 `input-text` 也在此完成）。
2. **`page`（#1）不放在早期「布局/功能」批，而与 `service`/`app` 组成 `B-PageSvc` 重型枢纽批放在 `form` 之后、`crud` 之前**：CC-06 硬约束要求事件契约顺序 `input-text → form → page → crud`，同时要求每组件按垂直切片干净收口、避免长期双真源。把页面/服务/应用三个数据域/容器枢纽作为 heavy 批（3 单元）排在 `B-FormCore`（CC-06 `form`）之后，既严格满足 `form < page`，也让 `page` 与 XL/L 枢纽同组，不拆开 `page` 的属性与事件两半。`page` 批次前置声明 `B-FormCore`，执行表顺序也严格位于 `form` 之后。
3. **表格族 `B-TABLE` 排在 `page` 之后、`B-CRUD` 之前**：`crud` 强依赖表格列模型与分页/选择契约，`table/table2/table-view` 先行共享列契约可减少 CRUD 返工；CC-06 只约束到 `crud`（此时 `input-text < form < page < crud` 依然严格递增）。`Dialog/Drawer`（`B-Overlay`）作为反馈分类的重型弹层容器标 `heavy`（2 单元）放在「反馈/其他」阶段尾部，不受常规批 4–12 下限限制。

### 4.2 批次总览表

- 估算口径（纯 AI 编码执行）：全计划所有批次（含 G0–G3 与 G3D 平台批）统一为 **「审计后待测 / 按批次记录实际 AI 分钟」**，不预填日历工期类数字；实测结果回写到 §7.3 的 `实际 AI 分钟` 列。
- `kind` 规则：`normal` = 常规推广批（每批 **4–12 个实施单元**，本计划全部满足）；`heavy` = 重型批（每批 **1–3 个实施单元**，重型单独或 2–3 个）；`platform`（G0–G3 与 G3D，均 0 组件行）、`pilot`（P-ACT 2 行 / P-DIV 1 行 / P-IT 2 行，各 1 实施单元）、`shared-contract`（G4）为平台、试点与共享契约特例（单元数见下表）。

| 顺序 | 批次 ID | 阶段 | kind | 主题 | 行数 | 实施单元数 | 状态分布（未/进/完/阻） | 前置批次 | 建议 lanes |
|---:|---|---|---|---|---:|---:|---|---|---|
| 1 | G0 | 平台前置 | platform | G0 审计/协议/locale/冲突校验基座 | 0 | 0 | 0/0/0/0 | — | 1（平台基线先行） |
| 2 | G1 | 通用属性适配 | platform | G1 通用属性适配与解析（已有 boolean/string/enum/readonly + number） | 0 | 0 | 0/0/0/0 | G0 | 1（property-contract.ts 串行） |
| 3 | G2 | 通用样式构建 | platform | G2 通用样式解析/构建（已完成：通用框架 + Action 最小 styles pilot） | 0 | 0 | 0/0/0/0 | G1 | 1 |
| 4 | G3 | 通用运行时i18n | platform | G3 通用运行时 i18n 与漂移守卫（已完成：平台机制 + Action 兜底验证） | 0 | 0 | 0/0/0/0 | G2 | 1 |
| 5 | G3D | 设计器一致性i18n | platform | G3D 设计器一致性 / i18n（Designer consistency / i18n） | 0 | 0 | 0/0/0/0 | G3 | 1 |
| 6 | P-ACT | Button/Action试点 | pilot | P-ACT Button/Action 组件试点收口（action/button 同一 canonical 单元） | 2 | 1 | 0/0/2/0 | G3D | 1（同一 canonical 单元不拆 lane） |
| 7 | P-DIV | 轻/中试点 | pilot | 轻/中试点：Divider | 1 | 1 | 0/0/1/0 | G3D | 1 |
| 8 | P-IT | InputText XL 试点 | pilot | InputText XL 试点（含 canonical 别名行 input-password，CC-06 第 1 步） | 2 | 1 | 0/0/2/0 | P-DIV | 1（同 canonical input-text 单元 2 行必须同 lane） |
| 9 | G4 | 共享契约 | shared-contract | 共享 FormItem / Options 契约（含 Control 包裹契约） | 3 | 3 | 0/0/3/0 | P-IT | 1–2（FormItem 与 Options 两族可并行，共享 schema 值片段串行） |
| 10 | B-L01 | 布局/功能 | normal | 布局：基础容器与盒布局 | 8 | 8 | 0/0/8/0 | G4 | 2–3 |
| 11 | B-L02 | 布局/功能 | normal | 布局：折叠/页签/门户/分页 | 5 | 5 | 0/0/5/0 | G4 | 2 |
| 12 | B-F01 | 布局/功能 | normal | 功能：按钮组/工具栏/面包屑/自定义/下拉/导航/浮层提示 | 9 | 9 | 9/0/0/0 | G4 | 2–3 |
| 13 | B-FormCore | 基础表单 | heavy | 基础表单枢纽：Form / FieldSet / Group（CC-06 第 2 步） | 3 | 3 | 3/0/0/0 | G4 | 1–2（Form 契约与布局子件分组串行） |
| 14 | B-FormB1 | 基础表单 | normal | 基础表单：隐藏/UUID/多行/数字/开关/勾选/单选/静态/颜色 | 9 | 9 | 9/0/0/0 | G4 | 2–3 |
| 15 | B-FormB2 | 基础表单 | normal | 基础表单：数组/公式/评分/滑块/频率/签名/验证码/子表单/输入组合 | 10 | 10 | 10/0/0/0 | B-FormCore | 2–3 |
| 16 | B-Opt1 | Options 家族 | normal | Options：Select/复选/单选/按钮点选/列表/图表单选/标签/矩阵勾选 | 8 | 8 | 8/0/0/0 | G4 | 2–3 |
| 17 | B-Opt2 | Options 家族 | normal | Options 延伸：Picker/城市/树选择/级联/嵌套选择/地理位置 | 7 | 7 | 7/0/0/0 | B-Opt1 | 2–3 |
| 18 | B-Opt3 | Options 家族 | normal | Options：穿梭器家族（Transfer / Picker / TabsTransfer） | 4 | 4 | 4/0/0/0 | B-Opt1 | 2 |
| 19 | B-Date1 | 日期家族 | normal | 日期：单日期核心（含 datetime/time alias）与月/季/年 | 6 | 4 | 6/0/0/0 | G4 | 1–2（input-date canonical 组同 lane，月/季/年可第二 lane 串行共享片段） |
| 20 | B-Date2 | 日期家族 | normal | 日期：范围核心（含 datetime-range alias）与月/季/年/时间范围 | 6 | 5 | 6/0/0/0 | B-Date1 | 1–2 |
| 21 | B-DispText | 展示 | normal | 展示：模板(含 html alias)/代码/JSON/Markdown/日期展示/链接/映射/标记/搜索框 | 10 | 9 | 10/0/0/0 | G4 | 2–3 |
| 22 | B-DispBadge | 展示 | normal | 展示：颜色/数字/图标/二维码/条码/标签/状态/进度 | 8 | 8 | 8/0/0/0 | G4 | 2–3 |
| 23 | B-DispChart | 展示 | normal | 展示：图表/迷你图/步骤/属性表/时间线/形状/滑动展示/日历 | 8 | 8 | 8/0/0/0 | G4 | 2–3 |
| 24 | B-DispCard | 展示 | normal | 展示：卡片/卡片组/列表/轮播/循环/宫格导航 | 6 | 6 | 6/0/0/0 | G4 | 2 |
| 25 | B-DispMedia | 展示 | normal | 展示：图片/图片集/视频/iframe/实时日志/Office(双行)/PDF 预览 | 8 | 7 | 8/0/0/0 | G4 | 2 |
| 26 | B-Feed1 | 反馈/其他 | normal | 反馈与其他：Alert/Spinner/Toast/角标/头像 | 5 | 5 | 5/0/0/0 | G4 | 2 |
| 27 | B-Feed2 | 反馈/其他 | normal | 其他：音频/任务操作/自定义元素/Schema 内嵌(amis) | 4 | 4 | 4/0/0/0 | G4 | 2 |
| 28 | B-Overlay | 反馈/其他 | heavy | 重型弹层容器：Dialog / Drawer | 2 | 2 | 2/0/0/0 | G4 | 1–2（共享 Overlay 片段先串行抽取） |
| 29 | B-PageSvc | 重型表格/CRUD/编辑器/枢纽 | heavy | 页面/服务/应用枢纽：Page / Service / App（CC-06 第 3 步） | 3 | 3 | 3/0/0/0 | B-FormCore | 2（page 单 lane；service/app 第二 lane，共享页面区域片段串行） |
| 30 | B-TABLE | 重型表格/CRUD/编辑器/枢纽 | heavy | 表格族：Table / Table2 / TableView | 3 | 3 | 3/0/0/0 | G4, B-FormCore | 2（共享列模型契约先串行，table/table2 与视图分 lane） |
| 31 | B-CRUD | 重型表格/CRUD/编辑器/枢纽 | heavy | CRUD 枢纽（CC-06 第 4 步收口） | 1 | 1 | 1/0/0/0 | B-TABLE, B-PageSvc | 1–2（同一 CRUD 单元内按能力垂直切片串行） |
| 32 | B-Editor | 重型表格/CRUD/编辑器/枢纽 | heavy | 重型编辑器：代码编辑器 / Diff 编辑器 / 富文本 | 3 | 3 | 3/0/0/0 | G4, B-FormCore | 2（editor 与 diff-editor 共享 Monaco 片段串行，富文本另 lane） |
| 33 | B-Upload | 重型表格/CRUD/编辑器/枢纽 | heavy | 重型上传：文件 / 图片 / Excel 解析 | 3 | 3 | 3/0/0/0 | G4 | 2（input-file/input-image 共享上传片段串行，excel 另 lane） |
| 34 | B-Combo | 重型表格/CRUD/编辑器/枢纽 | heavy | 重型组合与向导：Combo / InputTable / Wizard | 3 | 3 | 3/0/0/0 | B-FormCore, B-TABLE | 2–3（各自独立 canonical 单元，共享嵌套行片段先抽） |
| 35 | B-KV | 重型表格/CRUD/编辑器/枢纽 | heavy | 重型键值：InputKV / InputKVS | 2 | 2 | 2/0/0/0 | B-FormCore | 1（共享键值契约片段集中建设） |
| 36 | B-Builder | 重型表格/CRUD/编辑器/枢纽 | heavy | 条件与 JSON Schema 构建器：ConditionBuilder / JsonSchema / JsonSchemaEditor | 3 | 3 | 3/0/0/0 | G4, B-FormCore | 2（condition-builder 单 lane，json-schema 两行共享片段另 lane） |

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
- **G3D｜G3D 设计器一致性 / i18n（Designer consistency / i18n）**（0 行 / 0 单元，前置：G3）
  - 组件：平台任务，不占 155 组件行
  - 重点：core、组件契约与 vamis-editor 外壳/共享控件/嵌套 SchemaRenderer 遵循同一 i18n 标准，分阶段收口：G3D-a 统一语言包注册/翻译器/响应式 env + 主壳公共页签、G3D-b 首切片与 remainder（公共弹窗/事件/Theme/API/remark/KV/List/CSS 及画布 env 转发）均已交付；G3D-c 子切片已交付：少量公共 chrome 硬编码清理（EditorNodeToolbar 更多、GlobalVariablesPanel、EditorOutlineDrop、ContextJsonTreeNode、preview 画布内置占位）、scripts/editor-i18n-guard.mjs 自动化存量守卫（硬编码中文逐文件上限只减不增 + makeTranslator/extendLocale/provideEnv 私有通道白名单）、事件 dataSchema 变量提示（EditorEventOption.dataSchema 深拷贝与 title 翻译、flattenEventVariables、动作弹窗只读变量区）与双实例全工作区 Chromium 验收；G3D-a/b/c 已全部验收，8 项 Checklist 已勾选，根 test 3140/3140；组件专有 legacy 面板与中文基线存量归各 CCP 批递减。
- **P-ACT｜P-ACT Button/Action 组件试点收口（action/button 同一 canonical 单元）**（2 行 / 1 单元，前置：G3D）
  - 组件：`action`(#16)、`button`(#18)
  - 重点：在 G0–G3 与 G3D 验收基础上收口 Button 组件单元：ACTION_PROPERTIES 已契约化 48 项（39/40 种子属性 + iconOnly/tooltipRootClose/vendor/popOverContainerSelector/reload/tooltipTrigger/args/messages/onClick 9 个非种子运行时字段，其中 31 auto + 17 custom 无专用编辑器只读+源码），唯一未入契约种子键 link 归 url 槽位与 actionJumpUrl 回退；ACTION_NON_PROPERTY_FIELDS 显式记录 target/copy/content/onEvent/componentId/状态组/样式通道等 owner 与理由。三处共享动作回退（倒计时默认模板 Action.runtime.countDown、toast 兜底 Toast.fallback、ajax/download 失败 Action.requestFailed）已接运行时 locale 并经 SDK updateProps 验证；hover/active 权重与 CSS 编辑器改写经真实 Chromium 计算样式验收、完整 Action A/B 与 B→A→B 真 Action.vue 保真通过。八项 P-ACT Checklist 已全部勾选，标准根 pnpm test 3208/3208 通过，#16/#18 与 unit:action 已完成，下一阶段为 P-DIV。
- **P-DIV｜轻/中试点：Divider**（1 行 / 1 单元，前置：G3D）
  - 组件：`divider`(#4)
  - 重点：已完成 Divider 独立 canonical 契约（DIVIDER_CONTRACT protocol 1，type divider）与同置 Divider.meta.ts/Divider.locale.ts：TYPE_CATALOGS 全部 7 种子属性入契约（lineStyle/direction/color/titleClassName/titlePosition string auto、rotate number auto、title schema/custom + customField 字符串/数字编辑且对象/数组只读源码不字符串化），全部无 defaultValue、动态回退仍由 core divider.ts 负责；DIVIDER_NON_PROPERTY_FIELDS 记录 type/id/name/className/style/themeCss/wrapperCustomStyle/onEvent/公共状态组 owner（wrapperClass 未挂 DOM，不声明 wrapperCustomStyle selectors）。样式 2 区域 titleWrapperControlClassName（default/border，一份契约映射 ::before 与 ::after）与 titleControlClassName（default/font+background；运行时 weights 仅 default important，hover 无 important 会被 default 覆盖故不声明 hover），selectors 均空。事件 click/mouseenter/mouseleave 入契约（SchemaRenderer 宿主真实派发，dataSchema context.nativeEvent），resolveEditorEvents 泛化为 canonical 自身（及既有 action/button）接管且不抢 submit/reset 的 legacy/generic 回退。运行时内置文案审计为无，Divider.vue 未加 setup 词包，editor 解析注册元数据词包。八项 Checklist 已全部勾选，标准根 pnpm test 3264/3264 通过，#4 与 unit:divider 已完成，下一阶段为 P-IT。
- **P-IT｜InputText XL 试点（含 canonical 别名行 input-password，CC-06 第 1 步）**（2 行 / 1 单元，前置：P-DIV）
  - 组件：`input-text`(#84)、`input-password`(#67)
  - 重点：已完成 input-text 与 alias input-password 共享 canonical `input-text` 契约：30 属性（26 auto + 4 custom）、8 场景事件与 3 样式区域，普通输入框隔离 review/encrypt/revealPassword，suggest 场景才显示 click/enter；8 处运行时文案双语接入，旧属性/事件/样式清单删除，A/B 与 B→A→B 保真通过。标准根 pnpm test 3311/3311、Chromium 20/20、八项 Checklist 与 unit:input-text 全过，#84/#67 同步完成，下一阶段为 G4。
- **G4｜共享 FormItem / Options 契约（含 Control 包裹契约）**（3 行 / 3 单元，前置：P-IT）
  - 组件：`formitem`(#29)、`control`(#30)、`options`(#31)
  - 重点：已完成 FormItem 36 属性/1 样式、Options 18 属性（基础 11 + 搜索扩展 7，显式空样式）、Control 37 属性/3 宿主事件/1 共享样式；InputText 经纯函数组合共享片段成 65 属性并清理旧手写清单，Select/Checkboxes 夹具无交叉污染。标准根 pnpm test 3362/3362、Chromium 17/17、八项 Checklist 与三个 canonical 单元全过，B-* 批次放行。
- **B-L01｜布局：基础容器与盒布局**（8 行 / 8 单元，前置：G4）
  - 组件：`container`(#2)、`flex`(#5)、`grid`(#6)、`grid-2d`(#7)、`hbox`(#8)、`panel`(#11)、`wrapper`(#13)、`switch-container`(#15)
  - 重点：已完成 8 个独立 canonical（container/flex/grid/grid-2d/hbox/wrapper/switch-container/panel）：55 属性（32 auto + 23 custom）、24 宿主事件、9 个真实样式区域（grid-2d/hbox/wrapper 显式空），旧手写清单删除并补齐 4 个契约专用面板。标准根 pnpm test 3468/3468、Chromium 51/51、构建与 preview:size、八项 Checklist 和八个最终单元全过，下一阶段为 B-L02。
- **B-L02｜布局：折叠/页签/门户/分页**（5 行 / 5 单元，前置：G4）
  - 组件：`collapse/collapse-group`(#3)、`pagination`(#9)、`pagination-wrapper`(#10)、`tabs`(#12)、`portlet`(#14)
  - 重点：已完成 5 实施单元/6 canonical：collapse 16P/6E、collapse-group 7P/4E、pagination 19P/4E（pager 保持原回退）、pagination-wrapper 9P/3E、portlet 12P/4E、tabs 24P/5E/3 顶层样式区域；共 87 属性、26 事件，运行时固定文案已双语。标准根 pnpm test 3552/3552、Chromium 42/42、构建与 preview:size、八项 Checklist 和五个最终单元全过，下一阶段为 B-F01。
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

- **默认 1–2 条 lane**：所有 G0–G3 与 G3D 平台基线阶段（平台批本身串行顺序验收），以及试点阶段与重型批中共享契约片段尚未抽出的阶段。重型的「单独 1 个」批（如 `B-CRUD`）在组件内按「属性组 → 样式 → 事件 → 清理」垂直切片串行，不为凑 lane 并行改同一契约文件。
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
8. **计划状态与 Checklist 回写**：批次收口人把本计划执行表中该单元所有行「状态」统一更新（全单元过八项才一起改 `已完成`），并在**同一笔手动编辑**中把 §7.4.2 该单元的最终验收行改为 `- [x]`（不拆单元），勾选 §7.4.1 本批对应 DoD 项，填写 §7.3 实际 AI 分钟与证据链接，运行 `pnpm contract:plan`（同步批次状态汇总并保留勾选）和 `pnpm contract:plan:check` 通过后交付，并在 `CONTEXT.md` 更新「最近交付」一句与「后续计划」一条（TODO 百分比不动）。

### 5.2 状态流转与 Checklist / 状态列回写规则

- 状态词只允许：**`未开始`**、**`进行中`**、**`已完成`**、**`阻塞`**。
- **初始状态与预勾**：P-ACT、P-DIV、P-IT、G4、B-L01 与 B-L02 对应的 21 个 CCP 行已完成，其余 134 行默认 `未开始`；这 6 个组件/共享批的 19 个最终单元已勾。G0–G3D 平台批及上述 6 批的八项 Checklist 均按完整证据默认勾选 `[x]`，其余批次和单元最终验收默认 `[ ]`，按实际执行状态持久化。
- **勾选格式与持久化**：每行 checkbox 固定为 ``- [ ] `itemId` 说明`` 或 ``- [x] `itemId` 说明``（小写 `x`、单反引号 ID、ID 与说明之间一个空格）。手动勾选只改方括号内的空格/`x`，**不要改 item ID 或增删/挪动行**；item ID 用「批次 ID + DoD 维度 ID」（如 `P-ACT:events`）或「`unit:` + canonical unitKey」（如 `unit:action`、`unit:input-text`），重生成按这些稳定 ID 对齐磁盘勾选（显式取消 `[x]`→`[ ]` 也会保留），不依赖行号或标题文字。任何改文案/增删维度都须改 `scripts/component-contract-plan.mjs` 后重生成。
- **认领与推进**：某实施单元开始编码时将单元内所有行改为 `进行中`；同一 `unitKey` 的多行（如 `action`/`button`、`input-text`/`input-password`、`input-date`/`input-datetime`/`input-time`、`html`/`tpl`、`office-viewer` 双行）状态必须一致推进、同时完成，不得单独标完成。**部分维度勾选允许 `进行中` 状态**：§7.4.1 批次 Checklist 勾了几项而执行表仍为 `进行中` 是正常中间态，`--check` 不报错。
- **最终验收与状态列的回写顺序（强一致，缺一不可）**：
  1. **收口前**：确认该 canonical 单元八项 DoD 全部满足、§7.4.1 对应批次维度已验证、§7.3 已填 AI 分钟与证据。
  2. **同一笔手动编辑改两处**：把 §6 执行表中该单元**所有行**「状态」改为 `已完成`，**同时**把 §7.4.2 该单元唯一一行 `- [ ] `unit:...`` 改为 `- [x]`。不要分两次保存后跑生成器（`--check` 与重生成都会拦截最终验收勾选与状态不一致、或 item ID 重复；缺行/旧版无 Checklist 则由重生成按默认态补齐）。
  3. **重生成与校验**：依次运行 `pnpm contract:plan`（按稳定 ID 保留勾选与状态并刷新审计摘要/批次状态分布）和 `pnpm contract:plan:check`（显式校验「已完成」↔已勾最终验收双向一致、155 CCP 各覆盖一次、canonical 不拆、item ID 无非法/重复/缺失）。
  4. **回退顺序**：复核发现不达标需回退时，在**同一笔编辑**中把该 `unit:*` 行改回 `- [ ]` 并把执行表该单元所有行改回 `进行中`（或 `阻塞`），再运行 `pnpm contract:plan` 与 `--check`。批次收尾则在该批全部单元完成后勾齐 §7.4.1 剩余项（尤其 `writeback`）。
- **阻塞**：外部契约/平台缺口确实阻塞时保持或改为 `阻塞`（此时最终验收必须为 `[ ]`），并在 §7.3 或当轮说明中写明阻塞原因（遵循 AGENTS「未合入的项保持原状态并注明阻塞」，不虚报完成）。
- **刷新与校验**：`pnpm contract:plan` 重算实时审计数据（若其他主线代码变动导致计数变化，表格摘要会随之更新）并保留磁盘上已有的合法状态、§7.4 勾选与 §7.3 记录块；`pnpm contract:plan:check` 校验 155 完整、编号/type/批次/链接/状态合法、批次规则与 CC-06 顺序、36 批 Checklist 完整与最终单元验收区 155 CCP 恰好一次/canonical 不拆/item ID 合法无重复/状态与勾选一致，以及文件与实时生成结果无漂移。
- 本脚本命令**刻意不接入根 `test`**：在全部 155 项迁移完成前，旧组件仍有手写面板与 `generic` 事件，契约覆盖率本身不作为每次 `pnpm test` 的阻断条件；各迁移组件的行为门禁由包测试、根 `pnpm test` 和 `pnpm typecheck` 把关。

### 5.3 漂移守卫覆盖范围 / 不能覆盖范围

- **覆盖范围（只对 `getComponentContract` 返回 `found` 的 canonical 契约生效，不强求未迁移旧组件完整）**：
  1. **契约与语言包**：所有 found canonical 的 `getComponentContract(canonical)` 为 `found`（含 `protocol: 1` 与属性/事件/样式结构查询有效）、`canonicalType` 与 `contract.type` 一致、`getComponentContractLocales` 为 `found`、`validateComponentContractLocales` 直接对原始 `zh-CN`/`en-US` 词包校验零诊断；规范 `type` 与 `RENDERER_DEFS` 静态 alias 索引全部命中同一 `canonicalType` 且无 `unsupported` 冲突；契约 `properties.name`、`styles.className`（含 selector 与生成 `wrapperCustomStyle` key）、`events.eventName`、`actions.actionType` 内部唯一（`actions` 唯一性由本守卫补齐，`validateContract` 本身不查 actions 唯一）。
  2. **真实面板与 Manager 双路径**：对 found canonical 的 `indexTypes` 中有内建专用面板（`hasDedicatedPanel`）的类型，采集真实 `buildPanelBody`（默认组合结果与 `composeContractProperties:false/composeContractStyles:false` 原始布局）与真实 `EditorManager`（注册最小运行时渲染器桩后加载 `builtins`，读取 `config` 面板与 `getPluginProperties`/`getPluginStyles`/`getPluginEvents`）。断言 `composePropertyContractPanel`/`composeStyleContractPanel`（`strict:false`）诊断与 Manager 记录的属性/样式/事件契约诊断全为空；每个 `contract-style` 引用可解析且无重复、无未解析残留 ref；每个 `styles.className` 均被 consume，基础组/`theme-base-fields` 成对且无重复、CSS 组数量与 selector 字段（`wrapperCustomStyle[...]` 名称与 `selector` 值）恰好各一份；`edit:"auto"` 属性在组合后与 Manager 面板中无同名字段重复，手写原始面板字段（不经 `collectTopLevelFields` 的 `seen` 去重掩盖）对契约属性也不重复。
  3. **运行时样式挂载核对**：契约 `styles[].className` 对照 canonical 直接映射 `.vue` 文件 AST 扫描出的 `useCustomStyle` `classNames`/`*CUSTOM_STYLE_CLASSES` key。可直接映射且扫描确定（`canDetermine`）时未找到 key 报 `[style.runtime.mount]` 明确错误并列出实际挂载键与文件；未直接注册映射（host/共享壳）或含无法静态解析的外部 `classNames` 表达式时列入 `待核`（`pending` 输出），不报失败、不误报。
  4. **事件来源与 legacy 去重**：对 canonical `contract.type` 本体与 `contract.scenarioTypes`（未声明 `scenarioTypes` 时取 `indexTypes` 中 `hasDedicatedPanel(type)` 为真的类型）指定的事件场景类型，`resolveEditorEvents({ includeGeneric: true })` 来源必须为 `contract`，且各场景事件集合等于按 `selectContractEvents(contract, type)` 计算的 `expectedEventsByType[type]`（声明 `scenarioTypes` 的共享契约允许未列出的其它 alias 保持原事件回退，不按 canonical 一刀切）（不得回退 `legacy`/`generic` 提供新增能力），解析事件名无重复且集合与契约 `events` 完全一致；`eventsForType` 菜单项无重复且无 legacy/generic 额外混入；`Manager.getPluginEvents` 事件集合与契约一致。`legacyFieldsForPanel`、`typeProps`、`fieldsForType` 键无重复。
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
| `CCP-016`<br>单元 `action` | [Action 行为按钮](../../design/component/functional/action.md)<br>`action` | 功能 · **XL**<br>A781/V391·依5·P0 | 契P48(block/label/level/size/confirmText/confirmTitle/tooltip/disabledTip/tooltipPlacement/badge/icon/rightIcon/actionType/msg/url/api/activeLevel/primary/active/activeClassName/countDown/countDownTpl/hotKey/loading/loadingOn/redirect/downloadFileName/fileName/blank/copyFormat/title/iconOnly/tooltipRootClose/vendor/popOverContainerSelector/body/feedback/dialog/drawer/toast/required/nextCondition/close/tooltipTrigger/reload/args/messages/onClick) · 种P40 · 面P34(专) | contract 3(click/mouseenter/mouseleave) · 种E3 · 种A0 | 契S2 · 运行挂k2·w | 面S5组/6字段 | 规范共享单元(action，与 #18 同单元)；Action 按钮规范族（action/button 同一 canonical）<br>前置：批次前置 G3D<br>已入契约 48 个属性（31 auto + 17 custom 只读+源码；含 39/40 种子属性，link 由 url 槽位与 actionJumpUrl 回退覆盖）与 9 个非种子运行时字段，target/copy/content/onEvent/状态组/样式通道等经 ACTION_NON_PROPERTY_FIELDS 显式 owner 覆盖；3 个事件契约化，className 与 iconClassName 2 个样式区域及 hover/active 伪类计算值、CSS 编辑器改写经 Chromium 实证；Action.runtime.failed/countDown 与 Toast.fallback/Action.requestFailed 三处运行时回退已双语并经 SDK updateProps 验证，完整 Action A/B 与真 Action.vue B→A→B 深等保真通过；八项 P-ACT Checklist 全部已勾，标准根 pnpm test 3208/3208 通过，Action/Button 单元已完成<br>集成：数据域/浮层/动作/子 Schema | P-ACT | 已完成 |
| `CCP-018`<br>单元 `action` | [Button 按钮](../../design/component/functional/button.md)<br>`button` | 功能 · **XL**<br>A1005/V391·依1·P1 | 契P48(block/label/level/size/confirmText/confirmTitle/tooltip/disabledTip/tooltipPlacement/badge/icon/rightIcon/actionType/msg/url/api/activeLevel/primary/active/activeClassName/countDown/countDownTpl/hotKey/loading/loadingOn/redirect/downloadFileName/fileName/blank/copyFormat/title/iconOnly/tooltipRootClose/vendor/popOverContainerSelector/body/feedback/dialog/drawer/toast/required/nextCondition/close/tooltipTrigger/reload/args/messages/onClick) · 种P无 · 面P34(专) | contract 3(click/mouseenter/mouseleave) · 种E无 · 种A无 | 契S2 · 运行挂k2·w | 面S5组/6字段 | 规范共享单元(action，与 #16 同单元)；Action 按钮规范族（action/button 同一 canonical）<br>前置：批次前置 G3D<br>与 #16 action 共享 canonical action 契约（button 为 RENDERER_DEFS alias）：48 个属性（39/40 种子 + 9 非种子）与 className/iconClassName 2 个样式区域已契约化，面板无手写重复属性/options，3 处运行时回退文案与完整 A/B、B→A→B 保真已实证；根 pnpm test 3208/3208 通过，已与 #16 同步标记已完成<br>集成：数据域/浮层/动作/子 Schema | P-ACT | 已完成 |
| `CCP-004` | [Divider 分割线](../../design/component/layout/divider.md)<br>`divider` | 布局 · **M**<br>A194/V57·依1·P2 | 契P7(lineStyle/direction/color/rotate/title/titleClassName/titlePosition) · 种P7 · 面P8(专) | contract 3(click/mouseenter/mouseleave) · 种E0 · 种A0 | 契S2 · 运行挂k2·w | 面S4组/6字段 | 基础分割线（独立 canonical）<br>前置：批次前置 G3D<br>独立 canonical divider 契约已落地：7 种子属性（6 auto + title schema/custom，title customField 支持字符串/数字输入、对象/数组只读源码不字符串化，均无 defaultValue 由 core 动态回退）+ titleWrapperControlClassName/titleControlClassName 2 个 default 样式区域（无 selectors）+ click/mouseenter/mouseleave 3 宿主事件契约；非契约字段归 DIVIDER_NON_PROPERTY_FIELDS 与公共组，运行时内置文案无；A/B 与 B→A→B 深等保真、Chromium 14/14 与标准根 pnpm test 3264/3264 通过，八项 Checklist、#4 与 unit:divider 已完成<br>集成：数据域/子 Schema | P-DIV | 已完成 |
| `CCP-084`<br>单元 `input-text` | [InputText 输入框](../../design/component/form/input-text.md)<br>`input-text` | 数据输入 · **XL**<br>A1387/V656·依3·P1 | 契P65(name/label/placeholder/description/labelRemark/remark/required/requiredOn/validations/validationErrors/autoFill/validateApi/validateOnChange/submitOnChange/clearValueOnHidden/disabled/disabledOn/visible/visibleOn/static/staticOn/staticSchema/staticPlaceholder/staticClassName/staticLabelClassName/staticInputClassName/mode/size/labelAlign/labelWidth/inline/horizontal/labelOverflow/labelClassName/inputClassName/descriptionClassName/options/source/autoComplete/labelField/valueField/multiple/joinValues/extractValue/delimiter/creatable/clearable/readOnly/value/prefix/suffix/trimContents/clearValueOnEmpty/revealPassword/addOn/maxLength/minLength/showCounter/borderMode/resetValue/nativeAutoComplete/inputControlClassName/nativeInputClassName/transform/loadingConfig) · 种P26 · 面P47(专) | contract 4(change/focus/blur/clear) · 种E6 · 种A5 | 契S3 · 运行挂k3·w | 面S9组/15字段 | 规范共享单元(input-text，与 #67 同单元)；InputText.vue 共享规范契约（input-text 主条目）<br>前置：G4 FormItem 契约 + 批次前置 P-DIV<br>P-IT canonical input-text 主条目，G4 后 INPUT_TEXT_PROPERTIES 由 createFormItemProperties() + createOptionsBaseProperties() + 18 专有字段纯函数组装成 65 项（普通 input-text 解析 64 项），旧 FormItem/size/labelAlign/labelWidth 手写槽位已删改为契约 ref，3 个专有样式区域与基础 4 事件保持，P-IT A/B 回归通过；行已完成状态与百分比不变<br>集成：表单/数据域/浮层/API/动作/子 Schema | P-IT | 已完成 |
| `CCP-067`<br>单元 `input-text` | [InputPassword 密码](../../design/component/form/input-password.md)<br>`input-password` | 数据输入 · **XL**<br>A1387/V656·依1·P2 | 契P65(name/label/placeholder/description/labelRemark/remark/required/requiredOn/validations/validationErrors/autoFill/validateApi/validateOnChange/submitOnChange/clearValueOnHidden/disabled/disabledOn/visible/visibleOn/static/staticOn/staticSchema/staticPlaceholder/staticClassName/staticLabelClassName/staticInputClassName/mode/size/labelAlign/labelWidth/inline/horizontal/labelOverflow/labelClassName/inputClassName/descriptionClassName/options/source/autoComplete/labelField/valueField/multiple/joinValues/extractValue/delimiter/creatable/clearable/readOnly/value/prefix/suffix/trimContents/clearValueOnEmpty/revealPassword/addOn/maxLength/minLength/showCounter/borderMode/resetValue/nativeAutoComplete/inputControlClassName/nativeInputClassName/transform/loadingConfig) · 种P无 · 面P48(专) | contract 6(change/focus/blur/clear/review/encrypt) · 种E无 · 种A无 | 契S3 · 运行挂k3·w | 面S9组/15字段 | 规范共享单元(input-text，与 #84 同单元)；InputText.vue 共享规范契约（input-password 为 input-text 的 alias）<br>前置：G4 FormItem 契约 + 批次前置 P-DIV<br>P-IT 密码场景行，G4 后 canonical input-text 元数据 65 项经 selectContractProperties 在 input-password 解析出 65 属性（含 revealPassword 与 G4 共享 FormItem/Options 片段，无重复 nonProperty），基础 6 事件与 suggest 场景事件保持；密码场景回归通过，行已完成状态与百分比不变<br>集成：表单/数据域/浮层/API/动作/子 Schema | P-IT | 已完成 |
| `CCP-029` | [FormItem 表单项通用](../../design/component/form/formitem.md)<br>`formitem` | 数据输入 · **XL**<br>A2438/V196·依0·P0 | 契P36(name/label/placeholder/description/labelRemark/remark/required/requiredOn/validations/validationErrors/autoFill/validateApi/validateOnChange/submitOnChange/clearValueOnHidden/disabled/disabledOn/visible/visibleOn/static/staticOn/staticSchema/staticPlaceholder/staticClassName/staticLabelClassName/staticInputClassName/mode/size/labelAlign/labelWidth/inline/horizontal/labelOverflow/labelClassName/inputClassName/descriptionClassName) · 种P无 · 面P30(专) | contract 0 · 种E无 · 种A无 | 契S1 · 运行挂k1·w | 面S2组/5字段 | 表单项/选项共享契约层（kernel 契约行）<br>前置：批次前置 P-IT<br>G4 kernel FormItem 共享契约已完成：36 属性（27 auto + 9 custom）+ descriptionClassName 1 样式区域（${id}-item 特殊注入 Chromium 5 态 4 能力实证）+ 0 伪类型事件；不注册 RENDERER_DEFS/SFC，稳定纯工厂每次深拷贝，标准根 pnpm test 3362/3362 与八项 Checklist 全过<br>集成：表单/数据域/子 Schema | G4 | 已完成 |
| `CCP-030` | [Control 表单项包裹](../../design/component/form/control.md)<br>`control` | 数据输入 · **S**<br>A53/V29·依1·P2 | 契P37(name/body/control/label/description/labelRemark/remark/required/requiredOn/validations/validationErrors/autoFill/validateApi/validateOnChange/submitOnChange/clearValueOnHidden/disabled/disabledOn/visible/visibleOn/static/staticOn/staticSchema/staticPlaceholder/staticClassName/staticLabelClassName/staticInputClassName/mode/size/labelAlign/labelWidth/inline/horizontal/labelOverflow/labelClassName/inputClassName/descriptionClassName) · 种P3 · 面P29(专) | contract 3(click/mouseenter/mouseleave) · 种E0 · 种A0 | 契S1 · 运行未发现/待核 | 面S2组/5字段 | 表单项/选项共享契约层（kernel 契约行）<br>前置：批次前置 P-IT<br>G4 Control 独立 canonical 契约已完成：37 属性（复用 FormItem 去 placeholder 35 项 + body/control 2 个 schema/custom，name 仅数据链取值不注册表单字段）+ 3 SchemaRenderer 宿主事件 + 复用 FormItem descriptionClassName 样式区域；专用契约引用面板替代旧残缺 fallback，标准根 pnpm test 3362/3362 与八项 Checklist 全过<br>集成：子 Schema | G4 | 已完成 |
| `CCP-031` | [Options 选择器表单项](../../design/component/form/options.md)<br>`options` | 数据输入 · **XL**<br>A1487/V791·依0·P0 | 契P18(options/source/autoComplete/labelField/valueField/multiple/joinValues/extractValue/delimiter/creatable/clearable/searchable/searchApi/filterOption/selectFirst/checkAll/checkAllBySearch/hideSelected) · 种P无 · 面P19(专) | contract 0 · 种E无 · 种A无 | 契S0 · 运行未发现/待核 | 面S0组/0字段 | 表单项/选项共享契约层（kernel 契约行）<br>前置：批次前置 P-IT<br>G4 kernel Options 共享契约已完成：18 属性（基础 11 与选择器搜索扩展 7 分离，不把 searchable/searchApi/filterOption 强加 InputText）+ 显式空样式 + 0 伪类型事件（真实 change/focus/blur 归各选择器 B-Opt* 批次）；不注册运行时 renderer，标准根 pnpm test 3362/3362 与八项 Checklist 全过<br>集成：表单/数据域/浮层/API/动作/子 Schema | G4 | 已完成 |
| `CCP-002` | [Container 容器](../../design/component/layout/container.md)<br>`container` | 布局 · **L**<br>A275/V54·依1·P0 | 契P4(wrapperComponent/body/bodyClassName/wrapperBody) · 种P4 · 面P4(专) | contract 3(click/mouseenter/mouseleave) · 种E3 · 种A0 | 契S1 · 运行挂k1·w | 面S3组/4字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>B-L01 实现与证据已交付：4 属性（3 auto + 1 custom，wrapperBody 布尔 defaultValue 提示不落库）+ 1 baseControlClassName 样式区域（3 态/2 selector）+ 3 宿主事件；默认 div display:contents 样式落 body、wrapperBody:false 有样式外壳成真实盒子经 Chromium getComputedStyle 实证；词包 16 键，运行时内置文案无；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/子 Schema | B-L01 | 已完成 |
| `CCP-005` | [Flex 布局](../../design/component/layout/flex.md)<br>`flex` | 布局 · **M**<br>A252/V45·依1·P1 | 契P7(direction/justify/alignItems/items/body/mobile/alignContent) · 种P8 · 面P6(专) | contract 3(click/mouseenter/mouseleave) · 种E0 · 种A0 | 契S1 · 运行挂k1·w | 面S3组/7字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>B-L01 实现与证据已交付：7 属性（4 auto + 3 custom，含 mobile 窄屏覆盖对象只读与 justify 8/alignContent 8 完整 Amis 枚举）+ 1 样式区域（3 态/2 selector）+ 3 宿主事件；375px 视口 mobile.direction computed 覆盖已实证；词包 45 键，运行时文案无；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成<br>集成：子 Schema | B-L01 | 已完成 |
| `CCP-006` | [Grid 水平分栏](../../design/component/layout/grid.md)<br>`grid` | 布局 · **L**<br>A333/V58·依1·P1 | 契P5(gap/align/columns/body/valign) · 种P5 · 面P5(专) | contract 3(click/mouseenter/mouseleave) · 种E0 · 种A0 | 契S1 · 运行挂k1·w | 面S3组/7字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>B-L01 实现与证据已交付：新建专用契约引用面板替代物料残缺 fallback（5 属性 3 auto + 2 custom，valign 经自动收集一次）+ 根 1 样式区域（3 态/2 selector）+ 3 宿主事件；列 themeCss/wrapperCustomStyle/columnClassName 等属 columns[i] 内嵌 owner（需列 id 注入）不建伪 canonical；词包 30 键；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/子 Schema | B-L01 | 已完成 |
| `CCP-007` | [Grid 2D 布局](../../design/component/layout/grid-2d.md)<br>`grid-2d` | 布局 · **M**<br>A232/V34·依1·P2 | 契P7(gap/rowHeight/width/gapRow/grids/rowGap/cols) · 种P7 · 面P8(专) | contract 3(click/mouseenter/mouseleave) · 种E0 · 种A0 | 契S0 · 运行未发现/待核 | 面S1组/5字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>B-L01 实现与证据已交付：新建专用契约引用面板替代动态标量 fallback（7 属性全种子：cols number auto + 5 个 string/number union customField input-text 数字保型 + grids 只读源码）+ 显式空样式 styles: []（运行时不挂 useCustomStyle，未伪造管道）+ 3 宿主事件；词包 15 键；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/子 Schema | B-L01 | 已完成 |
| `CCP-008` | [HBox 布局](../../design/component/layout/hbox.md)<br>`hbox` | 布局 · **M**<br>A226/V94·依1·P2 | 契P7(gap/align/columns/body/subFormHorizontal/subFormMode/valign) · 种P5 · 面P6(专) | contract 3(click/mouseenter/mouseleave) · 种E0 · 种A0 | 契S0 · 运行未发现/待核 | 面S1组/5字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>B-L01 实现与证据已交付：新建专用契约引用面板替代动态标量 fallback（7 属性：gap/align/valign 枚举 + subFormMode 含空串继承项驱动子表单项类名 + columns/body/subFormHorizontal custom 只读）+ 显式空样式 + 3 宿主事件；列宽/mode 等属列项内嵌配置；词包 33 键；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/子 Schema | B-L01 | 已完成 |
| `CCP-011` | [Panel 面板](../../design/component/layout/panel.md)<br>`panel` | 布局 · **L**<br>A435/V99·依3·P1 | 契P20(collapsible/affixFooter/subFormMode/title/header/body/footer/actions/subFormHorizontal/headerClassName/bodyClassName/footerClassName/footerWrapClassName/actionsClassName/headerControlClassName/bodyControlClassName/headerTitleControlClassName/actionsControlClassName/panelClassName/mobileUI) · 种P12 · 面P8(专) | contract 3(click/mouseenter/mouseleave) · 种E0 · 种A0 | 契S5 · 运行挂k5·w | 面S11组/16字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>B-L01 实现与证据已交付：20 属性（14 auto + 6 custom，核清 themeCss 5 key 与作者 headerTitleControlClassName 等 10 个顶层类名/色档字段分层）+ 5 真实样式区域全 5 态（6 selector）+ 3 宿主事件；Panel.collapse 保持 core/env 翻译不重复打包；title 联合 customField 字符串/数字/对象分流；词包 50 键，Chromium 5 区域×5 态与 5 selector 计算值全过；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/子 Schema | B-L01 | 已完成 |
| `CCP-013` | [Wrapper 包裹容器](../../design/component/layout/wrapper.md)<br>`wrapper` | 布局 · **M**<br>A84/V35·依1·P2 | 契P4(size/body/innerClassName/wrap) · 种P4 · 面P5(专) | contract 3(click/mouseenter/mouseleave) · 种E0 · 种A0 | 契S0 · 运行未发现/待核 | 面S1组/5字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>B-L01 实现与证据已交付：4 属性（size 6 档含 xl 覆盖运行时全集、wrap defaultValue 提示、innerClassName、body 只读）+ 显式空样式（Wrapper.vue 无 useCustomStyle，Amis 亦无 themeCss）+ 3 宿主事件；style 同时落外层 .vamis-node 与内层 innerStyle 已记录 owner，disabled 经 props 透传子项；词包 18 键；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/子 Schema | B-L01 | 已完成 |
| `CCP-015` | [switch-container 状态容器](../../design/component/layout/switch-container.md)<br>`switch-container` | 布局 · **M**<br>A200/V25·依1·P2 | 契P1(items) · 种P2 · 面P2(专) | contract 3(click/mouseenter/mouseleave) · 种E3 · 种A0 | 契S1 · 运行挂k1·w | 面S3组/8字段 | 盒布局与基础容器族<br>前置：批次前置 G4<br>B-L01 实现与证据已交付：唯一业务字段 items array/custom 只读（首个 visibleOn 命中项 body 渲染与 disabled props 透传已实证，schema.activeIndex 未被 SFC 读取故不声明）+ 1 样式区域（3 态/3 selector 含 .vamis-switch-container__body）+ 3 宿主事件；词包 13 键；Amis 侧无 switch-container 路由正文已如实记录截图；标准根 pnpm test 3468/3468 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/子 Schema | B-L01 | 已完成 |
| `CCP-003` | [Collapse 折叠器](../../design/component/layout/collapse.md)<br>`collapse/collapse-group` | 布局 · **L**<br>A537/V264·依2·P2 | 契P— · 种P17* · 面P17*(专) | contract 6/4 · 种E3* · 种A2* | 契S— · 运行未发现/待核 | 面S4组/7字段 | 折叠/页签/门户/分页容器族<br>前置：批次前置 G4<br>B-L02 拆为两份独立 canonical：collapse 16 属性（10 auto+6 custom，disabled 归公共状态组）/6 事件（change+expand+collapse+3 宿主鼠标）/空样式 + 复用 core Panel.collapse 折叠回退；collapse-group 7 属性（含非种子 accordions）/4 事件（仅 change+3 宿主鼠标，不虚构 expand/collapse）/空样式。实测子 change/collapse 先于 group change、group change 不双派、prevented 路径差异；两份独立契约均入 DEFAULT_ENTRIES，标准根 pnpm test 3552/3552、Chromium 42/42 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/浮层/动作/子 Schema | B-L02 | 已完成 |
| `CCP-009` | [Pagination 分页](../../design/component/layout/pagination.md)<br>`pagination` | 布局 · **M**<br>A143/V235·依1·P1 | 契P19(mode/size/perPage/total/lastPage/activePage/value/showPerPage/showPageInput/hasNext/layout/perPageAvailable/disabled/mobileUI/maxButtons/ellipsisPageGap/name/popOverContainerSelector/buttonType) · 种P15 · 面P19(专) | contract 4(change/click/mouseenter/mouseleave) · 种E1 · 种A0 | 契S0 · 运行未发现/待核 | 面S1组/5字段 | 折叠/页签/门户/分页容器族<br>前置：批次前置 G4<br>B-L02 canonical pagination 19 属性（17 auto + layout/perPageAvailable 2 只读，补齐 mobileUI/buttonType/name/popOverContainerSelector）/4 事件（change data.page/perPage/dir + 3 宿主鼠标）/空样式；静态 alias pager 不列 scenarioTypes 保持 generic 三事件回退不误继承 change，属性经 canonical 索引解析，宿主 events/[] 优先；core Pagination.* 键单源复用，标准根 pnpm test 3552/3552 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/浮层/动作 | B-L02 | 已完成 |
| `CCP-010` | [PaginationWrapper 分页容器](../../design/component/layout/pagination-wrapper.md)<br>`pagination-wrapper` | 布局 · **M**<br>A143/V78·依2·P2 | 契P9(body/perPage/position/inputName/outputName/showPageInput/maxButtons/mode/ellipsisPageGap) · 种P9 · 面P10(专) | contract 3(click/mouseenter/mouseleave) · 种E0 · 种A0 | 契S0 · 运行未发现/待核 | 面S1组/5字段 | 折叠/页签/门户/分页容器族<br>前置：批次前置 G4<br>B-L02 canonical pagination-wrapper 9 属性（8 auto + body 只读）/3 宿主鼠标事件（无专有 change，内嵌 Pagination 仅 Vue page-change 更新本地切片实测 0 wrapper change）/空样式；固定空态 请配置内容 接运行时词包 PaginationWrapper.placeholder 支持双语/宿主覆盖/双实例；新建专用面板替代实测残缺 fallback，标准根 pnpm test 3552/3552 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/子 Schema | B-L02 | 已完成 |
| `CCP-012` | [Tabs 选项卡](../../design/component/layout/tabs.md)<br>`tabs` | 布局 · **XL**<br>A1182/V780·依3·P1 | 契P24(tabsMode/sidePosition/tabs/source/defaultKey/activeKey/toolbar/closable/addable/editable/draggable/swipeable/mountOnEnter/unmountOnExit/collapseOnExceed/linksClassName/toolbarClassName/contentClassName/addBtnText/collapseBtnLabel/showTip/showTipClassName/onSelect/name) · 种P10 · 面P21(专) | contract 5(change/delete/click/mouseenter/mouseleave) · 种E1 · 种A0 | 契S3 · 运行挂k4·w | 面S8组/12字段 | 折叠/页签/门户/分页容器族<br>前置：批次前置 G4<br>B-L02 canonical tabs 重型契约：24 属性（19 auto+4 custom+onSelect readonly，tabs 保留单个 list-items-editor 专用编辑器）/5 事件（change value=key、delete value=key + 3 宿主鼠标）/顶层 3 真实样式区域（title 4 态无 active、toolbar/content default，4 selector 项）与嵌套 tabs[i].themeCss.panelControlClassName owner 分离并经 Chromium 计算值验证；默认 Tab N 与 more 文案接运行时 i18n（more 复用 core 键，Tabs.close 复用 core），标准根 pnpm test 3552/3552、Chromium 42/42 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/浮层/动作/子 Schema | B-L02 | 已完成 |
| `CCP-014` | [Portlet 门户栏目](../../design/component/layout/portlet.md)<br>`portlet` | 布局 · **L**<br>A424/V180·依3·P2 | 契P12(tabsMode/description/hideHeader/divider/mountOnEnter/tabs/toolbar/activeKey/tabsClassName/linksClassName/contentClassName/unmountOnExit) · 种P10 · 面P9(专) | contract 4(change/click/mouseenter/mouseleave) · 种E1 · 种A0 | 契S0 · 运行未发现/待核 | 面S2组/8字段 | 折叠/页签/门户/分页容器族<br>前置：批次前置 G4<br>B-L02 canonical portlet 12 属性（9 auto+3 custom，补齐非种子 linksClassName/tabsMode/activeKey）/4 事件（change value=key + 3 宿主鼠标）/空样式；styleToComponent:true 内联 style 落根 div[data-vamis-portlet] owner 核清，无 title 默认 Tab N 接 Portlet.defaultTabTitle 运行时词包双语与宿主覆盖，新建专用面板替代 fallback，标准根 pnpm test 3552/3552 与批次八项 Checklist 全过，单元已完成<br>集成：数据域/浮层/动作/子 Schema | B-L02 | 已完成 |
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
| `CCP-017` | [App 多页应用](../../design/component/functional/app.md)<br>`app` | 功能 · **L**<br>A582/V95·依3·P2 | 契P— · 种P9 · 面P待核(非专) | generic 3 · 种E0 · 种A2 | 契S— · 运行未发现/待核 | 面S待核(非专) | 页面/数据服务/多页应用枢纽族<br>前置：批次前置 B-FormCore<br>集成：数据域/子 Schema | B-PageSvc | 未开始 |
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
- 收工回写：删除的旧清单路径清单、§7.4.1 批次 DoD 勾选、同单元状态列与 §7.4.2 最终验收同一笔同步更新、§7.3 实际 AI 分钟；CONTEXT 由收口人写，组件 TODO 百分比不动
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

> 填写说明：`实际 AI 分钟` 记录该批次从开工到全部 DoD 门禁全绿的有效 AI 执行总耗时（多 lane 并行时同时记录墙钟分钟与合计 AI 分钟，格式如 `合计 320（墙钟 95，3 lanes）`）；G0–G3 与 G3D 平台批同样在「实际 AI 分钟」列标记实测分钟数，「AI 耗时估算口径」列保持「审计后待测 / 按批次记录实际 AI 分钟」，不预填日历工期单位（G3D 行可填 a/b/c 子阶段证据，`收口日期` 列在整批根门禁复核前保持整批待收口）。重生成按批次 ID 对齐保留各行已填记录。

<!-- batch-records:start -->
| 批次 | AI 耗时估算口径 | 实际 AI 分钟 | 根 test / typecheck | 证据（提交/报告/截图路径） | 收口日期 |
|------|-----------------|--------------|----------------------|---------------------------|----------|
| G0 | 审计后待测 | 未完整计时 | 根 test 3082/3082、typecheck 0、contract:plan:check + 漂移守卫通过 | contract-g0-validation.test.ts、component-contract-plan.mjs、155 项执行计划 | 2026-12-26 |
| G1 | 审计后待测 | 未完整计时 | 根 test 3082/3082、typecheck 0、contract:plan:check + 漂移守卫通过 | contract-number-property.test.ts、property-contract.ts | 2026-12-26 |
| G2 | 审计后待测 / 按批次记录实际 AI 分钟 | 未完整计时 | 根 test 3082/3082、editor 465/465、typecheck 0、contract:plan:check 通过 | packages/vamis-editor/src/style-contract.test.ts、style-contract-manager.test.ts、style-contract-pilot.test.ts、style-contract-upgrade-a.test.ts、style-contract-upgrade-b.test.ts；真实 Chromium Playwright 实测 getComputedStyle（Action 背景 rgb(255,255,255)→rgb(26,43,60) 与 undo/redo 往返，fixture A=0/B=1、rgba(0,0,0,0)→rgb(26,43,60)；临时验证产物已清理） | 2026-12-26 |
| G3 | 审计后待测 | 合计 25（墙钟 25，1 lane） | 根 test 3082/3082、editor 476/476（原 465 全保留）、SDK 1037/1037、typecheck 0 | component-runtime-locale.ts、contract-drift-guard.test.ts、action-runtime-locale-editor.test.ts、SDK 4 个 i18n 测试文件、dist SDK Chromium 实测（临时产物已清理） | 2026-12-26 |
| G3D | 审计后待测 | 未完整计时（a/b/c 子切片分别执行） | 根 test 3140/3140、editor 103 文件/560 测试、typecheck 0、i18n guard、plan:check 与 git diff --check 通过；Chromium 双实例矩阵 19/19、0 pageerror | scripts/editor-i18n-guard.mjs、editor-i18n-guard.test.ts、test-fixtures/editor-i18n-baseline.json、event-data-schema-hints.test.ts、editor-chrome-c-i18n.test.ts；/tmp/vamis-g3d-c-verify/report.json 与 screenshots/；G3D-a/b/c 八项 Checklist 全部勾选 | 2026-12-26 |
| P-ACT | 审计后待测 | 多切片累计未完整计时 | 标准根 test 3208/3208、core 1385/1385、editor 110 文件/586 测试、SDK 1046/1046、typecheck 0、i18n guard 与 plan:check 全过；Chromium 样式 9/9 与 dist SDK 运行时文案通过 | 48 属性及 owner 表、Action 全量 A/B 与 B→A→B；/tmp/vamis-pact-final-verify/report.json、dist-sdk-report.json；/tmp/vamis-pact-verify/report.json；八项 Checklist 与 unit:action 全勾 | 2026-12-26 |
| P-DIV | 审计后待测 / 按批次记录实际 AI 分钟 | 约 25（单 lane 墙钟 15:57–16:23） | 标准根 pnpm test 3264/3264（formula 185、core 1407、pro 6、editor 603、SDK 1063）、typecheck 0、i18n guard、plan:check + 漂移守卫与 git diff --check 全过；Chromium 14/14、0 pageerror | 主规格 §13 P-DIV 审计段；7 个 divider-*.test.ts（17 条新测试）；/tmp/vamis-pdiv-verify/report.json 与双站截图；P-DIV 八项 Checklist、#4 与 unit:divider 全部完成 | 2026-12-26 |
| P-IT | 审计后待测 / 按批次记录实际 AI 分钟 | 约 45（单 lane 墙钟 16:50–17:35，不含主代理标准根门禁复核） | 标准根 pnpm test 3311/3311（formula 185、core 1414、pro 14、editor 621、SDK 1077）、typecheck 0、plan:check + 漂移守卫、git diff --check、pnpm build 与 preview:size 全过；Chromium 20/20、0 pageerror | 主规格 §13 P-IT 审计段；InputText.meta.ts/InputText.locale.ts；10 个新 editor 测试文件（18 条）与 SDK 4 条；/tmp/vamis-pit-verify/ 报告和双站截图；八项 Checklist、CCP-084/CCP-067 与 unit:input-text 全部完成 | 2026-12-26 |
| G4 | 审计后待测 | 合计 65（墙钟 65，1 lane） | 标准根 pnpm test 3362/3362（formula 185、core 1414、pro 22、editor 639、SDK 1102）、typecheck 0、plan:check + 漂移守卫、git diff --check、pnpm build 与 preview:size 全过；Chromium 17/17、0 pageerror | 主规格 §13 G4 审计验收记录；/tmp/vamis-g4-verify/ 报告和双站截图；八项 Checklist、CCP-029/030/031 与 unit:contract:formitem/unit:control/unit:contract:options 全部完成 | 2026-12-26 |
| B-L01 | 审计后待测 / 按批次记录实际 AI 分钟 | 约 125（墙钟约 125，1 lane，约 19:00–21:02；不含主代理根 test/build 复核） | 标准根 pnpm test 3468/3468（formula 185、core 1456、pro 22、editor 692、SDK 1113）、typecheck 0、plan:check + 漂移守卫、git diff --check、pnpm build 与 preview:size 全过；Chromium 51/51、0 pageerror | 主规格 §13 B-L01 审计记录；/tmp/vamis-bl01-verify/ 报告、19 张截图与 Grid R2 反向变异日志；八项 Checklist、八行 CCP 与八个最终单元全部完成 | 2026-12-26 |
| B-L02 | 审计后待测 / 按批次记录实际 AI 分钟 | 约 88（墙钟约 88，1 lane，约 21:30–22:58；不含主代理根 test/build 复核） | 标准根 pnpm test 3552/3552（formula 185、core 1485、pro 26、editor 729、SDK 1127）、typecheck 0、plan:check + 漂移守卫、git diff --check、pnpm build 与 preview:size 全过；Chromium 42/42、0 pageerror | 主规格 §13 B-L02 审计记录；/tmp/vamis-bl02-verify/ 报告、18 张截图与反向变异日志；八项 Checklist、五行 CCP 与五个最终单元全部完成 | 2026-12-26 |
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

### 7.4 验收 Checklist（可勾选验收真源，重生成按稳定 ID 保留）

> 使用说明：本节全部由生成器产出结构。**手动验收只需把 `- [ ]` 改为 `- [x]`（取消则改回 `- [ ]`）**，保留行首方括号格式与紧随其后的反引号 itemId 标记不变；不要在本节内另加没有 item ID 的 `- [ ]` 行，也不要改 item ID 或挪动条目归属批次/单元。执行中的 DoD 过程勾选在 §7.4.1 按批次进行（允许部分勾选 + `进行中`）；§7.4.2 每个 canonical 实施单元只有**一行最终验收勾选**（同行列出该单元全部 CCP ID，alias/场景行不可拆开单独宣称完成），且必须与 §6 执行表「状态」同进同完。回写顺序与回退顺序见 §5.2。
> 校验口径（`pnpm contract:plan:check`）：① 36 个批次 checklist 边界标记配对且每批恰好按序含 8 个 `<批次ID>:<维度ID>` 项；② 最终单元验收区每行 ID 为 `unit:<unitKey>`，每个单元恰好一行、该单元所有 CCP ID 恰好在行内且全部 155 个 `CCP-NNN` 在整个区域各出现恰好 1 次（canonical 不可拆到多个勾选、也不可跨单元合并）；③ 全文 item ID 格式合法、无未知/重复/缺失；④ 任一单元状态为 `已完成` 当且仅当对应 `unit:*` 已勾 `[x]`，否则 `--check` 报错退出（exit 1）。

#### 7.4.1 批次验收 Checklist（36 批）

<!-- batch-checklists:start -->
<!-- batch-checklist:G0:start -->
**批次 `G0`**｜G0 审计/协议/locale/冲突校验基座（platform，0 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [x] `G0:props` **属性结构校验基线（平台项）**：`validateContract` 的 properties/options/defaultValue 结构校验（含合法 `false`/`0`/`''`/`null` 不误杀）RED→GREEN 通过。组件属性写回：N/A（平台批 0 组件行，不迁移组件属性）。
- [x] `G0:events` **事件契约结构基线（平台项）**：`validateContract` events/dataSchema 结构与必需 locale 键推导校验通过。组件运行时事件 payload：N/A（平台批 0 组件行，事件来源接管自 G1 后各组件批与 P-ACT 验证）。
- [x] `G0:styles` **样式契约结构基线（平台项）**：`validateContract` styles/className/states/capabilities/selectors 结构校验通过。运行时计算样式：N/A（平台批 0 组件行，计算样式在 G2 夹具/Action pilot 实测）。
- [x] `G0:i18n` **zh-CN / en-US 与宿主覆盖（纯校验）**：`validateComponentContractLocales` 直接读原始两语言包校验非空、键集合与插值参数一致（不被 core 中文回退掩盖）；纯函数不注册 locale、导入 `contracts` 不拉 SFC/editor。
- [x] `G0:upgrade` **协议与索引基座（A/B 组件升级 N/A）**：本批固化 `protocol: 1` 与索引冲突显式拒绝（冲突键 `unsupported` 带诊断、不后写覆盖、其余类型仍 `found`）；组件面板 A/B 升级在 G2 与后续批次实测，本批不冒充组件 A/B 验收。
- [x] `G0:cleanup` **审计/校验工具固化（组件旧清单删除 N/A）**：交付 `component-contract-plan.mjs` 与 `--check`（155 完整性、批次/canonical 不拆、CC-06 顺序）且不接入根 test；平台批不占组件行，无组件手写面板/legacy 清单可删。
- [x] `G0:gates` **根 test / typecheck / 计划校验**：根 `pnpm test` **3082/3082**、`pnpm typecheck` **0**、`pnpm contract:plan:check` 通过（见 §7.3 G0 行记录）。
- [x] `G0:writeback` **状态与证据回写（平台项）**：§6 不占组件行（N/A 组件状态列）；§7.3 G0 行已回写 AI 耗时口径、根 test/typecheck/守卫证据与收口日期 `2026-12-26`，CONTEXT 平台进度已记录。
<!-- batch-checklist:G0:end -->

<!-- batch-checklist:G1:start -->
**批次 `G1`**｜G1 通用属性适配与解析（已有 boolean/string/enum/readonly + number）（platform，0 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [x] `G1:props` **number 通用属性写回 / undo（平台夹具实测）**：顶层 `number` + `auto` → `input-number`；`0`/正数/负数/小数写回、清空写 `undefined`/删字段而非 `0`、undo/redo 精确恢复、`defaultValue` 仅作缺省提示不写 Schema、`NaN`/字符串当前值与 `object`/`array`/`schema` 误配 auto 走只读保护，经真实 `SchemaControls`/`VamisEditor` DOM 测试通过（具体见 `contract-number-property.test.ts`）。组件行属性迁移：N/A（0 组件行）。
- [x] `G1:events` **事件影响面回归（平台项）**：本批只扩展属性适配器、不改事件契约或派发（N/A 新增事件 payload 验收）；既有事件来源与面板测试随 editor/根测试全量回归无回退。
- [x] `G1:styles` **样式影响面回归（平台项）**：本批不改样式契约与运行时挂载（N/A 新增样式计算值验收）；既有外观面板与样式测试回归无回退。
- [x] `G1:i18n` **zh-CN / en-US 与宿主覆盖（回归）**：复用既有 `contract-property` 与只读保护词包，无新增未翻译硬编码；既有双语与宿主覆盖测试随根 `pnpm test` 3082/3082 回归通过。
- [x] `G1:upgrade` **通用升级与 B→A→B 保真（平台夹具）**：number 契约经通用属性组合路径注入面板且不污染 A 契约源；B→A→B 往返未知字段/既有属性保真由通用升级与 roundtrip 测试回归覆盖。
- [x] `G1:cleanup` **旧清单处理（平台边界）**：本批只补通用 number 自动适配能力，不新增组件手写清单迁入（组件旧手写项删除 N/A，归各组件批）；`auto` 收集与手写槽位去重/冲突诊断测试通过。
- [x] `G1:gates` **根 test / typecheck / 计划校验**：根 `pnpm test` **3082/3082**、`pnpm typecheck` **0**、`pnpm contract:plan:check` 通过（见 §7.3 G1 行记录）。
- [x] `G1:writeback` **状态与证据回写（平台项）**：§6 不占组件行（N/A 组件状态列）；§7.3 G1 行已回写证据文件与收口日期 `2026-12-26`。
<!-- batch-checklist:G1:end -->

<!-- batch-checklist:G2:start -->
**批次 `G2`**｜G2 通用样式解析/构建（已完成：通用框架 + Action 最小 styles pilot）（platform，0 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [x] `G2:props` **样式面板写回 / undo（平台框架）**：样式控件写入 `themeCss`/`wrapperCustomStyle` 目标键，undo/redo 精确恢复，组合后无同名字段/重复组，`contract-style` 引用与手写 `iconSize` extra 共存正确（`style-contract*.test.ts`）。组件新增业务属性迁移：N/A（仅 className 最小样式 pilot）。
- [x] `G2:events` **事件影响面回归（平台项）**：本批为通用样式框架（N/A 组件事件契约迁移）；事件来源与 Manager 事件面板测试随 editor 465/465 回归无回退。
- [x] `G2:styles` **真实计算样式（Chromium `getComputedStyle` 实测）**：Action 背景 `rgb(255, 255, 255)` → `rgb(26, 43, 60)`，undo 回白且去 class、redo 恢复且保留 `<style>` 规则；独立 fixture 背景 `rgba(0, 0, 0, 0)` → `rgb(26, 43, 60)` 同样通过 undo/redo。仅证明平台机制与 `className` pilot，不代表 Button 全量样式收口。
- [x] `G2:i18n` **zh-CN / en-US 与宿主覆盖（样式面板）**：`localizeStyleContractPanel` 同实例切语言更新样式组 title、selector label、能力与状态标题而 Schema/rightTab/选中/collapse/undo 不变；`className` 区域与 selector 词包过 locale 校验与宿主优先级测试。
- [x] `G2:upgrade` **A/B 或等效升级（样式区域）**：契约+词包 A/B 实验（B 新增未在布局引用的 `accentSurfaceClassName` 区域）验证 A 不出现、B 自动出现一次并中英文切换；`composeStyleContractPanel` 重组合幂等。组件全量属性升级 B→A→B 归 P-ACT。
- [x] `G2:cleanup` **旧清单删除（仅限 G2 pilot 范围）**：`buildButtonPanel` 已删除手写 `themeBaseGroup` 与 `singleCssGroup` 并改为带 `iconSize` extra 的 `contract-style` 引用，className 基础组与 `自定义样式` 组/root/span 编辑器各一份；`iconClassName` 与其余手写外观清理未做，留 P-ACT（不在本项冒领）。
- [x] `G2:gates` **根 test / typecheck / 计划校验**：editor **465/465**（原 446 全保留）、根 `pnpm test` **3082/3082**、`pnpm typecheck` **0**、`pnpm contract:plan:check` 通过（见 §7.3 G2 行记录）。
- [x] `G2:writeback` **状态与证据回写（平台项）**：§6 不占组件行，#16/#18 保持 `进行中`（未因 pilot 提前标完成）；§7.3 G2 行已回写测试与 Chromium 实测证据、收口日期 `2026-12-26`。
<!-- batch-checklist:G2:end -->

<!-- batch-checklist:G3:start -->
**批次 `G3`**｜G3 通用运行时 i18n 与漂移守卫（已完成：平台机制 + Action 兜底验证）（platform，0 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [x] `G3:props` **语言切换对 Schema/撤销栈无副作用（平台项）**：同实例 zh→en→zh 切换不改变 Schema、选中节点与撤销栈（已由 `action-runtime-locale-editor.test.ts` 等验证）。新增组件属性迁移：N/A（0 组件行）。
- [x] `G3:events` **事件来源漂移守卫（平台项）**：found canonical 的契约事件来源必须为 `contract`、事件名无重复且与契约集合一致、无 legacy/generic 混入与多余菜单项，夹具证明真实漂移 exit 1；不在本项冒领组件事件 payload 全量复核（P-ACT 单列）。
- [x] `G3:styles` **样式契约漂移守卫（平台项）**：`contract-style` 引用解析/重复/丢失诊断与契约 `styles[].className` 对照 AST 运行时挂载核对上线（不可判定挂载列 `待核` 不误报），夹具测试通过；不冒充 Button 全量计算样式验收（归 P-ACT）。
- [x] `G3:i18n` **zh-CN / en-US 与宿主覆盖（运行时机制 + Action 验证载体）**：`registerComponentRuntimeLocales` 按包身份+规范化 locale 去重 `extendLocale(..., false)`，宿主预置不覆盖、宿主后续覆盖优先、`env.translate` 优先/插值/缺失回退；`Action.runtime.failed`（zh「操作失败」/en「Operation failed」）在 VamisRoot、SDK embed（updateProps zh↔en、双实例隔离）、lazy 分块与 VamisEditor 真实点击验证。Button 其余内置文案核对留 P-ACT。
- [x] `G3:upgrade` **升级与回退回归（平台项）**：通用运行时 locale 机制与漂移守卫不改变契约索引升级语义；既有 A/B 与 B→A→B 契约测试随 editor **476/476** 全量回归通过。
- [x] `G3:cleanup` **旧硬编码清单收敛（平台载体范围）**：Action 两处 catch 非 `Error` 兜底硬编码中文收敛为稳定 key `Action.runtime.failed`（`Error.message` 与用户 `confirmText` 不覆盖）；本批无组件 legacy 事件清单可删（N/A）。
- [x] `G3:gates` **根 test / typecheck / 计划校验**：根 `pnpm test` **3082/3082**、editor **476/476**、SDK **1037/1037**、`pnpm typecheck` **0**、`pnpm contract:plan:check` 与 dist SDK Chromium 实测（宿主预置保留、双实例隔离、pageerror 0）通过（见 §7.3 G3 行记录）。
- [x] `G3:writeback` **状态与证据回写（平台项）**：§6 #16/#18 保持 `进行中`；§7.3 G3 行已回写实际 AI 分钟（`合计 25（墙钟 25，1 lane）`）与证据、收口日期 `2026-12-26`，CONTEXT 已回写。
<!-- batch-checklist:G3:end -->

<!-- batch-checklist:G3D:start -->
**批次 `G3D`**｜G3D 设计器一致性 / i18n（Designer consistency / i18n）（platform，0 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [x] `G3D:props` **属性与状态保真（已验收）**：G3D-a/b/c 公共控件切语言不改 Schema、Manager、选中、rightTab 或 undo，未提交草稿保持；真实 Chromium 双实例验证动作弹窗取消零写入、确认真实写 `onEvent` 且 undo 精确恢复。组件专有属性迁移归各 CCP 批。
- [x] `G3D:events` **事件面板与 dataSchema 变量提示（已验收）**：事件公共 UI 双语，数组 dataSchema 深拷贝并只翻译 title；动作弹窗按当前事件显示只读变量路径与标题，Action `context.nativeEvent` 提示和真实 `${event.context.nativeEvent.type}` payload 一致。函数型 dataSchema 无 Manager 上下文时不调用、不伪造。
- [x] `G3D:styles` **外观/主题公共控件（已验收）**：ThemeColor/BoxModel/Shadow/Font/ThemeBaseFields/CssCodeEditor 公共文案统一为 Editor.*；双实例已打开浮层语言隔离，token/CSS 值不翻译。组件级全状态计算样式仍由各 CCP 批验收。
- [x] `G3D:i18n` **统一词包、翻译器与存量守卫（已验收）**：EDITOR_LOCALES 575 个稳定键，zh/en 键集、非空和插值一致；主壳、公共弹窗、Theme/API/remark/KV/List、桌面与 iframe 画布使用同一实例翻译器，宿主覆盖优先。
- [x] `G3D:upgrade` **升级与业务值边界（已验收）**：业务 label/title、actionType、eventName、属性路径和 default 不被界面翻译改写；组件专有 A/B 契约升级继续在各 CCP 批执行。
- [x] `G3D:cleanup` **私有通道与存量清理（已验收）**：生产 extendLocale 白名单为空，makeTranslator/provideEnv 使用精确白名单；49 个存量文件 2278 处中文建立只减不增基线，新文件未登记硬编码中文直接失败，存量由 CCP 批递减。
- [x] `G3D:gates` **全量门禁（已验收）**：根 `pnpm test` **3140/3140**、无排除 editor **103 文件 / 560 测试**、`pnpm typecheck` **0**、`pnpm contract:plan:check`、i18n guard 与 `git diff --check` 全过；真实 Chromium 双实例矩阵 **19/19**、0 pageerror。
- [x] `G3D:writeback` **状态与证据回写（已验收）**：G3D-a/b/c 范围、守卫基线、变量提示与 Chromium 报告已写入规格、计划 §7.3/§7.4 和 CONTEXT；八项 Checklist 统一勾选，下一阶段恢复 P-ACT。
<!-- batch-checklist:G3D:end -->

<!-- batch-checklist:P-ACT:start -->
**批次 `P-ACT`**｜P-ACT Button/Action 组件试点收口（action/button 同一 canonical 单元）（pilot，2 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [x] `P-ACT:props` **属性真实写回 / undo（已验证，勾选）**：`ACTION_PROPERTIES` 达 **48** 项（31 `auto` + 17 `custom`），覆盖 `TYPE_CATALOGS` 40 个种子属性中的 39 个（唯一排除 `link`，由 `url` 槽位 `actionType=url/link` 条件显示与 `actionJumpUrl` 的 `rec.link` 回退共同覆盖）及 9 个非种子真实运行时字段（`iconOnly`/`tooltipRootClose`/`vendor`/`popOverContainerSelector`/`reload`/`tooltipTrigger`/`args`/`messages`/`onClick`）。新 auto 字段统一按通用适配器进「其他属性」、契约顺序稳定且不重复、无动态默认值写入，空串/`false`/`0`/未知值保真（`primary` 仅在 `level` 缺省时回退，`iconOnly` 动态推导不写死）；13 个新增 `custom` 复合/联合字段（`body`/`feedback`/`dialog`/`drawer`/`toast`/`required`/`nextCondition`/`close`/`tooltipTrigger`/`reload`/`args`/`messages`/`onClick`）与 `badge` 均以 `contract-property-readonly` 只读展示 + 源码入口打开当前节点 YAML，绝不字符串化。真实 `VamisEditor` + `Action.vue` 代表组（`active`/`primary`/`activeClassName`、`countDown`/`countDownTpl`、`loading`/`loadingOn`/`iconOnly`、`blank`/`copyFormat`、`title` 及 `dialog`/`body`/`required`/`close`）实测写回、undo/redo 与 zh/en 标签（`action-remaining-auto-properties.test.ts`、`action-auto-fields-editor.test.ts`、`action-complex-remaining-properties.test.ts`）。
- [x] `P-ACT:events` **事件真实 payload（已有完整证据，勾选）**：`click`/`mouseenter`/`mouseleave` 已由 `action` 契约接管（`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 无 action/button 手写清单，`submit`/`reset` 回退保留），插件/Manager 与无 Manager 路径不叠加兜底（`plugin-events.test.ts`、`event-contract-source.test.ts`）；真实 Button 交互派发 3 事件且 `context.nativeEvent` 字段与 `dataSchema` 一致（`packages/vamis-sdk/__tests__/button-events-contract-ui.test.ts`），B→A→B 中 `mouseenter` 真实触发一次（`contract-upgrade-roundtrip.test.ts` 与 `action-full-contract-roundtrip.test.ts`）。
- [x] `P-ACT:styles` **样式真实计算值（已验证，勾选）**：`className` 与 `iconClassName` 2 个样式区域与运行时 `useCustomStyle` 挂载一致，`iconSize` extra 仅在 `iconClassName` 一份；`Action.vue` 的 hover/active 权重补齐 Amis 对齐的 `:not(:disabled):not(.is-disabled)` 守卫（`action-style-states-css-editor.test.ts` RED→GREEN），`CssCodeEditor` Monaco 会话改写 `wrapperCustomStyle[root]` 与 `[i]` 保留其它 selector 块并 undo/redo 通过。真实 Chromium `getComputedStyle` 实测按钮 default `15px`/`rgb(20,30,40)`、hover `19px`/`rgb(200,40,50)`、active（`:hover:active`）`23px`/`rgb(10,160,70)`、移开恢复与图标 `:hover` `16px`，CSS 编辑器输入 `letter-spacing: 4px` 与 `font-style: italic` 真实改变画布计算值且 undo/redo 恢复、zh↔en 标签切换不改业务文案（`/tmp/vamis-pact-final-verify/report.json` 9/9、0 pageerror）。
- [x] `P-ACT:i18n` **zh-CN / en-US 与宿主覆盖（已验证，勾选）**：48 项属性 labelKey、事件、样式组/iconSize 词包齐全且 `validateComponentContractLocales` 0 诊断。三处共享动作固定中文回退已收口：倒计时默认模板走组件运行时键 `Action.runtime.countDown`（zh `${timeLeft} 秒` / en `Wait for ${timeLeft}s`，保留 `${timeLeft}` 公式模板、作者 `countDownTpl` 原文优先、宿主 `extendLocale` 覆盖生效）；空 toast 兜底走 core `Toast.fallback`（zh `提示` / en `Notice`，`notifyToasts` 第 4 参可选 fallback/translate 保持旧调用兼容，`body`/`title`/`bodySchema`/`allowEmpty` 空 msg 语义不变）；ajax/download 失败兜底走 core `Action.requestFailed`（zh `请求失败` / en `Request failed`，经 `ctx.env.translate`，`api/action messages.failed` 与 `payload.msg` 优先、download 补齐 `action` 消息传递、`Error.message` 原文不变）。SDK `embed` `updateProps` 双语切换、独立 `VamisRoot`、双实例与 lazy 分块测试均过（`action-countdown-locale`/`action-toast-locale`/`action-request-failed-locale` 与 3 个 SDK i18n 测试文件）。
- [x] `P-ACT:upgrade` **A/B 或等效升级 + B→A→B 保真（已验证，勾选）**：既有复杂属性 A/B（B 专属 `shortcutHint`）与样式 A/B 已适配 48 属性 + 2 样式区域；`action-full-roundtrip-fixtures.ts` + `action-full-contract-roundtrip.test.ts` 用真 `Action.vue` 完成完整 Action 差量 A/B 与 B→A→B：B 仅改契约与词包多出 `betaActionHint` auto 字段与 `iconClassName` 样式区域，A 不含新增 31 项；B1→A 只改 `label` 后所有新增 auto/custom 字段（含 activeClassName 空串与 countDown 0/`close` 联合值/数组对象）与 `link`/`copy`/`target`、未知 `themeCss`/`wrapperCustomStyle`/`onEvent` 参数深等保真、undo/redo 精确恢复；重开 B 面板控件与 `iconClassName` 区域恢复，真实点击与 `mouseenter` toast 各触发一次且不改 Schema。
- [x] `P-ACT:cleanup` **旧清单删除（已核对，勾选）**：`buildButtonPanel` 属性页与外观页属性项全部为 `contract-property` 引用（15 个原位 ref），未迁入契约的 auto/custom 字段由通用 `composePropertyContractPanel` 自动收集进唯一 `other-properties` 组（无复制清单、无重复字段，真实漂移守卫 `component-contract-drift.mjs --check` 通过）；`actionType` 10 项手写 options、`levelContract` 派生等旧手写清单已删除，仅保留 `iconSize` extra 一份且 label/placeholder/options 走统一 key。`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 无 action/button 手写事件清单；`typeProps`/`fieldsForType` 继续由 `legacyFieldsForPanel` 从同一 `buildPanelBody` 派生且键无重复（中文兼容快照口径按主规格保留），`submit`/`reset` 事件回退按规格保留。
- [x] `P-ACT:gates` **根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **3208/3208** 通过（formula 185、core 1385、pro 6、editor 586、SDK 1046）；editor 测试配置固定 maxWorkers 2 / timeout 30000 后标准命令无排除全过，typecheck 0、i18n guard、漂移守卫、contract:plan:check 与 git diff --check 全过。
- [x] `P-ACT:writeback` **状态与证据回写（已验收）**：48 属性及 owner 边界、运行时三文案、样式和完整 A/B 证据已回写规格、计划与 CONTEXT；#16/#18 同步为已完成，unit:action 已勾，八项 P-ACT Checklist 全部完成，下一阶段为 P-DIV。
<!-- batch-checklist:P-ACT:end -->

<!-- batch-checklist:P-DIV:start -->
**批次 `P-DIV`**｜轻/中试点：Divider（pilot，1 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [x] `P-DIV:props` **属性真实写回 / undo（已验证，勾选）**：`DIVIDER_PROPERTIES` 共 **7** 项（`lineStyle`/`direction`/`color`/`titleClassName`/`titlePosition` 为 `string/auto`，`rotate` 为 `number/auto`，`title` 为 `schema/custom`），完整覆盖 `TYPE_CATALOGS` 7 个种子属性；全部不设 `defaultValue`（`dividerLineStyle`/`dividerDirection`/`dividerTitlePosition` 等 core 动态回退不被面板预写，初始 `{type:"divider"}` 打开不产 `canUndo`）。`title` ref 配 `customField` `input-text`：字符串与模板原文编辑、数字 title 输入经 pipeOut 保持 number（如 2026→2027）不把字符串标题转数字，对象/数组 SchemaNode（及 false）落 `contract-property-readonly` 只读卡 + 真实源码入口 YAML 保留对象结构不字符串化。未显式放置的 `rotate`/`titleClassName` 由自动收集进唯一 `other-properties` 组一次出现；`titlePosition` 保留原 `direction === "vertical"` `hiddenOn`。真实 `VamisEditor`+`Divider.vue` 与 Chromium 实测各属性写回→画布 `data-*`/inline style/span DOM/style→精确 undo/redo（`divider-full-editor.test.ts`、`divider-title-custom-field.test.ts`）。
- [x] `P-DIV:events` **事件真实 payload（已验证，勾选）**：Divider 渲染器（Amis `Divider.tsx` 同样无专有 dispatchEvent，Amis `DividerPlugin` 未声明专有事件）无专有事件，但 Vamis `SchemaRenderer.vue` 外层节点对 `click`/`mouseenter`/`mouseleave` 三个宿主事件真实派发 `onEvent`（`divider` 不在 SELF_CLICK/SELF_POINTER 豁免集），`rendererApi.dispatch` 构造 `event.context.nativeEvent.{type,target.className}` 与 `event.type` 可经公式读取。三者以 `DIVIDER_EVENT`/`DIVIDER_EVENTS` 稳定 key 与真实 `dataSchema`（`context.nativeEvent`，zh/en 标题本地化）入契约；`resolveEditorEvents` 泛化为「请求键等于 canonical 自身或既有 button/action」才走 found 契约事件数组，divider 来源从 `generic` 变为 `contract`，`eventsForType`/`Manager.getPluginEvents` 菜单项恰好 3 个无重复，`submit`/`reset` 仍保留原 legacy/generic 回退，宿主显式 `events`/`[]` 覆盖优先。真实 `VamisEditor` 画布与 Chromium 真实鼠标移入/移出/点击逐一触发一次且仅一次动作，payload `${event.type}` 与 `${event.context.nativeEvent.type}` 一致，切语言后 `eventName` 与业务 `onEvent` 不变，未知 `bizCustomDividerEvt` 保留（`divider-events-contract.test.ts`、`divider-events-runtime.test.ts` 与 Chromium `/tmp/vamis-pdiv-verify/report.json`）。
- [x] `P-DIV:styles` **样式真实计算值（已验证，勾选）**：`DIVIDER_STYLES` 只声明运行时 `useCustomStyle` `classNames` 中真实挂载的 2 个 key：`titleWrapperControlClassName`（`states: ["default"]`、`capabilities: ["border"]`）与 `titleControlClassName`（`states: ["default"]`、`capabilities: ["font","background"]`）。`titleWrapperControlClassName` 在运行时数组里以 `::before`/`::after` 两条 default 权重出现，契约只声明一次、`contract-style` 一份，Chromium `getComputedStyle(el,"::before")` 与 `"::after"` 同时命中 4px（面板真实 border 控件写回 `border:default` 对象后 undo/redo 恢复 1px/4px）及纯预览 3px dashed `rgb(10,20,30)`。`titleControlClassName` 只声明 `default`：运行时 `weights` 仅给 default `important:true`，hover/active 权重缺省无 `!important` 会被 default `!important` 字号覆盖，故不伪造 hover 状态；`font`/`background` default 经真实 ThemeFont/ThemeColor 控件改写 computed `font-size` 24px 与背景色并 undo/redo 恢复，纯预览 19px/`rgb(200,30,40)`/背景 `rgb(250,240,200)` 实证。`selectors` 不声明：`useCustomStyleEffect` 虽注入 `wrapperCustomStyle` CSS，但 Divider.vue 仅解构 `themeClass`、未把 `wrapperClass` 挂到任何 DOM，实测 `wrapperCustomStyle-{id}` 类名不存在且预设 root outline 5px 不生效。无手写 `themeCss.title*` 或 `wrapperCustomStyle[...]` 重复清单，契约引用消费且无诊断（`divider-panel-contract.test.ts`、Chromium 14/14）。
- [x] `P-DIV:i18n` **zh-CN / en-US 与宿主覆盖（已验证，勾选）**：`Divider.locale.ts` 原始 zh-CN/en-US 词包键集合完全一致、非空，`validateComponentContractLocales(DIVIDER_CONTRACT, DIVIDER_EVENT_LOCALES)` 0 诊断，覆盖 7 属性 label、7 枚举 option、2 样式区域 label、3 事件 label/description 与 dataSchema `context`/`nativeEvent` title。纯 `@maxid-open/vamis/contracts` 入口导入不注册词包（`makeTranslator` 仍返回原 key），由 editor `resolveEditorProperties`/`resolveEditorStyles`/`resolveEditorEvents` 经 `registerComponentContractLocales` 注册元数据词包。同一已挂载 `VamisEditor` zh→en→zh 切换属性 label、select 选项 label、事件菜单 label（`eventName` 仍为 click/mouseenter/mouseleave）与样式组 title/状态/能力 label，业务 `title`/`color`/`onEvent`/undo 栈不变；宿主 `vamisEnv.translate` 对 `Divider.property.color` 覆盖优先生效。Divider 运行时内置文案源码审计为**无**（`Divider.vue`/`divider.ts` 不渲染固定提示文案），故不造 runtime key、不改 `Divider.vue` setup、无需 `registerComponentRuntimeLocales`。
- [x] `P-DIV:upgrade` **A/B 或等效升级 + B→A→B 保真（已验证，勾选）**：`divider-roundtrip-fixtures.ts` + `divider-roundtrip.test.ts` 使用同一 `VamisEditor` 生产代码、同一 `buildDividerPanel` 布局与内置 Palette 插件（不给宿主插件塞 B 清单），以 `vi.resetModules`+`vi.doMock` 仅切换 `@maxid-open/vamis/contracts` 查询结果：A 契约只有 5 个布局 ref 属性（`lineStyle`/`direction`/`color`/`title`/`titlePosition`）、仅 `titleControlClassName` 1 样式区域，B 为完整 `DIVIDER_CONTRACT`（多出自动收集的 `rotate`/`titleClassName` 真实属性与 `titleWrapperControlClassName` 真实样式区域）与对应词包。B1 中 A 没有的 `rotate`/`titleClassName` 控件与 `titleWrapperControlClassName` 基础组自动出现一次且零诊断，`rotate` 真实改为 30 生效；降级 A 重开面板这 3 项自动消失，A 中只改 `title` 后全部 B 字段（rotate 30、titleClassName）、`color`、未知字段 `unknownCustomField`、未知 `themeCss` key/区域、`wrapperCustomStyle` 与未知 `onEvent.bizCustomEvent` 及 `mouseenter` 动作 args 全部深等保真，A undo/redo 精确往返；重开 B 控件与样式区域恢复显示原值，真实 click/mouseenter 各触发一次且不改 Schema。
- [x] `P-DIV:cleanup` **旧清单删除（已核对，勾选）**：`buildDividerPanel` 已删除手写 `text("title")`、`lineStyle`/`direction`/`titlePosition` 三组手写 `sel` 与 options 数组、手写 `color` 文本字段及 `分割线颜色` 内的重复输入，替换为 5 个 `contract-property` 显式引用（`title` 带 `customField` input-text、`titlePosition` 保留 `hiddenOn` 条件，`rotate`/`titleClassName` 自动收集不重复）与 2 个 `contract-style` 引用；外观保留非 `themeCss` 冲突的 `formItemAppearance()` 通用 `className`/`style.*` 控件。`TYPE_EVENTS`、`BUILTIN_PLUGIN_EVENTS` 与 `builtins.ts` 均无 divider 手写事件清单，事件由契约接管后 generic 不再重复混入；`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键无重复，真实漂移守卫 `evaluateContractDrift` 对 divider 0 错误 0 待核。
- [x] `P-DIV:gates` **根 test / typecheck / 计划校验（已验收）**：P-DIV 全部切片遵循 RED→预期失败→最小实现→GREEN；标准根 `pnpm test` **3264/3264** 通过（formula 185、core 1407、pro 6、editor 603、SDK 1063），editor 无排除标准配置（maxWorkers 2 / timeout 30000）**117 文件 / 603 测试全过**，`pnpm typecheck` **0**、`node scripts/editor-i18n-guard.mjs`（中文计数 2278→2246，0 新增/超基线文件）与 i18n guard 测试、`version:check`/`gen-renderer-defs --check`、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；真实 Chromium `getComputedStyle`/面板控件/事件/切语言矩阵 **14/14**（`/tmp/vamis-pdiv-verify/report.json`，0 pageerror），Amis 8888 与 Vamis 5173 文档截图已核对。
- [x] `P-DIV:writeback` **状态与证据回写（已验收）**：字段、样式、事件、非契约 owner、运行时无内置文案审计、RED→GREEN、根门禁与 Chromium 报告已回写主规格 §13、本计划与 CONTEXT；§7.3 已记录实际 AI 分钟和证据路径，P-DIV 八项 Checklist 全部勾选，§6 `CCP-004` 为 `已完成`，`unit:divider` 已勾，下一阶段为 P-IT。
<!-- batch-checklist:P-DIV:end -->

<!-- batch-checklist:P-IT:start -->
**批次 `P-IT`**｜InputText XL 试点（含 canonical 别名行 input-password，CC-06 第 1 步）（pilot，2 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [x] `P-IT:props` **属性真实写回 / undo（已验证，勾选）**：canonical `input-text` `INPUT_TEXT_PROPERTIES` 共 **30 项**（26 `auto` + 4 `custom`：`addOn` `schema/custom`+customField 文本编辑且对象回落只读、`options`/`transform`/`loadingConfig` 只读卡+源码入口不字符串化），覆盖全部 **26** 个 `TYPE_CATALOGS` 种子键并新增真实运行时字段 `value`/`readOnly`/`revealPassword`/`loadingConfig`；仅 4 个动态默认 true 布尔开关设 `defaultValue: true` 面板提示（实测不落 Schema、显式 `false` 不覆盖），`revealPassword` 经 `types:[input-password]` 限定密码场景。真实 `VamisEditor` 控件写回 placeholder/maxLength(0)/clearable/readOnly/revealPassword/suffix(空串) 驱动画布 DOM 并 undo/redo 精确恢复，`prefix:null`、未知 `borderMode` 枚举、`options`/`transform`/`addOn` 对象均深等保真（`input-text-editor-writeback.test.ts`、`input-text-panel-contract.test.ts`）。
- [x] `P-IT:events` **事件真实 payload（已验证，勾选）**：契约 `INPUT_TEXT_EVENTS` 8 项按场景选择（纯函数 `selectContractEvents`）：`input-text` 基础 `change/focus/blur/clear`（不含 review/encrypt），`input-password` 基础多出 `review/encrypt`；`click` 仅 suggest 模式、`enter` 仅 suggest 且 `creatable !== false` 出现（无 suggest 回车实测 0 派发）。已删除 `INPUT_TEXT_EVENTS` 及 `TYPE_EVENTS['input-text']`/`BUILTIN_PLUGIN_EVENTS['input-text']`/`KNOWN_EVENT_EXTRAS` 挂载；`resolveEditorEvents` 支持 `scenarioTypes`（`input-password`）继承与 canonical 宿主事件继承、宿主显式 `events`/`pluginEvents`（含 `[]`）最高优先；`input-email`/`input-url` 等其它 alias 保持 generic 回退不污染，`submit`/`reset` 回退保留。真实 Vue/Chromium 实测各事件触发一次且 payload `event.data.value`/`event.data[name]`/带 native 事件的 `event.context.nativeEvent` 与 `dataSchema`（`data`、`data.value`、`context.nativeEvent(.type)`）一致（`input-text-events-contract.test.ts`、`input-text-events-runtime.test.ts`、Chromium `/tmp/vamis-pit-verify/report.json`）。
- [x] `P-IT:styles` **样式真实计算值（已验证，勾选）**：`INPUT_TEXT_STYLES` 仅 3 个真实挂载区域 `inputControlClassName`/`labelClassName`/`addOnClassName`，`selectors` 共 4 个真实可达目标（`root`→`.vamis-text-control` 因 `inputWrapperClass` 已挂载而真实生效、`.vamis-text-control__native`、`.vamis-form-item__label`、`.vamis-text-control__addon`）。真实 Chromium `getComputedStyle` 验证：inputControl default/hover/focused/disabled 字号 15/19/23/25px（`active` 因 mousedown 聚焦被后序 focused 权重覆盖故不声明）、label default/hover/active/disabled 13/17/20/28px（`focused` 权重 `:focus-within` 在 label 上聚焦输入框实测仍 13px 故不声明）、addOn 五态 14/18/22/26/30px；状态选择器选项数恰为 4/4/5；4 个 `wrapperCustomStyle` 选择器经真实 CSS 编辑器 fallback 输入分别写出 letter-spacing 4/3/2/5px 到各自目标且 4 步 undo/redo 精确恢复，预设 `wrapperCustomStyle` 静态计算值同验通过（`/tmp/vamis-pit-verify/report.json`）。
- [x] `P-IT:i18n` **zh-CN / en-US 与宿主覆盖（已验证，勾选）**：`INPUT_TEXT_EVENT_LOCALES` 两语言各 **70** 键键集完全一致、非空、插值一致并过 `validateComponentContractLocales`（含 **8** 个 `InputText.runtime.*` 运行时键）；元数据词包只在 editor 解析时注册，`InputText.vue` 模块级 `registerComponentRuntimeLocales` 自注册运行时词包且纯 `contracts` 入口零注册副作用。运行时 8 处固定文案（chip 移除/clear 清除/密码显示隐藏 aria、新增前缀、加载中、source/autoComplete 非 Error 失败兜底）接入 `translateComponentRuntime`，`Error.message` 原文不翻译；SDK 同实例 `updateProps` zh→en→zh 与双实例隔离通过。真实 `VamisEditor` 同实例切 `vamisEnv.locale` 字段/placeholder 提示/边框 options/样式组/事件菜单双语切换而 Schema、onEvent 键、undo 栈不变，宿主 `vamisEnv.translate` 与 `extendLocale`/env.translate 覆盖优先（`input-text-locale-pure.test.ts`、`input-text-i18n-editor.test.ts`、SDK `input-text-runtime-locale.test.ts`）。i18n guard 基线上限由 2278 下调至 **2205**（仅减不增，`event-actions.ts` 234→224、`panel-metadata.ts` 897→834）。
- [x] `P-IT:upgrade` **A/B 或等效升级 + B→A→B 保真（已验证，勾选）**：`input-text-roundtrip-fixtures.ts`/`input-text-roundtrip.test.ts` 用同一 editor 生产代码、布局与 Palette 插件（无宿主伪造清单、三代 `vi.resetModules` 真实 `VamisEditor`+真 `InputText.vue`）：A 契约少 2 个真实自动收集类名字段（`inputControlClassName`/`nativeInputClassName`）与 2 个样式区域（`labelClassName`/`addOnClassName`），B 仅契约+词包即自动出现这 2 字段与 2 样式区域（`other-properties` 顺序确定、3 区域各 1 次）并真实写回画布 class。B→A 面板项消失但 Schema 原值不动，A 只改 `placeholder` 后所有新增字段、未知 `themeCss` 区域与内部键、`wrapperCustomStyle` 未知选择器、未知字段与 `onEvent.bizCustomInputEvt` 深等保真，A undo/redo 精确恢复；重开 B 面板/样式/画布 class 恢复且画布 focus 真实触发一次 onEvent。
- [x] `P-IT:cleanup` **旧清单删除（含 CC-06 第 1 步，已核对勾选）**：已删除 `event-actions.ts` 的 `INPUT_TEXT_EVENTS`、`TYPE_EVENTS['input-text']`、`BUILTIN_PLUGIN_EVENTS['input-text']` 及 `KNOWN_EVENT_EXTRAS` 中的 INPUT_TEXT 展开，内建 `input-text`/`input-password` 插件不再挂手写 `events`，事件由契约统一接管且 `review`/`encrypt` 不进入普通 `input-text` 菜单、不经 `EVENT_LOOKUP` 复活中文旧标签；`submit`/`reset` 回退与非契约 alias 的 generic 回退保持原基线。`inputTextPanel`/`inputTextAppearance` 手写属性、options、`themeCss.inputControlClassName/labelClassName/addOnClassName` 和旧 5 项 `singleCssGroup` 已删并改为契约引用/自动收集，保留 FormItem G4 基本/校验/状态组与 `size`/`labelAlign`/`labelWidth`/`descriptionClassName` 非契约槽位；`buildPanelBody` 与 Manager 双路径属性/样式/事件诊断均 0，真实漂移守卫 0 错误 0 待核（`input-text-panel-contract.test.ts`，G4 共享需求已记录在 `INPUT_TEXT_NON_PROPERTY_FIELDS` 与主规格）。
- [x] `P-IT:gates` **根 test / typecheck / 计划校验（已验收）**：全部切片遵循 RED→预期失败→最小实现→GREEN；标准根 `pnpm test` **3311/3311** 通过（formula 185、core 1414、pro 14、editor 621、SDK 1077），`pnpm typecheck` **0**，`pnpm contract:plan:check`（含场景漂移守卫）、i18n guard 与 `git diff --check` 通过；因修改 contracts 入口，`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium 属性/事件/样式/i18n 矩阵 **20/20**、0 pageerror，Amis 与 Vamis input-text/input-password 同路径截图已核对。
- [x] `P-IT:writeback` **状态与证据回写（已验收）**：30 属性、8 事件、3 样式区域、场景继承与 G4 owner 需求已回写主规格、执行计划和 CONTEXT；§7.3 已记录实际 AI 分钟与 `/tmp/vamis-pit-verify/` 证据，P-IT 八项 Checklist 全勾，CCP-084/CCP-067 同步为已完成，`unit:input-text` 已勾，下一阶段为 G4。
<!-- batch-checklist:P-IT:end -->

<!-- batch-checklist:G4:start -->
**批次 `G4`**｜共享 FormItem / Options 契约（含 Control 包裹契约）（shared-contract，3 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [x] `G4:props` **属性真实写回 / undo（已验证，勾选；根 pnpm test 与最终单元状态留收口人）**：FormItem `createFormItemProperties()` 36 项（27 auto + 9 custom，含 `label` accepts `[false]`、`horizontal`/`validations`/`validationErrors`/`autoFill`/`staticSchema` custom、`labelRemark`/`remark` customField `remark-switch-control`、`validateApi` customField `api-config-control`、`labelWidth` customField `input-text`），全字段动态默认不设静态 defaultValue；Options `createOptionsProperties()` 18 项（基础 11 + 搜索扩展 7，基础与 `Source`/`FieldProjection`/`ValueSerialization`/`Interaction` 细分纯工厂均独立深拷贝且支持 `exclude`）；Control 37 项（26 auto + 11 custom，复用 FormItem 去 placeholder + `body`/`control` schema/custom 只读源码）。真实 `VamisEditor` 经控件改 `label`/`description`/`required`/`labelWidth`/`size` 与 Control `name`/`label`/`disabled` 驱动画布并 undo/redo 精确恢复，`visible` 布尔保留 `pipeIn`（`v !== false`）与 `pipeOut`（`v ? undefined : false`）各一次，`defaultValue` 提示不落 Schema，`body` 对象/数组与复杂 `validations`/`themeCss` 深等保真不字符串化（`g4-input-text-shared-writeback.test.ts`、`g4-control-editor-writeback.test.ts`）。
- [x] `G4:events` **事件真实 payload（已验证，勾选）**：`formitem`/`options` 为 kernel 共享契约，`events` 显式 `[]`，`resolveEditorEvents` 来源为 `contract` 且菜单/Manager 均 0 项（不伪造通用鼠标事件或运行时 renderer）。`control` 为真实注册包裹器，`CONTROL_EVENTS` 3 项 `click`/`mouseenter`/`mouseleave` 由 SchemaRenderer 外层 `.vamis-node` 宿主真实派发（Control 不在 SELF_CLICK/SELF_POINTER 集）：真实画布与 Chromium 鼠标 `page.mouse` 实测每事件恰好 1 次 toast，payload `${event.context.nativeEvent.type}`/`${event.type}` 与 `dataSchema`（`context.nativeEvent`）一致；切语言 `eventName`/`onEvent` 键不变，宿主显式 `events`/`[]` 优先（`control-events-runtime.test.ts`、`/tmp/vamis-g4-verify/report.json`）。InputText 既有 8 场景事件与密码隔离全回归通过。
- [x] `G4:styles` **样式真实计算值（已验证，勾选）**：`FORM_ITEM_STYLES` 与 `CONTROL_STYLES`（复用 `createFormItemStyles()`）仅 1 个真实自注入区域 `descriptionClassName`（`FormItem.vue` 第二处 `useCustomStyle` 以 `${id}-item` 为样式 ID，生成 `<style id="amis-{id}-item">` 与 `.vamis-form-description` 上 `descriptionClassName-{id}-item` 类），`states` 5 态（default/hover/active/focused/disabled）与 `capabilities`（font/background/padding/margin）在真实 Chromium 对 InputText 与 Control 各做计算值与重置实测全部通过（active 选择器 `:hover:active`、focused `:focus-within`、disabled 父级 `.vamis-form-item.is-disabled`），清 `themeCss` 与卸载后 style 元素移除；`selectors` 不声明（`FormItem.vue` 首处 `inject:false` 的 wrapperCustomStyle CSS 注入归消费控件，不伪造）。`OPTIONS_STYLES` 显式空 `[]`（无独立皮肤）；InputText 专有 `INPUT_TEXT_STYLES` 3 区域保持，`描述样式` themeCss 控件作明确共享布局槽位。契约 style 区域在 Control/FormItem/InputText 面板均消费 1 次且 0 诊断（`report.json` 17/17）。
- [x] `G4:i18n` **zh-CN / en-US 与宿主覆盖（已验证，勾选）**：原始词包 zh/en 键集完全一致非空、插值参数一致并过 `validateComponentContractLocales`：`FORM_ITEM_LOCALES` 56 键、`OPTIONS_LOCALES` 31 键、`CONTROL_LOCALES` 67 键（FormItem 56 + Control 自有 11 零重叠）、`INPUT_TEXT_CONTRACT_LOCALES` 157 键（三基础包 + InputText 70 键合并零重叠；`InputText.vue` 运行时包仍 70 键）。纯 `contracts` 入口零注册副作用。运行时固定文案接入统一机制：`FormItem.vue` `validateFormItem` 两处兜底改 `FormItem.runtime.validateFailed` 并注册词包；Options `options.ts` 纯助手加可选 `translate`（缺省中文原值逐字不变）+ `optionsControl.ts` 10 个运行时键经 `translateComponentRuntime`，`Error.message` 原文不动，SDK 同实例 `updateProps` 与双实例隔离通过（`formitem-runtime-locale.test.ts`、`options-runtime-locale.test.ts`）。编辑器同实例 `VamisEditor` zh→en→zh 与并排双实例切换字段/选项/契约组标题（`__editorTitleKey` + 词包 group 键）/样式组/事件菜单 label，业务 Schema/事件名/undo 不变；宿主 `vamisEnv.translate`、`extendLocale` 预置/后改优先通过。editor i18n guard 基线上限由 2205 降至 **2197**（`panel-metadata.ts` 834→826），守卫 9/9 通过。
- [x] `G4:upgrade` **A/B 与 B→A→B（已验证，勾选）**：`g4-contract-roundtrip-fixtures.ts`/`g4-contract-roundtrip.test.ts` 用同一 editor 生产代码、同一 Control 布局与宿主配置，仅经 `vi.doMock` 换契约查询：A 契约少 `labelOverflow`/`size` 2 个共享属性、`mode` 少真实 `row` 枚举值、少 `descriptionClassName` 样式区域（35 属性、0 样式区域），B 仅契约差异即经自动收集/枚举出现全部新增项（37/1）并真实生效（`labelOverflow:ellipsis` 写画布 `vamis-form-item__label--ellipsis` class）。降级 A 重开 B1 Schema 后新增面板项消失、原值与 `mode:row` 画布类仍在，A 只改 `label` 后全部新增字段、未知 `themeCss` 区域与内部 token、`wrapperCustomStyle` 未知选择器、`body` 复杂数组、未知字段与未知 `onEvent` 键深等保真，A undo/redo 精确恢复，重开 B2 面板项/值/画布类恢复且真实 click 再触发一次 onEvent。InputText 既有 P-IT A/B 回归亦通过。
- [x] `G4:cleanup` **旧清单删除（已核对，勾选）**：`inputTextPanel`/`inputTextAppearance` 删除手写 `name`/`label`/`description`/`size`（原 theme-base-fields extra）/`labelAlign` 选项/`labelWidth` 等，改为 `contract-property` ref 与自动收集；`withCommonPropertyGroups` 对 `__editorContractGroup` 契约托管组按稳定 `__editorId` 去重保留，对未迁类型（Select/Textarea 等）走原逻辑不变。`INPUT_TEXT_PROPERTIES` 经 `composeContractProperties` 组合 FormItem 36 + Options 基础 11 + InputText 专有 18 共 65 项（无字面重复），`INPUT_TEXT_NON_PROPERTY_FIELDS` 缩为与契约零交集的 7 键（`type`/`id`/`className`/`style`/`themeCss`/`wrapperCustomStyle`/`onEvent`）。新增 `control`/`formitem`/`options` 专用契约引用面板替代 Control 的残缺 fallback；`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 无对应手写事件项，伪类型无 generic 事件混入；Manager/buildPanelBody 双路径诊断均 `[]`，漂移守卫 0 错误 0 待核（found canonical 6，211/9/17）。Select/Checkboxes/Picker 等消费方按后续 CCP 状态保留，不提前标完成。
- [x] `G4:gates` **根 test / typecheck / 计划校验（已验收）**：全部切片遵循逐行为 RED→最小实现→GREEN；标准根 `pnpm test` **3362/3362** 通过（formula 185、core 1414、pro 22、editor 639、SDK 1102），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含共享样式扫描与漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **17/17**、0 pageerror，Amis 与 Vamis formitem/control/input-text 同路径截图已核对。
- [x] `G4:writeback` **状态与证据回写（已验收）**：FormItem/Options/Control 共享契约、纯函数片段工厂、InputText 复用和 G4 门禁证据已回写主规格、计划与 CONTEXT；§7.3 已记录实际 AI 分钟及 `/tmp/vamis-g4-verify/`。G4 八项 Checklist 全勾，CCP-029/CCP-030/CCP-031 与 `unit:contract:formitem`/`unit:contract:options`/`unit:control` 全部完成，后续 B-* 批次按执行顺序推进。
<!-- batch-checklist:G4:end -->

<!-- batch-checklist:B-L01:start -->
**批次 `B-L01`**｜布局：基础容器与盒布局（normal，8 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [x] `B-L01:props` **属性真实写回 / undo（已验证，勾选）**：8 个独立 canonical 共 **55** 个属性（32 `auto` + 23 `custom`）：container 4、flex 7、grid 5、grid-2d 7、hbox 7、wrapper 4、switch-container 1、panel 20。种子覆盖并补齐真实运行时非种子字段（Panel `headerControlClassName`/`bodyControlClassName`/`headerTitleControlClassName`/`actionsControlClassName`/`panelClassName`/`mobileUI`、HBox `subFormMode`/`subFormHorizontal`、Flex `mobile` 窄屏覆盖、Grid `body` 别名、Grid2D `gapRow`/`rowGap` 回退等）。仅无条件布尔缺省 `wrapperBody`/`wrap` 设 `defaultValue: true` 面板提示（实测不落 Schema、显式 `false` 不覆盖），动态默认（Flex direction/justify/alignItems/alignContent、Grid/HBox gap/align、Grid2D cols=12/rowHeight=3.125rem/width=auto、Wrapper size=md、Panel affixFooter/mobileUI）均无静态 `defaultValue`。复杂 `body/items/columns/grids/actions/header/footer/mobile/subFormHorizontal` 全部 `custom` 只读卡 + 真实源码 YAML 深等保真不字符串化（Panel `title` 联合 customField 支持字符串模板与数字保型编辑，对象/false 落只读卡；Grid2D 5 个 `number|string` 尺寸字段 customField `pipeOut` 保数字类型）。真实 `VamisEditor` 控件写回驱动画布 DOM 与盒模型并精确 undo/redo，覆盖 `false`/`0`/`""`/`null`/`always`/未知旧枚举与 `visible` pipeIn/pipeOut，打开面板与切语言不写默认（`container/flex/grid/grid2d/hbox/wrapper/switch-container/panel` 的 `*-editor.test.ts`、`*-styles-i18n.test.ts`）。
- [x] `B-L01:events` **事件真实 payload（已验证，勾选）**：8 个渲染器源码审计均无自有 `dispatchEvent` 专有事件，亦均不在 `SchemaRenderer` `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES` 豁免集，外层 `.vamis-node` 宿主真实派发 `click`/`mouseenter`/`mouseleave`（Amis `Container`/`SwitchContainer` 插件与运行时同样声明/派发这 3 个鼠标事件）。8 份契约各声明 3 个事件（共 24 项，含 `context.nativeEvent` `dataSchema` 双语标题），`resolveEditorEvents` 来源全部为 `contract`，Manager 与无 Manager 菜单均恰好 3 项无重复（不再走 generic 兜底）。真实 `VamisEditor` 画布与真实 Chromium `page.mouse` 移入/移出/点击实测每次触发恰好一次 toast，payload `${event.context.nativeEvent.type}`/`${event.type}` 与 `dataSchema` 一致；切语言 `eventName` 与业务 `onEvent`（含未知自定义事件键）深等不变，宿主插件显式 `events` 与 `[]` 覆盖优先，`submit`/`reset` 回退未触碰（各组件 `*-editor.test.ts`、Chromium `/tmp/vamis-bl01-verify/report.json` 8/8 鼠标事件组全过）。
- [x] `B-L01:styles` **样式真实计算值（已验证，勾选）**：只声明真实 `useCustomStyle`/`<CustomStyle>` 挂载的 **9** 个区域与 **15** 个 selector 项。`container`/`flex`/`grid` 各 1 个 `baseControlClassName`（无 weights 时 focused/disabled 选择器会与 default 碰撞，故只声明 `default/hover/active` 3 态，6 能力，`selectors` 为 `root` 与 `.vamis-node`），`switch-container` 为 1 个 `baseControlClassName`（3 态、3 个 selector：`root`、`.vamis-node`、`.vamis-switch-container__body`）；`panel` 5 个区域 `baseControlClassName`/`bodyControlClassName`/`headerControlClassName`/`titleControlClassName`/`footerControlClassName`（`themeStateWeights` 5 态选择器互不碰撞，声明全 5 态与 6 能力，共 6 个 selector：`root`/`.vamis-node`/`.vamis-panel-heading`/`.vamis-panel-body`/`h3`/`.vamis-panel-footer`）。`grid-2d`/`hbox`/`wrapper` 运行时无 `useCustomStyle`（Amis 亦无对应 themeCss），契约 `styles` 显式 `[]` 且外观页 0 个伪造 `theme-base-fields`，通用 `className`/`style.*` 槽位保留。真实 Chromium `getComputedStyle` 实测：Container 默认外壳 `display: contents` 时样式落 `.vamis-container-body`、默认样式态 15/19/23px、`wrapperBody:false` 有样式时外壳变真实盒子承接类与计算样式、非 div `section` 外壳生效与卸载 `<style>` 清理；Panel 5 区域各 5 态字号全部命中指定计算值、5 个 selector letterSpacing 命中各自 DOM、清样式与卸载清理正确；Flex `mobile.direction` 在 375px 视口 computed `flex-direction: column` 桌面回 `row`；Grid 根样式与列 `col-nested` 嵌套 `themeCss` 边界分离（列样式类不挂根）。Grid 列嵌套 `themeCss`/`wrapperCustomStyle`（需列 `id` 才生成类名与注入）在审计与 NON_PROPERTY 中记录 owner，不建伪 canonical（`grid2d` 等无 style 挂载测试与 `report.json` 实测全过）。
- [x] `B-L01:i18n` **zh-CN / en-US 与宿主覆盖（已验证，勾选）**：8 个同置 `*.locale.ts` 原始词包 zh/en 键集完全一致、非空并过 `validateComponentContractLocales`：Container 16、Flex 45、Grid 30、Grid2D 15、HBox 33、Wrapper 18、SwitchContainer 13、Panel 50 键（合计各语言 220 键，前缀互不冲突），纯 `@maxid-open/vamis/contracts` 导入零注册副作用（`b-l01-pure-locales.test.ts` 与 `contracts-pure-entry.test.ts` 通过）。运行时内置文案审计：其余 7 个组件为**无**（不造 runtime key、不改 SFC setup），仅 Panel 已有 `env.translate("Panel.collapse")` 直接复用 core 公共键（zh `折叠` / en `Collapse`），Panel 词包刻意不重复打包该键，真实切语言箭头 `aria-label` 双语切换实证。真实已挂载 `VamisEditor` zh→en→zh 与并排双实例切换属性 label/选项 label/事件菜单 label/dataSchema 标题/样式组与 selector/state 标签/只读卡提示与打开源码按钮/`CSS 类名` 组标题（`__editorTitleKey`）同步变化，业务 Schema、选项 `value`、事件名、`eventName`/`onEvent` 键与撤销栈不变；宿主 `vamisEnv.translate` 优先、`registerLocale` 预置不被 `registerLocalePack` 覆盖、后续 `extendLocale` 覆盖与缺键回退均实证。editor i18n 守卫基线上限 `panel-metadata.ts` 由 826 降至 **789**（总硬编码中文 2197→2160，0 新增/超基线文件，守卫测试通过）。
- [x] `B-L01:upgrade` **A/B 与 B→A→B 保真（已验证，勾选）**：8 个单元各自用自包含生产 `VamisEditor` 三代（B1→A→B2）`vi.resetModules` + `vi.doMock` 仅切换 `@maxid-open/vamis/contracts` 查询（同一 editor 生产代码、同一布局与宿主配置，不向宿主插件塞清单）实证。其中 **container 与 panel** 走完整真实 `VamisEditor` 升级路径（`container-roundtrip.test.ts` B-only `wrapperBody` 开关与 `.vamis-node` selector；`panel-roundtrip.test.ts` B 20 属性/A 19 属性、`subFormMode` B 多 `horizontal` 枚举、B 多 `mouseenter` 菜单事件与 `.vamis-node` selector），其余 6 个经同一生产面板公共 API 参数化差量（flex B-only `alignContent` 与 `justify` `space-evenly` 枚举；grid B-only `valign` 与 `.vamis-node` selector；grid-2d B-only `cols` number 控件；hbox B-only `valign` select；wrapper B-only `wrap` 开关驱动内层包装 div 增减；switch-container B-only `.vamis-switch-container__body` selector 经真实 CSS 编辑器写回与 B 多 `mouseenter` 事件菜单）。各组 A 均 0 缺失 ref 诊断、B-only 项在 A 不出现，A 只改一个字段（`wrapperComponent`/`direction`/`gap`/`rowHeight`/`title`/`className` 等）后所有 B 新增字段/未知枚举、复杂子 Schema 数组或对象、未知 `themeCss` 区域与 token、`wrapperCustomStyle` 未知选择器与块、未知字段及未知 `onEvent` 键全部深等保真，A undo/redo 精确往返，重开 B2 控件与样式恢复并真实触发 click/mouseenter toast 一次且不改 Schema。
- [x] `B-L01:cleanup` **旧清单删除（已核对，勾选）**：`panel-metadata.ts` 中 `buildContainerPanel` 手写 `wrapperComponent` 与 `themeBaseGroup`/`bodyClassName` 文本、`buildPanelPanel` 手写 `title/header/footer/actions` 文本（旧会把对象字符串化）、手写 4 组 `needState:false` `themeBaseGroup`、内嵌 `subFormMode`/`affixFooter` extra、手写 `wrapperCustomStyle` `customCssGroup` 与 6 个区域 class 文本、`buildWrapperPanel` 手写 `innerClassName`、`buildFlexPanel` 手写 4 组 select/options（含旧 `alignContent` 残缺 5 选项）全部删除，替换为 `contract-property`/`contract-style` 显式引用、布局条件属性与自动收集；`grid`/`switch-container` 原物料 `panelFor` 空 `className` 回退面板与 `grid-2d`/`hbox` 的 `FallbackMetadataPlugin` 动态标量键面板由新建专用契约引用面板替代（`PANEL_BUILDERS` 新增 `grid`/`grid-2d`/`hbox`/`switch-container` 4 键，保留通用 `formItemAppearance()` 非契约 `className`/`style.*` 槽位与公共 `状态` 组 `visible`/`visibleOn`，Container/Panel 保留单一 `className` 通用外观槽位与契约样式区域）。8 个 canonical 在 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS`/`builtins.ts` 本就无手写事件列表，无需删除伪事件项；`resolveEditorEvents` 改由契约接管后不再混入 generic。`buildPanelBody` 与真实 `EditorManager.buildPanels()` 双路径属性/样式/事件诊断均为 `[]`，`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键无重复，`pnpm contract:plan` + `contract:plan:check`（漂移守卫 found canonical 14、0 错误 0 待核）通过。既有测试仅按契约样式迁移更新 `theme-base-builder.test.ts` 中 Panel 内容组 `needState` 与 `fieldConfigs` 标签一处断言（迁移理由已验证并记录规格 §13），其余既有断言原样全过。
- [x] `B-L01:gates` **根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **3468/3468** 通过（formula 185、core 1456、pro 22、editor 692、SDK 1113），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **51/51**、0 pageerror，19 张编辑器与双站截图已逐张核对；Grid R2 漏跑前置 RED 已用反向变异补验并如实记录。
- [x] `B-L01:writeback` **状态与证据回写（已验收）**：8 个 canonical 的 55 属性、24 事件、9 样式区域与 15 selector、双语及 A/B 证据已回写主规格、计划与 CONTEXT；§7.3 已记录实际 AI 分钟和 `/tmp/vamis-bl01-verify/`。B-L01 八项 Checklist、CCP-002/005/006/007/008/011/013/015 与八个最终单元全部完成，下一阶段为 B-L02。
<!-- batch-checklist:B-L01:end -->

<!-- batch-checklist:B-L02:start -->
**批次 `B-L02`**｜布局：折叠/页签/门户/分页（normal，5 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [x] `B-L02:props` **属性真实写回 / undo（已验证，勾选）**：5 个实施单元 / 6 个独立 canonical 共 **87** 个契约属性（66 `auto` + 20 `custom` + 1 `readonly`）：`pagination-wrapper` 9（8 auto + 1 custom）、`pagination` 19（17 auto + 2 custom）、`collapse` 16（10 auto + 6 custom，`disabled` 归 `DISABLED_PANEL_TYPES` 公共状态组 owner 不重复声明）、`collapse-group` 7（3 auto + 4 custom）、`portlet` 12（9 auto + 3 custom）、`tabs` 24（19 auto + 4 custom + `onSelect` readonly）。种子字段全核并补齐非种子运行时字段（`pagination` `mobileUI/buttonType/name/popOverContainerSelector`；`collapse` `mountOnEnter/unmountOnExit/enableFieldSetStyle`；`collapse-group` 非种子别名 `accordions`；`portlet` 非种子 `linksClassName/tabsMode/activeKey`；`tabs` `sidePosition/toolbarClassName/addBtnText/collapseBtnLabel/showTip/showTipClassName/onSelect/name` 等）。仅无条件 `!== false` 布尔（`collapsable`/`showArrow`/`enableFieldSetStyle`/`divider`/`mountOnEnter`）设 `defaultValue: true` 面板提示且实测不落 Schema；动态/env 默认（`collapsed` 独立回退、`mobileUI` env、`activeKey/defaultKey`）不设静态 `defaultValue`。复杂 `body/expandIcon/tabs/toolbar/layout/perPageAvailable` 走 `custom` 只读卡 + YAML 源码深等不字符串化；`title/header/label/key/activeKey/defaultKey` 用 `customField` 字符串/数字分流（数组/对象/`null` 当前值自动回落只读卡；`numericStringOut` 保数字 `0` 与字符串）。`tabs` 保留单个 `list-items-editor` 专用编辑器（`__editorLabelKey` 双语）不重复生成只读卡。显式 `false`/`0`/`""`/`null` 与未知枚举（`mode:'legacy-mode'`）实测保留；真实 `VamisEditor` 在 happy-dom 与 Chromium 写回驱动画布并 undo/redo 精确恢复（各组件 `*-editor.test.ts`/`*-writeback.test.ts`、`*-roundtrip.test.ts` 与 `/tmp/vamis-bl02-verify/report.json`）。
- [x] `B-L02:events` **事件真实 payload（已验证，勾选）**：先查 `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES`，6 个 type 均不在豁免集，外层 `.vamis-node` 宿主真实派发 `click`/`mouseenter`/`mouseleave`（复用 B-L01 `host-mouse-events.ts` 纯工厂，3 项含 `context.nativeEvent` `dataSchema`，共 18 项宿主事件）+ 8 个专有事件共 **26** 项契约事件：`collapse` 6（`change/expand/collapse`+3 宿主）、`collapse-group` 4（仅 `change`+3 宿主，**不虚构 expand/collapse 给 group**）、`pagination` 4（`change`+3 宿主）、`portlet` 4（`change`+3 宿主）、`tabs` 5（`change/delete`+3 宿主）、`pagination-wrapper` 3（仅 3 宿主，内嵌 Pagination 只走 Vue `page-change` 更新本地切片，实测内嵌点击 **0** 次 wrapper `change`）。`dataSchema` 与真实 `event.data`（`collapsed` 布尔 / `value` 字符串 / `page,perPage` 数字与 `dir` / `activeKeys` 数组+`collapseId`+`collapsed`）一致且不伪造 `context.nativeEvent`。实测顺序与 prevented：`collapse` `emitChange` 先 `change` 再 `collapse/expand` 且两者都派发后才判 prevented（change prevented 时状态不改但 toggle 仍触发一次）；group `toggle/setCollapsed` 先更新 `activeKeys` 再派 `change`（`preventDefault` 不回滚已更新 `activeKeys`）且子 `Collapse` 的 `change/collapse` 先于 group `change`、group `change` 不双派；`pagination` 先 `runOnEvent` 后写 `page/perPage`（notify 触发瞬间 DOM 仍为旧页）且 prevented 不提交、不写 `field`；`tabs` 点当前页仍派 `change`、关闭钮 `stopPropagation` 使 `delete` 一次而宿主 `click`/`change` 不增且不改业务 `tabs` 数组；`portlet` 点当前/禁用 tab 均 0 `change`。`resolveEditorEvents` 6 canonical 来源全为 `contract`，菜单/Manager/`eventsForType` 无重复；`pager` 静态 alias 未列入 `scenarioTypes` 保持 `generic` 三鼠标事件回退（`includeGeneric:false` 为 `none`、Manager `getPluginEvents('pager')` 为 `undefined`，不误继承 `change`），`pager` 属性按 canonical 索引解析、宿主显式 `events`/`[]` 优先。全部 6 canonical 实测宿主显式 `events`/`[]` 覆盖优先，`submit`/`reset` 回退未动（各 `*-events.test.ts` 与 Chromium `report.json` 42/42）。
- [x] `B-L02:styles` **样式真实计算值（已验证，勾选）**：契约 `styles` 与运行时挂载严格对齐——仅 `tabs` 声明顶层 **3** 个 `TABS_CUSTOM_STYLE_CLASSES` 区域（`titleControlClassName` 按 weights 键声明 `['default','hover','focused','disabled']` 4 态不含未配 weights 的 `active`，`focused` 选择器 `.cls.is-active > button` 不与其他态碰撞；`toolbarControlClassName`/`contentControlClassName` 仅 `['default']`；6 能力 `font/background/border/radius/padding/margin`）与 **4** 个互不碰撞的 `wrapperCustomStyle` selector 字段（`root` 仅一次挂根 `[data-vamis-tabs]`，`.vamis-tabs__text`、`.vamis-tabs__toolbar`、`.vamis-tabs__content` 各 1 个 CSS 组/字段）。嵌套 `panelControlClassName` 属 `tabs[i]` 内嵌 owner（`tabPanelThemeClass` 与 `<CustomStyle :id="tab.id">`），不写成第 4 个顶层区域。其余 5 canonical 运行时无 `useCustomStyle` 一律 `styles: []`，外观页 0 个伪造 `theme-base-fields`/`css-code-field`，原 `themeCss`/`wrapperCustomStyle` 深等保真。Chromium `getComputedStyle` 实测：Tabs `titleControlClassName` 激活 button `focused` 25px、非激活 default 15px、真实鼠标悬停 19px、离开回 15px、禁用 27px；`toolbar` 17px、`content` 18px；4 个 `wrapperCustomStyle` selector `letter-spacing` 精确 `2/3/4/5px`（确认 `formatCustomStyle` 子属性须 kebab-case CSS 名）；嵌套 `panelControlClassName-tab-item-a` 同时挂链接 div 与 pane div 且计算字号均 `23px`、不挂根，卸载后 3 份 `<style>` 全部移除。`tabs` 外观真实 `ThemeFontControl` 选 `26px` 写回后激活按钮计算字号 `26px`、undo 离开 26px、redo 回 `26px`；5 个 `styles:[]` 组件在预置 `themeCss`/`wrapperCustomStyle` 下实测 0 伪类、0 `<style>` 注入（`/tmp/vamis-bl02-verify/report.json`）。
- [x] `B-L02:i18n` **zh-CN / en-US 与宿主覆盖（已验证，勾选）**：6 份同置 `*.locale.ts` 原始词包 zh/en 键集合及顺序一致、非空、插值参数一致并全过 `validateComponentContractLocales`：每语言键数 `PaginationWrapper` 26、`Pagination` 42、`Collapse` 38、`CollapseGroup` 25、`Portlet` 37、`Tabs` 62（合计 230 键/语言，前缀互不冲突）。纯 `@maxid-open/vamis/contracts` 导入零注册副作用（`b-l02-pure-locales.test.ts` 不引 editor 独立文件断言样本元数据与运行时键未注册且 core 键可用，`contracts-pure-entry.test.ts` 亦过）。运行时文案逐核：① `Collapse.vue` 无标题回退 `折叠` 复用 core 公共键 `Panel.collapse`（zh `折叠`/en `Collapse`）经 `translateComponentRuntime`，词包不重复打包、SFC 不加词包注册；② `PaginationWrapper.vue` 空态 `请配置内容` 接 `PAGINATION_WRAPPER_RUNTIME_LOCALES['PaginationWrapper.placeholder']`（zh `请配置内容`/en `Please configure content`）并在 SFC setup 仅注册运行时包，`VamisRoot` 切 locale 响应式更新；③ `Tabs` 默认 `Tab N` 接 `TABS_RUNTIME_LOCALES['Tabs.defaultTabTitle']`（`Tab {{index}}`），默认溢出 `collapseBtnLabel` 在 core `tabsCollapseBtnLabel` 新增可选 `translate` 后由 `Tabs.vue` 传 `env.translate` 走已有 core `more` 键（zh `更多`/en `More`，自定义业务文案保持原文，纯调用缺省中文不变），关闭钮继续用 core `Tabs.close` 不重复打包；`addBtnText` 默认 `新增` 对齐 Amis `defaultProps` 显式不翻译注释保留并记录；④ `Portlet` 无标题回退接 `PORTLET_RUNTIME_LOCALES['Portlet.defaultTabTitle']`（SFC setup 仅注册运行时包）；⑤ `Pagination` core `Pagination.prev/next/goto/go/select/totalCount/totalPage` 保持 core 单一真源（`PAGINATION_LOCALES` 不含这些键），aria/totalText 双语实测；⑥ `CollapseGroup.vue` 自身无内置固定文案（词包无 `.runtime.` 键）。全部经 SDK `embed updateProps` / `VamisRoot` 同实例、双实例、`registerLocale` 预置不被覆盖、`extendLocale` 后改与 `VamisRoot` `props.translate`/`vamisEnv.translate` 宿主覆盖实测，业务 `title`/`body`/选项 `value`/`eventName`/`onEvent` 键不翻译且 Schema/undo 栈不变。真实 `VamisEditor` zh→en→zh 字段/选项/契约组 `__editorTitleKey`/事件菜单/`dataSchema` 标题/只读卡提示与按钮/`CSS 类名` 组标题同步切换。editor i18n 守卫 `panel-metadata.ts` 中文上限 **789→754**（总 **2160→2125**，只降不升，0 新增/超基线文件，守卫测试通过）。
- [x] `B-L02:upgrade` **A/B 与 B→A→B 保真（已验证，勾选）**：5 个单元各跑自包含三代真实 `VamisEditor`（`vi.resetModules` + `vi.doMock('@maxid-open/vamis/contracts')` 只换契约/词包查询，同一 editor 生产代码与布局，不向宿主插件塞清单），全部 5 单元均跑完整真实 `VamisEditor` 三代挂载实例（满足至少一个额外完整编辑器路径且超出要求）。差量：① `pagination-wrapper` B 多自动收集 `ellipsisPageGap` 属性与 `mouseenter` 事件（B 9P/3E，A 8P/2E），A 只改 `position`；② `pagination` B 多 `buttonType` 自动收集 select（B 19P，A 18P）与 `mouseenter`（B 4E/A 3E），B1 `buttonType` 写 `text` 改变画布 `data-button-type` 与文字翻页，A 只改 `mode`，B 仅改 meta/locale 不加面板 ref 证明 editor 零源码改动升级；③ `collapse` B 多自动收集 `unmountOnExit` 开关（B 16P/A 15P）与 `mouseenter`（B 6E/A 5E），B1 驱动真实折叠卸载 DOM，A 只改 `title` 保留 `key:0` 数字类型与 `expandIconPosition:'right'`；④ `collapse-group` B 多 `mouseenter` 事件（B 4E/A 3E）而 A 另过滤 `enableFieldSetStyle` 属性与 `expandIconPosition` 的 `right` 枚举（B 4E/7P/2 选项，A 3E/6P/1 选项），A 只改 `accordion`；⑤ `portlet` B 多自动收集 `unmountOnExit`（B 12P/A 11P）与 `mouseenter`（B 4E/A 3E），B1 切栏真实卸载 pane，A 只改 `description`；⑥ `tabs` B 多 `name` 自动收集属性（B 24P/A 23P）、`mouseenter`（B 5E/A 4E）与 `titleControlClassName` 的 `.vamis-tabs__text` selector CSS 字段（A 仍保留 `wrapperCustomStyle[root]` 与 3 个 `theme-base-fields`），B1 真实 CSS fallback 写 `letter-spacing: 6px` 并注入 `<style>`，A 只改 `tabsMode` 为 `card`。全部 A 组 0 属性/样式/事件契约诊断，B-only 项在 A 菜单与面板（含只读卡）不出现，但 A Schema 中原 B 值与复杂子 Schema、未知 `themeCss`/`wrapperCustomStyle`（含 B 写入的选择器块）、未知字段与未知 `onEvent` 键全深等保真，A undo/redo 精确往返，重开 B2 控件/选择器/事件菜单恢复并真实触发 `mouseenter` 一次且不改 Schema（各 `*-roundtrip.test.ts`）。
- [x] `B-L02:cleanup` **旧清单删除（已核对，勾选）**：`panel-metadata.ts` 删除 `buildCollapseGroupPanel` 手写 `sw('accordion')`、`text('activeKey')`、`sw('enableFieldSetStyle')` 与 `sel('expandIconPosition')` 及其 options；删除 `buildCollapsePanel` 手写 `text('title'/'header')`（旧会把对象标题字符串化）、`sw('collapsed')`、`swDefaultOn`、手写 `sel('expandIconPosition')` 及外观 `headingClassName/bodyClassName` 两个手写文本组，改 `contractPropRef` + 契约样式外观组；删除 `buildTabsPanel` 手写 6 项残缺 `tabsMode` options、`defaultKey`/`activeKey` 文本控件、`source` 文本、`closable/addable/editable/draggable/swipeable` 手写 `sw` 及外观 3 个手写 `*ClassName` 文本与 3 个无状态 `themeColorField('themeCss.*.background')`，改 `contract-property`/`contract-style` 引用、自动收集并保留单个 `list-items-editor` 专用 `tabs` 编辑器与通用 `className/style.*` 外观槽位、公共 `状态` 组。`PANEL_BUILDERS` 新增静态字面量键 `pagination`、`pagination-wrapper`、`portlet`（`dedicatedPanelTypes`/`typeProps` 同步，未加 `PANEL_ALIASES`，`pager` 不加面板别名避免污染场景）；`collapse`/`collapse-group`/`tabs` 原 builder 替换为契约引用布局。`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS`/`builtins.ts` 原本就没有这 6 个 type 的手写事件清单，无需删除键；迁入后 canonical `resolveEditorEvents` 不再落 `generic` 而 `pager` 按计划保持原 `generic`/`none` 回退，`submit`/`reset` 回退不动。`buildPanelBody` 与真实 `EditorManager` 双路径诊断全 `[]`，`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键无重复，漂移守卫 `pnpm contract:plan` + `contract:plan:check` 通过（found canonical 20、运行时挂载待核 0、0 错误）。既有基线测试仅 `theme-and-order.test.ts` 的 Tabs 外观 1 处旧断言按需求变化更新（旧断言找无状态 `themeColorField` 节点名 `themeCss.*.background`，迁移后为真实 `contract-style` `theme-base-fields`，已改为与同文件 Panel 一致的 `themeBaseFieldBaseNames` 断言 3 组 3 背景键，原失败日志存 `/tmp/vamis-bl02-verify/theme-and-order-old-assertion-red.log`）；`core/tabs.test.ts` 新增 1 个 `it`（原有用例全保留）；`crud-appearance`/`panels`/`panel-coverage`/`theme-base-builder`/`editor-i18n-guard` 等既有守卫零改动全过（editor 无排除全量 202 文件/729 测全过）。
- [x] `B-L02:gates` **根 test / typecheck / 计划校验（已验收）**：标准根 `pnpm test` **3552/3552** 通过（formula 185、core 1485、pro 26、editor 729、SDK 1127），`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）、i18n guard、`git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。真实 Chromium **42/42**、0 pageerror，18 张编辑器与双站截图已逐张核对；PaginationWrapper 两轮反向变异 RED/GREEN 补验已如实记录。
- [x] `B-L02:writeback` **状态与证据回写（已验收）**：5 个实施单元/6 个 canonical 的 87 属性、26 事件、Tabs 3 顶层样式区域与运行时 i18n、A/B 证据已回写主规格、计划与 CONTEXT；§7.3 已记录实际 AI 分钟与 `/tmp/vamis-bl02-verify/`。B-L02 八项 Checklist、CCP-003/009/010/012/014 与五个最终单元全部完成，下一阶段为 B-F01。
<!-- batch-checklist:B-L02:end -->

<!-- batch-checklist:B-F01:start -->
**批次 `B-F01`**｜功能：按钮组/工具栏/面包屑/自定义/下拉/导航/浮层提示（normal，9 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-F01:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-F01:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-F01:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-F01:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-F01:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-F01:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-F01:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-F01:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-F01:end -->

<!-- batch-checklist:B-FormCore:start -->
**批次 `B-FormCore`**｜基础表单枢纽：Form / FieldSet / Group（CC-06 第 2 步）（heavy，3 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-FormCore:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-FormCore:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-FormCore:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-FormCore:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-FormCore:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-FormCore:cleanup` **旧清单删除（含 CC-06 第 2 步）**：`form` 11 个 legacy 事件逐一核真实派发与 payload 后删除 `TYPE_EVENTS.form` 与 `BUILTIN_PLUGIN_EVENTS.form`；fieldset/group 及 form 手写属性面板重复字段清理为契约引用，不误删宿主显式覆盖。
- [ ] `B-FormCore:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-FormCore:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-FormCore:end -->

<!-- batch-checklist:B-FormB1:start -->
**批次 `B-FormB1`**｜基础表单：隐藏/UUID/多行/数字/开关/勾选/单选/静态/颜色（normal，9 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-FormB1:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-FormB1:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-FormB1:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-FormB1:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-FormB1:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-FormB1:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-FormB1:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-FormB1:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-FormB1:end -->

<!-- batch-checklist:B-FormB2:start -->
**批次 `B-FormB2`**｜基础表单：数组/公式/评分/滑块/频率/签名/验证码/子表单/输入组合（normal，10 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-FormB2:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-FormB2:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-FormB2:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-FormB2:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-FormB2:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-FormB2:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-FormB2:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-FormB2:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-FormB2:end -->

<!-- batch-checklist:B-Opt1:start -->
**批次 `B-Opt1`**｜Options：Select/复选/单选/按钮点选/列表/图表单选/标签/矩阵勾选（normal，8 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Opt1:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Opt1:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Opt1:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Opt1:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Opt1:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Opt1:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Opt1:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Opt1:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Opt1:end -->

<!-- batch-checklist:B-Opt2:start -->
**批次 `B-Opt2`**｜Options 延伸：Picker/城市/树选择/级联/嵌套选择/地理位置（normal，7 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Opt2:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Opt2:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Opt2:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Opt2:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Opt2:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Opt2:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Opt2:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Opt2:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Opt2:end -->

<!-- batch-checklist:B-Opt3:start -->
**批次 `B-Opt3`**｜Options：穿梭器家族（Transfer / Picker / TabsTransfer）（normal，4 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Opt3:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Opt3:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Opt3:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Opt3:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Opt3:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Opt3:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Opt3:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Opt3:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Opt3:end -->

<!-- batch-checklist:B-Date1:start -->
**批次 `B-Date1`**｜日期：单日期核心（含 datetime/time alias）与月/季/年（normal，6 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Date1:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Date1:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Date1:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Date1:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Date1:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Date1:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Date1:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Date1:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Date1:end -->

<!-- batch-checklist:B-Date2:start -->
**批次 `B-Date2`**｜日期：范围核心（含 datetime-range alias）与月/季/年/时间范围（normal，6 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Date2:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Date2:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Date2:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Date2:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Date2:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Date2:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Date2:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Date2:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Date2:end -->

<!-- batch-checklist:B-DispText:start -->
**批次 `B-DispText`**｜展示：模板(含 html alias)/代码/JSON/Markdown/日期展示/链接/映射/标记/搜索框（normal，10 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-DispText:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-DispText:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-DispText:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-DispText:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-DispText:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-DispText:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-DispText:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-DispText:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-DispText:end -->

<!-- batch-checklist:B-DispBadge:start -->
**批次 `B-DispBadge`**｜展示：颜色/数字/图标/二维码/条码/标签/状态/进度（normal，8 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-DispBadge:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-DispBadge:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-DispBadge:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-DispBadge:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-DispBadge:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-DispBadge:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-DispBadge:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-DispBadge:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-DispBadge:end -->

<!-- batch-checklist:B-DispChart:start -->
**批次 `B-DispChart`**｜展示：图表/迷你图/步骤/属性表/时间线/形状/滑动展示/日历（normal，8 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-DispChart:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-DispChart:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-DispChart:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-DispChart:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-DispChart:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-DispChart:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-DispChart:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-DispChart:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-DispChart:end -->

<!-- batch-checklist:B-DispCard:start -->
**批次 `B-DispCard`**｜展示：卡片/卡片组/列表/轮播/循环/宫格导航（normal，6 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-DispCard:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-DispCard:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-DispCard:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-DispCard:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-DispCard:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-DispCard:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-DispCard:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-DispCard:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-DispCard:end -->

<!-- batch-checklist:B-DispMedia:start -->
**批次 `B-DispMedia`**｜展示：图片/图片集/视频/iframe/实时日志/Office(双行)/PDF 预览（normal，8 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-DispMedia:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-DispMedia:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-DispMedia:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-DispMedia:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-DispMedia:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-DispMedia:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-DispMedia:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-DispMedia:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-DispMedia:end -->

<!-- batch-checklist:B-Feed1:start -->
**批次 `B-Feed1`**｜反馈与其他：Alert/Spinner/Toast/角标/头像（normal，5 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Feed1:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Feed1:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Feed1:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Feed1:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Feed1:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Feed1:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Feed1:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Feed1:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Feed1:end -->

<!-- batch-checklist:B-Feed2:start -->
**批次 `B-Feed2`**｜其他：音频/任务操作/自定义元素/Schema 内嵌(amis)（normal，4 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Feed2:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Feed2:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Feed2:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Feed2:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Feed2:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Feed2:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Feed2:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Feed2:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Feed2:end -->

<!-- batch-checklist:B-Overlay:start -->
**批次 `B-Overlay`**｜重型弹层容器：Dialog / Drawer（heavy，2 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Overlay:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Overlay:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Overlay:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Overlay:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Overlay:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Overlay:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Overlay:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Overlay:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Overlay:end -->

<!-- batch-checklist:B-PageSvc:start -->
**批次 `B-PageSvc`**｜页面/服务/应用枢纽：Page / Service / App（CC-06 第 3 步）（heavy，3 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-PageSvc:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-PageSvc:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-PageSvc:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-PageSvc:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-PageSvc:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-PageSvc:cleanup` **旧清单删除（含 CC-06 第 3 步）**：完成 `page` 事件契约（init/inited/pullRefresh 对齐）后删除 `TYPE_EVENTS.page` 与 `BUILTIN_PLUGIN_EVENTS.page`；PagePlugin `pagePanel` 与契约引用合并不重复。
- [ ] `B-PageSvc:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-PageSvc:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-PageSvc:end -->

<!-- batch-checklist:B-TABLE:start -->
**批次 `B-TABLE`**｜表格族：Table / Table2 / TableView（heavy，3 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-TABLE:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-TABLE:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-TABLE:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-TABLE:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-TABLE:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-TABLE:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-TABLE:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-TABLE:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-TABLE:end -->

<!-- batch-checklist:B-CRUD:start -->
**批次 `B-CRUD`**｜CRUD 枢纽（CC-06 第 4 步收口）（heavy，1 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-CRUD:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-CRUD:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-CRUD:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-CRUD:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-CRUD:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-CRUD:cleanup` **旧清单删除（含 CC-06 第 4 步）**：CRUD_EVENTS 与动作面板核对后删除 `TYPE_EVENTS.crud`、别名键 `TYPE_EVENTS.crud2` 与 `BUILTIN_PLUGIN_EVENTS.crud`，收敛手写常规/接口/外观/事件/其他五页签重复清单，回归 `crud2` 渲染与编辑器面板。
- [ ] `B-CRUD:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-CRUD:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-CRUD:end -->

<!-- batch-checklist:B-Editor:start -->
**批次 `B-Editor`**｜重型编辑器：代码编辑器 / Diff 编辑器 / 富文本（heavy，3 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Editor:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Editor:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Editor:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Editor:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Editor:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Editor:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Editor:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Editor:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Editor:end -->

<!-- batch-checklist:B-Upload:start -->
**批次 `B-Upload`**｜重型上传：文件 / 图片 / Excel 解析（heavy，3 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Upload:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Upload:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Upload:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Upload:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Upload:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Upload:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Upload:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Upload:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Upload:end -->

<!-- batch-checklist:B-Combo:start -->
**批次 `B-Combo`**｜重型组合与向导：Combo / InputTable / Wizard（heavy，3 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Combo:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Combo:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Combo:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Combo:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Combo:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Combo:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Combo:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Combo:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Combo:end -->

<!-- batch-checklist:B-KV:start -->
**批次 `B-KV`**｜重型键值：InputKV / InputKVS（heavy，2 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-KV:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-KV:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-KV:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-KV:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-KV:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-KV:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-KV:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-KV:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-KV:end -->

<!-- batch-checklist:B-Builder:start -->
**批次 `B-Builder`**｜条件与 JSON Schema 构建器：ConditionBuilder / JsonSchema / JsonSchemaEditor（heavy，3 组件行；人工证据与 AI 分钟填 §7.3 对应行）

- [ ] `B-Builder:props` **属性真实写回 / undo**：本批所有实施单元在真实 `VamisEditor`/`Manager` 面板经真实控件改值，业务 Schema 仅目标路径变化、`pipeIn`/`pipeOut` 各一次、`undo`/`redo` 精确恢复；`defaultValue` 不误写、动态回退不写死、显式 `false`/`0`/`""`/`null` 与未知旧枚举不被覆盖、`custom`/`readonly` 不字符串化（§5.1 第 1 项）。
- [ ] `B-Builder:events` **事件真实 payload**：契约事件在编辑器下拉与 Manager/无 Manager 路径均只出现一次；真实用户操作触发一次且仅一次 `onEvent`，payload 字段/类型与契约 `dataSchema` 一致；切语言后 `eventName` 不变；宿主显式 `events`/`pluginEvents`（含 `[]`）覆盖优先。确无组件事件的行须源码核实并在任务单注明「运行时无专有事件」。
- [ ] `B-Builder:styles` **样式真实计算值**：契约 `styles` 与运行时 `useCustomStyle` 挂载一致；真实浏览器 `getComputedStyle`（或 Playwright）验证目标 DOM 在 `default`/`hover`/`active`/`focused`/`disabled` 适用状态及 `selectors`（含 `wrapperCustomStyle`）生效，重置/卸载清理正确；共享壳/Host 间接消费须给出真实 DOM 证据，只断言 JSON 键或 `<style>` 存在不算过。
- [ ] `B-Builder:i18n` **zh-CN / en-US 与宿主覆盖**：原始词包两语言键齐全非空、键集合与插值参数一致并过 `validateComponentContractLocales`；同一已挂载实例切语言后字段/选项/事件/样式标签同步变化而 Schema/事件名/选择器/撤销栈/未提交输入不变；宿主 `translate`、预置与后续 `registerLocale`/`extendLocale` 覆盖优先、缺键回退正常。无内置运行时文案须源码核实后注明。
- [ ] `B-Builder:upgrade` **A/B 或等效升级 + B→A→B 保真**：同一 editor 生产代码/布局/宿主配置下，B 仅改契约与词包即出现新增真实属性/枚举/事件/样式并生效、A 不出现；覆盖未知字段/未知枚举/未知 `themeCss`/未知 `onEvent` 的 B→A→B 往返保真；用等效证明时须在任务单写明理由并覆盖「editor 零源码改动升级」判据。
- [ ] `B-Builder:cleanup` **旧清单删除**：迁入契约的属性/options/defaultValue 与事件清单从 `panel-metadata.ts`/`panels.ts`/`builtins.ts` 手写项及 `TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 删除，保留槽位用 `contract-property` 引用；alias 继承与 `submit`/`reset`/`multi-select` 等应保留回退逐项回归不误删。
- [ ] `B-Builder:gates` **根 test / typecheck / 计划校验**：切片遵循 RED→GREEN；批次收口根 `pnpm test` 全绿（含 `version:check`/`registry:check`）、`pnpm typecheck` **0**、`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；改 exports/入口/lazy 加跑 `pnpm build` 与 `preview:size`；可见面板/样式变化按规则补 Amis+Vamis 双站截图验证。
- [ ] `B-Builder:writeback` **状态与 AI 分钟 / 证据回写**：§6 执行表同单元所有行状态统一推进（八项全过才一起改 `已完成` 并勾 §7.4.2 对应单元最终验收，两者同一笔编辑完成）；§7.3 填实际 AI 分钟与证据链接；依次跑 `pnpm contract:plan` 与 `pnpm contract:plan:check` 通过，收口人回写 `CONTEXT.md`（TODO 百分比不动）。
<!-- batch-checklist:B-Builder:end -->

<!-- batch-checklists:end -->

#### 7.4.2 最终单元验收 Checklist（canonical 实施单元，覆盖全部 155 CCP ID）

<!-- unit-checklists:start -->
- [x] `unit:action` **最终单元验收**｜批次 `P-ACT`，canonical 单元 `action`：CCP-016（`action`） + CCP-018（`button`）——本单元 2 行（含 alias/场景行）共享同一实施单元，不可拆开单独宣称完成，八项 DoD 全过且 §6 状态同改 `已完成` 后才勾。
- [x] `unit:divider` **最终单元验收**｜批次 `P-DIV`，canonical 单元 `divider`：CCP-004（`divider`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:input-text` **最终单元验收**｜批次 `P-IT`，canonical 单元 `input-text`：CCP-067（`input-password`） + CCP-084（`input-text`）——本单元 2 行（含 alias/场景行）共享同一实施单元，不可拆开单独宣称完成，八项 DoD 全过且 §6 状态同改 `已完成` 后才勾。
- [x] `unit:contract:formitem` **最终单元验收**｜批次 `G4`，canonical 单元 `contract:formitem`：CCP-029（`formitem`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:control` **最终单元验收**｜批次 `G4`，canonical 单元 `control`：CCP-030（`control`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:contract:options` **最终单元验收**｜批次 `G4`，canonical 单元 `contract:options`：CCP-031（`options`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:container` **最终单元验收**｜批次 `B-L01`，canonical 单元 `container`：CCP-002（`container`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:flex` **最终单元验收**｜批次 `B-L01`，canonical 单元 `flex`：CCP-005（`flex`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:grid` **最终单元验收**｜批次 `B-L01`，canonical 单元 `grid`：CCP-006（`grid`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:grid-2d` **最终单元验收**｜批次 `B-L01`，canonical 单元 `grid-2d`：CCP-007（`grid-2d`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:hbox` **最终单元验收**｜批次 `B-L01`，canonical 单元 `hbox`：CCP-008（`hbox`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:panel` **最终单元验收**｜批次 `B-L01`，canonical 单元 `panel`：CCP-011（`panel`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:wrapper` **最终单元验收**｜批次 `B-L01`，canonical 单元 `wrapper`：CCP-013（`wrapper`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:switch-container` **最终单元验收**｜批次 `B-L01`，canonical 单元 `switch-container`：CCP-015（`switch-container`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:collapse+collapse-group` **最终单元验收**｜批次 `B-L02`，canonical 单元 `collapse` / `collapse-group`：CCP-003（`collapse/collapse-group`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:pagination` **最终单元验收**｜批次 `B-L02`，canonical 单元 `pagination`：CCP-009（`pagination`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:pagination-wrapper` **最终单元验收**｜批次 `B-L02`，canonical 单元 `pagination-wrapper`：CCP-010（`pagination-wrapper`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:tabs` **最终单元验收**｜批次 `B-L02`，canonical 单元 `tabs`：CCP-012（`tabs`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [x] `unit:portlet` **最终单元验收**｜批次 `B-L02`，canonical 单元 `portlet`：CCP-014（`portlet`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:button-group` **最终单元验收**｜批次 `B-F01`，canonical 单元 `button-group`：CCP-019（`button-group`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:breadcrumb` **最终单元验收**｜批次 `B-F01`，canonical 单元 `breadcrumb`：CCP-020（`breadcrumb`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:custom` **最终单元验收**｜批次 `B-F01`，canonical 单元 `custom`：CCP-021（`custom`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:dropdown-button` **最终单元验收**｜批次 `B-F01`，canonical 单元 `dropdown-button`：CCP-022（`dropdown-button`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:nav` **最终单元验收**｜批次 `B-F01`，canonical 单元 `nav`：CCP-024（`nav`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:anchor-nav` **最终单元验收**｜批次 `B-F01`，canonical 单元 `anchor-nav`：CCP-025（`anchor-nav`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:tooltip-wrapper` **最终单元验收**｜批次 `B-F01`，canonical 单元 `tooltip-wrapper`：CCP-026（`tooltip-wrapper`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:contract:popover` **最终单元验收**｜批次 `B-F01`，canonical 单元 `contract:popover`：CCP-027（`popOver`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:button-toolbar` **最终单元验收**｜批次 `B-F01`，canonical 单元 `button-toolbar`：CCP-033（`button-toolbar`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:form` **最终单元验收**｜批次 `B-FormCore`，canonical 单元 `form`：CCP-028（`form`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:fieldset` **最终单元验收**｜批次 `B-FormCore`，canonical 单元 `fieldset`：CCP-053（`fieldset`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:group` **最终单元验收**｜批次 `B-FormCore`，canonical 单元 `group`：CCP-057（`group`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:checkbox` **最终单元验收**｜批次 `B-FormB1`，canonical 单元 `checkbox`：CCP-036（`checkbox`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-color` **最终单元验收**｜批次 `B-FormB1`，canonical 单元 `input-color`：CCP-039（`input-color`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:hidden` **最终单元验收**｜批次 `B-FormB1`，canonical 单元 `hidden`：CCP-058（`hidden`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:uuid` **最终单元验收**｜批次 `B-FormB1`，canonical 单元 `uuid`：CCP-063（`uuid`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-number` **最终单元验收**｜批次 `B-FormB1`，canonical 单元 `input-number`：CCP-066（`input-number`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:radio` **最终单元验收**｜批次 `B-FormB1`，canonical 单元 `radio`：CCP-071（`radio`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:switch` **最终单元验收**｜批次 `B-FormB1`，canonical 单元 `switch`：CCP-080（`switch`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:static` **最终单元验收**｜批次 `B-FormB1`，canonical 单元 `static`：CCP-081（`static`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:textarea` **最终单元验收**｜批次 `B-FormB1`，canonical 单元 `textarea`：CCP-085（`textarea`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-array` **最终单元验收**｜批次 `B-FormB2`，canonical 单元 `input-array`：CCP-032（`input-array`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-formula` **最终单元验收**｜批次 `B-FormB2`，canonical 单元 `input-formula`：CCP-050（`input-formula`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:formula` **最终单元验收**｜批次 `B-FormB2`，canonical 单元 `formula`：CCP-056（`formula`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-group` **最终单元验收**｜批次 `B-FormB2`，canonical 单元 `input-group`：CCP-060（`input-group`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-rating` **最终单元验收**｜批次 `B-FormB2`，canonical 单元 `input-rating`：CCP-074（`input-rating`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-range` **最终单元验收**｜批次 `B-FormB2`，canonical 单元 `input-range`：CCP-075（`input-range`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-repeat` **最终单元验收**｜批次 `B-FormB2`，canonical 单元 `input-repeat`：CCP-076（`input-repeat`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-sub-form` **最终单元验收**｜批次 `B-FormB2`，canonical 单元 `input-sub-form`：CCP-079（`input-sub-form`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-signature` **最终单元验收**｜批次 `B-FormB2`，canonical 单元 `input-signature`：CCP-098（`input-signature`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-verification-code` **最终单元验收**｜批次 `B-FormB2`，canonical 单元 `input-verification-code`：CCP-099（`input-verification-code`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:button-group-select` **最终单元验收**｜批次 `B-Opt1`，canonical 单元 `button-group-select`：CCP-034（`button-group-select`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:checkboxes` **最终单元验收**｜批次 `B-Opt1`，canonical 单元 `checkboxes`：CCP-037（`checkboxes`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:list-select` **最终单元验收**｜批次 `B-Opt1`，canonical 单元 `list-select`：CCP-061（`list-select`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:matrix-checkboxes` **最终单元验收**｜批次 `B-Opt1`，canonical 单元 `matrix-checkboxes`：CCP-064（`matrix-checkboxes`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:radios` **最终单元验收**｜批次 `B-Opt1`，canonical 单元 `radios`：CCP-072（`radios`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:chart-radios` **最终单元验收**｜批次 `B-Opt1`，canonical 单元 `chart-radios`：CCP-073（`chart-radios`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:select` **最终单元验收**｜批次 `B-Opt1`，canonical 单元 `select`：CCP-078（`select`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-tag` **最终单元验收**｜批次 `B-Opt1`，canonical 单元 `input-tag`：CCP-083（`input-tag`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:chained-select` **最终单元验收**｜批次 `B-Opt2`，canonical 单元 `chained-select`：CCP-035（`chained-select`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-city` **最终单元验收**｜批次 `B-Opt2`，canonical 单元 `input-city`：CCP-038（`input-city`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:location-picker` **最终单元验收**｜批次 `B-Opt2`，canonical 单元 `location-picker`：CCP-062（`location-picker`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:nested-select` **最终单元验收**｜批次 `B-Opt2`，canonical 单元 `nested-select`：CCP-065（`nested-select`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:picker` **最终单元验收**｜批次 `B-Opt2`，canonical 单元 `picker`：CCP-068（`picker`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-tree` **最终单元验收**｜批次 `B-Opt2`，canonical 单元 `input-tree`：CCP-092（`input-tree`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:tree-select` **最终单元验收**｜批次 `B-Opt2`，canonical 单元 `tree-select`：CCP-093（`tree-select`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:transfer` **最终单元验收**｜批次 `B-Opt3`，canonical 单元 `transfer`：CCP-088（`transfer`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:transfer-picker` **最终单元验收**｜批次 `B-Opt3`，canonical 单元 `transfer-picker`：CCP-089（`transfer-picker`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:tabs-transfer` **最终单元验收**｜批次 `B-Opt3`，canonical 单元 `tabs-transfer`：CCP-090（`tabs-transfer`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:tabs-transfer-picker` **最终单元验收**｜批次 `B-Opt3`，canonical 单元 `tabs-transfer-picker`：CCP-091（`tabs-transfer-picker`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-date` **最终单元验收**｜批次 `B-Date1`，canonical 单元 `input-date`：CCP-042（`input-date`） + CCP-043（`input-datetime`） + CCP-086（`input-time`）——本单元 3 行（含 alias/场景行）共享同一实施单元，不可拆开单独宣称完成，八项 DoD 全过且 §6 状态同改 `已完成` 后才勾。
- [ ] `unit:input-month` **最终单元验收**｜批次 `B-Date1`，canonical 单元 `input-month`：CCP-044（`input-month`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-quarter` **最终单元验收**｜批次 `B-Date1`，canonical 单元 `input-quarter`：CCP-069（`input-quarter`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-year` **最终单元验收**｜批次 `B-Date1`，canonical 单元 `input-year`：CCP-094（`input-year`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-date-range` **最终单元验收**｜批次 `B-Date2`，canonical 单元 `input-date-range`：CCP-045（`input-date-range`） + CCP-046（`input-datetime-range`）——本单元 2 行（含 alias/场景行）共享同一实施单元，不可拆开单独宣称完成，八项 DoD 全过且 §6 状态同改 `已完成` 后才勾。
- [ ] `unit:input-month-range` **最终单元验收**｜批次 `B-Date2`，canonical 单元 `input-month-range`：CCP-047（`input-month-range`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-quarter-range` **最终单元验收**｜批次 `B-Date2`，canonical 单元 `input-quarter-range`：CCP-070（`input-quarter-range`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-time-range` **最终单元验收**｜批次 `B-Date2`，canonical 单元 `input-time-range`：CCP-087（`input-time-range`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-year-range` **最终单元验收**｜批次 `B-Date2`，canonical 单元 `input-year-range`：CCP-095（`input-year-range`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:code` **最终单元验收**｜批次 `B-DispText`，canonical 单元 `code`：CCP-109（`code`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:date+datetime+month+time` **最终单元验收**｜批次 `B-DispText`，canonical 单元 `date` / `datetime` / `time` / `month`：CCP-111（`date/datetime/time/month`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:tpl` **最终单元验收**｜批次 `B-DispText`，canonical 单元 `tpl`：CCP-113（`html`） + CCP-138（`tpl`）——本单元 2 行（含 alias/场景行）共享同一实施单元，不可拆开单独宣称完成，八项 DoD 全过且 §6 状态同改 `已完成` 后才勾。
- [ ] `unit:json` **最终单元验收**｜批次 `B-DispText`，canonical 单元 `json`：CCP-119（`json`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:link` **最终单元验收**｜批次 `B-DispText`，canonical 单元 `link`：CCP-120（`link`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:mapping` **最终单元验收**｜批次 `B-DispText`，canonical 单元 `mapping`：CCP-123（`mapping`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:markdown` **最终单元验收**｜批次 `B-DispText`，canonical 单元 `markdown`：CCP-125（`markdown`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:remark` **最终单元验收**｜批次 `B-DispText`，canonical 单元 `remark`：CCP-134（`remark`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:search-box` **最终单元验收**｜批次 `B-DispText`，canonical 单元 `search-box`：CCP-135（`search-box`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:color` **最终单元验收**｜批次 `B-DispBadge`，canonical 单元 `color`：CCP-110（`color`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:icon` **最终单元验收**｜批次 `B-DispBadge`，canonical 单元 `icon`：CCP-114（`icon`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:number` **最终单元验收**｜批次 `B-DispBadge`，canonical 单元 `number`：CCP-124（`number`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:progress` **最终单元验收**｜批次 `B-DispBadge`，canonical 单元 `progress`：CCP-129（`progress`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:qrcode` **最终单元验收**｜批次 `B-DispBadge`，canonical 单元 `qrcode`：CCP-132（`qrcode`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:barcode` **最终单元验收**｜批次 `B-DispBadge`，canonical 单元 `barcode`：CCP-133（`barcode`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:status` **最终单元验收**｜批次 `B-DispBadge`，canonical 单元 `status`：CCP-137（`status`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:tag` **最终单元验收**｜批次 `B-DispBadge`，canonical 单元 `tag`：CCP-139（`tag`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:calendar` **最终单元验收**｜批次 `B-DispChart`，canonical 单元 `calendar`：CCP-104（`calendar`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:chart` **最终单元验收**｜批次 `B-DispChart`，canonical 单元 `chart`：CCP-108（`chart`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:steps` **最终单元验收**｜批次 `B-DispChart`，canonical 单元 `steps`：CCP-130（`steps`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:property` **最终单元验收**｜批次 `B-DispChart`，canonical 单元 `property`：CCP-131（`property`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:sparkline` **最终单元验收**｜批次 `B-DispChart`，canonical 单元 `sparkline`：CCP-136（`sparkline`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:timeline` **最终单元验收**｜批次 `B-DispChart`，canonical 单元 `timeline`：CCP-141（`timeline`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:shape` **最终单元验收**｜批次 `B-DispChart`，canonical 单元 `shape`：CCP-142（`shape`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:slider` **最终单元验收**｜批次 `B-DispChart`，canonical 单元 `slider`：CCP-143（`slider`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:card` **最终单元验收**｜批次 `B-DispCard`，canonical 单元 `card`：CCP-105（`card`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:cards` **最终单元验收**｜批次 `B-DispCard`，canonical 单元 `cards`：CCP-106（`cards`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:carousel` **最终单元验收**｜批次 `B-DispCard`，canonical 单元 `carousel`：CCP-107（`carousel`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:each` **最终单元验收**｜批次 `B-DispCard`，canonical 单元 `each`：CCP-112（`each`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:grid-nav` **最终单元验收**｜批次 `B-DispCard`，canonical 单元 `grid-nav`：CCP-118（`grid-nav`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:list` **最终单元验收**｜批次 `B-DispCard`，canonical 单元 `list`：CCP-121（`list`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:iframe` **最终单元验收**｜批次 `B-DispMedia`，canonical 单元 `iframe`：CCP-115（`iframe`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:image` **最终单元验收**｜批次 `B-DispMedia`，canonical 单元 `image`：CCP-116（`image`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:images` **最终单元验收**｜批次 `B-DispMedia`，canonical 单元 `images`：CCP-117（`images`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:log` **最终单元验收**｜批次 `B-DispMedia`，canonical 单元 `log`：CCP-122（`log`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:office-viewer` **最终单元验收**｜批次 `B-DispMedia`，canonical 单元 `office-viewer`：CCP-126（`office-viewer`） + CCP-127（`office-viewer`）——本单元 2 行（含 alias/场景行）共享同一实施单元，不可拆开单独宣称完成，八项 DoD 全过且 §6 状态同改 `已完成` 后才勾。
- [ ] `unit:pdf-viewer` **最终单元验收**｜批次 `B-DispMedia`，canonical 单元 `pdf-viewer`：CCP-128（`pdf-viewer`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:video` **最终单元验收**｜批次 `B-DispMedia`，canonical 单元 `video`：CCP-140（`video`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:alert` **最终单元验收**｜批次 `B-Feed1`，canonical 单元 `alert`：CCP-144（`alert`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:spinner` **最终单元验收**｜批次 `B-Feed1`，canonical 单元 `spinner`：CCP-147（`spinner`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:contract:toast` **最终单元验收**｜批次 `B-Feed1`，canonical 单元 `contract:toast`：CCP-148（`toast`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:avatar` **最终单元验收**｜批次 `B-Feed1`，canonical 单元 `avatar`：CCP-149（`avatar`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:contract:badge` **最终单元验收**｜批次 `B-Feed1`，canonical 单元 `contract:badge`：CCP-152（`badge`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:audio` **最终单元验收**｜批次 `B-Feed2`，canonical 单元 `audio`：CCP-150（`audio`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:tasks` **最终单元验收**｜批次 `B-Feed2`，canonical 单元 `tasks`：CCP-151（`tasks`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:web-component` **最终单元验收**｜批次 `B-Feed2`，canonical 单元 `web-component`：CCP-154（`web-component`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:vamis` **最终单元验收**｜批次 `B-Feed2`，canonical 单元 `vamis`：CCP-155（`amis`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:dialog` **最终单元验收**｜批次 `B-Overlay`，canonical 单元 `dialog`：CCP-145（`dialog`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:drawer` **最终单元验收**｜批次 `B-Overlay`，canonical 单元 `drawer`：CCP-146（`drawer`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:page` **最终单元验收**｜批次 `B-PageSvc`，canonical 单元 `page`：CCP-001（`page`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:app` **最终单元验收**｜批次 `B-PageSvc`，canonical 单元 `app`：CCP-017（`app`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:service` **最终单元验收**｜批次 `B-PageSvc`，canonical 单元 `service`：CCP-023（`service`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:table` **最终单元验收**｜批次 `B-TABLE`，canonical 单元 `table`：CCP-101（`table`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:table2` **最终单元验收**｜批次 `B-TABLE`，canonical 单元 `table2`：CCP-102（`table2`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:table-view` **最终单元验收**｜批次 `B-TABLE`，canonical 单元 `table-view`：CCP-103（`table-view`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:crud` **最终单元验收**｜批次 `B-CRUD`，canonical 单元 `crud`：CCP-100（`crud`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:diff-editor` **最终单元验收**｜批次 `B-Editor`，canonical 单元 `diff-editor`：CCP-051（`diff-editor`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:editor` **最终单元验收**｜批次 `B-Editor`，canonical 单元 `editor`：CCP-052（`editor`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-rich-text` **最终单元验收**｜批次 `B-Editor`，canonical 单元 `input-rich-text`：CCP-077（`input-rich-text`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-excel` **最终单元验收**｜批次 `B-Upload`，canonical 单元 `input-excel`：CCP-054（`input-excel`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-file` **最终单元验收**｜批次 `B-Upload`，canonical 单元 `input-file`：CCP-055（`input-file`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-image` **最终单元验收**｜批次 `B-Upload`，canonical 单元 `input-image`：CCP-059（`input-image`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:combo` **最终单元验收**｜批次 `B-Combo`，canonical 单元 `combo`：CCP-040（`combo`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-table` **最终单元验收**｜批次 `B-Combo`，canonical 单元 `input-table`：CCP-082（`input-table`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:wizard` **最终单元验收**｜批次 `B-Combo`，canonical 单元 `wizard`：CCP-153（`wizard`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-kv` **最终单元验收**｜批次 `B-KV`，canonical 单元 `input-kv`：CCP-048（`input-kv`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:input-kvs` **最终单元验收**｜批次 `B-KV`，canonical 单元 `input-kvs`：CCP-049（`input-kvs`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:condition-builder` **最终单元验收**｜批次 `B-Builder`，canonical 单元 `condition-builder`：CCP-041（`condition-builder`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:json-schema` **最终单元验收**｜批次 `B-Builder`，canonical 单元 `json-schema`：CCP-096（`json-schema`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
- [ ] `unit:json-schema-editor` **最终单元验收**｜批次 `B-Builder`，canonical 单元 `json-schema-editor`：CCP-097（`json-schema-editor`）——八项 DoD 全过且 §6 状态改为 `已完成` 后才勾（两者同一笔编辑完成）。
<!-- unit-checklists:end -->

## 8. 已知边界与风险清单（执行时必须正视）

1. **无专用 builder 的 93 行 editor 字段为 `待核`**：这些类型的右栏可能由 `builtins.ts` 插件 `panelBody`（如 PagePlugin 的 `pagePanel()`、TableColumnPlugin 等）、宿主插件或 `fallback-plugin.ts` 按现有 schema 键动态生成。开工必须用真实编辑器实例核实当前右栏面板结构（含公共状态/校验组与插件区域），不能因 `buildPanelBody` 返回 `undefined` 就当面板为空。
2. **种子表不是全集且别名键不齐**：`button`、`input-password`、`input-datetime`、`input-time`、`html`、`amis` 等在 `TYPE_CATALOGS` 无同名键（部分对应规范 type 或别名另有键）；`action` 有 40 个种子属性，但 Button 面板手写项与 Amis 契约并不止这些。种子只作查漏线索，逐字段真源按 §1.3 三方核对。
3. **运行时样式 `运行未发现/待核`（137 行）不等于无样式能力**：许多表单项的输入框/标签/错误态样式在共享子组件或 `FormItem.vue` 消费，部分组件通过子 `SchemaRenderer` 透传 `themeCss` 或 CSS 类，而 `options` 是无独立 SFC 的共享状态机。设计 `styles` 契约前必须查运行时真实 DOM class 落点与 Amis `themeCss` 区域定义；若运行时尚未消费 `themeCss` 对应键，按主规格 §9.2 先补运行时真实消费再进契约（属运行时行为补齐，需独立行为测试，不顺手改 TODO 百分比）。
4. **canonical / alias 冲突与场景污染**：`input-password`（→`input-text`）、`input-datetime`/`input-time`（→`input-date`）、`input-datetime-range`（→`input-date-range`）、`html`（→`tpl`）、`button`（→`action`）在 `RENDERER_DEFS` 是静态 alias；`input-month`/`input-quarter`/`input-year` 等则是共用 SFC 但独立 canonical。契约索引按规范 type 注册，绝不为 alias 另建不同 `contract.type` 或重复键条目；`event-actions.ts` 目前把 canonical 事件继承写死在 `button`/`action`，推广 alias 前必须先泛化并测试 `submit`/`reset` 等回退。多契约同键冲突拒绝已列入 G0 基座并由查询索引显式拒绝（冲突键返回 `unsupported`）。
5. **特殊 155 行结构**：`#3 collapse/collapse-group` 与 `#111 date/datetime/time/month` 是一行多 type；`#126/#127` 是两行同为 `office-viewer`（Word 与 Excel 入口）。同一 `contract.type` 只能有一份规范契约对象；多 type 行的种子/外观汇总标 `*`，审计摘要内的计数不能直接当成某个单 type 的独立字段数。
6. **非 155 行但必须同步处理的 legacy 键**：`event-actions.ts` 的 `TYPE_EVENTS` 还有 `crud2`（复用 `CRUD_EVENTS`）和 `submit`（`LEGACY_SUBMIT_EVENTS` 引用 Action 翻译键）。`B-CRUD` 清理 CRUD legacy 时必须一并处理 `crud2` 键与 `BUILTIN_PLUGIN_EVENTS`；`submit` 作为 `action` alias 的遗留类型回退在 P-ACT/Button 事件回归时核对，不盲目删除导致提交按钮事件回退变化。
7. **编辑器现有兼容快照与外壳分阶段翻译**：主规格 §8/§13 明确 `typeProps`/`fieldsForType` 标签仍是中文兼容快照，编辑器外壳/公共控件/嵌套 SchemaRenderer 与 core、组件契约遵循同一 i18n 标准并按 G3D-a/b/c 分阶段收口（已交付 G3D-a 统一基座与主壳公共页签/公共组切片、G3D-b 共享弹窗/事件动作公共界面/主壳工具通知首切片与 G3D-b remainder（Theme*/API/remark/Kv/ListItems/CSS/公共 scaffold/mobile 按钮及 EditorFrame/previewEnv/MiniEditor env 传递），G3D-c 子切片已交付），`dataSchema` 已被动作弹窗只读变量提示消费（`context`/`context.nativeEvent` 等相对路径；函数型 `dataSchema(manager)` 只读兼容不伪造，提示不做表达式自动插入），组件专有 `actions` 与组件专有 legacy 面板字段归各 CCP 批迁移。G3D 整批已验收，组件专有文案与全量组件行为仍以各 CCP 批 DoD 为准。
8. **对照与截图纪律**：契约迁移若只改内部元数据且面板视觉不变，按主规格 §12 不机械跑全量 SDK 对照；若外观组/属性槽位/事件页结构或计算样式发生变化，按 `.cursor/rules/amis-visual-verify.mdc` 做双站同状态实测与截图，批次级 `compare` 仍按 `.cursor/rules/compare.mdc` 的批次口径执行。
