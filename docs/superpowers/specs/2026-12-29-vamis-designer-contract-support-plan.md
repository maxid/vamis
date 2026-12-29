# 组件契约的设计器配套规划（对标 amis-editor）

- 日期：2026-12-29
- 状态：**规划待评审，未实施代码**（本轮只做源码核查、实时面板审计与规划，不改运行时/设计器行为，不上调任何组件或编辑器进度百分比）
- Vamis 基线：`dev` 分支，核查时 HEAD `89b29ab7`（审计期间工作区存在在途 ConditionBuilder 等并发改动；下文面板与审计数字均为脚本实时加载工作区源码所得快照）
- Amis 对照基线：同级目录 `../amis`，`packages/amis-editor/package.json` 版本 `6.13.0`（本地 HEAD 为 `6.13.0-114-g43a33ee06`；引用文件路径均相对 `../amis`）
- 关联文档：[组件契约单一真源（CC 主规格）](2026-12-25-vamis-component-contract-single-source.md)、[组件契约全量执行计划](../plans/2026-12-26-vamis-component-contract-execution-plan.md)、[编辑器设计](../../design/extend/editor.md)、[扩展架构与三档设计工具定稿（v1.6）](2026-12-28-vamis-extension-architecture-design.md)、[AI 前端创作设计](2026-12-26-vamis-ai-frontend-authoring-design.md)
- 适用对象：后续执行本规划的编码者、评审者与验收者。各阶段的细粒度可勾选执行清单届时放入 `docs/superpowers/plans/`，本文只维护目标架构、阶段边界与统一验收门禁，不另造一份 155 行静态清单。

> **按需阅读导航（避免整文件 Read）**：评审先看 §0 与 §6.1；查证据只看 §3 对应小节（属性 §3.2–§3.4、动作 §3.6、契约桥与校验/补全 §3.7、Inspector §3.8、门禁 §3.10）；查 Amis 依据看 §2；做架构/契约扩展看 §4；执行哪一阶段只读 §5 对应阶段表（D0/D1/D2/D3）+ §6 门禁 + §8.2 源码锚点，其余章节无需展开。

---

## 0. 设计结论（先看这里）

用户判断成立：**组件契约的“元数据迁移”已基本完成，但“设计器配套”没有同步完成。**

CCP 执行计划 36/36 批、148/148 个 canonical 实施单元（覆盖 155 个 CCP 行）已全部标为「已完成」；实时核查也确认：155 行的全部 158 个真实 type token 查询 `getComponentContract` 均为 `found`，158/158 的事件来源在 `includeGeneric: false` 下均为 `contract`。但这只证明“能力清单从 editor 搬到了组件旁契约并被解析链识别”，**不证明设计器能对这些能力进行结构化编辑，更不证明运行时、校验、补全、动作目标链和独立 Inspector 已消费同一份契约。**

造成“契约完成、设计器没配套”的根因有四个，均有代码和全量数据支撑：

1. **`custom` 控件的描述放在编辑器的布局 `ref.customField` 里，而不是契约里。**
   契约只写 `edit: 'custom'`，具体用什么控件由 `panel-metadata.ts` 的 `contractPropRef(name, { customField })` 决定；而 `property-contract.ts` 的 `customFieldControlForContract` **只放行 6 种控件类型**（`input-text`、`textarea`、`input-number`、`json`、`api-config-control`、`remark-switch-control`）。没写 `customField`、写了白名单外类型（哪怕 Vamis 已注册的 `list-items-editor`、`kv-data-editor`）、或当前值类型不符时，组合器**静默替换成只读卡 `contract-property-readonly`，不记 `diagnostics`、不报错**。
   这直接违背 CC 主规格 CC-D11「editor 零源码改动升级」的完整含义：现有 A/B 实验只证明了新增 `auto` 标量字段能自动出现，从未证明新增一个结构化 `custom` 字段能不写 `ref.customField` 就在面板里可编辑。
2. **契约值模型过窄且字段语义混用，结构插槽又混进了属性列表。**
   `valueType` 只有一个标量标签，表达不了 Amis 常见的「字符串 URL | API 对象 | `${items}` 变量」（如 `select.source` 被声明为 `valueType: 'string', edit: 'auto'`，真实值是 API 对象时就退化为只读）；`accepts` 既装 `false` 哨兵，又被装入 `'string'`/`'boolean'`/`'schema'` 这类“类型名字符串”（29 个非 `false` 条目），适配器却只检查 `accepts.includes(false)`。同时 `body`/`actions`/`toolbar` 等结构插槽被当作普通属性写进 `properties`，在属性页变成只读卡或靠 `excludeProperties` 排除，缺少 Amis `regions` / `BlockContract.slots` 那样的独立插槽通道。
3. **契约只建模了 4 个数组，设计器的“外围协议”仍在契约外手写或无人消费。**
   `ComponentContract` 只有 `properties`/`styles`/`events`/`actions`。组件的物料信息、`scaffold`、插槽 `regions`、行内编辑、拖入约束不在契约里；契约里的 `actions` 更彻底——**23 个契约声明了 94 条专有动作，`vamis-editor` 生产代码对 `contract.actions` 的引用为 0**。
4. **多消费者与三档设计工具各自为政，文档承诺跑在代码前面。**
   `validateSchema` 认 `BlockContract`（`propsSchema` + Record 型 `events`），把 `ComponentContract` 传进去会因没有 `propsSchema` 且 `events` 是数组而静默跳过属性与事件名校验；其动作检查还不认契约 `actions` 中的专有 `actionType`（未另传 `customActionTypes` 会误报 `UNKNOWN_ACTION_TYPE`）。YAML/JSON 补全仍读静态 `TYPE_CATALOGS`。`BlockContract` 在 `vamis-editor` 生产代码引用为 0，扩展规格 M2.3 写的“`propsSchema` 用于面板字段生成”并未实现。独立 `VamisNodeInspector`（第 1 档微调工具）经实测存在 `event-editor` 未注册、`contract-style` 残留、只读卡无源码出口等问题。

**本规划的总方向：不继续按组件堆手写面板，也不照搬 Amis 手写双清单的 `panelBodyCreator` 模式；而是补齐设计器消费契约的公共底座，让契约自己声明“值语义与编辑器控件语义”，由编辑器统一的控件适配器注册表和单一面板组装管线消费，并把同一解析结果投影给动作目标链、校验、补全和三档工具。**

**总原则：学 Amis 的“能力模型、控件词表与构建器表达力”，不学 Amis 的“运行时/插件两处手写清单”。** 按 2026-12-28 扩展架构定稿 M6.5 与轨道 B 豁免，完整 `animations` 引擎、DSBuilder 拖拽建表、重型校验规则构建器**不作为本规划的前置或验收门槛**，也不在设计器中摆放它们的假按钮。

---

## 1. 审计口径与可复现方法

### 1.1 四层漏斗（本文区分“完成”的四个层次）

| 层次 | 判定标准 | 当前结论 |
|------|----------|----------|
| L1 契约已声明 | `getComponentContract(type)` 返回 `found`，`protocol: 1` | 155 个 CCP 行全部 type token 命中；共 152 个已导出 canonical 契约 |
| L2 解析链已接管 | `resolveEditorProperties` / `resolveEditorStyles` / `resolveEditorEvents` 返回 `source: 'contract'` | 属性（有契约处）与事件已接管（事件 158/158 token 为 `contract`）；`actions` 没有对应解析器 |
| L3 面板产出可编辑控件 | 真实 `buildPanelBody` / `Manager.buildPanels` / `buildInspectorPanelModel` 生成可交互控件并写回 Schema，非只读卡、非未注册类型 | **大面积断层**：见 §3 |
| L4 运行时与多消费者兑现 | 修改驱动画布/运行时计算样式与行为、可 undo/redo；`validateSchema`、YAML/JSON 补全、独立 Inspector 与同一契约一致 | **部分兑现、多处断链**：见 §3.7–§3.9 |

### 1.2 实时审计方法（不依赖静态正则猜字段）

- 用 Vite SSR（`middlewareMode`，`.vue` 仅替换为空组件桩以测纯 TS 面板管线）加载真实的 `packages/vamis/src/contracts.ts`、`panel-metadata.ts`、`property-contract.ts`、`style-contract.ts`、`event-actions.ts` 与 `vamis-core`。
- 遍历面板树时严格复用 `SchemaControls.vue` 的规则：按 core `CHILD_COLLECTION_KEYS`（`body`/`columns`/`tabs`/`steps`/`items`/`actions`/`controls`/`buttons`/`links`）遍历、按 `isPanelFieldNode` 排除布局容器与 `panelCustomControl`，对象引用去重，避免重复计数或漏掉 `fieldset`/`form` 等布局包裹内的字段。
- 从 `website/src` 下 **245 篇 Markdown、2,904 个可解析 YAML ` ```schema ` 块**中递归抽取真实节点，覆盖 **198 个 `type`**，用真实业务示例中出现的字段值检验 `auto` 控件的可表示性。
- 对 `./inspector` 单独加载其 `.ts` 传递闭包后检查 `hasRenderer('event-editor')`，并直接调用 `buildInspectorPanelModel` 检查产物节点与页签。
- 所有计数均为只读操作；临时脚本写在 `/tmp` 执行，未写入仓库、未改动 `pnpm contract:plan` 产物。

---

## 2. Amis 6.13.0 amis-editor 的配套体系拆解

### 2.1 插件协议：设计器配套不等于 4 个数组

Amis 把编辑器能力分散在 `RendererConfig`（运行时渲染器注册信息，含 `isFormItem`、`name`、`alias` 等）与编辑器插件 `PluginInterface`（`../amis/packages/amis-editor-core/src/plugin.ts`）中，由 `EditorManager` 汇总（`../amis/packages/amis-editor-core/src/manager.ts`）。

对 `../amis/packages/amis-editor/src/plugin/` 下 **155 个 `.tsx` 插件文件**做字段出现统计（正则匹配属性赋值/声明，一个文件可含多个插件或辅助类，数字用于看相对权重）：

| 协议维度 | 字段/钩子 | 文件命中数 | 对 Vamis 契约配套的启示 |
|---|---:|---:|---|
| 身份与展示 | `name` / `description` / `icon` / `docLink` / `tags` | 153 / 151 / 143 / 132 / 132 | Vamis `ComponentContract` 只有 `type`，物料名称/描述/图标/文档链接仍散在 `builtins.ts`/`palette.ts`/`palette-descriptions.ts` |
| 初始物与模板 | `scaffold` / `previewSchema` / `scaffolds` / `scaffoldForm` | 145 / 141 / 1 / 4 | 物料拖入初始 Schema、缩略预览与多物料变体是独立契约面 |
| 基础分类 | `isBaseComponent` / `isFormItem` / `rendererName` | 148 / 60 / 144 | `isFormItem` 直接决定目标动作里是否自动追加 `validateFormItem`（见 §2.4） |
| 面板主体 | `panelBodyCreator` / `panelBody` / `panelBodyAsyncCreator` | 118 / 15 / 少量 | Amis 仍在插件里手排面板布局——**这正是 Vamis 不该照搬的部分** |
| 事件与专有动作 | `events` / `actions` | 65 / 62 | `events` 管当前节点能派什么；`actions` 管**别的节点选中它时能对它做什么**（62 个插件声明） |
| 画布结构与拖放 | `regions` / `inlineEditableElements` / `wrapper` | 44 / 6 / 6 | 插槽 `regions`（key、label、accept、canRemove 等）是画布拖放与区域高亮真源，不是属性表单的字段 |
| 插件策略 | `disabled` / `filterProps` / `buildEditorPanel` / `buildEditorToolbar` / `buildSubRenderers` | 14 / 11 / 方法钩子 | 场景显隐、右键菜单与工具条、子编辑器面板属于宿主/插件策略层，留在 editor 合理 |

**结论**：Vamis 不需要把 Amis 插件的所有字段都塞进 `ComponentContract`（例如面板 JSX、React wrapper、函数型工具条本来就不该进纯数据契约）。真正需要从 Amis 吸收进契约/插件解析链的是：

- **值语义与结构化控件能力**（`properties` 如何表达公式、API、条件、选项源、校验、子 Schema）；
- **目标组件专有动作元数据**（`actions` 的参数表单、支持目标过滤、出参结构）；
- **结构插槽 `slots`/`regions` 与值属性的分离**；
- **物料 `scaffold`/`preview`/`name`/`icon` 与契约索引的衔接**（宿主插件与自定义 Block 可经公开扩展点提供，不硬编码进运行时契约）。

### 2.2 `getSchemaTpl` 模板体系与 46 个 `ae-*` 控件：Amis 的控件表达力来源

Amis 面板里的字段不是裸 `input-text`，而是经 `../amis/packages/amis-editor-core/src/tpl.tsx` 的 `getSchemaTpl(name, patch)` 展开共享模板。注册集中在 `../amis/packages/amis-editor/src/tpl/` 的 8 个文件（`common`、`remark`、`horizontal`、`api`、`options`、`validations`、`style`、`layout`），共 **277 个 `setSchemaTpl` 模板键**。

字面 `getSchemaTpl('...')` 调用频次前列（不含拼接变量名调用）：

| 模板 | 直接调用数 | 能力 |
|---|---:|---|
| `switch` / `collapseGroup` / `tabs` | 270 / 208 / 123 | 布局与开关基础件 |
| `className` / `layout:originPosition` | 124 / 100 | 类名与定位初始位置（`layout:*` 模板共 **32** 个） |
| `apiControl` | 79 | 完整接口配置（URL/方法/参数/适配器/请求与响应处理） |
| `eventControl` | 62 | 事件动作编辑器槽位（`type: 'ae-eventControl'`） |
| `valueFormula` / `formulaControl` / `textareaFormulaControl` / `expressionFormulaControl` | 56 / 51 / 14 / 10 | **公式/表达式/模板输入是 Amis 属性面板的默认形态，不是少数派** |
| `style:classNames` / `theme:colorPicker` / `theme:base` / `theme:formItem` | 51 / 40 / 29 / 30 | 外观区域与样式构建 |

源码面板 Schema 中出现的 `ae-*` 自定义编辑器控件类型标识共 **46 个**（`type: 'ae-...'` 字面统计，分布于 `packages/amis-editor/src/renderer/` 与 `amis-editor-core`）。按能力归类如下（加粗为 Vamis 当前缺口最大或对高频只读卡最对症的）：

| 能力族 | Amis `ae-*` / 代表模板 | 说明 | Vamis 现状 |
|---|---|---|---|
| 公式/模板/条件 | `ae-formulaControl`、`ae-textareaFormulaControl`、`ae-tplFormulaControl`、`ae-expressionFormulaControl`、`ae-conditionFormulaControl` | 文本框内可直接写 `${}`/表达式，并可打开公式编辑器或条件构建器 | **契约 `auto` 遇字符串表达式只读**；`input-formula` 运行时虽有，但未接入契约属性适配器 |
| 接口与数据源 | `ae-apiControl`、`ae-actionApiControl`、`ae-apiAdaptorControl`、`ae-mapSourceControl`、`ae-navSourceControl`、`ae-DataPickerControl`、`ae-DataMappingControl`、`ae-DataBindingControl` | 接口字符串/对象双态、动作 API、数据映射/绑定 | 已有 `ApiConfigControl`（契约内 136 处引用），但 `source` 等联合类型字段未走它 |
| 选项与树数据 | **`ae-optionControl`**、`ae-treeOptionControl`、`optionControl`/`optionControlV2`/`tree` 模板 | 静态选项增删改排序 + 接口源 + 默认值 + 显示/值字段一体 | 运行时 `ListItemsEditor` 已有，但 **`customField` 白名单不收它**，26 处只能手写绕开契约；3 处 `options` 仍进只读卡 |
| 列与复杂列表 | `ae-columnControl`、`ae-columnWidthControl`、`ae-listItemControl`、`ae-timelineItemControl`、`ae-transferTableControl`、`ae-crud-column-control` | 列/时间轴/选项子项结构化编辑 | `columns` 在 7 个 canonical 进只读卡，`searchResultColumns`/`leftOptions` 各 5 个进只读卡 |
| 校验 | **`ae-validationControl`**、`ae-validationApiControl`、`validation`/`validations` 模板、`validator.tsx` `Validators` 注册表 | 按字段类型推荐规则、开关常用规则、配规则参数与错误提示 | `validations`（61 个类型）与 `validationErrors`（61 个类型）**全部只读** |
| 复合开关扩展（高杠杆） | **`ae-switch-more`**（`SwitchMoreControl.tsx`） | 一个开关控制“是否启用某组配置”，打开后弹层/展开区编辑一组子字段；广泛用于二次确认、气泡提示、更多配置 | **Vamis 没有对应契约适配器**，大量 `confirmText`/`tooltip`/`badge`/`loadingConfig`/`horizontal` 因此落成零散只读卡或手写面板 |
| 外观与样式 | `theme:base`、`theme:font`、`theme:border`、`theme:paddingAndMargin`、`theme:radius`、`theme:shadow`、`theme:colorPicker`、`theme:cssCode`、`ae-classname` 及 `style-control/` 16 个组件 | 字体/边框/边距/圆角/阴影/颜色/单条 CSS/类名构建器，另含 `FlexLayout`/`Display`/`InsetBoxModel`/`ColSize` | Vamis 已有 `theme-*` 主题构建器控件，但契约 `capabilities` 只有 7 项，不含布局定位与行内 `style` 通道 |
| 字段设置/特征 | `ae-feature-control`、`ae-field-setting`、`ae-crud-filters-control`、`ae-crud-toolbar-control`、`ae-go-config` | CRUD 列/筛选/工具条特征面板 | 主要由专用面板与手写布局承载 |
| 动作与事件配置 | `ae-eventControl`、`ae-actionApiControl` | 事件动作面板、动作内接口配置 | `EventActionDialog` 参数控件只有 6 种简化映射（见 §2.4） |

另一个值得注意的机制是 `packages/amis-editor/src/validator.tsx`：它用 `Validators` 注册表声明规则 `name`/`label`/`group`/`tag`/`schema`（快速编辑参数表单），按当前字段值类型标签 `tag` 推荐默认规则——这为“轻量校验规则面板”提供了参考，但按 M6.5 不需要把整套重型规则构建器作为前置。

### 2.3 外观与布局：`theme:*` 与 `layout:*` 双通道

Amis 的外观/布局配套分两条数据通道：

1. **`themeCss` / `wrapperCustomStyle` 通道**：`theme:base`、`theme:formItem`、`theme:form-label`、`theme:form-description` 等模板 + `style-control/`（`BoxModel`、`BoxShadow`、`Font`、`Background`、`Border`、`SingleThemeCssCode`、`ThemeCssCode`）。核心元组是：**区域键（如 `className`/`labelClassName`）→ 状态（`default`/`hover`/`active`/`focused`/`disabled`）→ 能力（font/background/border/padding/margin/radius/shadow）→ `wrapperCustomStyle` 选择器**。
2. **行内 `style` 与布局定位通道**：`layout:*` 32 个模板（`layout:originPosition` 被直接调用 100 次）与 `style:widthHeight`、`FlexLayout`、`Display`、`InsetBoxModel` 等，写 `style.width`/`style.position`/`style.zIndex`/flex 子项属性等。

Vamis 的 `ComponentStyleContract` 把 `className` 定义为 `themeCss` 区域键（`docs/design/extend/editor.md` §2.3 已特别澄清），这是对的；问题是目前**缺少第二条通道的契约描述**，于是行内 `style.width`/`style.height`/`style.background`/`style.color` 只能以手写 `input-text` / 手写 `theme-color-control` 的形式散在 149 个外观布局里（仅手写 `theme-color-control` 就有 **292** 个实例，`alert.style.background` label 写死 `'背景'`、`style.color` 写死 `'文字颜色'`）。

### 2.4 事件与专有动作：面向“目标组件”的解析链

Amis 的动作体系分两层（`../amis/packages/amis-editor-core/src/plugin.ts` 与 `../amis/packages/amis-editor/src/renderer/event-control/`）：

1. **动作面板插件注册表**（`actionsPanelManager.ts`）：`registerActionPanel(actionType, { label, tag, description, schema, supportComponents })`，内建 **22 个 `actionType`**，来自 5 个目录：
   - `pageActionsPanel`（3）：`goBack`、`url`、`refresh`；
   - `modalActionsPanel`（3）：`openDialog`、`closeDialog`、`toast`；
   - `serverActionsPanel`（2）：`ajax`、`download`；
   - `otherActionsPanel`（3）：`custom`、`broadcast`、`copy`；
   - `componentActionsPanel`（11）：`component`（组件特性动作入口）、`submit`、`reset`、`clear`、`validate`、`validateFormItem`、`setValue`、`reload`、`visibility`、`usability`、`staticStatus`。
   每个动作通过 `schema` 声明参数表单 Schema；`supportComponents` 声明可选目标组件范围。
2. **目标组件专有动作链**（Amis 最核心、而 Vamis 完全没接的一段）：
   - 用户选择 `actionType: 'component'`（标签“组件特性动作”）→ `schema` 为 `renderCmptActionSelect('目标组件', true)`（`actionsPanelPlugins/index.tsx`）。
   - `renderCmptActionSelect`（`helper.tsx:166`）先让用户从组件树选目标节点（`renderCmptSelect`），选定后写入目标 `__nodeId` 与 `__rendererName`，并清空旧的 `groupType` 与动作参数。
   - `comp-action-select.tsx` 用 `getActionsByRendererName(data.pluginActions, data.__rendererName)`（`helper.tsx:1007`）取**目标组件**的 `plugin.actions`；若目标渲染器 `isFormItem` 为真，自动追加 `validateFormItem`（校验单个表单项）。
   - 用户在该目标组件的动作下拉（写 `groupType`）中选具体专有动作后，`onChange` 按 `BASE_ACTION_PROPS` 白名单（`actionType`、`__actionDesc`、`preventDefault`、`stopPropagation`、`expression` 及组件定位字段）**清理上一个动作残留的参数键**，把选中项的 `actionType`/`args`/`description` 带入表单，并渲染该动作的 `action.schema`。
   - `RendererPluginAction`（`plugin.ts:1081-1091`）完整字段：`actionType`、`actionLabel`、`description`、`schema`（参数表单）、`supportComponents`（目标过滤）、`innerArgs`（区分专属参数与附加参数）、`descDetail`（动作卡摘要）、`outputVarDataSchema`（出参变量结构）、`children`/`actions`。
   - `setValue` 等动作还通过 `getContextSchemas(nodeId, true)` 拉取目标上下文 schema 生成数据映射候选（`helper.tsx:187-200`），不是让用户手写 JSON。

### 2.5 设计器侧重型子系统的位置与本期取舍

Amis 在 `packages/amis-editor/src/builder/`（`DSBuilder.ts`、`DSBuilderManager.ts`、`ApiDSBuilder.ts`）提供数据源拖拽建表，另有动画配置与规则构建器等子系统。按 Vamis 2026-12-28 扩展架构定稿 M6.5 与 §8.3：

- 设计器在“高码/AI 生成为主、模板复用、设计器为辅”路线下是**低频辅助工具**；
- 完整 `animations`、DSBuilder、重型规则构建器**不作为本配套规划或轨道 B 的验收前置**，也**不得摆假按钮/假开关**；
- 但**轨道 A（内置 Amis 组件的文档主路径与基础面板可编辑性）不能借豁免摆烂**：例如 `validations` 只读不等于“重型规则构建器被豁免”，轻量的常用校验编辑属于常规属性配套，应在本规划内按适配器补齐（见 §5 D3），组件自身的运行时语义与双站水标仍按各组件 TODO 独立验收。

---

## 3. Vamis 现状实证：契约完成之后，设计器到底缺了什么

### 3.1 覆盖面的真实现状

| 维度 | 实时审计结果 | 解读 |
|---|---|---|
| canonical 契约数 | **152** 个导出契约经 `getComponentContract(c.type)` 查询为 `found` 且 `canonicalType === c.type` | 比 CCP 的 148 个最终实施单元多出的项来自非 155 侧栏独立单元的 canonical（如 `button-group-select`/`chart-radios`/`list-select` 等，按 `DEFAULT_ENTRIES` 实际索引入） |
| 155 行 / 158 个唯一真实 type token | 155/155 行所有 token 均为 `found`；158/158 token `resolveEditorEvents`（`includeGeneric:false`）来源为 `contract` | 事件清单来源接管彻底（`includeGeneric: true` 同为 158/158 `contract`） |
| 专用面板 `PANEL_BUILDERS` | 152/155 行有专用 builder；`dedicatedPanelTypes()` 共 **162** 个键（含 9 个 `PANEL_ALIASES`） | 无专用 builder 的 3 行为 `popOver`（CCP-027）、`toast`（CCP-148）、`badge`（CCP-152）；规范契约 type 为 `popover`（小写）、`toast`、`badge` |
| 契约事件 `events` | 152 个 canonical 共 **671** 条，**671 条（100%）带 `dataSchema`** | 但仍有 8 个 type 解析出的可选事件列表长度为 0：`badge`、`formitem`、`formula`、`hidden`、`options`、`popOver`、`toast`、`uuid`；且这 **158 个 type 的面板里全都还放着 `event-editor` 节点**（包括这 8 个空事件页） |
| 契约专有动作 `actions` | **23** 个 canonical 声明了 `actions`，共 **94** 条（如 `table` 9 条、`input-table` 10 条、`wizard` 8 条、`cards`/`list` 各 7 条、`app`/`service` 各 `reload`/`setValue` 等） | **`vamis-editor` 生产代码对 `contract.actions` 的引用数为 0**，无 `resolveEditorActions` / `resolveComponentActions` |
| 契约样式 `styles` | 仅 **19/152** 个 canonical 非空（合计 **54** 个样式区域、**47** 个 `selectors`）；**133/152 为 `styles: []`** | `styles: []` 多数是诚实反映“运行时未挂载 `useCustomStyle`”（如 B-TABLE/B-Opt2 批次明确说明），**不代表外观页为空，而代表外观页仍靠手写主题组，不受契约真源保护**。149 个有代表专用面板的 canonical 中，146 个外观页仍含手写非 ref 样式控件节点（合计约 716 个非 ref 样式控件节点，显式 `contract-style` ref 共 33 个，其余契约区域靠 `autoCollect` 进入外观页） |

### 3.2 属性 100% 对账：4,810 个默认场景契约属性去了哪里

152 个 canonical 契约的 `properties` 原数组共 **4,837** 项：

- `edit` 分布：`auto` **3,504**、`custom` **1,332**、`readonly` **1**。
- `valueType` 分布：`string` 2,443、`boolean` 1,183、`object` 661、`array` 180、`schema` 192、`number` 178（其中 `object`+`array`+`schema` 复合值共 **1,033** 项）。
- 非顶层 `name`（含 `.`/`[`）：**0**；带 `options` 的 **374**；声明 `descriptionKey` 的 **107**；声明 `defaultValue` 的 **298**。
- `accepts` 含非 `false` 元素的属性至少 **29** 个字段名实例，值多为 `'string'`、`'boolean'`、`'number'`、`'schema'`、`'always'`、`true` 等（例如 `InputTable.meta.ts` 中 `perPage` 为 `valueType: 'number', accepts: ['string']`，本意是“允许 `${...}` 字符串表达式”，却写进了表示字面量哨兵的 `accepts`）。

以 **149 个有代表专用面板的 canonical**（3 个无 `PANEL_BUILDERS` 的 `badge`/`popover`/`toast` 因 `buildPanelBody` 返回 `undefined` 不计入本分母）为代表，对每个 canonical 按 `selectContractProperties(c, repType, { type: repType })` 选出默认场景属性，共 **4,810** 个；再对各自 `buildPanelBody(repType, { schema: { type: repType } })` 全树索引（含 `properties`/`general`、`api`、`other` 等全部页签），去向如下（互斥且完备）：

| 去向 | 数量 | 占比 | 说明 |
|---|---:|---:|---|
| `auto` 标量控件可编辑（`switch`/`select`/`input-text`/`input-number`/`button-group-select`） | **3,484** | 72.4% | 空 schema 下 3,504 个 `auto` 原数组属性全部通过 `propertyControlForContract`；此处为默认场景选中后的实际放置数 |
| `custom` 经 `customField: 'json'` 编辑 | **201** | 4.2% | 其中 **200 个**是 `object`/`array`/`schema` 复合值——实质是手敲 JSON 文本，无结构化构建器 |
| `custom` 经 `input-text`/`textarea`/`input-number` 编辑 | **250** | 5.2% | 普通文本/数字框承接；简单可用，复杂结构不友好 |
| `custom` 经 `api-config-control`/`remark-switch-control` 编辑 | **246** | 5.1% | 这两类 Vamis 专用控件已进契约组合链，是目前最成功的非 `auto` 配套 |
| 落入只读卡 `contract-property-readonly` | **602** | 12.5% | **601 个 `custom` + 1 个 `readonly`**；按 `valueType` 分：`object` 318、`schema` 117、`array` 90、`string` 77 |
| 被面板中手写同名字段覆盖（不经契约控件生成） | **27** | 0.6% | 主要是手写 `list-items-editor`（`options`/`buttons` 等，共 26 处手写 `list-items-editor` 实例）与附属页手写专用控件；契约 `labelKey`/元数据未驱动这些控件 |
| 未在面板出现（未排除却丢失） | **0** | 0% | 属性放置完整性本身没有丢字段 |
| **合计** | **4,810** | **100%** | 闭合对账 |

再看其中的 **1,028 个复合值属性**（`object`/`array`/`schema`，`valueType` 默认场景选中部分）：裸 `json` 文本 200、纯文本/数字降级 35、面板专用控件（`api`/`remark`）241、**只读卡 525（51.1%）**、手写同名字段覆盖 27。也就是说，复合值属性只有约 1/4 走了专用控件（且其中 `remark` 也只是提示弹层），超过一半直接只读。

补充全量口径（避免误读其它数字）：对全部 158 个唯一 type token 各跑一次 `buildPanelBody(t, { schema: { type: t } })` 汇总（含 alias 重复展开），得到契约生成控件节点 4,451 个、只读卡节点 660 个、`panelCustomControl` 手写专用控件节点 435 个（其中 `theme-color-control` 292、`theme-base-fields` 61、`css-code-editor` 54、`list-items-editor` 26、`theme-font-control` 2）。

### 3.3 最高杠杆发现：只读卡高度集中在 G4 共享 FormItem 片段的 6 个字段

把 602 个只读卡按字段名 `fieldName` 跨 canonical 聚合，Top 6 如下：

| 字段名 | 落入只读卡的 canonical 数 | 契约当前声明（`FormItem.meta.ts` 等） | 问题本质 |
|---|---:|---|---|
| `horizontal` | **62** | `valueType: 'object'`, `edit: 'custom'` | Amis `horizontal` 支持布尔或 `{left/right/justify/...}` 对象，标成单一 `object` 后整个字段不可编辑 |
| `validations` | **61** | `valueType: 'object'`, `edit: 'custom'` | 缺轻量校验规则编辑适配器（非重型规则构建器） |
| `validationErrors` | **61** | 同组共享片段（`object`/`custom`） | 自定义校验错误文案映射，本可用 KV/规则消息控件编辑 |
| `autoFill` | **61** | `valueType: 'object'`, `edit: 'custom'` | 字段自动填充映射，本质是键值映射（目标字段 ← 源表达式/字段） |
| `staticSchema` | **60** | `valueType: 'schema'`, `edit: 'custom'` | 静态态展示 Schema，缺子 Schema 编辑适配器 |
| `labelWidth` | **59** | `valueType: 'string'`, `edit: 'custom'` | 标签宽度（`'auto'`/数字/`'120px'`/`'30%'`），本是最简单的宽度单位输入控件 |

**仅这 6 个字段就贡献 `62+61+61+61+60+59 = 364` 个只读实例，占全部 602 个只读位的 60.5%。**

它们全部来自 G4 共享的 `FormItem`/`Control` 属性工厂（`FormItem.meta.ts:45/47/61/105/107` 等），被约 60 个表单项 canonical 复用。因此：

- **收益最大的第一刀不是逐个改 62 个组件面板，而是改这 1 个共享片段的契约 `editor` 声明 + 5–6 个通用适配器**，一次清掉六成只读实例；
- 这也证明当前契约迁移模式的问题：共享属性片段只共享了 `name/valueType/edit/labelKey`，到了面板层因为 `custom` 没有通用适配器，就被 62 个组件各自继承成只读卡（或因冲突诊断被跳过）。

第二梯队只读字段（合计约 238 个实例）则分两类，处理方式不同：

1. **结构插槽误入 `properties`**：`body`（22 个 canonical 只读）、`actions`（`form`/`panel`）、`toolbar`（`portlet`/`tabs`）等。这类字段是子组件插槽，Amis 用 `regions` 在画布/大纲中编辑，不应在属性面板用文本框改。**正确做法不是给 `body` 做一个 JSON 编辑器，而是把它们归入 `slots`/区域 owner，在属性页提供“定位到区域/在大纲中编辑”入口并移出普通属性自动收集。**
2. **真实可配置的值对象/数组**：`shortcuts`（9 个日期族快捷项）、`disabledDate`（9 个字符串表达式）、`timeConstraints`（9 个）、`loadingConfig`（8 个）、`itemActions`（8 个）、`menuTpl`/`valueTpl`（自定义选项模板 Schema）、`columns`（7 个 `select`/`transfer`/`grid`/`hbox` 等列配置）、`searchResultColumns`/`leftOptions`（各 5 个）、`ranges`（5 个）、`badge`（4 个）、`addControls`/`editControls`/`addDialog`/`editDialog`（CRUD 新增/编辑弹层配置）等。这些需要结构化控件适配器或“子 Schema/对象表单”编辑能力。

例如 `select` 一个组件就有 **18 个**只读卡（`menuTpl`、`overflowTagPopover`、`searchResultColumns`、`columns`、`labelWidth`、`horizontal`、`staticSchema`、`overlay`、`loadingConfig`、`addControls`、`addDialog`、`editControls`、`editDialog`、`itemActions`、`leftOptions`、`validations`、`validationErrors`、`autoFill`）；`action` 有 **14 个**（`badge`、`body`、`feedback`、`dialog`、`drawer`、`toast`、`required`、`nextCondition`、`close`、`tooltipTrigger`、`reload`、`args`、`messages`、`onClick`）；而 `crud`/`table`/`dialog`/`drawer` 在空 schema 默认场景下只读卡数为 0（其复杂字段大量走了 201 个裸 `json` 文本或手写专用控件）。这解释了“重型面板看着能改、一细看全是 JSON 文本框，表单组件大片只读”的用户体感。

### 3.4 属性契约字段本身的消费漏洞

| 契约字段 | 声明规模 | 编辑器实际消费 | 证据位置 |
|---|---|---|---|
| `descriptionKey` | 107 个属性声明（含在词包中，受双语完整性校验保护） | **0 处写入面板控件 `description`**；`localizePropertyContractPanel` 也不翻译 `description` | `packages/vamis-editor/src/property-contract.ts:156-218`（构造节点只设 `label`/`__editorLabelKey`）；`:599-629` 本地化只处理 `label`/`title`/`placeholder`/`options[].label` |
| `accepts` | 除 `false` 外还有 `'string'`/`'boolean'`/`true` 等混用 | 只检查 `prop.accepts?.includes(false)`（`isContractValueRepresentable`、`input-text` `pipeIn`、custom valueOk 三处），其它字面量（如 `0`、`null`、`true` 哨兵）不生效；`'string'` 这类类型名既没被当合法类型放宽，又污染契约数据语义 | `property-contract.ts:147-153, 199, 290, 310`；各 `*.meta.ts` |
| `defaultValue` | 298 个属性声明 | `boolean`/`number`/`custom` 分支写入 **`node.value`** 而非 `placeholder` 提示；`SchemaControls.buildPanelData`（`SchemaControls.vue:90`）在 `fieldValue === undefined` 时回填 `node.value` | `property-contract.ts:176, 214, 320`；`SchemaControls.vue:88-97` |
| `edit: 'readonly'` / 显式只读 vs 隐式降级只读 | 显式 `readonly` 仅 **1** 个，只读卡却有 **602** 个 | 601 个只读卡是 `custom` 因没给/给错 `customField` 被动降级，**组合器 `diagnostics` 为空** | `property-contract.ts:474-497`（`!control` 分支只 `push(readonlyPropertyControlForContract)`，不调用 `noteIssue`）；`:563-571`（autoCollect 同理） |
| `bindPath` / 嵌套写回 | 如 `contractPropRef('items', { bindPath: 'toast.items', customField: { type: 'json' } })` 等 | `bindPath` 能把控件 `name` 改成点路径并经 `setByPathCopy` 写回（`SchemaControls.vue:96, 201` 支持）；但冲突检查 `handWritten.has(name)`（`property-contract.ts:486`）只查契约名 `name`、不查 `bindPath`，且 9 个 `PANEL_ALIASES` 下 `buildPanelBody` 把映射后 `key` 而非原始 `type` 传给 `resolveEditorProperties`/`resolveEditorStyles` | `property-contract.ts:466-499`；`panel-metadata.ts:6703-6728`（当前实测 9 个 `PANEL_ALIASES` 两侧 `selectContractProperties` 名称集合相等、`missingInBuilt` 全为 0，属**潜在隐患**而非现行丢字段） |

关于 `defaultValue` 的风险口径：现有测试（CC-04b）约束了“打开面板不主动写回 Schema”，所以 Schema 层面未见自动污染；但把控件 `value` 设为默认值后，用户**手动清空输入框**→ `pipeOut` 得 `undefined` → 写回删除 Schema 键 → 下一轮 `buildPanelData` 又用 `node.value` 把面板显示值填回 `defaultValue`，会出现“清空了又弹回默认值”的交互假象。规划中列入 D0 用真实 DOM 测试核实，并统一把默认值提示与输入值分离（如用 `placeholder`/缺省说明展示，`node.value` 仅在明确设计为初值且不导致回弹时使用）。

**真实业务 Schema 下的 `auto` 退化实测**：`propertyControlForContract` 在无 `ref.pipeIn` 时会检查 `isContractValueRepresentable`，一旦当前值不是声明的单一标量类型就返回 `null` → 只读卡（reason `current-value`）。用 `website` 真实示例观测值检验，有 **17 个 `auto` 属性**至少遇到一个会让控件变只读的常见值，且这 17 个 ref 根均无 `pipeIn`（16 个在显式 ref 中、1 个直接进 autoCollect）：

| 字段 | 声明 | 文档真实示例值（观测自 `website`） | 当前结果 |
|---|---|---|---|
| `select.source` | `valueType: 'string', edit: 'auto'`（`Options.meta.ts:6`） | `source: { method: 'get', url: '/api/mock2/...', sendOn: ... }`（12 个抽样值中 4 个为 API 对象） | 只读卡 |
| `collapse-group.enableFieldSetStyle` | `auto` 且无显式 ref | `enableFieldSetStyle: '${enableFieldSetStyle}'` | 进入「其他属性」直接变只读卡 |
| `pagination.activePage` | `number` `auto` | `'${page}'` | 只读卡（表达式保护符合 CC §6.1 字面规则，但缺表达式输入框） |
| `input-table.childrenAddable` | `auto` | `"${a === 'a1' \|\| index === 0}"` | 只读卡（布尔公式） |
| `code.lineNumbers` | `auto` 且 `accepts` 含 `true`（`accepts` 非 `false` 逻辑未接） | 布尔 `true` | 只读卡（`isContractValueRepresentable` 只特殊放行 `false`，布尔 `true` 哨兵被拒） |
| `form.debug` | `boolean` `auto`（非字符串联合） | 字符串 `'true'` | 只读卡（值形态与 `valueType` 不一致时无对应输入模式） |
| `table.source` | 非数组标量 `auto`（静态源声明偏窄） | 静态数组 `[]` | 只读卡（运行时 `source` 可放静态行数组，契约只标了窄 `valueType`） |
| `switch.onText` / `offText` | `string` `auto` | `[{ type: 'icon', ... }, { type: 'tpl', ... }]`（SchemaNode[] 富文本内容） | 只读卡（运行时可接受 Schema 数组，契约未声明 `schema` 模式） |
| `input-excel.value` / `editor.value` | `valueType: 'string', edit: 'auto'`（`InputExcel.meta.ts:21`、`Editor.meta.ts:64`） | 数组行数据（如 `[{ID:'1',NAME:'vamis'}]`）/ 对象结构 | 只读卡（运行时可接受结构化值，契约只标了 `string`） |
| `chart.height` | 非数字标量 `auto`（`height` 非纯 `number` 声明） | 数字 `600`（`chart` 文档示例直接写数字高度） | 只读卡（数字与字符串双态未声明） |

**正确解读**：保护旧值不被文本框强转字符串是对的（CC-D13），不能改成强行写字符串；错在**设计器只有“裸标量 auto”和“只读”两档**，遇到表达式、公式、API 对象、富文本 Schema 数组时没有对应的可编辑模式。因此解法是扩展“值模式（`valueModes`）+ 对应控件适配器”，而不是放宽类型转换去硬写。

### 3.5 公共字段与专用面板的“隐式压制”

`composePropertyContractPanel` 在自动收集前收集 `handWritten` 名称集合（`property-contract.ts:387-393`），自动收集遇到 `handWritten.has(prop.name)` 就**静默跳过、不报诊断**（`:555`）。

实测 158 个 type 的组合面板里，契约外带 `name` 的非只读节点共 **1,156** 个实例，主要是：

- `visible`（81 处手写 `switch`）、`visibleOn`（81 处手写 `input-text`）、`disabled`（6 处手写）：来自 `commonStateGroup` / 公共状态组，同名压制了契约里已有的 `visible`/`visibleOn` 字段，导致契约里这些字段的 `labelKey`/`placeholder`/默认值说明不生效；
- `className`（如 `alert.className(input-text)`）、`style.width`/`style.height`：手写外观/基础组字段；
- `onEvent`（`event-editor` 节点）：事件槽位，归属布局是合理的，应显式标记 owner 而不是靠“手写非契约”混入同一集合。

### 3.6 专有动作与事件动作弹窗：与 Amis 差距最大的一环

当前 `EventActionDialog.vue` 与 `event-actions.ts` 的实际行为：

1. **动作来源固定且面向“源组件”而非“目标组件”**：
   - `EventEditorRenderer.vue:41-47` 的 `pluginActions` 是按 `rendererNames.value`（当前节点 `schema.type`、`activeNode.info.rendererName`）调 `manager.getPluginActions(name)`。
   - `manager.ts:403-405` 的 `getPluginActions` 只读 `this.pluginActions[rendererName]`，而该表只从 `plugin.actions` 填充（`manager.ts:286`），`builtins.ts` 未给通用组件填专有 `actions`（grep `plugin.actions` 仅 `manager.ts` 存取），**也不查 `getComponentContract(...).actions`**。
   - `EventActionDialog.vue:72-81` 把 `props.actions`（源组件插件动作）与静态 `ACTION_OPTIONS` 合并成左侧平铺分组树。也就是说：即使将来给组件 `actions` 填进 `plugin.actions`，语义也是“编辑 A 组件时列出 A 的专有动作”，而不是 Amis 的“选中目标 B 组件后列出 B 能被调用的动作”。而 `ComponentContract.actions` 声明的 94 条动作（如 `wizard.goto-step`、`input-table.addItem`、`table.toggleExpanded`）连这一步都没进。
2. **动作参数表单粗糙**（`ACTION_OPTIONS` 在 `event-actions.ts:120` 起）：
   - `actionFieldSchema`（`event-actions.ts:845-868`）只映射 `boolean`→`switch`、`json`→`event-json-field`、`select`/`button-group-select`、`number`、`textarea`、默认 `input-text` 这 6 种。
   - 目标定位字段全是纯文本框：`closeDialog`/`closeDrawer`/`setValue`/`reload`/`submit`/`reset` 的 `componentId` 都是 `control: 'text'`（如 `event-actions.ts:194, 201, 292, 301, 319, 326`），用户得手敲目标组件 `id`，没有 Amis `renderCmptSelect` 组件树选择器，也没有 `supportComponents` 过滤。
   - `ajax` 的 `api` 是 `input-text`（`event-actions.ts:266`）而非已有的 `api-config-control`；`dialog.body`/`drawer.body`/`setValue.value`/`ajax.data` 都是 `event-json-field`（JSON 文本）；`custom` 动作 `args.script` 直接 5 行 `textarea` 写 JS（受 `trusted` 限制但面板无提示联动）。
   - 没有 `argsSchema`/`innerArgs`/`outputVarDataSchema`：切换动作类型走 `changeActionType` 的字段清理依赖 `fields` 声明，不掌握目标专有动作参数；后续动作也拿不到上一步 `outputVar` 的出参结构。
3. **动作文案靠“中文原文反查 key”翻译**：
   - `localizeActionOption`（`event-actions.ts:723-733`）调 `translateBuiltinActionText(option.label, translate)`，其内部（`:620` 起）维护 `'页面地址' → 'Editor.actionField.url.label'`、`'目标组件' → ...` 这类**中文字面量字典**查 key；词包里没有的占位串或新增字段直接漏译。这违反 CC-D12「先按稳定 ID 组装，最后翻译、不用文案做 key」的原则（只是借用字典缓解了部分显示）。
   - `field.visibleOn` 是函数 `(action) => ...`（`EventActionDialog.vue:138`），在 JS 中预先过滤后再交 `EventSchemaForm`，与 `SchemaControls` 的表达式 `visibleOn` 体系并存两套。
4. **事件变量只读展示、不可插入**：
   - G3D-c 已交付 `flattenEventVariables` + 动作弹窗「可用事件变量」只读区，但主规格 G3D-b/c 记录明确写了**「不做自动插入表达式」**——用户看到 `context.nativeEvent` 变量清单后仍需手动复制手敲 `${...}` 到参数里。

### 3.7 `BlockContract` 与 `ComponentContract` 双模型割裂，`validateSchema` 与补全断链

仓里目前存在两套都叫 `protocol: 1` 的组件契约，结构不同、互不识别：

| 维度 | `ComponentContract`（CCP，`vamis/src/component-contract.ts`） | `BlockContract`（扩展架构 M2，`vamis-core/src/block-types.ts`） |
|---|---|---|
| 适用对象 | 内置 Amis 兼容组件（152 canonical） | 宿主自定义业务区块（`schema.props` 参数） |
| 属性描述 | `properties: ComponentPropertyContract[]`（数组，`name`/`valueType`/`edit`/`options`/`labelKey`） | `propsSchema: Record<string, unknown>`（JSON Schema 子集，描述 `schema.props` 对象） |
| 样式 | `styles?: ComponentStyleContract[]` | 无（用顶层通用样式） |
| 插槽 | **无 `slots` 字段**（`body` 等被混进 `properties`） | `slots?: Record<string, BlockSlotContract>`（`acceptTypes`/`multiple`/`minItems`/`maxItems`） |
| 事件 | `events?: ComponentEventContract[]`（数组，`eventName`/`eventLabel`/`dataSchema` 为数组） | `events?: Record<string, BlockEventContract>`（字典，`label`/`description`/`dataSchema` 为单对象） |
| 专有动作 | `actions?: ComponentActionContract[]`（`actionType`/`actionLabel`/`description`，**无参数 Schema**） | `actions?: Record<string, BlockActionContract>`（`label`/`description`/**`argsSchema`**） |
| i18n | 强制 `labelKey` + `*.locale.ts` 词包 | `name`/`label`/`description` 支持词包 key 或字符串，经 `env.translate` |
| 运行时/表单桥 | 无（`formItem` 在 `FormItem.meta` 工厂或渲染器注册表） | `formItem?: boolean`、`requiredEnvCapabilities?: string[]` |

割裂带来的已核实后果：

1. **`validateSchema` 不消费 `ComponentContract`**（`packages/vamis-core/src/schema-validate.ts`）：
   - `isBlockContract`（`:136`）要求 `isPlainRecord(value.propsSchema)`——`ComponentContract` 为 `false` → `blockContract` 为 `undefined`，`properties` 数组也不会被用来校验字段值（`:452-505` 仅对 `blockContract.propsSchema` 调 `validateJsonValue`）。
   - 事件名校验的 `availableEvents`（`:518-521`）要求 `isPlainRecord(contractEntry.events)`——`ComponentContract.events` 是**数组**，`isPlainRecord` 为 `false` → 回落到调用方手传的 `context.availableEvents`，未传则 `allowedEvents` 为 `undefined`，**`UNKNOWN_COMPONENT_EVENT` 检查被静默跳过**。
2. **`validateSchema` 把契约专有动作误判为未知动作**：
   - `customActionTypes` 只从 `context.customActionTypes` 与 `env.actionHandlers` 填充（`:259-265`）。
   - `checkActionsInEvent`（`:383-388`）只检查 `getAction(type)`（core 内置动作注册表）、`customActionTypes`、`env` 本地 handler。
   - 运行时 `actions/run.ts:501-513` 明确支持“非内置 `getAction` 时回落 `runComponentAction`（组件专有 `doAction`）”，所以契约里那 94 个 `actionType`（如 `addItem`、`goto-image`、`submitQuickEdit`）**在运行时是合法的，经 `validateSchema` 却会报 `error` 级 `UNKNOWN_ACTION_TYPE`**，除非调用方手工再传一份 `customActionTypes`。这正是“能力清单在多处不共享”的典型后果。
3. **目标定位键三方口径风险**：
   - 运行时 `run.ts` 目标解析：`action.componentId || action.componentName || action.target`（`run.ts:482, 823`），`componentId` 走 `ctx.scoped.getComponentById(name) ?? getComponentByName(name)`（`run.ts:586-592`）。
   - `validateSchema` 目标检查只看 `componentId`（按 `id`）与 `target`（`:389-394` 加入 `pendingTargetChecks`），不看 `componentName`。
   - 动作树选择器未来若把 `name` 填进 `componentId` 或写 `componentName`，就会出现“运行时能跑、`validateSchema` 报错”（或反之）。必须在规划中统一目标定位语义并做三方一致测试。
4. **`BlockContract` 在设计器中 0 消费**：
   - `grep BlockContract packages/vamis-editor/src` 生产文件命中 **0**。
   - 扩展规格 M2.3 写的「`propsSchema` 同时用于属性面板表单字段生成（每个 `field.name` 写成 `'props.' + key`）」与 M6.2 代码不一致：E4c 实际给 `VamisNodeInspector` 加的是 `propsNamespace?: string` + `properties?: ComponentPropertyContract[]`（`VamisNodeInspector.vue:35-40, 118-122`），要求调用方自己把 JSON Schema 转成 `ComponentPropertyContract[]` 并把 `name` 写成裸 key。仓里没有提供这个转换器（`blockContractToPropertyContracts` 不存在）。
5. **YAML/JSON 补全仍读静态 `TYPE_CATALOGS`**：
   - `packages/vamis-core/src/schema-completions.ts` 第 5、17 行直接 import `TYPE_CATALOGS`，不查 `ComponentContract`。
   - 结果：补全字段数停留在种子目录（如 `input-text` 契约 65 属性 vs 种子 `种P` 26；`action` 契约 48 vs 种子 40），事件补全曾出现与真实派发不一致（`docs/design/extend/editor.md` §2.7 记录 `crud` 补全 `quickEditSuccess` 漂移）。契约里已双语、带 `options` 的 4,837 个属性描述没有反哺补全。
   - 可复用基础：core `factory.ts:34` 已有 `publishRendererIntellisense`（内部调 `registerSchemaTypeDoc`/`registerSchemaTypeCatalog`/`mergeTypeCatalogs` 写入 `TYPE_CATALOGS`），说明 core 已有“外部元数据 → 补全目录”的写入通道，不需要让 core 反向 import `vamis`。

### 3.8 三档设计工具现状核对

按 2026-12-28 扩展架构 M6，设计器分三档。本规划严格尊重这一定位，**不要求第 0 档加载 `vamis-editor`**：

| 档位 | 现状落点 | 契约配套现状与问题 |
|---|---|---|
| 第 0 档：模板参数表单 + 预览（默认） | `@maxid-open/vamis/template-panel`（`packages/vamis/src/template-panel/`） | 按定稿只消费模板 `paramsToFormSchema`，不加载 `vamis-editor`，**这是正确边界，本规划不改它的定位**。可选增强仅在其内部字段类型映射上与契约 `valueType`/JSON Schema 纯映射共享基础工具函数（放 core 纯 `.ts`，不带面板 SFC） |
| 第 1 档：局部微调 `VamisNodeInspector` | `@maxid-open/vamis-editor/inspector`（`src/inspector/`） | **实测 4 个直接缺陷**（见下方清单），作为“偶尔微调组件属性”的主力工具，目前既吃不了 `BlockContract`，又对只读字段完全无编辑出口 |
| 第 2 档：完整结构重排 `VamisEditor`（懒加载） | `@maxid-open/vamis-editor/lazy`（`VamisLazyEditor.vue` 动态 `import('../VamisEditor.vue')`） | 画布、拖拽、区域占位、主题外观、API/remark 弹窗、源码面板均已可用（既有 80% 历史口径）；面板主链路 `Manager.buildPanels`（`manager.ts:736-791`）在插件产出 `panel` 后做契约组合（`owner?.contractPanelLayout === true` 或有 refs 才组合，`:759-785`），并记录诊断到 `manager`；高级重型子系统按 M6.5 豁免不前置 |

**`VamisNodeInspector` 实测问题清单（均经脚本/源码确认）**：

1. **独立闭包未注册 `event-editor`（及连带 `event-json-field`）**：
   - `registerRenderer({ type: 'event-editor', component: EventEditorRenderer })` 写在 `builtins.ts:611-615` 顶层。
   - 扩展规格 M6.2 明确要求 `./inspector` 静态闭包**不含 `builtins.ts`、`manager.ts`、`VamisEditor.vue`、`palette.ts` 等**，并有 AST 闭包测试锁定。
   - 实测：加载 `panel-special-controls.ts`（`SchemaControls.vue` 在真实运行中 import 它，注册主题/API/remark/`contract-property-readonly` 控件）与 `inspector/panel-body.ts`（连带 `list-items-control` 注册 `list-items-editor`）后，`list-items-editor`、`contract-property-readonly`、`theme-base-fields`、`api-config-control`、`css-code-editor` 均为 `hasRenderer() === true`，**唯独 `event-editor` 为 `false`**。
   - 而 `buildInspectorPanelModel` 为 `select`、`button` 等组件生成的 `body` 里都含 **1 个 `event-editor` 节点**（Events 页签存在）→ 宿主只 `import '@maxid-open/vamis-editor/inspector'` 时，事件页渲染的是未注册类型占位。
   - 连带问题：`event-json-field` 的 `registerEventControls()` 在 `EventSchemaForm.vue` 模块顶层执行（`EventSchemaForm.vue:16`），链路是 `builtins.ts` → `EventEditorRenderer.vue` → `EventEditor.vue`/`EventActionDialog.vue` → `EventSchemaForm.vue`，同样不在 Inspector 闭包内。
2. **传自定义 `properties` 时残留未解析的 `contract-style` 节点**：
   - `inspector/panel-body.ts:75-93` 的 `if (properties)` 分支调 `panelBodyForType(type, { composeContractProperties: false, composeContractStyles: false })` 拿原始布局，随后**只调 `composePropertyContractPanel`，从不调 `composeStyleContractPanel`**。
   - 实测对 `button` 传一个自定义 `properties`（覆盖属性场景），`model.body` 中残留 **2 个 `contract-style` 布局占位节点**（既非已注册渲染器，也未被展开为外观控件）。
3. **只读卡在 Inspector 里彻底改不了**：
   - 只读卡上的「打开源码」按钮依赖 `inject(EditorOpenNodeSourceKey, undefined)`（`ContractReadonlyPropertyControl.vue:21`）。
   - 全编辑器只有 `VamisEditor.vue:253` provide 了这个回调；`VamisNodeInspector.vue` **没有 provide，也没有源码编辑弹窗**，所以 Inspector 里所有只读卡的源码入口被禁用——602 个隐式只读位在第 1 档是“死只读”。
4. **3 个无 `PANEL_BUILDERS` 的组件在 Inspector 只剩单页签**：
   - `buildInspectorPanelModel` 对 `badge`、`toast`、`popOver` 走 `dedicatedRaw` 为空的契约兜底分支（`panel-body.ts:97-110`），`fallbackLayout` 只造 `properties` 页，实测三者 `tabs` 均为 `['properties']`（外观、事件页消失），与完整编辑器中 fallback 插件提供的「属性 + 外观 + 事件」形态不一致（`fallback-plugin.ts:78` 还自带 `event-editor`）。另外 M6.2 文档中「如 `page` 既不在 `PANEL_BUILDERS` 也无 `ComponentContract`」的举例已过时（`page` 现在两者都有）。
   - 还有双路径分叉：完整编辑器走 `Manager.buildPanels`（读 `owner.contractPanelLayout` 与 `node.schema`），`panelBodyForType`/`buildPanelBody` 内部自己组合一次，`buildInspectorPanelModel` 又写了一套三分支组合逻辑——三处组合规则不完全一致，后续改一处极易漂移。

### 3.9 自定义组件、`pro-*` 与物料/插槽边界

- `pro-*`（`pro-admin`/`pro-login`/`pro-page`/`pro-resource`）在通用设计器中直接编辑已有 2026-12-28 专门调研结论（OpenViking `notes/vamis-pro-designer-readiness-2026-12-28.md`）：编译器遇 `$$id` 抛 `UNSUPPORTED_PATTERN`、非白名单字段抛错、插槽不在 `CHILD_COLLECTION_KEYS`、挂载即触发路由守卫/`schemaUrl` fetch/全局主题副作用、`vamis-editor` 不依赖 `vamis-pro`。调研推荐**路线 A（作为模板物料拖入时编译为普通原生 Schema）优先**，壳类 `pro-admin` 可按参数面板处理，原生 `pro-*` 设计路线 B 需另立专项。
- 本规划**不把 `pro-*` 或特定业务系统规则硬塞进 `@maxid-open/vamis/contracts`**（遵守 vamis 通用性原则：禁止特定客户/业务接口、权限码、业务规则进入包源码或默认契约）。自定义组件/Block 进入三档设计器的通用通道是：**实例级渲染器注册（`renderers`/`env.rendererResolver`，E1 已有）+ 契约提供（`ComponentContract` 或 `BlockContract` 经公开 prop/宿主插件提供）+ 契约桥接器**。宿主扩展契约与内建契约走同一条解析链与优先级（宿主显式元数据 > 内建契约 > legacy 回退）。

### 3.10 门禁口径与文档状态漂移（为什么 CI 全绿还会有这些问题）

1. **契约计划 DoD 明文允许了当前的降级**：
   - 执行计划 §5.1 第 1 条写明「`custom`/`readonly` 复杂对象不字符串化、不写历史，只读入口可真实展开当前节点源码」——于是 601 个 `custom` 变只读卡也算过第 1 条；
   - 第 5 条允许「等效证明（基于通用升级夹具 + 本组件契约差量快照与真实面板注入）」替代真实组件 A/B；
   - §5.3 明确「不证明运行时逐字段消费与完整能力全集」「不证明事件真实派发与 payload」「AST 挂载不证明计算样式」。各批执行记录里不少确实补做了 Chromium 事件触发/计算样式测试（这些证据有效、应肯定），但**写入常驻自动门禁的只是契约元数据、字段去重、事件来源与 locale 结构**。
2. **漂移守卫不查的事**（`scripts/component-contract-drift.mjs`）：不查 `custom` 是否静默降级为只读、不查 `descriptionKey` 是否渲染、不查 `actions` 是否被消费、不查 `event-editor` 在 Inspector 是否注册、不查 `validateSchema`/补全是否用契约。
3. **`contract:plan:check` 当前已失败且原因脆弱**：实测运行 `pnpm contract:plan:check` 退出码 1，仅差 1 行（计划文件第 63 行）：实时扫描 `renderers/` 下 `.vue` 文件数由计划生成时的 **197** 变为当前工作区的 **201**（`useCustomStyle` 挂载仍是 18 个、映射行数未变）。这是审计摘要行硬编码了与契约无关的 `.vue` 文件总数所致——并发任务新增无关 `.vue` 就会卡住所有批次的 `--check`。且 `contract:plan` 按设计未接入根 `pnpm test`（§5.2 说明）。
4. **多份文档状态行落后于代码**（只列事实，不在本规划轮擅改其它并发任务文件，统一列入 D0 文档收口）：
   - CC 主规格第 4 行状态仍写「属性/样式契约、完整属性 A/B 升级与 B→A→B 保真、运行时组件语言包联动…为待实施设计」；§10 `CC-06` 标题/正文仍写「`page`/`crud` 待实施」（实测 158/158 token 事件已 `contract`）。
   - `docs/design/extend/editor.md` §0 写「已迁移组件由契约提供」正确，但 §2.2 面板管线段仍写「`input-text`/`page`/`crud` 仍来自 editor 内手写中文清单（CC-06 未迁）」「组件专有 `actions` 尚未迁入契约」「事件数据提示目前未消费契约 `dataSchema`」——后两句中 `actions` 零消费至今仍成立，但 `input-text`/`page`/`crud` 事件、`dataSchema` 只读变量提示已被后续工作改变，原文相互矛盾（同文件 §2.4 后半段写按钮来自契约、其它仍在手写）。§2.3 又写「Button 的 `iconClassName` 待迁部分」，与 §2.3 运行时挂载段「`Action.vue` 挂载 `iconClassName`」冲突。
   - 扩展架构 M2.3 写「`propsSchema` 已用于属性面板表单字段生成」，M6.2 写「`page` 不在 `PANEL_BUILDERS` 也无 `ComponentContract`」，均与代码现状不符。

---

## 4. 目标架构与契约扩展设计

### 4.1 设计原则（不可违反）

1. **双真源不变**：业务 Schema 是页面状态真源；组件契约是组件能力真源（CC §0）。面板修改只写用户改动的路径，撤销/重做/切语言/展开分组不写业务 Schema、不补 `defaultValue`。
2. **保持 `protocol: 1` 向后兼容扩展，不改 `valueType` 既有枚举含义**：本规划新增的契约字段全部是可选字段（`editor`、`valueModes`、`acceptsValues`、`slots`、`argsSchema` 等），符合 CC §0.2「可忽略的附加信息向后兼容」。旧版消费者遇到不认识的可选字段最坏只是继续只读降级，不会误解必需字段语义，因此**不升 `protocol: 2`，不在代码里按包版本号写分支**。
3. **控件语义进契约（纯 JSON），控件实现归编辑器**（修订 CC-D4 的落地方式）：
   - 契约新增可选 `editor?: PropertyEditorSpec`（纯 JSON：`kind` + 可序列化 `props`），**不含 Vue/React 组件引用、不含函数、不含硬编码中文 label**，用稳定 `kind`（如 `'options-source'`、`'formula-input'`）与 `labelKey`/`placeholderKey` 描述显示语义。
   - 编辑器侧建立 `registerPropertyControlAdapter(kind, factory)` 注册表，`factory` 把 `(prop, editorSpec, context)` 翻译成面板控件 Schema 节点（供 `SchemaRenderer`/`SchemaControls` 渲染）及其 `pipeIn`/`pipeOut`。
   - 布局 `ref.customField` **保留向后兼容**，但降级为“布局级显式覆盖”：契约没写 `editor`、而 ref 给了合法 `customField` 时走现有逻辑；契约写了 `editor` 时优先由契约驱动（ref 只能传白名单展示偏好如 `control`/`size`/`placeholderKey`，不能篡改契约值域与选项）。
   - **这样契约新增一个 `edit: 'custom'` + `editor: { kind: 'options-source' }` 的字段时，无需改 `panel-metadata.ts` 的 ref，就能自动获得结构化编辑器**——真正补上 CC-D11 缺失的一半。
4. **值模式与哨兵值分离**：把“运行时接受哪些表达式/结构形态”和“哪些是特殊字面量”分开建模，消灭 `accepts: ['string']` 这类混用。
5. **值属性与结构插槽分离**：`body`/`items`/`toolbar`/`actions` 等子 Schema 插槽走 `slots`（或公共插槽注册表）与 `regions`，属性页不再把它们渲染成只读卡。
6. **适配器控件复用 Vamis 现有渲染器与现有编辑器控件，遵守面板硬约束**：面板表单优先用 Vamis `SchemaRenderer` 渲染器与 `@maxid-open/vamis-ui` 原语；专用复合控件必须 `registerRenderer`（`panelCustomControl: true` 时用 `useValueHost().setValue` 写回），禁止裸 `<input>`/原生 `<select>` 拼装。带副作用/重依赖控件（完整 `VamisEditor`、Monaco）**不得**进入 `./inspector` 静态首屏闭包。
7. **一份规范化能力模型，投影给所有消费者**：面板（三档共用一条组装管线）、`validateSchema`、YAML/JSON 补全、AI/工具查询从同一解析结果派生；宿主显式 `[]` 接管在各消费者中都不被回退重新填满。
8. **守住包边界与通用性**：
   - 方向仍为 `vamis-editor → vamis → vamis-core`，`vamis-core` 不 import `vamis`/`vamis-editor`；`./contracts` 纯入口不 import SFC、不注册 locale、不拉 `register.ts`。
   - `./inspector` 闭包继续不含 `manager.ts`、`builtins.ts`、`palette.ts`、`VamisEditor.vue`、`EditorSourcePanel.vue`、`MiniEditor.vue`（`MiniEditor.vue` 实测就是 `<VamisEditor mini>` 包装，引入它会拖入整个完整编辑器！）以及 `EditorSubRendererPicker.vue`（实测其 import `./palette`，会违反 `palette.ts` 闭包禁令——如要复用其选择 UI 需先剥离对 `palette.ts` 的运行时依赖并用 AST 测试验证）。
   - 不写任何特定后端接口、权限码、客户业务词进源码或默认契约。

### 4.2 目标数据流

```mermaid
flowchart LR
  subgraph sources["能力事实来源"]
    cc["内建组件契约 ComponentContract<br/>@maxid-open/vamis/contracts（protocol: 1）"]
    bc["自定义 Block 契约 BlockContract<br/>propsSchema / slots / events / actions"]
    host["宿主插件/显式元数据覆盖<br/>（含 [] 显式接管与动态函数）"]
  end

  subgraph normalize["纯数据解析与桥接层（零 SFC / 零 locale 副作用）"]
    nc["NormalizedCapabilityModel<br/>properties + editor / valueModes<br/>slots / styles / events / actions"]
    bridge["桥接纯函数<br/>blockContractToNormalized<br/>componentContractToValidationEntry"]
    cc --> nc
    bc --> bridge --> nc
    host --> nc
  end

  subgraph editorLayer["编辑器适配层（@maxid-open/vamis-editor）"]
    pa["属性控件适配器注册表<br/>kind → 面板 Schema 节点 + pipeIn/pipeOut"]
    aa["动作解析器与目标组件动作面板<br/>resolveComponentActions(target) + argsSchema"]
    pipe["统一面板组装 composeContractPanelForTarget<br/>（供 Manager / buildPanelBody / Inspector 共用）"]
    pa --> pipe
    aa --> pipe
  end

  nc --> pipe
  nc --> pa
  nc --> aa

  subgraph consumers["消费者（各自按需加载）"]
    t1["第 1 档 VamisNodeInspector"]
    t2["第 2 档 VamisEditor"]
    vs["core validateSchema"]
    sc["YAML / JSON 补全与悬停文档"]
    ai["AI / 宿主工具契约查询"]
  end

  pipe --> t1
  pipe --> t2
  bridge --> vs
  nc -.->|经 core 契约目录发布接口，不反向 import vamis| sc
  nc --> ai

  t1 --> schema["业务 Schema（唯一页面状态真源）"]
  t2 --> schema
  vs --> schema
  schema --> runtime["运行时真实行为 / 计算样式 / 事件 payload 验收"]
```

### 4.3 契约模型扩展（`protocol: 1` 新增可选字段）

#### 4.3.1 `ComponentPropertyContract` 扩展

```ts
// 类型放在纯类型文件中（见 §4.6 包归属），以下为契约结构示意
export type PropertyValueMode =
  | 'literal'      // 字面值（默认）
  | 'expression'   // 支持 ${...} 或公式表达式，如 visibleOn、childrenAddable、activePage
  | 'template'     // 支持模板字符串，如 label、onText、url
  | 'api'          // 支持 API 对象/URL 字符串
  | 'options'      // 支持选项数组或选项源
  | 'schema'       // 支持 SchemaObject / SchemaObject[] 结构值
  | 'code'         // 代码/脚本文本（受 trusted 约束提示）

export interface PropertyEditorSpec {
  readonly kind: string  // 稳定控件语义标识，如 'text' | 'number' | 'select' | 'formula-input' | 'options-source' | ...
  /** 可序列化的纯数据参数（单位、模式、关联字段名等），禁止放函数/Vue 组件/中文展示文案 */
  readonly props?: Readonly<Record<string, string | number | boolean | null | readonly string[] | Record<string, unknown>>>
}

export interface ComponentPropertyContract {
  // ……既有字段全部保持原类型与语义不变……
  name: string
  labelKey: string
  valueType: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'schema'
  edit: 'auto' | 'custom' | 'readonly'
  // 新增可选字段：
  /** 除 valueType 外运行时接受值形态；未提供时默认 ['literal']（兼容旧契约） */
  valueModes?: readonly PropertyValueMode[]
  /** 额外合法字面量哨兵值（如 label 的 false、filterTogglable 的 true/false）；取代旧 accepts 的哨兵用法 */
  acceptsValues?: readonly ComponentContractScalar[]
  /** 声明式编辑器控件描述；edit: 'custom' 配上它后无需在布局 ref 写 customField 即可自动出控件 */
  editor?: PropertyEditorSpec
  /** 仅 edit: 'readonly' 或显式声明不可在设计器编辑的字段使用；必须给稳定 reasonKey（词包键）说明原因 */
  readonlyReasonKey?: string
  /** 结构插槽标记：true 时该字段表示子 Schema 插槽，不参与普通标量 auto，也不生成只读卡，而由 slots/区域通道接管 */
  isSlot?: boolean
}
```

迁移与兼容规则：

- **`accepts` 旧字段保留读取但不扩用**：继续把 `accepts.includes(false)` 当作 `acceptsValues` 包含 `false` 的兼容来源；在 `validateContract` 中新增开发期诊断：当 `accepts` 中出现字符串 `'string'`/`'boolean'`/`'number'`/`'object'`/`'array'`/`'schema'` 且本意是“接受该值形态”时给出迁移警告（通过一次性清理脚本把这些条目迁到 `valueModes`/`acceptsValues`，再开硬门禁）。`accepts` 不直接改语义、避免破坏已发布宿主用法。
- **`edit` 与 `editor` 的关系**：
  - `edit: 'auto'` 且未写 `editor`：走现有 `auto` 标量适配器，但必须支持 `valueModes`（例如 `valueType: 'number', valueModes: ['literal','expression']` 遇到 `'${page}'` 时自动改用带公式入口的输入框并保留原字符串，遇普通数字仍用数字控件或允许公式切换）。
  - `edit: 'auto'` 且写了 `editor`：`editor` 给出更合适的默认控件（如 `source` 用 `options-source`），仍允许自动收集。
  - `edit: 'custom'` 且写了 `editor`：组合器直接用 `editor.kind` 查适配器生成控件（`customField` 不再需要）；**找不到该 `kind` 的已注册适配器时，必须产出 `diagnostics`（`[property.editor.unsupportedKind]`）并按降级策略处理**，不再无声无息塞只读卡。
  - `edit: 'readonly'`：必须同时提供 `readonlyReasonKey`；面板显示只读卡时展示具体原因（而非笼统的“不支持编辑”）+ 源码编辑入口。
- **只读降级的新铁律（替代旧 DoD 第 1 条）**：除了 `edit: 'readonly'` 或显式配置 `exclude` 的字段，**任何契约属性在支持当前 `valueModes` 适配器存在的情况下都不得变成只读卡**；确实暂不支持而需要过渡的字段，必须在审计基线清单中按 `canonical.field` 显式登记（`legacyReadonlyBaseline`），**数量只减不增**，新增未登记只读卡直接让门禁失败。

#### 4.3.2 `slots`（结构插槽）进入契约或统一结构描述

借鉴 `BlockSlotContract`（`block-types.ts`）与 Amis `regions`，新增可选 `slots` 字段，使插槽与属性分离：

```ts
export interface ComponentSlotContract {
  /** Schema 子树所在键，如 'body'、'toolbar'、'columns'、'actions'，或嵌套路径（如 columns[].body 需由解析器显式支持路径模板） */
  readonly name: string
  readonly labelKey: string
  readonly acceptTypes?: readonly string[]  // 允许拖入/选择的子组件 type，缺省为不限（按运行时语义）
  readonly multiple?: boolean               // 数组区域 true；单 Schema 插槽 false
  readonly minItems?: number
  readonly maxItems?: number
  readonly canRemove?: boolean
}
```

- `ComponentContract` 增加 `slots?: readonly ComponentSlotContract[]`；`BlockContract.slots` 经桥接器（补 `labelKey` 或由 `BlockSlotContract.label` 直传显示字符串，宿主字符串保持不强制翻译，守 CC §8.1 普通字符串兼容）归一化成同一结构。
- 对现有 `properties` 中 `isSlot: true` 或已列入 `slots` 的字段（如 `body` 22 个只读项、`actions`、`toolbar`）：组合属性面板时**不再生成 `other-properties` 只读卡**；改在属性页底部（或区域面板）渲染一个轻量「区域定位」项（显示区域名 + 子节点数 + 「在大纲/画布中选中编辑」按钮；Inspector 中发 `select-path` 事件或打开子节点弹层表单，不内嵌完整 `VamisEditor`）。
- 插槽约束（`acceptTypes`、`minItems`/`maxItems`）同步提供给画布拖拽投放校验、右键菜单「添加子组件」过滤和 `validateSchema`（`validateSchema` 现已支持 `COMMON_SLOT_KEYS` 与 `extraSlots`，对齐 `slotSet` 即可）。**注意 `schema-path.ts` 的 `CHILD_COLLECTION_KEYS` 是全局静态集合**（`pro-*` 调研已暴露自定义插槽如 `query`/`left`/`tree` 不被 `manager.refreshNodes` 索引的问题）：要让自定义插槽参与节点树索引与路径写回，需为 `manager` 的节点索引增加“按当前节点 type 从契约 `slots` 动态收集额外子键（含 `pages[].schema` 这类模板键的显式路径描述）”的能力，并在计划中标明数组下标写回稳定性（不能靠路径猜，复用节点对象/`$$id` 会话内映射定位，导出剥离）。

#### 4.3.3 `ComponentActionContract` 扩展

对齐 Amis `RendererPluginAction` 但**全部保持可序列化纯数据**（不写函数 `descDetail` 进契约）：

```ts
export interface ComponentActionContract {
  actionType: string                 // 对应 doAction 接收的 actionType（如 'reload'、'submitQuickEdit'、'goto-image'）
  actionLabel: string                // 内建契约存 labelKey；宿主普通字符串兼容
  description?: string               // 内建契约存 descriptionKey
  /** 参数表单字段（复用属性契约结构或表单 Schema 节点，见下方取舍） */
  args?: readonly ComponentPropertyContract[]
  /** 目标组件约束：允许接收该动作的组件类型，'*' 或缺省表示不限（用于外层 'component' 入口筛目标） */
  supportComponents?: readonly string[] | '*'
  /** 属于本动作专属参数、切换动作时需要清理的参数 key 白名单（对应 Amis innerArgs 思路） */
  innerArgs?: readonly string[]
  /** 可序列化摘要模板，如 '跳转到第 ${args.index} 步'，只用稳定插值，不执行函数 */
  summaryTemplateKey?: string
  /** 动作出参结构（供后续动作的数据映射/变量提示），与事件 dataSchema 同构为数组 */
  outputVarDataSchema?: readonly Record<string, unknown>[]
  types?: readonly string[]          // 场景 type 过滤（复用 selectContractProperties 同款过滤规则）
}
```

参数表单格式取舍（关键决策）：

- `ComponentActionContract.args` 采用 **`ComponentPropertyContract[]`（复用属性契约 + `editor` 控件描述）**，而不是直接存 Amis `SchemaObject` 树。理由：① 直接复用属性适配器（公式框、API 控件、选项源、开关扩展、`switch-more`）无需另写一套 `actionFieldSchema` 6 分支；② 天然带 `labelKey`/`valueType`/`valueModes`，`validateSchema` 也能用同一模型校验动作 `args`；③ 与 Amis `schema`（JSON Schema 控件树）之间的差异由 editor 布局层负责少量布局包裹，不污染契约纯能力。
- 对 `BlockActionContract.argsSchema`（JSON Schema 对象）：由统一桥接纯函数 `jsonSchemaToPropertyContracts(jsonSchema)` 转成 `ComponentPropertyContract[]`（支持 JSON Schema 常用子集：`type`（含 `string|number|boolean|object|array` 联合数组）、`properties`、`required`、`enum`、`default`、`title`/`description`、`items`、`enum` 值标签映射），同时提供反向 `propertyContractsToJsonSchema` 供 `validateSchema` 校验 `args`。
- 对函数型 `descDetail` 和 `actions(schema)` 动态事件：契约内不放函数；宿主 `BasePlugin` 插件层继续允许 `events(schema)`/函数钩子（现有编辑器协议兼容），内建契约保持纯数据。宿主插件 `RendererPluginAction`（`plugin.ts` 现有类型）若带 `schema` 字段，由 editor 侧桥接为表单节点渲染或直接使用（明确 `props.schema` 来自可信宿主代码、不来自不可信远程 JSON）。

#### 4.3.4 物料与插槽元数据是否进契约的边界

- **进契约索引查询结果（但保持渲染器 `contract` 对象纯粹）**：`ComponentContract` 保持能力描述；物料 `name`/`icon`/`description`/`docLink`/`scaffold`/`previewSchema`/`scaffolds` 属于“编辑器物料定义”，**不必塞进 `ComponentContract` 迫使运行时包背物料 JSON**，而是扩展 `editor` 的插件协议：`BasePlugin` 增加可选 `contractType?: string`（指定本插件对应哪个契约 canonical，例如 `button` 插件指向 `action` 契约但拥有 `button` 场景 scaffold），并提供 `createPluginFromContract(contract, materialMeta)` 工厂，让新增内置/自定义组件时插件与物料引用同一契约，不再在 `builtins.ts` 复制 `events`/`actions`/`type` 清单。
- `palette` 物料展示继续读插件 `name`/`icon`/`scaffold`（已有机制），但漂移守卫新增“有契约组件的物料插件 `events`/`actions`/`properties` 来源必须是契约或宿主显式覆盖”检查。`builtins.ts` 现有的 113 项物料与预览图不必为了“全塞进契约”推翻重做（避免无收益大改）。

### 4.4 编辑器统一面板组装与控件适配器

#### 4.4.1 收敛三条面板组装路径为一个纯函数

目前三处各自组合：`Manager.buildPanels`（`manager.ts:753-787`）、`buildPanelBody`（`panel-metadata.ts:6687-6731`）、`buildInspectorPanelModel`（`inspector/panel-body.ts:67-119`）。

目标：抽出纯函数（放在 `src/panel-compose.ts`，不依赖 Vue SFC，不直接依赖 `manager.ts` 类型值——如需类型用 `import type`）：

```ts
export interface ComposeContractPanelForTargetInput {
  type: string                       // 请求的真实 type（不被 PANEL_ALIASES 提前覆盖）
  schema: SchemaObject
  mode: 'full' | 'inspector'         // full = 属性/外观/事件等完整页签；inspector = 同一管线产物的消费方
  rawLayout?: SchemaObject[]         // 专用原始布局（内部由 hasDedicatedPanel 或传入 builder 决定）
  getHostProperties?: ...
  getHostStyles?: ...
  getHostEvents?: ...
  exclude?: readonly string[]
  excludeStyles?: readonly string[]
  translate?: TranslateFn
  strict?: boolean
}
// 输出：{ body, tabs, diagnostics: ComponentContractDiagnostic[] }，并返回原始未组合诊断供 Manager/Inspector 记录
```

- `Manager.buildPanels`：把 `composeContractPanelForTarget` 应用于插件产出的 panel `body`（或统一让内建插件输出 `contractPanelLayout` 原始槽位），`resolved` 传入的类型恒为请求 `node.schema.type`（保留动态场景）；保留宿主自定义整份 `panelBody` 且不含 refs/未标 `contractPanelLayout` 时不强插自动字段的兼容规则。
- `buildPanelBody(type, options)`：内部调用 `composeContractPanelForTarget`，布局查找键仍用 `PANEL_ALIASES[type] || type`，但**契约解析与组合 `type` 一律传原始请求 `type`**（修掉 §3.4 的潜在场景筛错隐患）；保留旧返回类型 `SchemaObject[] | undefined`，同时导出 `buildPanelBodyWithDiagnostics`（或在 options 增可选 `onDiagnostics`）使 `buildPanelBody` 不再吞掉组合 `diagnostics`。
- `buildInspectorPanelModel`：直接调用同一函数（`mode: 'inspector'`），**删除自己的三分支拼装代码**，从而自动消除 `properties` 分支残留 `contract-style` 的问题；对无专用 builder 的类型（`badge`/`toast`/`popover`）也走与 `fallback-plugin` 一致的默认页签骨架（含外观组与事件页，事件为空时再按 §4.4.3 规则隐藏空事件页），保证第 1 档与第 2 档字段集一致。

#### 4.4.2 属性控件适配器注册表与首批适配器词表

解析优先级（与 CC-D7 宿主优先一致，并细化到控件层）：

```text
ref 显式 customField 覆盖（仅当契约未提供 editor 时；若契约提供 editor 则只取 ref 的白名单展示偏好）
  → 契约 prop.editor.kind 对应适配器（内建默认注册表 + 宿主 registerPropertyControlAdapter 覆盖）
  → edit: 'auto' 的标量/表达式自适应适配器
  → edit: 'readonly' 显式只读卡（带 readonlyReasonKey）
  → 未覆盖且未登记 legacyReadonlyBaseline：产出非致命降级控件（完整编辑器可打开源码/字段 JSON 弹窗编辑；Inspector 打开内置字段编辑弹窗）+ 写诊断，开发/CI strict 报错
```

适配器统一签名：

```ts
export interface PropertyControlAdapterContext {
  readonly schema?: SchemaObject            // 当前业务节点（只读快照用于显隐/场景判断，不写）
  readonly translate: TranslateFn
  readonly mode: 'full' | 'inspector'
}

export type PropertyControlAdapter = (
  prop: ComponentPropertyContract,
  spec: PropertyEditorSpec | undefined,
  ctx: PropertyControlAdapterContext,
) => { node: SchemaObject; pipeIn?: (v: unknown, d?: unknown) => unknown; pipeOut?: (v: unknown, d?: unknown) => unknown } | null
```

**铁律（吸收 `lessons.mdc:2195-2204` 血泪教训）**：

- 组合器**绝不调用** `pipeIn`/`pipeOut` 或任何管道函数（不在组合期探测值），只把函数引用透传到生成节点；`pipeIn`/`pipeOut` 只在 `SchemaControls.buildPanelData` / `convertPanelWriteValue` 各执行一次。测试断言“面板打开一次，某 ref 的 `pipeIn` 计数恰好 1、切语言/切 tab 不额外执行”。
- 适配器产出的普通字段节点不写 `panelCustomControl: true`（交给 `SchemaControls` 统一 `buildPanelData`/`convertPanelWriteValue` 和 `pipeIn`/`pipeOut`）；若是自带复杂交互的 `registerRenderer` 专用面板控件（如 `options-source` 多模式复合框），设 `panelCustomControl: true` 并在组件内用 `useValueHost().setValue(name, next)` 写回**已转换好的业务值**（此时不再经过 `convertPanelWriteValue` 的 `pipeIn/pipeOut`——`SchemaControls.vue:107` 对 `panelCustomControl` 原样放行，所以适配器必须二选一，不能两边都转导致二次转换！）。规划明确：**优先产非 `panelCustomControl` 的标准控件 Schema + `pipeIn`/`pipeOut`**，只有交互超出表单控件边界时才用 `panelCustomControl` 并在适配器内部自管转换、加双写防护测试。
- `acceptsValues` 含 `false`/`0`/`null`/`''` 的字段用显式 `pipeIn`/`pipeOut` 处理哨兵；清空字符串只有在契约允许空串哨兵时才配 `__editorKeepEmptyString: true`（现有机制保留），否则清空删键。

首批内建 `kind` 词表与 Amis 对照、Vamis 复用载体如下（按 D1–D3 分批交付）：

| `kind` | Amis 对照 | 覆盖的 Vamis 高频痛点字段 | Vamis 实现/复用方案 | 阶段 |
|---|---|---|---|---|
| `text` / `textarea` / `number` / `switch` / `select` | `input-text` / `textarea` / `switch` / `select` | 现有 `auto` 3,484 项 + `labelWidth` 59 项（`labelWidth` 可用带单位/预设 `'auto'` 选项的 `text-with-presets`，或直接支持 `valueModes: ['literal']` 文本框 + `acceptsValues: ['auto']`） | 现有 `propertyControlForContract` 收敛为首批适配器；补 `description`（`descriptionKey`）、`placeholderKey`、`clearable`、整数精度；`labelWidth` 改 `edit: 'auto'` 或 `editor.kind: 'width-input'` | D1 |
| `formula-input` / `formula-textarea` | `ae-formulaControl` / `ae-textareaFormulaControl` / `valueFormula` | 所有 `valueModes` 含 `expression`/`template` 的字段：`visibleOn`、`disabledOn`、`requiredOn`、`activePage`（`'${page}'`）、`perPage`、`enableFieldSetStyle`（`'${...}'`）、`disabledDate`（9 处只读）、`label` 模板等 | Vamis 已有 `input-formula` 运行时组件（`InputFormula.vue` / `InputFormula.meta.ts` type `'input-formula'`）与公式编辑器基础。封装轻量面板控件适配器（普通输入 + “公式”按钮打开公式弹层，弹层复用 `input-formula` 或 core 公式编辑器能力 + 当前数据域变量树）；弹层用懒加载/`v-if` 按需挂载，不阻塞 Inspector 首屏 | D1 |
| `options-source` | `ae-optionControl` / `optionControlV2` / `source` / `sourceBindControl` | `source`（字符串 URL / API 对象 / `${items}` 联合，解决 `select.source` 遇对象只读）、`options`（接管 26 处手写 `list-items-editor` 与 3 处只读 `options`）、`autoComplete`/`leftOptions`/`searchResultColumns` 等选项源相关字段 | 三模式复合控件（注册为 `panelCustomControl` 渲染器）：「静态选项」（复用现有 `ListItemsEditor.vue`，通过统一适配器开放 `list-items-editor` 子字段配置）/「接口获取」（复用 `ApiConfigControl.vue`，写回 `source` 或按 `props.targetField` 写 `source`）/「变量表达式」（复用 `formula-input` 模式写 `${...}`）。`pipeIn` 按当前 `schema` 中 `options` 与 `source` 的分布决定显示哪个模式，切换模式只在用户确认后写目标键并清理互斥键（一次原子历史） | D1 |
| `switch-more` | `ae-switch-more`（`SwitchMoreControl.tsx`） | `horizontal`（62 个只读：开关/简单布局 + 展开 `{left/right/justify/...}`）、`loadingConfig`（8）、`badge`（4）、`overflowTagPopover`（2）、二次确认（`confirmText`/`confirmTitle` 组合）、`tooltip`（`string`/`object`/`false`）等 | 开关 + 「设置」弹层（vamis-ui `VamisSwitch` + `Dialog` + `SchemaRenderer`）。`props.subFields` 声明子字段（复用 `ComponentPropertyContract[]` 描述，名称可以是 `horizontal.left` 这类点路径由 `setByPathCopy` 写回），主开关控制目标字段是否启用/删除；支持「多字段平铺组」模式（如 `confirmText`+`confirmTitle`）通过**批量原子写回接口**（见 §4.5 风险条）一次提交 | D1 |
| `kv-mapping` | KV/映射模板、`keyValueMapControl`（`ae-keyValueMapControl`） | `autoFill`（61 个只读，字段映射）、`validationErrors`（61 个只读，规则→提示文案映射）、`messages`（2）、其它 `Record<string, string>` 字段 | **直接复用已有 `KvDataEditor.vue`（`kv-data-editor`）**：把它纳入适配器（经 `editor: { kind: 'kv-mapping', props: { valueMode: 'text' \| 'expression', allowNested: false } }` 驱动）。`kv-data-editor` 现有过滤 `$` 键与增量合并数据域逻辑已验证（lessons 2161），只需适配 `ValueHost` 或点路径写回目标字段；为兼容现有 `kv-data-editor` 行为，优先以 `panelCustomControl` 自管写回并做单测锁定不污染同对象其它键 | D1（极小成本、立清 122+ 个只读实例） |
| `sub-schema` / `schema-ref` | `combo-container` / `inputBody` / 子组件编辑 | `staticSchema`（60 个只读）、`menuTpl`/`valueTpl`/`expandIcon`（11 个）、`itemSchema`（3）、`clickAction` 内嵌结构或 `dialog.body` 类字段 | **轻量子 Schema 编辑面板**（不引入 `MiniEditor`/`VamisEditor`）：① 展示当前子 Schema 类型/摘要 + 「选择组件类型」下拉（候选来自编辑器纯数据物料清单投影，Inspector 模式可由宿主传 `availableTypes` 或从已注册 `RENDERER_DEFS`/core 纯目录取轻量列表，**不 import `builtins.ts`/`palette.ts`**）；② 选中类型后用本契约解析器**递归构建该子组件自身的简化 Inspector 字段组**（或懒加载内嵌一层 `SchemaControls` 编辑关键字段）+「编辑 JSON/YAML 源码」弹窗兜底；③ 完整编辑器模式下额外提供「在画布中编辑此子组件」按钮（通过 provide/inject 回调定位画布子节点并选中，回调在 Inspector 无回调时不渲染该按钮）。循环深度上限保护（如最多下钻 2 层，更深走源码弹窗） | D1（基础版：源码弹窗 + 类型选择）→ D3（递归字段组增强） |
| `validation-rules` | `ae-validationControl` / `validator.tsx` `Validators` | `validations`（61 个只读） | 轻量规则列表（非重型规则构建器）：常用规则开关/列表（`isRequired`、`isEmail`、`isUrl`、`isNumeric`、`isInt`、`minLength`/`maxLength`、`minimum`/`maximum`、`matchRegexp` 等——**具体键名必须以 Vamis core 运行时实际支持的校验器注册表为准逐一核对，未实现的键不出现在可选列表**）+ 参数小表单 + 自定义表达式项；`pipeIn`/`pipeOut` 处理 Vamis 运行时 `validations` 的字符串/对象混合格式（先核运行时格式） | D3 |
| `array-items`（基于 `list-items-editor` 泛化） | `ae-listItemControl` / `ae-columnControl` / `ae-timelineItemControl` | `shortcuts`（9 个日期快捷项只读）、`columns`（7 个列配置只读）、`searchResultColumns`/`leftOptions`（各 5）、`ranges`（5）、`itemActions`/`addControls`/`editControls` 等 | 把 `customField` 白名单里的硬编码 `if` 链改为适配器，**正式支持 `list-items-editor`**（现有 `ListItemsEditor.vue` 支持 `fields`/`itemSchema` 行字段配置、`min/max`、拖拽排序——核实其 props 后开放配置）；对 `shortcuts`/`ranges` 配置 `{label, value}` 行字段，对 `columns` 配置 `{label, name, type, ...}` 行字段并支持「编辑该列在画布中的属性」跳转 | D2/D3 |
| `action-config`（属性内的动作/行为配置） | `ae-actionApiControl` / `field-setting` 动作项 | `action` 的 `onClick`、`nextCondition`、`reload` 行为配置等 | 复用统一事件动作配置面板（打开 `EventActionDialog` 编辑 `action` 对象而非 `onEvent` 字典，或提供动作列表 Schema 编辑器） | D2 |
| `icon` / `color` / `code` | `icon` 模板 / `theme:colorPicker` / `code` 编辑 | `icon`（当前部分 `string` `auto` 手输类名）、`color` 值、代码字段 | `input-color`（Vamis 已有运行时组件）适配为纯值写回；`icon` 输入 + 实时 `<i class>` 预览（图标字体已在 `vamis-ui`/全局 CSS，无需重型图标库选择器即可先做输入预览，图标库选择面板按需 P3） | D2/D3 |

对 `customField` 白名单的直接扩容：在 D1 第一步就先把适配器机制做好并注册 `list-items-editor`、`kv-data-editor` 适配器，替代 `customFieldControlForContract` 里硬编码 6 种类型的 `if` 判断。对于 ref 传了 `customField.type` 属于已注册面板专用渲染器（经 `hasRenderer(type)` 为真且带显式注册标记）的场景，允许通过白名单适配器透传，不再每加一种现有控件就改 `property-contract.ts` 的 `if` 分支（安全边界：仍只接受**显式注册到“面板安全控件集合”**的类型，不能对任意运行时渲染器放开 `customField`——防止把 `page`/`form`/`dialog` 等业务容器塞进属性页造成嵌套 Form/Scope 污染！这是包与运行时隔离的红线）。

#### 4.4.3 事件页与公共字段收敛

- **空事件页自动收起**：完成事件解析（含宿主 `events(schema)` 与 `includeGeneric` 策略）后，若解析出的事件数组长度为 `0`（如当前 `hidden`/`uuid`/`formitem`/`options`/`badge`/`formula`/`popOver`/`toast` 8 个 type），且宿主未显式要求在 `panelBody` 中固定展示 `event-editor`（可通过插件 `showEmptyEventTab?: boolean` 显式覆盖，默认 `false`），组合器从页签中移除 `__editorId === 'events'` 的空页签（稳定 ID 不影响其它 tab 的 `rightTab`/展开状态；若当前 `rightTab` 正指向被移除页，回退到第一个可用 tab 且不写业务历史）。注意核对这 8 个类型在 Amis 运行时是否真的没有用户可绑定事件（尤其 `badge`/`popOver` 在 Amis 是否仅有通用鼠标事件）：如果 Amis 有通用事件而 Vamis 契约 `events: []` 是有意不开放，则按契约真源隐藏空事件页并在契约说明原因；若属于契约漏迁通用事件，则按运行时真实派发补契约而非隐藏。
- **公共状态与公共外观字段显式 owner 化**：
  - `commonStateGroup` 不再手写同名 `switch`/`input-text` 去“压制”契约 `visible`/`visibleOn`/`disabled`；改为对契约中存在的字段输出 `contract-property` ref（带 `commonState` 分组上下文或放到 `state` 组内），契约里确实没有这些字段的宿主自定义类型再回退通用控件。这样 `visible`/`visibleOn` 的 `labelKey`、表达式模式（`valueModes: ['expression']`）和 `placeholder` 都来自契约。
  - 非属性类通用字段（`className`、`style.width/height/background/color`）归入**公共样式构建器**（见 §4.4.4），并给节点打显式标记（如 `__editorCommonField: true`），使组合器的冲突检查区分“已声明 owner 的公共字段”（允许共存、不报手写冲突）与“未声明的手写重复字段”（报诊断）。`isHandWrittenField` 对 `__editorCommonField` 不再走 `handWritten` 静默压制契约的逻辑。
- **嵌套/特殊路径与 `bindPath` 冲突检查**：冲突检查同时检查 `name`（契约键）与实际生效的 `bindPath`（面板写入路径），两个不同契约属性若映射到同一个 `bindPath` 且无显式 `allowSharedBindPath` 声明则报错；auto-collect 遇 `handWritten` 同名若对方无 `__editorCommonField`/显式 `exclude` 则记录诊断（避免静默丢契约字段）。

#### 4.4.4 外观与样式契约配套（与 `themeCss` 区域键严格分通道）

1. **通道 A：`themeCss` / `wrapperCustomStyle` 契约区域**（现有 `ComponentStyleContract`）：
   - 保留 `className` 作为 `themeCss` 区域键的既有定义（不改名、避免全量迁移破坏）。
   - 针对 133 个 `styles: []` canonical，制定**按证据补齐而非凑数**的规则：只当源码核实存在真实挂载（组件自身 `useCustomStyle`，或共享 `CustomStyle` 管道的 `classNames` 映射/FormItem 壳消费点）且尚未在契约 `styles` 声明的区域，才补入 `styles` 并把外观页对应手写 `themeBaseGroup` 换成 `contract-style` ref 或交 `autoCollect`；运行时未挂载的保持 `styles: []`，若组件 Amis 文档要求 `themeCss` 而运行时未接，记到该组件运行时 TODO 任务卡，不在设计器侧伪造 `styles` 让面板写了不生效。
   - 注意漂移守卫的静态扫描口径升级：`component-contract-plan.mjs` 目前只看 SFC 里有没有直接 `useCustomStyle`（扫描出仅 18 个 `.vue` 调用、`运行挂` 20 行），对经共享 `CustomStyle.vue`/`classNames` 常量映射或 FormItem 壳间接挂载的情况容易列入 `待核` 或漏判；补齐样式契约时以「运行时实际生成 `<style>` 规则 + Chromium `getComputedStyle` 生效」为准，AST 仅作辅助索引。
2. **通道 B：行内 `style`、类名与布局定位（与 `themeCss` 分开建模）**：
   - 扩展 `ComponentStyleContract` 或新增 `ComponentLayoutContract`？**建议新增独立可选 `layout?: ComponentLayoutStyleContract` 或在 editor 侧提供统一 `styleFields` 构建器，不把行内样式塞进 `styles[].className`**。推荐最小方案：在契约层新增可选 `styleProperties?: readonly StylePropertyContract[]`（或复用 `properties` 中 `bindPath` 写 `style.*` 的字段并由公共外观组引用——二选一，本规划选定后者更简洁）：
     - **选定方案**：行内 `style.width`/`style.height`/`style.background`/`style.color` 与 `className` 作为**编辑器公共外观片段 `commonAppearanceGroups`**（带稳定 `__editorId`、`Editor.style.*` 公共词包 key、白名单展示配置），由共享构建器生成，替代散在各 builder 的 292 个手写中文 label `theme-color-control` 和手写 `style.width` `input-text`；需要特殊尺寸/布局控件的组件在 `layout` ref 里声明 `extra` 或专用组（对齐 Amis `layout:*` 的 `originPosition`/`width`/`height`/`overflow` 常用子集，仅当运行时 `style` 透传真实生效才显示）。
     - 这样既避免混淆 `themeCss` 区域键，又把手写中文 label 与重复外观代码收敛到一处。
3. **样式面板验收**：所有从契约生成或经公共外观片段生成的外观控件，在对应批次验收中必须实测「面板修改 → `themeCss`/`wrapperCustomStyle`/`style` 目标键正确（`pipeIn`/`pipeOut` 各一次）→ 画布目标 DOM `getComputedStyle` 变化 → undo/redo 恢复 → 深色/切语言不污染 Schema」。

### 4.5 专有动作目标链与动作参数表单（D2 核心）

#### 4.5.1 解析链（纯函数，宿主优先）

```ts
resolveEditorActions(options: {
  type: string                 // 被操作的目标组件 type
  schema?: SchemaObject        // 目标组件 schema
  getHostActions?: (type: string) => HostActionSource | undefined // 宿主插件显式 actions（含函数与 [] 接管）
  includeCommonComponentActions?: boolean // 是否追加按运行时能力开放的通用组件动作
}): { source: 'host' | 'contract' | 'none' | 'unsupported'; actions: EditorActionOption[]; diagnostics: ComponentContractDiagnostic[] }
```

优先级：请求目标 type 的宿主显式 `actions`（`undefined` 下探、`[]` 显式空接管、函数按 `schema` 求值）→ 规范 canonical 宿主显式 `actions` → 内建契约 `selectContractActions(contract, type, schema)`（按 `types` 过滤，与属性/事件同规则）→ 空列表（专有动作不回退到别的组件清单）。若契约返回 `unsupported`：返回 `[]` + 诊断，不从 legacy 造能力。

在 `EditorManager` 与 `EventEditorRenderer` 侧：

- `manager.ts` 保留现有 `pluginActions` 作为宿主插件层来源，但 `getPluginActions(rendererName)` 返回值为 `undefined`（插件未接管）时**下探到 `resolveEditorActions` 查契约 `actions`**（而不是现在插件没写 `actions` 就返回 `undefined` 后完全不用契约）；显式 `[]` 时返回 `[]` 不回落契约。注意 CC §7.1 规则：内建 `builtins.ts` 若给插件预填了静态 `actions`，要像 `markBuiltinPluginEvents` 一样标记为内建预填，**不冒充宿主显式覆盖**，避免内建空数组挡住契约 `actions`。
- **区分“源组件事件列表”与“目标组件专有动作列表”**：
  - `EventEditorRenderer` 的 `events` 继续按源节点取 `getPluginEvents`（当前契约事件链已通）。
  - 动作弹窗左侧树与参数表单改为两层结构（UI 外观对齐 Amis 动作配置弹窗，不改坏现有已验收骨架）：
    1. 保留现有通用动作分组（把现有 `ACTION_OPTIONS` 与 Amis 22 个 `registerActionPanel` 类型对照，**只保留 Vamis 运行时真实支持执行的动作**，对齐 `actions/run.ts` 内置 `getAction` 注册表；缺运行时支持的动作不进可选列表，旧 Schema 中已有的未知 `actionType` 仍按 CC §9.4 显示“已配置动作”只读保护分组且不改值）。
    2. 新增「组件特性动作」入口（对应 Amis `actionType: 'component'`，同时直接支持 Vamis 运行时动作写法——**先核 Vamis 运行时执行组件专有动作时 `actionType` 是直接写专有动作名如 `reload`/`setValue`，还是必须包成外层 `actionType: 'component'` + `groupType`/`args`！**）。
       - 核实事实（`packages/vamis-core/src/actions/run.ts:482, 501-513, 822`）：Vamis 运行时是**找不到内置 `getAction(type)` 时用 `type` 本身调 `runComponentAction`**，且目标取 `action.componentId || action.componentName || action.target`（`:823`）。这与 Amis 外层 `actionType: 'component'` + `groupType` 的嵌套格式**不同**！Amis 部分 `component` 动作在 Vamis 通过 `actionType` 直接为 `submit`/`reset`/`setValue`（这些本身已在 Vamis 内置动作表中）或专有 `actionType`（如 `toggleExpanded`）直接派发。
       - 因此 **Vamis 设计器不得照搬 Amis 写出 `actionType: 'component', groupType: 'submitQuickEdit'` 的嵌套结构**（除非运行时 `runComponentAction`/`run` 明确支持解析 `groupType`——执行者开工前必须读 `run.ts:475-530` 与 `runComponentAction` 确认并写测试）。Vamis 的正确面板交互是：用户在左树选「组件」分组下的专有动作条目（内部 `actionType` 直接就是 `goto-image`/`toggleExpanded` 等真实运行时的值，或外层入口在确认提交时映射为运行时真实 Schema 格式），配置目标组件与参数，落库 Schema 的 `actionType`/`args` 形状与 `runComponentAction` 读取的形状**逐字节一致**。这是本规划特别强调的对照纪律：**借鉴 Amis 交互，按 Vamis 运行时契约落库，不盲抄 Amis 存储格式**。

#### 4.5.2 动作参数表单升级

1. **参数 Schema 来源**：
   - 内建通用动作：把 `ACTION_OPTIONS.fields`（`EditorActionField`）迁移为 `args?: ComponentPropertyContract[]`（或保留 `fields` 作为兼容输入、内部统一经 `actionArgsToFormNodes` 走与属性相同的控件适配器），显示文案全部改为稳定 `labelKey`/`placeholderKey`/`descriptionKey` 存入 `Editor.action.*` 词包，**删除 `localizeActionOption` 的中文反查字典**（`translateBuiltinActionText` 仅保留对“旧外部插件传入中文字符串”的兼容原样显示，不再作为内建动作的主翻译机制）。
   - 契约专有动作：参数来自 `action.args`（经属性适配器渲染，公式/接口/选项源控件全部自动可用）；切换动作类型时按新动作 `innerArgs` 并集 + 基础白名单（`actionType`、`componentId`、`componentName`、`target`、`args` 内对应参数名——按运行时参数路径精确清理，避免误删其它动作仍需共享的 `componentId`/`outputVar`/`ignoreError`）清理上一个动作遗留的私有参数，**清理与设置新默认值合入同一次草稿修改，用户点「确认」才写回 `onEvent`（保持现有取消零写入语义）**。
2. **目标组件树选择器**（直接落地 `CONTEXT.md` 已排的「动作组件树选择器」下一刀，合并进本规划 D2 不重复立项）：
   - 数据：复用 `manager` 的节点索引（`manager.ts` 内部 `getNodeById`/`refreshNodes` 或 `tree.ts` 已有树构建纯函数）构建可选目标列表，展示组件显示名（`label`/`title`/`name`）+ `type` + `id`（无 `id` 时标记「无 id」徽标），支持关键字搜索、按 `supportComponents` 过滤类型；弹窗内用 vamis-ui 树/列表原语或现有 `SchemaTreeNav` 的纯数据投影（避免循环依赖画布）。
   - 回填规则（与运行时、`validateSchema` 三方对齐）：
     - 目标有 `id`：写 `componentId = id`（运行时 `findTargetComponent` 与 `resolveTargets` 支持，`validateSchema` 的 `pendingTargetChecks` 按 `id` 检查也通过）。
     - 目标无 `id` 但有 `name`：写 `componentName = name` 还是 `target = name`？运行时 `componentName`/`target` 沿数据域/父链解析（`run.ts:616-618` `resolveTargets`），而 `validateSchema` 目前只检查 `componentId` 与 `target`（`schema-validate.ts:389-394`）→ **D2 需同步让 `validateSchema` 支持检查 `componentName`，并统一 `resolveTargets` 与 `validateSchema` 对 `target` 表达式的判定（非字面模板 `${...}` 跳过静态存在性报错）**。最稳妥默认：优先写 `componentId = 目标.id`；目标缺 `id` 时选择器提示「该组件未设置 id，选中后将自动补一个确定性建议 id 到目标节点」并提供勾选（默认开启、一次确认同时改目标 `id` 与当前动作 `componentId`，一个 undo 恢复两处）——这保证跨域 `componentId` 定位可靠、`validateSchema` 不误报，且用户显式知情。不允许悄悄写画布内不存在的 `componentId`。
3. **事件变量插入与数据映射**：
   - 事件参数编辑聚焦到某个输入框/`formula-input` 时，「可用事件变量」区支持点击变量路径**在当前光标处插入 `${context.xxx}`**（替换纯只读展示；输入框未聚焦时插入到参数表单指定目标字段或复制并提示）；不自动改写其它参数。
   - `setValue` 的 `value`/`data` 参数与 `ajax` 的 `data` 参数提供「数据映射模式」：展示目标字段 ← 上下文变量路径映射列表（复用 `ContextDataDialog`/`ContextJsonTree` 的数据源树能力扩展为可选模式，或轻量下拉路径选择 + `formula-input`），写回运行时实际读取的对象结构（`args.value`/`data` 等，先核运行时 `dataMapping` 读取位置），保留原始表达式字符串不转义。

### 4.6 多消费者统一投影（校验、补全、Block 桥接）

#### 4.6.1 类型归属与包边界（重要）

`ComponentContract` 相关 TypeScript 类型目前定义在 `packages/vamis/src/component-contract.ts`，`BlockContract` 在 `packages/vamis-core/src/block-types.ts`，而 `validateSchema`/`schema-completions` 都在 `vamis-core`。为让 core 在不 import `vamis` 的前提下共享纯类型：

- 把**纯类型接口**（`ComponentContract`、`ComponentPropertyContract`、`ComponentStyleContract`、`ComponentEventContract`、`ComponentActionContract`、`PropertyEditorSpec`、`ComponentSlotContract` 及联合类型）移动到 `packages/vamis-core/src/component-contract-types.ts`（纯 `.ts`、零运行时值依赖、只用 core 已有 `LocaleConfig` 等类型）；`packages/vamis/src/component-contract.ts` 改为 `export type { ... } from '@maxid-open/vamis-core'` 并保留其 `selectContractProperties`/`selectContractEvents` 纯函数原样导出（或把这两个纯函数也放 core 同文件、由 vamis 原路径 re-export 保持所有旧导入路径不变）。
- 校验：跑 `package-boundary.test.ts`、`contracts-pure-entry.test.ts`（确认 `./contracts` 纯入口闭包仍无 SFC、`register.ts`、locale 注册副作用），并在 `tsconfig.typecheck.json`/vite alias 无需新增子路径的前提下保持类型导出一致。若团队不想移动类型文件，退而求其次用 `import type { ... } from '../../../vamis/src/component-contract'` **不可行**（跨包深路径破坏包边界），应坚持类型上移或 core 内结构类型声明方案；本规划选定**类型上移至 core 纯类型文件、vamis 原文件 re-export**。

#### 4.6.2 `BlockContract` ↔ 规范化模型桥接（放 `vamis-core` 纯 `.ts`）

新增纯函数模块（如 `core/src/contract-bridge.ts`，从 `@maxid-open/vamis-core/schema-ops` 或 core 根导出，闭包零 `.vue`）：

- `blockContractToPropertyContracts(block: BlockContract, opts?: { namespace?: string; namespaceInName?: boolean }): ComponentPropertyContract[]`
  - 解析 `block.propsSchema`（JSON Schema 子集：`properties`、`required`、`type`、`enum`、`enumNames`/`x-enum-labels` 若宿主提供（可选非标准扩展字段放最后兼容）、`default`、`minimum`/`maximum`、`minLength`/`maxLength`、`minItems`/`maxItems`、`items`）。
  - 每个 JSON Schema 字段映射为一个 `ComponentPropertyContract`：`name` 默认写裸参数名 `key`（配合 `VamisNodeInspector` 的 `propsNamespace="props"` 写回 `/props/<key>`，与 E4c 已交付行为完全一致；调用方若传 `namespaceInName: true` 则写 `'props.' + key` 供全节点平铺场景使用）；`labelKey` 处理：Block 的 `title` 可能是普通中文标题或 key，统一放入契约显示适配——为不破坏 `ComponentPropertyContract.labelKey` 类型，桥接输出时在 editor 侧支持 `label` 直传（给桥接结果类型 `ResolvedPropertyField` 加可选 `labelText`/`descriptionText`，内建契约走 `labelKey`，Block 桥接结果同时填 `labelKey` 为翻译键或原字符串——core `makeTranslator`/`translate` 对未注册为 key 的普通字符串原样返回（CC §8.2 第 6 条已保证「普通中文字符串未注册为 key 时原样显示」），因此把普通 `title` 放进 `labelKey` 位置经 `translate` 也能原样显示，**但前提是 Block 作者把字符串注册进词包或接受原样显示**；规划明确：桥接结果保留 `label` 解析顺序：`translate(title)`（若 `title` 命中词包则翻译、未命中原样显示），无需强制 Block 作者建 `.locale.ts`）。
  - `valueType`/`edit`/`editor` 推断映射（JSON Schema `type` → `valueType`：`integer`/`number`→`number`、`string`→`string`（`format: 'date'` 等仍 `input-text` 或 `date` 专用提示）、`boolean`→`boolean`、`array`→`array`（`items.enum` 映射 `select` 多选或 `checkboxes`）、`object`→`object`），枚举 `enum` 生成 `options`（`labelKey` 用选项字面量字符串原样显示）。嵌套对象属性用 `properties` 子 Schema 递归或 `sub-schema` 适配器处理。
- `normalizeBlockEvents(block)` / `normalizeBlockActions(block)`：把 `Record<string, BlockEventContract>` 转成统一 `ComponentEventContract[]`（`dataSchema` 若是单对象 `{ properties: ... }` JSON Schema 形式则转成字段变量数组描述，若已是数组则原样透传）；把 `Record<string, BlockActionContract>`（`argsSchema`）转成扩展后的 `ComponentActionContract[]`（`args` 由 `jsonSchemaToPropertyContracts(argsSchema)` 生成，`args` 在 Schema 中的落点按 `BlockActionContract` 运行时约定——见 `blocks/index.ts` 的 `useBlockActions` 如何触发 action，执行前核对 `useBlockActions` 实际把参数放在 `args` 还是平铺，保证落库一致）。
- `normalizeSlots(block.slots)`：转成 `ComponentSlotContract[]`（`label` 原样/`labelKey` 解析）。

`VamisNodeInspector` 新增可选 prop `blockContract?: BlockContract`（与 `properties` 互斥，优先级低于显式 `properties`、高于内建契约）：内部调 `blockContractToPropertyContracts` 并默认 `propsNamespace = 'props'`（宿主显式传了 `propsNamespace` 时以显式 prop 为准），让第 1 档 Inspector **原生支持任意宿主 Block 契约**（不需要宿主手写转换代码）。完整 `VamisEditor` 若遇到画布内某节点 `type` 不在内建 `ComponentContract` 索引但宿主通过新 prop `blockContracts?: Record<string, BlockContract>`（或插件 `contract` 字段）传入了 Block 契约，也经同一 `resolveEditorProperties` 的宿主来源通道返回这些属性（走 `resolveEditorProperties` 现有 `getHostProperties` 覆盖链，不破坏 CC-D7 优先级）。

#### 4.6.3 `validateSchema` 消费两类契约（纯函数，core 内完成）

修改 `packages/vamis-core/src/schema-validate.ts`，保持 `SchemaValidateOptions` 现有入参不变、只做增量兼容：

1. `contracts` 条目中识别 `ComponentContract`（结构判定：`value.protocol === 1` 且 `Array.isArray(value.properties)` 或 `Array.isArray(value.events)`，不要求 `propsSchema`）：
   - 事件名检查：`availableEvents` 若宿主显式传了 `context.availableEvents[type]` 则优先（宿主覆盖）；否则用契约 `selectContractEvents`（或按 `node.type` 场景过滤后）的 `eventName` 集合构建 `allowedEvents`（若契约 `events` 显式为 `[]` 则 `allowedEvents = []` 视为显式空接管——注意旧 `ComponentContract.events` 为 `undefined` 表示未声明/未接管，此时回退 `hostEvents`/通用事件逻辑，区分 `undefined` 与 `[]`，与 CC-D7 一致）。
   - 动作检查：`checkActionsInEvent` 的合法动作集合 = core `getAction(type)` ∪ `context.customActionTypes` ∪ `env.actionHandlers` ∪ **当前契约 `contractEntry.actions` 中的 `actionType`（以及同页所有 `contracts` 条目的 `actions.actionType` 并集——因为事件动作挂在 A 节点上、调用的却是目标 B 组件的专有动作，`checkActionsInEvent` 作用在 A 的 `onEvent` 内，只查 A 自己的契约 `actions` 会误报！所以合法专有动作集应汇总 `context.contracts` 里声明的全部 `actions.actionType`，若需要严格按目标类型匹配再扩展可选严格模式）**。这样用契约配的 94 个组件专有动作不再被误报 `UNKNOWN_ACTION_TYPE`，同时仍拦截真正编造的动作名。若宿主未传 `contracts`（默认 `contracts = {}`），再自动并入一份 core 侧轻量「已知组件专有 `actionType` 目录」？**不**——默认不硬编码第二份清单，文档明确：开启 `contracts` 传入组件契约（`@maxid-open/vamis/contracts` 新增纯函数 `getAllComponentContracts()` 或 `componentContractsMap()` 一次性导出索引纯数据映射，零 SFC/locale 副作用）即自动获得完整校验。为宿主方便，`@maxid-open/vamis/contracts` 提供 `getComponentContractsForValidation()` 纯数据辅助函数（直接输出 `validateSchema` 兼容的映射结构），一行接入。
   - `target`/`componentId`/`componentName` 检查：`pendingTargetChecks` 增加对 `componentName` 的支持（按文档内节点 `name` 索引），对含 `${`/`$` 模板语法的 `componentId`/`target` 不做静态“找不到 id”误报（运行时表达式动态求值）。
   - 顶层字段类型/值域校验（可选启用，默认保守）：当 `contracts[type]` 是 `ComponentContract` 且开启 `validateComponentProps !== false` 时，对 `properties` 中声明的字段仅做**宽松结构检查**：
     - 凡字段 `valueModes` 含 `'expression'`/`'template'`/`'api'`/`'options'`/`'schema'`（或未声明 `valueModes` 的旧契约非纯 `auto` 字段）——遇到字符串 `${...}` 或表达式文本一律放行；
     - 对纯字面量 `value`（无表达式标记的字符串等）且字段声明了 `options` 时，若值不在 `options.value` 与 `acceptsValues`（兼容旧 `accepts` 中非类型名的字面量）内，给 **`warning`**（不是 `error`，兼容历史页面的动态值与别名场景），未知旧枚举值不被强制报错阻断保存；
     - 严禁用 `properties` 列表反推「不在列表里的 schema 键都是未知字段报错」——Amis Schema 有大量通用字段、非属性字段与宿主扩展字段，只校验契约明确声明的字段值域，未知键交给现有规则/宿主 extraRules。
   - `slots`：契约 `slots` 的 `minItems`/`maxItems` 并入现有 `slotSet`/`extraSlots` 基数检查（`SLOT_CARDINALITY_INVALID`）。
2. `BlockContract` 原有校验逻辑（`propsSchema` JSON Schema 校验、`requiredEnvCapabilities`、slots 基数）**一行不改、全量回归**，保证扩展架构 E2 已验收行为零回退。

#### 4.6.4 YAML/JSON 补全与悬停从契约派生

- 在 core 提供轻量注册入口（复用现有 `registerSchemaTypeDoc`/`registerSchemaTypeCatalog`/`mergeTypeCatalogs` 通道，即 `factory.ts:34` `publishRendererIntellisense` 的底层函数）：
  - 新增 `publishComponentContractIntellisense(contract: ComponentContract, requestedTypes?: string[])`（放 `vamis-core` 或 `vamis` `./contracts` 纯函数中委托调用 core 注册函数；放 core 更易被 core 测试且不引 vamis——core 已有 `ComponentPropertyContract` 纯类型后即可直接接收该类型，不需要 import 值）。
  - 转换规则：`properties` → `TypeCatalog.properties`（`title` 存 **`labelKey` 还是翻译后字符串**？注意补全目录若存翻译后字符串会在切语言后冻结——`schema-completions.ts` 的 `resolveSchemaFieldDoc` 已有文档 `title`/`description` 机制，需检查它是否支持返回 key 后由补全 UI 用 `env.translate` 翻译：**规划要求补全展示层支持翻译 `labelKey`（新增可选 `titleKey`/`descriptionKey` 字段进 `SchemaDoc`，`schema-completions` 返回时若存在 `titleKey` 用当前 `env.translate` 解析，解析不到再回退 `title` 中文快照）**，从而切语言后 YAML 补全提示也跟随语言，且不把英文/中文写进 Schema 值）；`events` → `TypeCatalog.events`；`actions` → `TypeCatalog.actions`；`enum`/`options` 写入字段 `type`/`enum` 提示（按 `schema-type-docs.ts` `SchemaDoc` 现有字段支持情况扩展可选字段，不破坏既有字段）。
  - 触发时机：**不**在 `import './contracts'` 时自动注册（违反 CC-D2 导入零副作用）；由消费方显式触发——`vamis-editor`（完整或 Inspector）初始化面板契约注册时、以及宿主工具链初始化时调用 `registerAllComponentContractIntellisense()`（放 `packages/vamis/src/contract-intellisense.ts`，由编辑器或宿主显式 import 调用，**不进 `./contracts` 纯入口的自动执行路径**，仅可经独立子路径或纯函数由宿主显式调；注意纯函数里调用 core 注册器属于副作用函数，只要**导入模块不执行**就符合 CC-D2）。lazy SDK 预览未加载 editor 时仍用 `TYPE_CATALOGS` 基础目录（体积不受影响）。
- 验收：`input-text` 补全属性候选覆盖契约全部场景属性（≥64 项而非旧种子 26），`crud` 事件补全列表与 `resolveEditorEvents`/`selectContractEvents` 结果一致（直接写回归测试断言 `crud` 补全不再出现契约与运行时不支持的 `quickEditSuccess`、包含契约真实事件名）；切语言后补全浮层显示文案变化、补全插入的字段名仍是原始英文 `name`/`eventName`。

---

## 5. 分阶段实施计划

> 执行纪律：所有切片按 TDD「一个可观察行为 RED → 最小实现 GREEN → 重构 → 下一行为」推进（CC §11），先写失败测试再写实现；不给时间预估；各阶段内部按**共享文件串行、独立模块并行 lane** 组织（沿用契约执行计划 §4.4–4.5 的并行/串行规则）。`panel-metadata.ts`（约 6,783 行）、`property-contract.ts`、`style-contract.ts`、`event-actions.ts`、`contracts.ts`、`manager.ts`、`SchemaControls.vue` 为共享热点文件，同一时刻只允许一个 lane 修改并串行 rebase。未经用户当轮批准不做 git commit/push，不执行云端任务。

### 阶段总览与依赖顺序

```text
D0 基线止血、可观测性与门禁口径（平台批，先行，无前置）
  → D1 契约值模型 / editor 控件描述 / 适配器注册表 + FormItem Top6 只读清零 + Block 桥与校验打通
      → D2 目标组件动作树选择器 + 专有动作 argsSchema/innerArgs/出参 + 事件变量插入（合并现有「动作组件树选择器与公式构建器」下一刀）
          → D3 外观/布局公共片段收敛、styles 按证据补齐、columns/shortcuts/validations 结构化与补全同源收口
```

说明：D1 与 D2 的部分纯函数可并行（如 D1 属性适配器 lane 与 D2 `validateSchema` 动作白名单/target 检查 lane），但凡同时改 `event-actions.ts` / `panel-metadata.ts` 必须串行；建议小团队或单 agent 严格按 D0 → D1 → D2 → D3 串行推进，每个阶段收口后再进下一阶段，避免大爆炸合并。

---

### D0：基线止血、可观测性与门禁口径（平台批，0 组件属性迁移）

**目标**：不改用户可见能力范围，先把“静默只读”“诊断丢失”“Inspector 残缺”“校验误报专有动作”“文档状态漂移”这几件确定有错的事修掉，并建立可持续度量设计器配套的审计门禁。

| 子批 | 交付内容（最小垂直切片） | 涉及文件（相对仓库根） | 退出标准（可测） |
|---|---|---|---|
| D0-a | **设计器配套审计脚本与只读基线**：新增 `scripts/audit-designer-contract-support.mjs`（Vite SSR 或 `vite` ssrLoadModule 加载真实契约与 `buildPanelBody`/`buildInspectorPanelModel`），输出 §3 的全部指标 JSON（属性去向分布、602 只读卡逐字段清单、descriptionKey 未渲染数、非 `false` `accepts` 混用清单、`actions` 契约数与编辑器消费数、无 `event-editor` 注册页签、 Inspector 残留 ref 数），支持 `--out <file>` 与 `--check` | `scripts/audit-designer-contract-support.mjs`（新增） | 脚本只读不改仓库文件；输出数字与本文 §3 对账一致（允许并发工作区变化，但各桶之和严格等于分母，输出闭合校验 `sum(buckets) === selectedProps`，不闭合 exit 1） |
| D0-b | **契约只读与组合诊断透明化 + 增量只读基线门禁**：① `composePropertyContractPanel` 在「未生成控件而降级只读」时产出结构化诊断码（如 `property.readonly-implicit`，区分 `custom-no-adapter`/`custom-field-unsupported`/`current-value-unrepresentable`），但**为兼容现有测试与生产不直接 throw**，`strict: true` 仅对布局冲突（现有 layoutErrors）throw，降级诊断作为新返回字段 `implicitReadonly` 单列；② `buildPanelBody` 增加可选 `onDiagnostics` 回调且不破坏旧返回类型；③ 建立仓库内只读基线 JSON（`packages/vamis-editor/test-fixtures/designer-implicit-readonly-baseline.json`）按 `canonical.field` 记录当前隐式只读清单（初始即审计出的清单），新增 Vitest 用例（**接根 `pnpm test`，不起 Vite server，直接 import `@maxid-open/vamis/contracts` 与纯 TS 组合函数**）断言：**不得出现基线之外的新隐式只读字段**，且显式 `edit: 'readonly'` 必须有原因 | `property-contract.ts`、`panel-metadata.ts`、新增基线 JSON 与 `designer-implicit-readonly.test.ts` | 基线内现有只读字段不报错；测试人为给某 canonical 注入一个新 `custom` 无 `editor`/`customField` 字段并加入组合时测试能捕获新增只读（变异测试证明门禁有效，测后还原）；`buildPanelBody` 旧调用签名兼容 |
| D0-c | **属性契约基础字段渲染修复**：① `propertyControlForContract` 与 `customFieldControlForContract` 写入 `description: translate(prop.descriptionKey)` 及 `__editorDescriptionKey`，`localizePropertyContractPanel` 支持按 `__editorDescriptionKey` 随实例切语言更新 `description`；`ref` 展示偏好白名单补 `placeholderKey`（已有）与 `descriptionKey`（仅翻译覆盖展示、不改值域）；② `defaultValue` 回弹问题：先用真实 `SchemaControls` DOM 测试复现「声明 `defaultValue` 的字段被用户清空后是否回弹显示默认值」，若复现则改为不写 `node.value` 而写入非业务值的缺省提示（如 `placeholder` 或 `labelRemark`/缺省徽标，按控件类型选择不误导的展示），确保「打开不写 Schema、清空保持清空（Schema 键删除）」；③ `buildPanelBody` 的 `resolveEditorProperties`/`resolveEditorStyles`/`compose*` 的 `type` 参数改为原始请求 `type`（布局查找仍用 `key`） | `property-contract.ts`、`panel-metadata.ts`、`style-contract.ts`（如需同步诊断/类型）及新增测试 | 107 个 `descriptionKey` 在对应控件上全部生成非空 `description` 并随 zh-CN→en-US 切换更新；Schema、undo、选中不变；清空 `defaultValue` 字段后输入框不回弹且 Schema 无该键；9 个 `PANEL_ALIASES` 类型 `missingInBuilt` 仍为 0 且未来注入 `types` 专属字段时不被 `key` 筛掉（新增 RED→GREEN 测试） |
| D0-d | **`validateSchema` 对组件契约与专有动作的最低正确性修复**（纯函数，core，无需等 D1 全部完成）：① 识别 `ComponentContract`（`Array.isArray(entry.properties)`/`Array.isArray(entry.events)`）并从契约 `events` 数组得到默认 `allowedEvents`（宿主 `availableEvents` 显式传入优先；`events: undefined` 未接管回退，`events: []` 显式空接管）；② `checkActionsInEvent` 合法动作集并入 `Object.values(context.contracts)` 中所有契约条目的 `actions[].actionType`（支持 `ComponentContract.actions` 数组与 `BlockContract.actions` Record 两种形态，宿主 `customActionTypes` 与 `env.actionHandlers` 继续有效）；③ `pendingTargetChecks` 对含模板表达式（`${`）的 `componentId`/`target` 跳过静态存在性报错，并支持 `componentName` 存在性检查 | `packages/vamis-core/src/schema-validate.ts`、`packages/vamis-core/src/index.ts`（如需导出辅助类型）及 core 测试 | 传 `getComponentContract('wizard').contract` 等契约进 `validateSchema.contracts` 后：契约事件不报 `UNKNOWN_COMPONENT_EVENT`、编造事件报错；配置 `actionType: 'goto-step'` 等 94 条契约动作中的代表样本均**不再**报 `UNKNOWN_ACTION_TYPE`，而 `'not-exist-action'` 仍报错；`customActionTypes`/`env.actionHandlers`/`BlockContract.propsSchema` 既有测试 100% 全绿 |
| D0-e | **独立 `VamisNodeInspector` 可用性修复**（严格守 `./inspector` AST 闭包禁令）：① 把 `EditorManagerKey` 的运行时导入在 `EventEditorRenderer.vue` 等面板链路文件中统一改为从 `./manager-key`（或 `../manager-key`）导入（先全量 grep 闭包候选文件中对 `./manager` 的非 `import type` 导入并一并处理）；② 把 `event-editor` 的 `registerRenderer` 从 `builtins.ts` 移到 `panel-special-controls.ts`（或独立的 `panel-event-control.ts` 由 `panel-special-controls.ts` import），`EventSchemaForm.vue` 对 `registerEventControls()` 的顶层调用改为显式无副作用导入或保持函数内自注册但确保模块在闭包内被 import——以**「只 import `./inspector` 入口后 `hasRenderer('event-editor')` 与 `hasRenderer('event-json-field')` 均为 true，且 AST 闭包测试确认不含 `manager.ts`/`builtins.ts`/`palette.ts`/`VamisEditor.vue`」**为验收铁律；③ `buildInspectorPanelModel` 最小修复：所有分支都执行 `composeStyleContractPanel`（`properties` 覆盖分支也组合 styles，不再残留 `contract-style` 节点）；无专用 builder 的类型复用含外观/事件槽的通用 fallback 骨架（与 `fallback-plugin` 对齐），空事件页暂不隐藏（留给 D1 统一处理）以免与 D0 并发冲突；④ Inspector 内置轻量「字段源码/值编辑弹窗」：provide `EditorOpenNodeSourceKey`（或更通用的字段级回调）使只读卡按钮可用——点击后用 vamis-ui `Dialog` + 内嵌字段值编辑（YAML/JSON 文本，经 `YAML.parse`/`JSON.parse` 保型解析，非法文本不关闭并提示错误，写回时走 Inspector 现有 `applySchemaPatch` JSON Pointer 精确写回单个字段路径，值 `undefined` 删键），**不 import `EditorSourcePanel.vue` 或 Monaco**；弹窗文案全部进 `EDITOR_LOCALES` `Editor.*` 词包 | `builtins.ts`、`panel-special-controls.ts`、`event-controls.ts`/`EventSchemaForm.vue`（按最小方案调整）、`EventEditorRenderer.vue` 等闭包内 manager import 点、`inspector/panel-body.ts`、`inspector/VamisNodeInspector.vue`、`contract-readonly.ts`（如需字段级回调 key）、`editor-i18n.ts`、AST 闭包测试与 Inspector 测试 | 只引 `./inspector` 冷启动渲染 `select`/`button`：Events 页无未知渲染器占位、添加 `change` 事件配置确认后 `patch.operations` JSON Pointer 指向 `/onEvent/change`（或精确对应子键）且原子可重放；点只读卡「编辑源码/值」在弹窗把对象/字符串值改成功并 emit `patch`/`change`、取消不 emit；传自定义 `properties` 到 `button` 时 `contract-style` 残留数为 **0**；`badge`/`toast`/`popOver` 页签不再只有单 `properties`（具备外观与事件骨架）；AST 闭包守卫与 `editor-i18n-guard` 通过 |

**D0 文档与计划卫生（随 D0 收口一并提交，均只改过时事实句，不改历史证据和百分比）**：

- 修 `pnpm contract:plan` 第 63 行硬编码 `.vue` 文件总数导致的脆弱失败：在 `scripts/component-contract-plan.mjs` 中让第 63 行摘要聚焦于「`useCustomStyle` 调用文件数 / 挂载文件数 / 映射行数」，把「`renderers/` 下 `.vue` 文件总数 197/201」从参与 `--check` 逐字节 diff 的表格行中移到不参与 `--check` 的附注或改为泛化描述（或直接不展示总 `.vue` 文件数），然后运行 `pnpm contract:plan` 与 `pnpm contract:plan:check` 恢复通过（保留所有状态与勾选）。若当前并发任务正在改契约计划文件，先确认其状态再串行执行。
- 更新 CC 主规格第 4 行状态行、§10 `CC-06` 已完成状态句（`input-text`/`form`/`page`/`crud` 事件均已契约化），`docs/design/extend/editor.md` §2.2/§2.3 中已过时的「`input-text`/`page`/`crud` 仍来自手写清单」「`iconClassName` 待迁」等相互矛盾句（保留「`contract.actions` 未消费」「重型子系统未接」等经本文核实仍成立的差异，并把链接指向本规划）；扩展架构规格 M2.3 把「`propsSchema` 已用于属性面板字段生成」修正为「`validateSchema`/AI 已消费，`propsSchema` → 面板字段桥接由设计器配套规划 D1 落地」，M6.2 删改「`page` 无 ComponentContract」过时举例。
- `CONTEXT.md` 回写「最近交付」一句与「后续计划」一条（D0 完成时）。

---

### D1：契约 `editor` 值模型、适配器基座与共享片段只读清零（核心平台）

**前置**：D0 全部验收通过。D1 是最关键的一刀，做完后「契约新增结构化字段零 editor 面板代码即可编辑」成立，且只读卡从 602 降到目标线以下。

| 子批 | 交付内容 | 范围与边界 | 退出标准 |
|---|---|---|---|
| D1-a | **类型上移与契约扩展基座**：`ComponentContract` 相关纯类型移到 `vamis-core/src/component-contract-types.ts`，vamis `src/component-contract.ts` re-export 保持 100% 导入兼容；扩展 `valueModes`、`acceptsValues`、`editor?: PropertyEditorSpec`、`readonlyReasonKey`、`isSlot`、`slots?: ComponentSlotContract[]`（`ComponentContract` 层），同步扩展 `clonePropertyContract` 深拷贝、`validateContract`（校验 `editor.kind` 非空、`props` 可 JSON 序列化无函数/undefined 值、`readonlyReasonKey` 与 `edit: 'readonly'` 配对、locale `labelKey`/`descriptionKey`/`readonlyReasonKey`/`editor` 内 labelKey 双语完整性检查） | `vamis-core/src/component-contract-types.ts`、core 出口 `index.ts` 与 `schema-ops`（按需）、`vamis/src/component-contract.ts`、`vamis/src/contracts.ts`（`validateContract`）、`property-contract.ts` | `package-boundary.test.ts`、`contracts-pure-entry.test.ts`、全量 typecheck 通过；`./contracts` 导入仍零 locale 注册副作用；含函数或不可序列化 `editor.props` 的契约被 `validateContract` 拒绝；旧契约对象（无新字段）结构测试结果与迁移前完全一致 |
| D1-b | **统一控件适配器注册表与组合器接入**：新建 `src/property-control-adapters.ts`（放 `vamis-editor`），`registerPropertyControlAdapter(kind, adapter)`、`resolvePropertyControlAdapter(kind)`、`listPropertyControlAdapterKinds()`；把现有 `auto` 标量与 `customField` 6 类型全部改写为内建适配器注册项（行为保持兼容：先跑现有全部 property-contract 测试确认全绿不改期望）；`composePropertyContractPanel` 的控件生成顺序改为：契约 `prop.editor` →（无 `editor` 时 ref `customField`）→ `auto` 标量 → 显式 `readonly` → 隐式降级（产出诊断并受 D0-b 只减基线约束）。`pipeIn`/`pipeOut` 组合期零调用；`handWritten` 冲突识别支持 `__editorCommonField` 显式 owner；`bindPath` 冲突同时查绑定路径 | `src/property-control-adapters.ts`（新）、`property-contract.ts`、相关单测 | 现有 `property-contract` / `contract-number` / roundtrip 测试**零修改期望全绿**（证明重构等价）；契约只加 `{ edit: 'custom', editor: { kind: 测试夹具 kind } }` 不改布局 ref 的 A/B 升级测试：**B 出现对应自定义控件并可写回、undo/redo 恢复，A 无该字段**（这是首次证明 `custom` 字段满足 CC-D11 的核心测试） |
| D1-c | **高杠杆共享适配器第一批（清 FormItem Top6）**：实现并注册：① `width-input`（或 `text-presets`）：服务 `labelWidth`（59 处），支持预设 `'auto'` 与数值/单位文本输入，`pipeOut` 保留数字语义（按运行时 `labelWidth` 期望格式写 `'120'`/`'120px'`/`'auto'`，先核 `FormItem.vue`/样式代码真实读取格式）；② `kv-mapping`（基于 `kv-data-editor`）：服务 `autoFill`（61 处）、`validationErrors`（61 处），值保型、过滤 `$` 内部键；③ `switch-more`：服务 `horizontal`（62 处，支持布尔/对象联合与 `{left,right,justify,...}` 子字段）及后续 `loadingConfig`/`badge` 等；④ `formula-input` / `formula-textarea`：服务 `valueModes` 含 `expression`/`template` 的字段（`disabledDate` 等字符串表达式与 17 个 `auto` 表达式退化样本）与 `activePage`/`perPage` 类数字+公式双态；⑤ `validation-rules` 基础版（服务 `validations` 61 处：先核 Vamis core 运行时真实支持的常用校验器键与字符串/对象格式，提供常用规则勾选/列表 + 参数小表单，并提供 JSON 高级视图切换——复杂规则可在 JSON 视图编辑但绝不只读）；⑥ 基础 `sub-schema`（子类型选择 + YAML/JSON 值编辑弹窗，服务 `staticSchema` 60 处，D3-c 升级为递归字段组编辑） | `FormItem.meta.ts`（及 `Control.meta.ts` 等引用同一共享工厂处——核查 62 个 `horizontal` 是否全来自同一 `createFormItemProperties`，若有少量组件自建片段一并改指向共享工厂）、共享 FormItem locale（`FormItem.locale.ts` 补新增子字段/模式词包键，zh-CN/en-US 同步）、适配器文件与对应运行时组件小适配（如确需）、测试 | **Top6 的 364 个只读实例全部清零，602 个只读实例降至 ≤ 238**（Top6 六个字段从 `implicitReadonlyBaseline` 全部移除）；每个适配器都有真实 `SchemaControls`/`VamisEditor` 测试验证：写回目标 Schema 路径精确、`pipeIn`/`pipeOut` 各 1 次、undo/redo 精确恢复、显式 `false`/`0`/`''`/`null`/`'${...}'` 不被默认值覆盖或字符串化、zh→en 同实例切换 label/选项/子表单文案且 Schema/undo 不变；共享 FormItem 片段覆盖的 ~60 个表单项面板无同名字段重复、无手写冲突诊断 |
| D1-d | **`options-source` 适配器与 `list-items-editor` 契约化接入**：实现 `options-source`（静态选项 `ListItemsEditor` / 接口 `ApiConfigControl` / 变量表达式三态），并注册 `list-items-editor` 标准适配器开放给契约 `editor.kind: 'array-items'`；把 `Options.meta.ts` 中 `source` 改为支持 `valueModes: ['literal','api','expression']` + `editor: { kind: 'options-source' }`（或 `source` 专有适配器按字段场景只开 API/变量模式，静态选项写 `options`——按 `props.mode` 配置避免往 `source` 写静态数组破坏运行时 `source` 语义）；`select.source` 等 API 对象场景不再只读；`options` 字段逐步从手写 `listItemsField` 迁到契约引用（D1 先迁 `select` 与 1–2 个代表组件验证模式，其余 26 处手写 `list-items-editor` 在 D2/D3 按组件批迁完并清零手写重复） | `Options.meta.ts`、`Options.locale.ts`、`Select.meta.ts`（如覆盖）、适配器文件、`ListItemsEditor.vue`（仅按需补只读 props 兼容，不改运行时语义）、`ApiConfigControl.vue`（仅按需）、测试 | `select` 配 `source: { url: ... }` 对象打开面板显示接口模式并保留 `url`/`method` 等全部键，改为 URL 字符串或 `${items}` 表达式写回对应形态，旧未知 `source` 子键不丢（clone 合并原对象再改编辑键）；`options` 静态增删改排序写回 Schema 数组并驱动 `select` 画布选项变化、undo 恢复；手写 `list-items-editor` 与契约引用同页不重复 |
| D1-e | **结构插槽 `slots` 分离第一刀 + 空事件页治理 + `BlockContract` 桥接与 Inspector 支持**：① 契约 `slots` 解析与 `isSlot` 标记落地：`body`/`actions`/`toolbar` 中已明确作为插槽的契约项标 `isSlot: true`（或在 `slots` 声明并从 `properties` 移除重复——**注意移除 `properties` 项属于契约面变更，需确认没有外部消费者依赖 `body` 在 `properties` 中；为稳妥 D1 保留 `properties` 项但标 `isSlot: true`，组合器对 `isSlot` 项跳过普通控件/只读卡生成，改渲染「区域定位项」**），先处理只读卡里的 22 个 `body` 与 `form`/`panel` `actions`、`portlet`/`tabs` `toolbar`；② 对解析事件列表为 0 且宿主未显式 `showEmptyEventTab` 的类型隐藏空 `events` 页签（先核实 8 个零事件类型与 Amis 通用事件的关系并记录决策）；③ `core/src/contract-bridge.ts` 实现 `jsonSchemaToPropertyContracts`、`blockContractToPropertyContracts`、`normalizeBlockEvents`/`normalizeBlockActions`/`normalizeSlots`；④ `VamisNodeInspector` 支持 `blockContract` prop；⑤ `valueModes` 含 `expression` 时 `validateSchema` 不误杀表达式字符串 | `component-contract-types.ts`、`core/src/contract-bridge.ts`（新）、core `schema-ops` 出口、`property-contract.ts`、`panel-metadata.ts`（区域定位项构建）、`style-contract.ts`（不受影响）、`inspector/VamisNodeInspector.vue`、`schema-validate.ts`（如 `isSlot` 跳过 `properties` 类型校验则同步）及测试 | 属性页不再出现 `body` 只读卡（原 `isSlot` 字段进入区域定位项，点击在完整编辑器选中对应区域、Inspector 中 emit 区域定位事件或展开子项只读摘要）；602 − 364（Top6）− `isSlot` 插槽项后的剩余隐式只读基线准确更新且只减不增；宿主传 `BlockContract` 给 `VamisNodeInspector` 无需手工转换即可编辑 `schema.props.<key>`，`patch` 的 JSON Pointer 精确为 `/props/<key>`、`undefined` 删除键走 `remove`，`validateSchema` 对同一 Block 的 `propsSchema` 校验结果与面板写入一致 |

**D1 阶段额外里程碑验收（真实浏览器）**：用真实 Chromium 打开 `/editor` 与一个加载 `@maxid-open/vamis-editor/inspector`（含 `blockContract` 示例）的测试页：分别抽查 `input-text`（验证 `labelWidth`/`horizontal`/`autoFill`/`validations` 已非只读）、`select`（验证 `source` API 对象与 `options`）、自定义 Block（验证 `schema.props` 字段编辑），执行「修改 → 画布或预览行为变化 → undo → redo → 切 en-US → 导出 Schema 无 `__editor*`/`$$id`」，0 pageerror；按 `.cursor/rules/amis-visual-verify.mdc` 对变化的右栏界面做双站截图核对（Amis 8888 先、Vamis 5173 后），组件 TODO 百分比不因本规划上调。

---

### D2：目标组件动作树、动作参数契约与事件变量联动

**前置**：D1-a/b（类型与适配器基座）已验收；本阶段合并落实 `CONTEXT.md` 原有「优先补动作组件树选择器与公式构建器」中的动作组件树选择器部分（公式构建器已在 D1-c `formula-input` 落地基础版，本阶段把事件动作参数中的公式/模板字段一并接入）。

| 子批 | 交付内容 | 关键实现要点 | 退出标准 |
|---|---|---|---|
| D2-a | **`resolveEditorActions` 与契约 `actions` 全链接入**：扩展 `ComponentActionContract`（`args`、`supportComponents`、`innerArgs`、`summaryTemplateKey`、`outputVarDataSchema`、`types`）；`clone`/查询/索引支持 `selectContractActions(contract, type, schema)`；`validateContract` 增加 `actions.actionType` 唯一、`args[].name` 唯一与词包双语校验；`manager.ts` `getPluginActions` 实现「宿主插件显式接管（含 `[]`、函数、内建预填标记区分）→ 契约 `actions`」优先级；`Manager` 记录动作契约诊断 | `component-contract-types.ts`、`vamis` `contracts.ts`/`component-contract.ts`（`selectContractActions` 放纯模块）、`manager.ts`、`plugin.ts`（如需 `actions` 动态函数类型确认）、`event-actions.ts` 或新 `action-contract.ts`、测试 | 23 个声明 `actions` 的 canonical 的 94 条动作可通过统一解析器按目标 type 取得；宿主插件 `actions: []` 显式接管时不回落契约，`undefined` 时回落契约；`unsupported` 返回空与诊断；`types` 场景过滤正确；不共享可写 `args`/`outputVarDataSchema` 引用（深拷贝） |
| D2-b | **动作 Schema 格式核对与参数表单统一**：先读 `actions/run.ts:475-535, 586-630, 822-870` 与 `getAction` 注册表，产出一份仓内核对表（可放在本规划附录补记或 D2 验证文档）列出 22 类通用动作与 94 条契约专有动作各自的：运行时是否内置支持、Schema 落库形状（`actionType` 平铺还是 `groupType`、参数在顶层/`args`、目标键是 `componentId`/`componentName`/`target`）、`innerArgs` 清理白名单；据此把 `ACTION_OPTIONS` 迁移为纯 `args`（`ComponentPropertyContract[]`）+ 稳定 `labelKey`/`placeholderKey` 词包，建立通用动作注册表（对齐 Amis `registerActionPanel` 的可扩展思路：`registerActionPanelOption` 供宿主扩展全局动作，宿主 `[]`/覆盖按优先级），**删除内建动作的中文反查翻译字典**；`EventActionDialog` 参数表单改用统一属性控件适配器生成节点（`formula-input`/`api-config-control`/`options-source` 等自动可用） | `event-actions.ts`、`EventActionDialog.vue`、`event-locale.ts` 或动作公共词包文件、`editor-i18n.ts`（若词包归 editor）、`EventSchemaForm.vue`（仅保留兼容导出与必要 bridge）、测试 | 每个出现在可选列表的内建通用动作都有真实运行时可执行证据（对应 `run.ts` handler 或组件 `doAction`）；所有内建动作 label/placeholder/description/option label 直接持有 `Editor.*` 或动作 `args[].labelKey`，切 zh→en 后 100% 更新且无字典残留中文漏译（新增测试遍历所有可选动作的展示文案不含中文字符——业务 `defaultValue` 如 `'操作成功'` 示例值除外，示例默认 `msg` 文案按运行时 locale 或明确设计处理并在测试中单独声明白名单）；取消弹窗不写 `onEvent`、确认一次写回且一次 undo 恢复原 `onEvent` |
| D2-c | **目标组件树选择器 + 组件特性动作面板交互**：实现纯数据目标节点收集器（从 `manager` 节点树/索引读取，不 import `builtins.ts` 到 Inspector 禁闭区——动作选择器只在完整 `VamisEditor` 事件链中使用，不进 `./inspector` 首屏闭包，或放入懒加载弹窗 chunk）+ 组件树选择器 UI（搜索、类型徽标、无 `id` 提示与「同步为目标补 id」确认选项）+ 外层通用动作与「组件专有动作」的联动参数视图。按 D2-b 核出的 **Vamis 真实落库格式**写回（不盲抄 Amis `actionType:'component'` 包装格式）：目标节点变化 → 动作下拉列出 `resolveEditorActions({ type: targetSchema.type, schema: targetSchema })` 的专有动作 + 适用通用动作；切换专有动作按 `innerArgs` 白名单清理旧动作私有参数；`supportComponents` 用于过滤目标树可选范围 | 新 `ComponentTargetPicker.vue`（或 `ActionTargetSelect.vue`，注册为 `panelCustomControl` 或用 vamis-ui 原语内嵌于弹窗——若放 `EventActionDialog` 内直接用 Vue 组件需符合 editor 界面硬约束：优先 vamis-ui `Dialog`/`Popover`/树原语，不走裸 HTML 表单）、`EventActionDialog.vue`、`event-actions.ts`、测试 | 选目标 `wizard` → 动作下拉出现契约声明的 `next`/`prev`/`goto-step`/`step-submit` 等且不出现 `table` 专有的 `toggleExpanded`；选 `input-table` → 出现 `addItem`/`deleteItem` 等；配置 `goto-step` 参数写入运行时读取的 `args` 路径，画布/运行时对目标触发一次且仅一次 `doAction` 效果（Chromium 真实点击验证，非只比 JSON）；目标无 `id` 勾选补 id 后一次 undo 同时恢复目标 `id` 与当前事件动作；`validateSchema`（传入 `contracts`）对产出的 Schema **0 `UNKNOWN_ACTION_TYPE`、0 目标不存在误报** |
| D2-d | **事件变量插入、动作出参与摘要**：① 事件变量列表从只读升级为点击插入 `${...}` 到当前聚焦参数输入（或变量选择菜单插入光标位置），保留键盘可达；② `outputVar` 字段旁提供变量命名提示，后续动作的变量树并入同事件前序动作声明了 `outputVarDataSchema` 的输出变量（带类型/说明，`$$id`/敏感内部键过滤沿用现有规则）；③ 动作卡摘要支持 `summaryTemplateKey`（`makeTranslator`/core 插值渲染，只读展示副本不进 `onEvent`） | `EventEditor.vue`/`EventActionDialog.vue`/`EventSchemaForm.vue`（聚焦追踪）、`context-data.ts` 或新纯 `action-summary.ts`、`editor-i18n.ts`/动作词包、测试 | 点击变量 `context.nativeEvent` 在聚焦输入框正确位置插入 `${context.nativeEvent}` 原文，切语言不改动已插入表达式；前序动作配 `outputVar: 'res'` 且契约声明 `outputVarDataSchema` 含 `data` 时，后续动作变量提示出现 `res.data...` 路径；摘要模板随语言切换而 Schema 不变 |

---

### D3：外观/布局公共片段、样式按证据补齐与剩余结构化收口

**前置**：D1（控件适配器与属性契约基座）完成；D3 内各能力簇可按组件价值分批串行，不要求一次性把 155 项全部改完——**以基线只减不增门禁保证每批只进不退**。

| 子批 | 交付内容 | 优先级与范围建议 | 退出标准 |
|---|---|---|---|
| D3-a | **公共外观片段与公共状态组去手写重复**：提取 `commonAppearanceGroups`（`className`、`style.width`/`height`/`background`/`color`，统一 `Editor.style.*` 词包与控件配置，替换散落的 292 个手写中文 label `theme-color-control` 与手写 `style.*` 输入，节点标 `__editorCommonField`）；`commonStateGroup` 中契约已有的 `visible`/`visibleOn`/`disabled` 改用 `contract-property` ref 引用契约（`visibleOn` 标 `valueModes: ['literal','expression']` 从而支持公式编辑）；auto-collect 遇非公共手写同名字段改为报诊断（不再静默跳过契约字段） | 全内建布局共享片段（`panel-metadata.ts` 顶部公共 builder 区），按批替换后删除旧手写组 | 手写 `visible`/`visibleOn` 压制消失，公共组 label 仍用 `Editor.*` 且中文显示与原界面一致（水标视觉不回退）；`style.background`/`color` 改后目标 DOM 计算样式变化、undo/redo 恢复；`visibleOn` 可直接输入 `${...}` 公式并驱动画布显隐 |
| D3-b | **样式契约按运行时真实挂载证据补齐**：对照每个 canonical 的 SFC `useCustomStyle`、共享 `CustomStyle` 管道的 `classNames` 映射、`FormItem.vue` 壳挂载与 Amis `theme:*` 区域清单，把「运行时已挂载、契约 `styles` 漏声明」的区域补进 `styles` 并把外观页手写 `themeBaseGroup` 换成 `contract-style` ref / `autoCollect`；`component-contract-plan.mjs` 的样式扫描补充识别共享 `CustomStyle` `classNames` 间接挂载（减少误列 `待核`）。按批次串行（每批 8–15 个 canonical，按高频优先：`form`/`input-*`/`select`/`button-group`/`checkbox`/`radio`/`alert`/`card`/`collapse`/`crud`/`table` 等） | 不碰 `styles: []` 且运行时确实无挂载的诚实声明；运行时未接而 Amis 有的 `themeCss` 能力记入对应组件运行时 TODO（不在设计器侧伪造样式字段） | 每批所有新增/调整的 `styles` 区域在 Chromium 中 `getComputedStyle` 验证 `default` 及声明的 `hover`/`active`/`focused`/`disabled` 状态与 `selectors` 目标 DOM 生效；契约声明的 `styles[].className` 与运行时挂载守卫 100% 通过；同一 `wrapperCustomStyle` 区域不重复生成 |
| D3-c | **剩余高频值对象/数组结构化**：① `array-items` 适配器完善与 26 处手写 `list-items-editor` 迁契约清零，覆盖 `shortcuts`（9 处只读）、`ranges`（5）、`columns`（7 处 `select`/`transfer`/`grid`/`hbox` 等列配置只读）、`searchResultColumns`/`leftOptions`（各 5）与 `options`/`buttons` 全部契约化（`input-text` 的 `options` 等 3 处只读同步清零）；② `validation-rules` 进阶增强（在 D1-c 基础版之上补自定义规则项、条件参数与完整参数表单）；③ `sub-schema` 递归字段组增强（深度上限 2 层）覆盖 `menuTpl`/`valueTpl`/`itemSchema`/`expandIcon` 等；④ `switch-more` 扩展覆盖 `loadingConfig`、`overflowTagPopover`、`badge`、`addDialog`/`editDialog`（若子字段表单可表达，否则 `sub-schema`） | 按剩余 `legacyImplicitReadonlyBaseline` 列表从大到小排序分批清零；每批可设「本批目标 canonical 隐式只读清零」 | **D3 收口目标：内建组件的「非显式 `edit: 'readonly'` 且非结构插槽」的隐式只读基线清零**（即 `implicitReadonlyBaseline` 空数组或仅剩经评审逐项写明 `readonlyReasonKey` 的极少数特例）；不存在 `custom` 无 `editor`/`customField` 却静默落只读的组件；`customField` 手写 6 类型 `if` 链已完全移除并由适配器注册表取代 |
| D3-d | **YAML/JSON 补全与悬停从契约派生收口**：core 支持 `SchemaDoc`/`TypeCatalog` 的可选 `titleKey`/`descriptionKey` 与展示层 `env.translate` 解析；实现并接入 `publishComponentContractIntellisense`（显式函数调用触发，导入零副作用），`vamis-editor` 初始化契约环境时注册内建契约目录；`schema-completions.ts` 合并契约目录（宿主插件 `publishRendererIntellisense` 与显式 `TYPE_CATALOGS` 宿主覆盖优先于自动契约目录的规则写清楚并测试：建议 宿主显式插件/注册器 `schema` 覆盖 > 契约目录 > 旧静态种子目录） | `core/src/schema-completions.ts`、`schema-type-docs.ts`/`schema-type-catalog.ts`（类型与注册合并）、`vamis` 契约补全投影模块（独立模块，不进 `./contracts` 自动副作用）、`schema-completions` 测试与编辑器源码面板测试 | `input-text` 补全候选包含契约全部场景字段且不多于去重集合；`crud` 事件补全与 `selectContractEvents` 一致（不再出现漂移项 `quickEditSuccess`）；字段与事件悬停描述来自 `descriptionKey`/`labelKey` 并随 `locale` 切换显示对应语言，插入 Schema 的 key 永远是原始标识符；宿主插件 `schema` 自定义说明优先于内建契约目录 |

---

### 非目标（本规划明确不做，防止执行者扩 scope）

1. 不做完整 `animations` 动画引擎、DSBuilder 拖拽建表、重型可视化规则构建器、100% 复刻 amis-editor；不在任何面板放未接能力的占位开关/假按钮（M6.5 与轨道 B 豁免口径）。
2. 不做 AI-04 自动协同写回、自动审批提交或 MCP 网络服务（AI 设计 §2/§10 的提案边界保持不变）；本规划只为 AI/工具查询提供更完整的契约数据基础。
3. 不改变第 0 档 `TemplateParamsPanel`「只消费模板参数、不加载 `vamis-editor`」的定位与包闭包边界。
4. 不把 `vamis-pro` 或任何具体业务系统的接口路径、字典规则、权限码写进 `vamis`/`vamis-core`/`vamis-editor` 源码或默认契约；`pro-*` 原生拖拽路线 B 不作为本规划验收项（推荐沿用 12-28 调研路线 A：模板物料/编译普通 Schema，或宿主按需用 `BlockContract`/显式 `properties` 驱动第 1 档参数面板）。
5. 不做跨机器独立部署的编辑器与远端运行时之间的版本握手与动态契约下发（CC §0.2 明确本期只支持同一构建内契约升级）。
6. 不因契约或面板适配器接入而上调组件 P0 TODO 百分比、组件「已完成」状态或编辑器 80% 进度数字；只有按组件自身双站逐章节验收标准完成运行时收口的组件，才另按组件任务卡走 TODO 更新流程。

---

## 6. 升级版 Definition of Done 与持续门禁

### 6.1 契约配套专用的 DoD（替代旧执行计划 §5.1 中允许“custom 一律只读过关”的口径）

本规划覆盖范围内的每个平台批与组件批，只有满足以下全部条款才可标「已完成」：

1. **属性可编辑真实性（新）**：契约声明非 `readonly` 且非 `isSlot` 的属性，在支持其 `valueModes` 的适配器下生成**真实可交互控件**，不得落入只读卡；`edit: 'readonly'` 必须附非空 `readonlyReasonKey`（zh-CN/en-US 均有文案）并在只读卡上展示具体原因与可用的源码/值编辑入口。D0-b 的 `legacyImplicitReadonlyBaseline` 只能减少、不能新增（CI 硬门禁）。
2. **写回与管道次数**：真实 `SchemaControls` / `VamisEditor` / `VamisNodeInspector` DOM 交互修改后，业务 Schema **仅目标路径变化**，`pipeIn`/`pipeOut` 各执行恰好 1 次；`undo`/`redo` 精确恢复；打开面板、切页签、切分组、切语言、保存其它字段均不补写 `defaultValue`、不触发多余历史；`false`/`0`/`''`/`null`/`'${expr}'` 与未知枚举原值保留。复合多字段适配器（`switch-more` 多键模式、`options-source` 模式互斥切换）**一次用户确认只产生一条 undo 历史**（见 §6.3 批量原子写回要求）。
3. **契约升级 A/B（补齐 `custom`）**：每类新适配器至少一组 A/B 测试，且必须包含 **`custom` + `editor` 字段升级用例**——B 契约新增一个带 `editor.kind` 的结构化字段（以及修改其 `options`/`valueModes`），**不修改任何 editor 生产源码与布局 `ref.customField`**，B 面板自动出现该结构化控件并真实写回/撤销，A 面板不出现；带未知字段、未知 `themeCss`、未知 `onEvent` 的 B→A→B 重开深度相等（除被用户显式修改的目标路径外）。
4. **动作配套（D2 起）**：契约 `actions` 在目标组件动作解析中出现一次且仅一次，支持宿主显式覆盖/`[]` 接管；参数表单由契约 `args` 驱动，切换动作按白名单清理私有参数；配置结果在画布/运行时真实触发目标 `doAction` 一次且 payload 匹配，一次 undo 恢复；`validateSchema`（传契约）对结果 0 误报。
5. **样式与计算样式**：凡契约 `styles` 声明或契约面板外观组写入的样式，在 Chromium `getComputedStyle` 下对正确 DOM 元素、声明的状态与选择器生效；卸载/重置后样式清理；`styles: []` 的组件不得因凑数出现运行时无挂载的 `themeCss` 区域（`[style.runtime.mount]` 守卫对 `canDetermine` 全绿）。
6. **事件与空页一致性**：契约事件在事件下拉（Manager 与无 Manager 两条路径）各出现一次，与契约集合一致；`dataSchema` 标题双语且变量插入产生正确 `${...}` 文本；零事件且无显式保留配置的组件不显示空事件页。
7. **多消费者一致（D0 起校验、D3 起补全）**：用契约驱动产出的典型 Schema 过 `validateSchema` 无 `UNKNOWN_COMPONENT_EVENT`/`UNKNOWN_ACTION_TYPE` 误报，且改坏字段值/事件名时 `validateSchema` 能按规则抓到；契约补全字段/事件集合与契约解析结果一致（无 `TYPE_CATALOGS` 旧种子额外混入假能力）。
8. **三档/双路径面板同构**：同一 `type` + `schema` + `exclude` 下，`Manager.buildPanels`、`buildPanelBody` 与 `buildInspectorPanelModel`（未显式传宿主覆盖 `properties` 时）生成的属性字段名集合、契约只读字段集合、`event-editor` 页签存在性一致；差异仅限 `mode` 声明的布局裁剪白名单（例如 `mini` 模式下不展示某些高级组需有显式配置依据）。单独 import `./inspector` 时 `event-editor` 等所有面板内出现的渲染器 type 均已注册（`hasRenderer` 全 true）。
9. **统一 i18n**：组件能力/运行时文案用组件 `*.locale.ts` 键，编辑器公共外壳与公共外观/动作字段用 `Editor.*` 键；全部走 core `registerLocalePack`（`extendLocale(..., false)` 不覆盖宿主）与 `useEditorTranslate`；内建契约/动作/适配器**不再用中文文案反查翻译 key**；zh-CN/en-US 原始词包键集与插值参数一致；同实例切语言不改 Schema、事件名、属性名、`actionType`、undo 栈、选中或源码草稿；`editor-i18n-guard` 通过（新文件零硬编码中文，存量基线只减不增）。
10. **包边界与门禁命令**：`./contracts` 纯入口零 SFC/`register.ts`/自动 locale 副作用；`./inspector` AST 闭包不含禁用文件（`manager.ts`、`builtins.ts`、`palette.ts`、`VamisEditor.vue`、`MiniEditor.vue` 等）；每个切片跑相关包测试 + `pnpm typecheck`（0 错误）；每阶段收口跑根 `pnpm test`（全绿）、`git diff --check`；改动包 `exports`/入口/闭包或懒加载时加跑 `pnpm build` 与 `pnpm preview:size`；有可见面板 UI 变化时按 `.cursor/rules/amis-visual-verify.mdc` 做 Amis 先、Vamis 后的双站截图核对（组件 TODO 百分比不动）。

### 6.2 新增自动化守卫分层（避免拖慢根 `pnpm test`）

| 守卫 | 位置建议 | 是否进根 `pnpm test` | 说明 |
|---|---|---|---|
| 隐式只读只减不增 + 契约 `editor` 字段可解析 + `pipe` 次数 + 补全/校验同源一致性 | `packages/vamis-editor/src/designer-contract-support.test.ts`（及 core 对应测试） | **是** | 直接 `import` `@maxid-open/vamis/contracts` 与纯 TS 组合函数，纯 Vitest 运行，**不起 Vite SSR server**，秒级完成 |
| `./inspector` AST 静态闭包 + `hasRenderer` 完整性 | 扩展 `packages/vamis-editor` 现有闭包测试文件（或新增同目录测试） | **是** | AST 读文件快；`hasRenderer` 测试用真实模块 import 时注意测试隔离，避免污染其它用例注册表（放独立测试文件，Vitest 按文件隔离模块环境） |
| `validateSchema` 对 `ComponentContract`/`BlockContract`/专有动作/target 三方一致 | `packages/vamis-core/__tests__/schema-validate-contract.test.ts`（新） | **是** | 纯函数测试；测试数据中的契约样本显式写预期标识，不做“拿契约映射和契约自己比”的同源自证 |
| 全量实时审计（含 `buildPanelBody` 158 类型全跑与文档种子值扫描） | `scripts/audit-designer-contract-support.mjs [--check]` | **否**（独立脚本，CI 单独 job 或阶段收口必跑） | 类似 `contract:plan`，避免每次单测起 Vite server 拖慢开发；`--check` 校验基线只减不增与桶闭合，并输出人类可读摘要 |
| Chromium 真实交互与 `getComputedStyle`、双站界面截图 | 各阶段收口任务卡 + 可复用 Playwright 脚本（参考 `scripts/audit-editor-components.mjs`，扩展采集「右栏只读卡数、未知渲染器占位节点数、未解析 `contract-*` 节点数」） | 批次收口执行 | `scripts/audit-editor-components.mjs` 已有真实鼠标/键盘点击审计骨架，建议 D3 在其 JSON 报告里增加上述三个面板健康字段，作为逐组件横向巡检工具 |

### 6.3 复合控件多字段原子写回接口（前置小扩展，D1-c 前必须具备）

当前 `SchemaControls.vue` 的 `ValueHost.setValue(name, raw)` 一次只能按单个 `name` 发 `emit('patch', field, value)`，Inspector `VamisNodeInspector.vue` 的 `onPatch(field, value)` 也只构造单字段 JSON Pointer 操作；`manager.ts` 有 `updateField(id, field, value)` 与 `panelChangeValue(value, diff, id)`（`manager.ts:888-911`，`updateField` 内部走 `panelChangeValue` 一次历史提交）。

若 `switch-more`（如 `horizontal` 开关同时改 `horizontal` 并清理关联旧键，或 `confirm` 开关同时改 `confirmText`/`confirmTitle`/`confirm`）通过多次 `setValue` 触发多次 `patch`，会导致一次开关操作产生多条 undo 记录，且 Inspector 外部宿主若逐条处理 `patch` 可能看到中间态。

最小且向后兼容的扩展方案：

1. `core` `ValueHost` 接口（`vamis-core/src/context.ts`）增加**可选**方法 `setValues?(entries: Record<string, unknown>): void`（键为字段名/点路径，值为已转换好的值；`undefined` 语义与 `setValue` 一致，调用方先用 `convertPanelWriteValue` 逐个转换再一次性传入）。
2. `SchemaControls.vue` 的 `provideValueHost` 实现 `setValues`：逐个查 `fields.value.get(name)` 调 `convertPanelWriteValue` 转换（保持与单字段完全相同的清洗与 `pipeOut` 语义），若有任一结果 `ok: false` 则整批不写；全部成功后 **emit 一次新事件 `'patch-many'`（载荷 `Array<[field: string, value: unknown]>`）**，保留旧 `patch` 事件不变（宿主未监听 `patch-many` 时的兼容：组件内若无监听者，兜底循环 emit `patch`？**不要**——循环 emit 又会拆历史；规定 `setValues` 仅在支持 `patch-many` 的容器（新版 `VamisEditor` 面板与 `VamisNodeInspector`）中使用，独立裸用 `SchemaControls` 未传监听时 `setValues` 退化为单对象合并或按序 `patch` 并在文档注明。更稳妥：`ValueHost.setValues` 先由 `SchemaControls` 检测 Vue `getCurrentInstance()?.vnode.props` 是否绑定 `onPatchMany`，未绑定时回退逐条 `patch` 并保证字段间互不覆盖——由于每次 `setValue` 基于 `props.value` 计算 `setByPathCopy`，若父组件同步更新 `props.value` 则顺序写互不丢值，但会产生多条历史；因此 D1 主路径（VamisEditor 与 Inspector）必须接 `patch-many` 保证一次历史）。
3. `VamisEditor` 面板 patch 处理处：`patch-many` 在一份克隆 Schema 上用 `setByPathCopy` 依次应用全部 `[field, value]`，调 `manager.panelChangeValue(nextSchema, undefined, nodeId)` **一次提交历史**（先核 `panelChangeValue` 对删除键 `undefined` 的处理是否与 `updateField` 一致——`updateField` 对 `value === undefined` 是删键还是置 `undefined` 要读 `manager.ts:903-911` 源码确认，若置 `undefined` 而原契约期望删键，则在 `setByPathCopy` 应用时按现有 `updateField` 同款语义处理，保持两种入口导出 Schema 完全一致）。
4. `VamisNodeInspector`：把多条 `[field, value]` 映射为多个 JSON Pointer `add`/`replace`/`remove` 操作放进**同一个 `SchemaPatchOperation[]` 数组**，调一次 `applySchemaPatch(cloneSchema(doc), { operations })` 原子应用，emit **一次** `patch`（其 `operations` 字段本来就是数组，天然支持多操作！只需类型/文档说明一次 `patch` 可含多字段原子操作）+ 一次 `change`/`update:modelValue`。这样宿主用现有 `v-model` 接收完整 Schema 就完全无感，外部做 undo 也只需一次快照。

先核 `manager.ts:888-915` 与 `panelChangeValue` 现有 `diff` 参数能力（若 `panelChangeValue` 已支持一次传入构造好的 `next` 完整节点 Schema，则无需改 manager 方法签名，只改面板事件桥接即可）。

---

## 7. 风险与缓解措施

| 风险 | 具体表现 | 缓解与防线 |
|---|---|---|
| **假适配 / 面板写了运行时不认** | 为了清零只读卡，把 `object` 字段统一用 `json` 或 `input-text` 糊上，用户以为能配但运行时忽略或格式不符 | 清零目标按「契约声明且运行时真实消费」核字段；`options-source`/`autoFill`/`validations` 等写回格式必须先在 core/运行时源码核实键路径与值形态；DoD 要求画布行为或 `validateSchema` 联动验证，禁止只断言 JSON 多键（CC-D9） |
| **`pipeIn`/`pipeOut` 双调与字符串 JSON 误 parse** | lessons 已发生：组合期预调 `pipeIn` 导致执行 2 次；`json` 框把字符串 `'YES'` JSON.parse 失败静默拒写；`'10'` 被误转数字 10 | 组合器禁止执行 `pipe*`；`json` 仅用于真对象/数组字段；字符串与标量哨兵用显式 `valueModes`/`acceptsValues` 的保型 `pipeIn/pipeOut`，清空返回 `undefined` 且按需 `__editorKeepEmptyString`；每个适配器测 `'{"a":1}'`（业务字符串本身长得像 JSON 时不应被意外 parse，除非字段声明了 JSON 模式）等边界输入 |
| **表达式被求值后写回、破坏动态绑定** | 面板用数据域求值后的 `true`/`'张三'` 覆盖用户原本的 `'${flag}'`/`'${name}'` | 面板 `panelData` 只放 Schema 原始值（`SchemaControls.buildPanelData` 现状就是取原始 Schema + `pipeIn`，不要改成先 `dataMapping` 求值）；`formula-input` 默认展示原始表达式字符串；测试断言含 `'${...}'` 的字段打开面板后输入框文本含 `${...}` 原文且未改其它字段时 Schema 完全不变 |
| **`options-source` / `switch-more` 多键切换丢旧数据或写互斥键冲突** | 从 `source` 切到 `options` 或切回时留下两套配置导致运行时分叉；`horizontal` 从对象切布尔丢子配置 | 模式切换策略在契约 `editor.props` 明确声明（`preserveInactive: true/false`）：默认对运行时允许共存但优先级明确的键保留未编辑键（如 `options` 静态与 `source` 动态的优先级按运行时规则提示用户当前生效源），只有用户明确点「切换数据源类型」才清理冲突键并在弹窗二次确认提示；一次确认原子写回；undo 完整恢复切换前对象 |
| **Inspector 闭包膨胀或 CI 闭包测试失败** | 修复 `event-editor` 注册时把 `manager.ts`、`builtins.ts`、`palette.ts`、完整 `VamisEditor` 或 Monaco 拉进 `./inspector` | 严格按 D0-e 先改 `EditorManagerKey` 走 `./manager-key` 再迁注册；轻量字段源码弹窗用 vamis-ui `Dialog` + 表单控件/`textarea` 手写 YAML 解析（`yaml` 包纯 JS 已在 editor 依赖内，不引 Monaco），公式弹层懒加载且首屏不实例化 Monaco；每刀必跑 AST 闭包守卫与 `pnpm preview:size`（涉及构建时） |
| **外部旧插件与兼容快照回归** | `fieldsForType`/`typeProps`/`legacyFieldsForPanel`/`panelTabTitlesForBody` 中文旧 API 返回结构变化导致外部测试失败 | 旧 API 继续走 `collectTopLevelFields` 兼容快照（只收 `input-text`/`textarea`/`input-number`/`switch`/`select` 等，`controlFor` 映射不变——`labelWidth`/`options` 从只读变可编辑后进入 `legacyFieldsForPanel` 属于合理能力增强，但若旧快照测试硬编码字段数，应按项目规则核实是“预期内的真实能力增加”后更新对应断言并说明理由，绝不为保旧快照继续造假只读）；`panels.ts` 的 `typeProps` 初始化快照继续保留中文兼容导出，不用于响应式显示 |
| **并发在途工作与共享文件冲突** | ConditionBuilder 正在收口、其它 lane 在改 `panel-metadata.ts`/`contracts.ts`/`CONTEXT.md`；审计数字随工作区变动 | D0 脚本以实时审计 + 桶闭合断言为主，硬编码基线只锁定 `implicitReadonlyBaseline` 字段键集合（按 `canonical.field` 而非数组下标或计数硬编码）；所有共享热点文件串行编辑；不动任何未提交的在途修改，不替其它任务勾选状态 |
| **进度虚报** | 把“接了适配器”写成组件 100% 或编辑器 100% | 本规划只维护「契约配套完成度」（只读基线剩余数、`editor` 适配器覆盖数、多消费者接通数）这一独立度量，与组件 Amis 语义百分比、编辑器 80% 历史进度分开呈现 |

---

## 8. 附录

### 8.1 只读卡 Top 高频字段速查（用于 D1/D3 排批）

以下数字为 149 个有代表专用面板 canonical 的 602 个只读实例按字段名聚合（仅列高频代表项，全量逐字段清单由 D0-a 脚本输出）：

| 字段名 | 只读 canonical 数 | 主 `valueType` | 计划通道 |
|---|---:|---|---|
| `horizontal` | 62 | object | `switch-more`（D1-c，FormItem 共享片段） |
| `validations` | 61 | object | `validation-rules` 基础版（D1-c 交付常用规则勾选 + 参数表单 + JSON 视图切换，非只读），D3-c 进阶增强 |
| `validationErrors` | 61 | object | `kv-mapping`（D1-c） |
| `autoFill` | 61 | object | `kv-mapping`（D1-c） |
| `staticSchema` | 60 | schema | 基础 `sub-schema`（类型选择 + YAML/JSON 弹窗，D1-c），D3-c 升级递归字段 |
| `labelWidth` | 59 | string | `width-input`（D1-c） |
| `body` | 22 | schema / array | `isSlot` 区域插槽通道，移出属性只读（D1-e） |
| `shortcuts` | 9 | array | `array-items`（`{label, value}` 行配置，D3-c；若 D1 后紧接做可提前） |
| `disabledDate` | 9 | string | `formula-input`（D1-c） |
| `timeConstraints` | 9 | object | `sub-schema` / 对象子表单（D3-c） |
| `loadingConfig` | 8 | object | `switch-more`（D3-c） |
| `itemActions` | 8 | array / object | `array-items` + 子项配置（D3-c） |
| `menuTpl` / `valueTpl` | 8 / 4 | schema | `sub-schema`（D3-c） |
| `columns`（`grid`/`hbox`/`select`/`transfer` 等 7 处） | 7 | array | `array-items` 列字段模板（D3-c） |
| `transform` | 6 | object / string | `formula-input`（string 形态）/ `sub-schema`（D3-c） |
| `searchResultColumns` / `leftOptions` / `ranges` | 5 / 5 / 5 | array | `array-items`（D3-c） |


### 8.2 执行者开工前必读源码锚点速查

| 主题 | Vamis 位置（相对仓库根） | Amis 对照（相对 `../amis`） |
|---|---|---|
| 契约类型与过滤 | `packages/vamis/src/component-contract.ts`、`packages/vamis/src/contracts.ts`（`DEFAULT_ENTRIES` `:1880`、查询 `:2167`） | `packages/amis-editor-core/src/plugin.ts`（`PluginInterface`、`RendererPluginAction` `:1081`） |
| 属性组合与只读降级 | `packages/vamis-editor/src/property-contract.ts`（`propertyControlForContract` `:156`、`customFieldControlForContract` `:237`、`composePropertyContractPanel` `:423`） | `packages/amis-editor-core/src/tpl.tsx`（`getSchemaTpl`）、`packages/amis-editor/src/tpl/*.tsx` |
| 样式组合 | `packages/vamis-editor/src/style-contract.ts`、`theme-base-builder.ts`、`theme-css-keys.ts` | `packages/amis-editor/src/tpl/style.tsx`、`packages/amis-editor/src/renderer/style-control/` |
| 面板管线 | `packages/vamis-editor/src/panel-metadata.ts`（`PANEL_ALIASES` `:6665`、`buildPanelBody` `:6687`）、`manager.ts`（`buildPanels` `:736`）、`SchemaControls.vue`、`builtins.ts`（`panelFor` `:93`、`event-editor` 注册 `:611`） | `packages/amis-editor-core/src/plugin.ts`（`BasePlugin.buildEditorPanel` `:1126` 附近与 `:1140` 区域读取） |
| 事件与动作 | `packages/vamis-editor/src/event-actions.ts`（`resolveEditorEvents` `:481`、`ACTION_OPTIONS` `:120`、`actionFieldSchema` `:845`）、`EventEditorRenderer.vue`、`EventEditor.vue`、`EventActionDialog.vue`、`event-controls.ts` | `packages/amis-editor/src/renderer/event-control/`（`actionsPanelManager.ts`、`comp-action-select.tsx`、`helper.tsx`、`actionsPanelPlugins/`） |
| 运行时动作执行 | `packages/vamis-core/src/actions/run.ts`（`getAction` 分支与 `runComponentAction` `:501-513, 822`、`componentId` 目标解析 `:586-592`） | `packages/amis-core` 动作执行与 `Amis` `RendererConfig` 相关源码 |
| 校验与补全 | `packages/vamis-core/src/schema-validate.ts`（`isBlockContract` `:136`、`checkActionsInEvent` `:377`、事件检查 `:512-526`）、`schema-completions.ts`、`factory.ts`（`publishRendererIntellisense` `:34`） | `packages/amis-editor/src/validator.tsx` |
| Inspector 与 Block | `packages/vamis-editor/src/inspector/`、`packages/vamis-editor/src/contract-readonly.ts`、`manager-key.ts`、`packages/vamis-core/src/block-types.ts`、`packages/vamis/src/blocks/index.ts` | `packages/amis-editor-core/src/component/SubEditor.tsx`、`ScaffoldModal.tsx`（仅作交互参考） |

### 8.3 给编码执行者的任务模板（每刀开任务卡时复制）

```text
任务卡编号：DP-<阶段>-<序号>（如 DP-D1-03）
目标可观察行为（一句话）：例如「input-text 面板的 validations 字段由只读卡变为可勾选 isRequired/isEmail 并写回 schema.validations」
契约改动（文件 + 字段）：仅改 *.meta.ts / 共享工厂 + *.locale.ts（zh-CN、en-US 同步键）时写明键名；涉及 types/valueModes 变化列出前后对照
适配器与运行时核对：
  - 控件 kind 与适配器文件：
  - 运行时读取该字段的文件:行号与期望类型/路径/默认值规则：
  - pipeIn/pipeOut 转换规则（如何保证各执行一次、清空/哨兵/表达式原值处理）：
RED 测试（先写并跑出失败）：
  - 文件与用例名：
  - 失败断言截图/日志摘要：
最小实现 GREEN 与回归：
  - 新增测试通过 + 相邻 property-contract/roundtrip 测试不修改期望通过：
  - pnpm typecheck 0 错误：
  - 涉及多字段写回：一次确认只产生一条 undo 历史（附断言）：
门禁自检：
  - 未新增 implicitReadonlyBaseline 基线外字段（或按本批减少并更新基线）：
  - descriptionKey 已显示；无新增中文硬编码（editor-i18n-guard 通过）：
  - 若触碰 Inspector/事件控件：AST 闭包与 hasRenderer 测试通过：
  - 若触碰契约/动作：validateSchema（传契约）对产物 0 误报、构造坏数据能报错：
浏览器验收（有可见 UI 变化时）：Amis 8888 先、Vamis 5173 后截图/录像路径；Chromium 写回→画布行为→undo/redo→切语言 0 pageerror
边界声明：不改组件 TODO 百分比，不上调编辑器百分比；若运行时本身不支持该值形态，不写假适配，记录到对应组件 TODO 并保持诚实只读+原因（附 readonlyReasonKey）。
```
