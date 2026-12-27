# 组件契约单一真源设计：运行时、编辑器与 i18n 同步

- 日期：2026-12-25
- 状态：**首批已合入主线（Button/Action 事件契约与事件 i18n，至 `b474ef58`）；CC-04a（通用契约/资源查询、共享事件解析器、事件 A/B 升级门禁、页签与分组稳定内部 ID）已在 `dev` 工作区落地**；属性/样式契约、完整属性 A/B 升级与 B→A→B 保真、运行时组件语言包联动与同实例切语言运行时提示仍为待实施设计
- 来源分支：`experiment/component-contract`（合入至 `b474ef58`）
- 分叉基线：`5ebc159a`（编辑器插件事件/动作元数据协议，固定提交，不指代当前 `main`）
- 已交付实验提交：`5faca834`（Button 事件契约）、`ca4e8533`（Button 事件契约 i18n）
- 适用范围：组件能力元数据、编辑器右侧面板、运行时事件、组件语言包
- 关联文档：[编辑器设计](../../design/extend/editor.md)、[国际化设计](../../design/extend/i18n.md)、[编辑器面板验证规格](2026-12-23-editor-panels-events-iframe-verify.md)

## 0. 设计结论

组件的**能力契约**应与组件实现同置，由 `@maxid-open/vamis` 对外提供；运行时和编辑器共同消费。编辑器继续负责面板布局、交互、插件覆盖和 Schema 回写，不迁入运行时组件包。

本设计同时保留两种“真源”，二者职责不同：

1. **业务 Schema 是页面状态真源**：面板修改、撤销重做、源码编辑和画布预览都读写 Schema。
2. **组件契约是组件能力真源**：组件有哪些属性、样式区域、事件和专有动作，由组件旁契约声明；运行时和编辑器不得各自维护互相漂移的清单。

**自动适配的判据**：保持 editor 生产源码不变，只升级同一份组件实现、契约和语言资源并重新构建，已支持的能力能在真实面板中出现、编辑和撤销，且被当前画布及 SDK 消费。只改 Vue 代码而不声明契约，或只让面板多写一个 JSON 键，都不算适配。

**组件 i18n 的判据**：同一组件在编辑器、画布、独立 Vue 应用和 SDK 中使用同一套语言选择与回退规则。面板字段名、运行时内置提示和用户填写的业务值是三类不同的文本；切换语言不能把界面翻译写进页面。

### 0.1 可行性依据与现存缺口

本次以 `bdcd3c17` 的实际链路为准：

- **能复用**：`Action.vue` 已按 `ACTION_EVENT` 派发；`Action.meta.ts`、`Action.locale.ts` 通过纯 `contracts` 出口供 editor 使用。`plugin-events.test.ts` 与 SDK 的 `button-events-contract-ui.test.ts` 分别覆盖菜单和真实派发。这证明一个组件的事件清单能共享，尚未证明版本升级。
- **还不能自动发现**：`event-actions.ts` 手工填充 `TYPE_EVENTS` 与 `BUILTIN_PLUGIN_EVENTS`；`builtins.ts` 为物料和仅面板插件分别复制清单。`buildButtonPanel()` 仍手写字段、枚举和布局。若仅把 `text('label', '按钮文案')` 换成 `text(meta.label.name, …)`，下一个新增字段依然不会出现。
- **还不能整体切换语言**：`withCommonPropertyGroups()`、`collectTopLevelFields()` 根据中文标题 `属性` / `基本` 分流；`panels.ts` 在模块初始化时生成 `typeProps`，内建插件也提前构造 `panelBody`。先翻译再匹配会丢分组，先翻译再缓存会冻结语言。`VamisEditor.vue` 的事件翻译注入和独立事件面板对宿主 `translate` 的处理也不同。
- **事件 i18n 不是运行时 i18n**：`event-locale.ts` 由编辑器触发，独立渲染不经过它。`Action.vue` 两处异常兜底仍写死「操作失败」。反过来，core 已实现 locale、插值、业务 Schema 本地化与 SDK 更新，不应重建这些机制。

### 0.2 版本承诺

本仓按 `pnpm version:check` 固定版本发布，editor 以 `workspace:*` 引用 vamis，`./contracts` 是静态模块。第一阶段只支持**同一构建里的适配**：使用同一份 vamis 实现与契约，同一份 core 注册表；升级依赖后重新构建、重新加载。已发布的旧 JS 不会感知磁盘上的新包。若宿主独立部署编辑器与远端运行时，必须另行设计运行时能力握手和资源加载；本期不通过读取本地包版本猜远端能力。

区分三个概念：

1. **发布版本**标识一组 workspace 产物，供定位问题，不在 editor 写 `if (version >= …)` 分支。
2. **契约协议 `protocol: 1`** 定义消费者读懂的结构和语义。可忽略的附加信息向后兼容；改变必需字段语义或编码时升级协议。未知协议不猜测、不冒充未迁移组件。
3. **业务 Schema 兼容性**由真实字段、事件名、枚举值和缺省行为决定。协议相同也可能发生破坏性变更。不要把包版本、协议号或翻译后的默认值写入用户页面，更不修改 `lcdp.ir/v1`。

新增已支持类型的可编辑属性、可选枚举值、已开放事件页中的事件和翻译资源，目标是 editor 零源码改动。新交互控件、复杂联动、新样式挂载方式、破坏性改名与默认行为变化必须显式适配；不能自动推断。详见 §7、§9。

## 1. 背景与问题

Amis 6.13.0 的运行时组件与编辑器插件分属不同包。运行时通过 `dispatchEvent()` 派发事件，编辑器插件另写 `events` 和 `panelBodyCreator`。这种分层避免运行时依赖设计器，但新增属性、样式或事件时主要靠人工同步两处。

Vamis 基线已把事件/动作元数据接入编辑器插件协议，但内建组件清单仍集中在 `packages/vamis-editor/src/event-actions.ts`。这解决了宿主扩展入口，没有解决以下漂移：

| 变更 | 仅改运行时的结果 | 仅改编辑器的结果 |
|---|---|---|
| 新增 Schema 属性 | 面板看不到 | 出现运行时忽略的假配置 |
| 新增样式区域或状态 | 外观面板无法编辑 | 能写 `themeCss`，目标区域可能不消费 |
| 新增事件 | 事件下拉没有选项 | 能配置 `onEvent`，实际永不触发 |
| 修改事件上下文 | 变量说明过期 | 面板描述与真实 payload 不一致 |
| 新增文案 | 编辑器可能只有中文 | 各组件各自实现 locale，回退不一致 |

目标不是让编辑器自动猜测运行时实现，而是建立明确、可测试的共享契约。

## 2. 目标与边界

### 2.1 目标

- 组件契约与组件实现同目录、同评审、同测试。
- 运行时和编辑器共同消费稳定标识、默认值、枚举和事件数据定义。
- 属性、外观和事件面板从内建组件契约派生，不再复制能力清单。
- 宿主插件仍可覆盖内建组件元数据，普通字符串文案保持兼容。
- 契约显示文案使用稳定翻译键，复用 core locale 注册与回退。
- 切换语言只改变显示，不改变事件名、Schema 或 `onEvent`。
- 每次只迁移一个可观察行为，以 TDD 垂直切片推进。

### 2.2 非目标

- 不从 TypeScript 接口、Vue SFC 或 CSS 自动推断完整面板。
- 不把 Vue 组件、EditorPlugin、面板 Schema 或编辑器控件塞进契约模块。
- 不让 `@maxid-open/vamis` 依赖 `@maxid-open/vamis-editor`。
- 不引入第二套 i18n 状态或新的国际化依赖。
- 不在一次提交中迁移全部组件，也不在契约形状尚未验证前编写代码生成器。
- 不因元数据迁移提高组件完成度或宣称完整对齐 Amis Editor。

## 3. 核心决策

| 编号 | 决策 | 约束 |
|---|---|---|
| CC-D1 | 契约归组件包，面板归编辑器包 | 依赖方向保持 `vamis-editor → vamis → vamis-core` |
| CC-D2 | 契约模块保持纯数据、无导入副作用 | 导入契约不得注册语言包、渲染器或 Vue 应用 |
| CC-D3 | 通过 `@maxid-open/vamis/contracts` 暴露 | 子路径不得经运行时 barrel 拉入全部 SFC |
| CC-D4 | 编辑器负责展示与策略 | 分组、排序、上下文显隐、弹窗和回写留在 editor |
| CC-D5 | 稳定标识不翻译 | `type`、属性名、事件名、动作名、样式键和 `onEvent` 键与 locale 无关 |
| CC-D6 | 显示文案使用翻译键 | 复用 core 当前语言 → 默认语言 → zh-CN → 原 key 回退 |
| CC-D7 | 宿主显式配置优先 | 宿主插件元数据 > 内建组件契约 > 迁移期 legacy 回退 |
| CC-D8 | 别名共享规范契约 | `button`/`action` 等别名不得复制事件清单；场景差异用 overlay 表达 |
| CC-D9 | 面板存在不等于能力完成 | 必须由真实运行时行为或计算样式验收 |
| CC-D10 | 逐组件、逐能力迁移 | 每次 RED → GREEN 只实现当前行为，GREEN 后再去重 |
| CC-D11 | 以同构建的组件契约驱动升级 | editor 只识别协议和能力语义，不按组件版本维护清单 |
| CC-D12 | 先按稳定 ID 组装，最后按实例翻译 | 标题、描述、选项文案不参与匹配、缓存身份或持久化 |
| CC-D13 | 未知能力保留数据，限制编辑 | 不把未知协议当 legacy；禁止静默改值、补默认或删除旧配置 |

## 4. 目标架构

```mermaid
flowchart LR
  subgraph component["@maxid-open/vamis"]
    runtime["Action.vue<br/>运行时行为"]
    contract["Action.meta.ts<br/>能力契约"]
    locale["Action.locale.ts<br/>语言包与纯解析"]
    runtime --> contract
    locale --> contract
  end

  subgraph editor["@maxid-open/vamis-editor"]
    plugin["EditorPlugin<br/>覆盖与场景策略"]
    panel["Panel / EventEditor<br/>布局与交互"]
    manager["EditorManager<br/>Schema 与撤销重做"]
    plugin --> panel
    panel --> manager
  end

  contracts["@maxid-open/vamis/contracts<br/>无副作用公共出口"]
  contract --> contracts
  locale --> contracts
  contracts --> plugin
  contracts --> panel
  manager --> schema["业务 Schema<br/>页面状态真源"]
```

依赖规则：

- 运行时组件可以同目录导入契约常量与类型。
- 编辑器通过公共 `contracts` 子路径按 type 查询内建契约；不逐组件导入 `ACTION_EVENTS` 等专属常量。已有命名导出保持兼容。
- 契约可以使用 `import type` 引用 core 类型；运行时值依赖应保持最小。
- 契约不得导入 `.vue`、editor 插件、编辑器控件或 DOM API。
- 语言包注册由消费方显式执行；内建默认语言包不得覆盖宿主预置翻译。运行时不通过 editor 或全量 `contracts` 索引注册资源。

### 4.1 契约发现与运行时一致性

- `packages/vamis/src/contracts.ts` 暴露纯查询 `getComponentContract(type)` 和按规范类型取得资源的纯查询。索引只收同置元数据和语言资源，不 import `register.ts`、`renderer-loaders`、SFC 或带注册副作用的入口。首批在 vamis 包内显式收录规范契约；给已有契约加字段不改索引。索引收录不是新增物料、默认 scaffold 或自动生成专用布局。
- 规范类型及别名沿用 `register.ts` / `extras` → `renderer-defs.ts` 已生成的 `RENDERER_DEFS`，不在 `*.meta.ts` 另写 `aliases`。对静态 type/alias 建索引；同名冲突、孤立契约在测试中失败。依赖 `test`、权重或宿主重注册的动态匹配，以实际 renderer 和插件声明为准，不能仅凭近似名称套用内建契约。
- 返回原请求类型与规范契约，分别用于精确覆盖与共享能力。`button`、`submit`、`reset` 在运行时都指向 `action`，**不等于**都应展示相同面板。保留 `button` / `action` 的内建事件、`submit` 的类型回退和 `reset` 的通用回退作为迁移基线；扩展到新场景需显式开放并有测试，不改写 Schema 的 `type`。
- 解析结果须区分 `found`、`absent`、`unsupported`。发布构建中缺少 `./contracts` 导出是依赖错误，静态导入失败不能靠运行时回退处理。`unsupported` 仅针对已加载但不理解的数据。新协议、新控件或声明失配给出含 type、能力路径、原因的诊断；不使其他组件失效。

## 5. 文件与命名约定

以 Action 为范例：

```text
packages/vamis/src/renderers/
├── Action.vue          运行时实现
├── Action.meta.ts      稳定标识、事件/属性/样式能力定义
└── Action.locale.ts    组件语言包与纯本地化辅助

packages/vamis/src/contracts.ts
packages/vamis-editor/src/event-locale.ts
packages/vamis-editor/src/event-actions.ts
packages/vamis-editor/src/EventEditorRenderer.vue
```

约定：

- 一个规范组件实现对应一个规范契约文件；别名映射到同一契约。
- `*.meta.ts` 不保存当前语言文案，不保存画布节点状态。
- `*.locale.ts` 保存翻译资源；纯本地化函数返回副本，不修改契约原值。
- 多组件共享能力只有在第二处真实复用出现后再抽取，不预先建立庞大通用继承树。
- 组件专属面板布局继续放 `panel-metadata.ts` 或对应插件；能力清单迁移后，布局代码引用契约，不再复制名称、选项或默认值。

## 6. 契约模型

以下是目标模型，用于指导后续切片；未实现的字段不得视为当前能力。

```ts
export interface ComponentContract {
  readonly protocol: 1
  readonly type: string // 规范 type，索引从此字段取键
  properties?: readonly ComponentPropertyContract[]
  styles?: readonly ComponentStyleContract[]
  events?: readonly ComponentEventContract[]
  actions?: readonly ComponentActionContract[]
}

type Scalar = string | number | boolean | null

export interface ComponentPropertyContract {
  name: string
  labelKey: string
  descriptionKey?: string
  valueType: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'schema'
  accepts?: readonly Scalar[] // 额外合法哨兵值，例如 label: false
  edit: 'auto' | 'custom' | 'readonly'
  defaultValue?: Scalar // 仅无条件常量，缺省不代表空串
  options?: readonly { labelKey: string; value: Scalar }[]
}

export interface ComponentStyleContract {
  className: string
  labelKey: string
  states?: readonly ('default' | 'hover' | 'active' | 'focused' | 'disabled')[]
  capabilities?: readonly (
    | 'font'
    | 'background'
    | 'border'
    | 'radius'
    | 'padding'
    | 'margin'
    | 'shadow'
  )[]
  selectors?: readonly { labelKey: string; selector: string; isRoot?: boolean }[]
}

export interface ComponentEventContract {
  eventName: string
  eventLabel: string // 保持现有事件 API；内建契约存 key
  description?: string
  defaultShow?: boolean
  strongDesc?: string
  dataSchema?: readonly Record<string, unknown>[]
}

export interface ComponentActionContract {
  actionType: string
  actionLabel: string // 内建契约存 key
  description?: string
}
```

### 6.1 属性契约

属性契约声明运行时真实消费的 Schema 字段及其编辑器表示：

- `name` 是唯一的真实 Schema 路径，不再同时维护 `Record` 的外层键。属性、样式区、事件、专有动作分别按 `name`、`className`、`eventName`、`actionType` 去重。数组顺序只决定默认展示顺序，不作为身份。
- 契约给出值域与是否允许自动编辑，不暴露 `input-text` 等 editor 控件名。首版 `auto` 只处理已有适配器的顶层标量与同类型选项；`custom` 需要专用编辑器，`readonly` 只读。路径、复合值、表达式或哨兵值不能无损处理时，保留原值并提示，不把对象转字符串。不能用默认文本框兜底任意新类型。
- 运行时已经在 core 或 UI 纯函数里定义的计算规则不反向依赖 vamis。可共享常量在原所有者处定义并单向引用；涉及条件的缺省值仍由运行时计算，用行为测试约束。`defaultValue` 仅在原值为 `undefined` 时作为面板提示，不能在打开、切语言、保存其他字段时写回；显式 `false`、`0`、`''`、`null` 不能被覆盖。恢复缺省应删除该字段而非写入当前默认值。
- 面板内部状态使用 `__editor*` 前缀，并在写回前清理。
- 复杂显隐、所在 Dialog/Drawer 等路径条件和跨字段布局可以留在插件，不强行塞入通用契约。

以 Button 两个属性验证边界：

```ts
const properties = [
  { name: 'label', labelKey: 'Action.property.label', valueType: 'string', accepts: [false], edit: 'auto' },
  { name: 'block', labelKey: 'Action.property.block', valueType: 'boolean', defaultValue: false, edit: 'auto' },
] as const satisfies readonly ComponentPropertyContract[]
```

`actionLabel()` 对未设置的 `label` 可回退 `title`，而 `false`、空串显式隐藏；字符串可以是模板。面板只编辑原始表达式，不能把求值结果或回退标题填回 `label`。`actionLevel()` 存在 `primary` 回退，`size` 还受纯图标状态影响，不能照抄下拉首项作为运行时默认。

### 6.2 样式契约

样式契约声明组件可编辑区域、状态和能力，不负责绘制面板：

- `className` 对应运行时 `themeCss` / `useCustomStyle` 的真实挂载点。
- `states` 只列运行时消费的状态后缀。
- `capabilities` 控制字体、背景、边框等字段集合。
- `selectors` 对应 `wrapperCustomStyle` 的真实目标。
- CSS 变量默认值和组件 token 可以继续属于主题系统；契约引用 token，不复制整套主题 CSS。

### 6.3 事件与动作契约

- `eventName` 是运行时派发的稳定名称。
- `dataSchema` 描述真实事件上下文，不只用于下拉显示。
- 全局通用动作继续由动作系统提供；组件专有动作才进入组件契约。
- 事件页仍由面板显式放置 `event-editor`；声明事件不得自动给所有组件增加事件页。

## 7. 编辑器消费与覆盖顺序

内建能力按以下顺序解析：

```text
宿主插件显式元数据
  → 内建组件契约
  → 迁移期 legacy 回退
```

### 7.1 一条解析链，按能力覆盖

1. 先保留请求 type，查找该类型宿主显式声明，再查允许继承的规范类型宿主声明；最后才取内建契约与场景策略。沿用 Manager 注册顺序及动态 `events(schema)`，不要把 `builtins.ts` 预填的静态列表误判为宿主覆盖。宿主自定义整份面板时不强行追加自动字段。
2. **未提供与显式空列表不同**：`undefined` 表示该能力未接管，可下探；`[]` 表示已接管但不提供该类能力，禁止拼接或回退。只覆盖事件不影响属性、样式和专有动作。专有动作与全局通用动作分开，不能因空列表隐藏通用动作。
3. 迁移以能力为单位。事件列表一次迁完整；属性逐字段迁移时，保留未迁移的手写控件，已迁移的控件原位换成字段引用。已删除的契约项不能经旧表或 `GENERIC_EVENTS` 复活。历史 `EVENT_LOOKUP` 只可辅助显示旧配置，不能决定能否新增。
4. `getPluginEvents`、独立 `eventsForType`、物料插件与仅面板插件共用同一个内建解析器，按调用上下文叠加宿主策略。`EditorManager` 与模块级缓存只保留原始契约、键和布局，不缓存翻译后的副本。不得共享可写的 `options`、`dataSchema` 等嵌套对象。

### 7.2 让新增字段无需编辑面板代码

布局只声明稳定槽位（如 `properties.basic`、`appearance.base`）、需要精确排布的字段引用、专用控件和显式排除项。对已启用契约的面板，按以下顺序生成：

1. 用 `name` 放置显式引用，记录已消费字段。引用丢失、重名或与手写字段撞名在开发/CI 报错，线上跳过冲突编辑入口，不重复生成。专用布局可以调整顺序和控件，不能重写值域、默认值或事件清单。
2. **收集剩余项**：未放置、未排除且适配器支持的 `auto` 字段按契约顺序进入属性页的“其他属性”组，空组不渲染。已支持的枚举更新来自 `options`，无需另维护白名单。`custom` 无适配器、未知语义或当前值不可表示时，给出只读提示与源码入口。新增样式区域/事件仅进入已开放的对应页，不自动给未迁移类型创建整套面板。
3. 先用稳定页签/分组 ID 合并公共属性、校验和状态，再创建按实例翻译的展示副本。`withCommonPropertyGroups`、`collectTopLevelFields`、活动页签和分组展开状态均不得以翻译后的标题为键。旧 `panelBodyForType` / `fieldsForType` 无上下文调用保持兼容，不把 `typeProps` 初始化快照用作响应式展示源。
4. 编辑仍走 `SchemaControls` / `ValueHost` / `manager.updateField` 或 `panelChangeValue`，只提交用户改动的路径；`pipeIn` / `pipeOut` 各执行一次。不能用面板模型整体重建业务 Schema。显隐、方向和语言变化都不产生历史记录，撤销/重做后按当前节点及 `state.version` 取值。

## 8. i18n 设计

### 8.1 翻译键与资源

Button 当前实现是后续组件的基准：

```text
Action.event.click
Action.event.click.description
Action.event.data.context
Action.event.data.nativeEvent
```

`Action.locale.ts` 同置提供 `zh-CN` 和 `en-US`。翻译键属于组件契约公共 API，应避免无兼容计划地改名。按文案的所有者划分：

- **组件能力文案**：`Action.property.label`（按钮文案 / Button text）、`Action.option.level.primary`、`Action.style.*`、`Action.event.*`、`Action.action.*`。翻译描述、选项标签、样式区域、`strongDesc` 和事件数据结构的标题，不翻译 `value`、选择器、属性路径或示例数据。旧的 `eventLabel` 等字段通过适配器解析，不要求宿主重写插件。
- **组件运行时内置文案**：如 `Action.runtime.failed`（操作失败 / Action failed）。在实际通知、渲染或校验时调用当前 `env.translate`，只替代内置兜底；已有 `Error.message`、用户 `confirmText` 等保留来源语义。已有 core 公共键继续复用，不在每个组件复制一份。
- **编辑器公共文案**：页签“属性 / 外观 / 事件”、通用分组、操作按钮和兼容性诊断归 `Editor.*`，不随每个组件重复打包。组件名、专有字段和专有动作描述由对应契约提供。编辑器外壳、共享控件与嵌套 `SchemaRenderer` 与 core 运行时、组件契约遵循同一 i18n 标准，并按 §8.4 的 G3D-a/b/c 阶段明确收口。

组件资源文件可分开导出运行时包和元数据包；`ACTION_EVENT_LOCALES` 作为兼容出口。新字段用明确的 `labelKey` / `descriptionKey`。旧插件字符串按原翻译器规则兼容，不对任意对象递归翻译所有 `title`，特别是 `default`、`examples`、参数模板及嵌套业务 Schema。

### 8.2 注册与回退

- 契约和语言包导入本身不调用 `registerLocale`。
- 编辑器解析该组件的面板或独立事件控件时，确保对应元数据资源已注册；独立 Vue / SDK / lazy 渲染器在组件首次使用内置文案前显式准备运行时资源（如组件 `setup` 中调用同一注册辅助）。不能依靠先打开事件页或导入 editor。lazy 入口只随当前组件加载运行时资源，不能引入全量面板语言包。
- 两条路径都委托 core 通用 `registerLocalePack`（内部按资源包身份和规范化 locale 去重并调用 `extendLocale(name, pack, false)`）保留宿主预置值，不再各自维护平行 `WeakMap` 去重器或全局单个布尔标志。注册与翻译分开，去重的是资源，不是某个实例的翻译结果。不同组件不能用同一键注册不同默认值。
- 宿主后续 `registerLocale` / `extendLocale` 可以覆盖内建值。
- 缺少翻译时沿用 core 回退链；普通中文字符串未注册为 key 时原样显示。
- Editor 按 `vamisEnv.locale ?? amisEnv.locale ?? getDefaultLocale()` 选择语言，由 core 归一化。显式传入的宿主 `translate` 优先（同名按 vamisEnv 优先），否则由当前 locale 创建翻译器。独立控件尊重注入的 env；`VamisEditor` 需要将同一实例的选择传给面板和画布，不能只给事件页 `makeTranslator` 或把初始化时的默认中文函数当成显式覆盖。宿主自定义翻译器自行负责未命中回退。
- 独立 Vue `VamisRoot` 沿用 `props.locale` / `env.locale` 及显式 `props.translate`；SDK 以现有 `embed` 的 `props.locale`、`updateProps({ locale })` 和 `updateSchema(schema, { locale })` 验收，不假定 SDK 已支持额外翻译器参数。两个实例切换语言互不影响，禁止用 `setDefaultLocale` 实现实例切换。全局注册表适用于共享资源，实例私有覆盖不能写入全局。
- 契约的展示副本按当前语言与翻译器重新计算，不重建 Manager、重挂应用或丢失当前选择、未提交输入及历史。切语言测试覆盖已打开的页签、下拉、提示和运行时组件；不能只验证下一次打开时语言正确。
- 仅调用 `extendLocale` 不会强制已挂载面板重算，这是 core 注册表当前边界；语言切换或后续解析读取最新值。

### 8.3 不翻译的内容

- `type`、`rendererName`、属性名和样式类键。
- `eventName`、`actionType` 和 `onEvent` 键。
- 业务 Schema 值、事件 payload 和接口数据。这里约束的是**契约翻译器**；业务主动配置的 `locale` 覆盖和 `replaceText` 仍由 core 在渲染副本上按原顺序处理，编辑器保留作者态原文。
- 用户输入的自定义普通字符串。

### 8.4 全局统一 i18n 标准与设计器分阶段收口（G3D）

**统一标准**：core 运行时、组件契约（能力元数据与运行时提示）以及 `vamis-editor` 外壳 / 共享控件 / 嵌套 `SchemaRenderer` 遵循同一套 i18n 标准，设计器不是独立翻译体系：

1. **稳定 key 与归属**：组件能力与运行时键归组件同置 `*.locale.ts`；编辑器公共界面文案（左面板标题、右栏页签、公共分组、公共按钮与提示）归 editor 公共词包 `Editor.*`，不进组件默认词包。
2. **core 注册与回退**：所有公共词包通过 core `registerLocalePack`（按资源包对象身份 + `normalizeLocale` 去重，`extendLocale(..., false)`）注册，翻译回退沿用 core `makeTranslator` 链（当前 locale → 默认 locale → `zh-CN` → key）。`registerComponentRuntimeLocales`、`registerComponentContractLocales`、`registerEditorLocales` 均委托同一 core API。`@maxid-open/vamis/contracts` 纯入口保持导入零注册副作用。
3. **宿主优先**：显式宿主翻译器 `vamisEnv.translate ?? amisEnv.translate` 优先；宿主预置 `registerLocale`/`extendLocale` 不被内建注册覆盖，宿主后续 `registerLocale`/`extendLocale`（默认 `cover=true`）可覆盖内建值。
4. **实例 locale 响应式**：`VamisEditor` 只创建一个 computed translator（`vamisEnv.locale ?? amisEnv.locale ?? getDefaultLocale()`），经统一注入 key `EditorTranslateKey` 与 `useEditorTranslate()` 提供（旧 `EditorEventTranslateKey` 保留为同一机制的兼容别名/出口）；`editorPanelEnv.translate` 转发该 computed 且 `locale` 响应式同步，不捕获初始化中文函数。独立/未注入场景 `useEditorTranslate` 回退注入的 `EnvKey.translate` / `EnvKey.locale`，再回退 core 默认。`SchemaControls` 等嵌套面板容器继承祖先 `EnvKey`，standalone 时才创建默认 env，不用默认中文 env 覆盖宿主 `fetcher`/`notify`/`translate`/`locale`。
5. **展示副本与业务值/稳定 ID 分离**：`panelTabDescriptorsForBody` / `panelTabTitlesForBody` / `typeProps` / `fieldsForType` 保留中文旧 API 兼容；`VamisEditor` 在显示层按稳定 `__editorId` / tab id 映射 `Editor.*` 键生成展示副本（`panelTabDescriptorsForBody` 的中文标题不改动，无 `__editorId` 的外部旧布局回退 ID 与宿主自定义标题原样保留）。切语言只重算展示副本，不重建 Manager、不改 `rightTab` 稳定 ID、业务 Schema、选中、undo 栈与未提交草稿，不用 `setDefaultLocale` 切实例语言。
6. **三条禁止**：禁止新增私有翻译器/平行语言包注册器；禁止用初始化默认中文 env 覆盖宿主环境；禁止硬编码新设计器界面文案。所有新设计器代码必须使用统一机制（`useEditorTranslate` / `EditorTranslateKey` / 继承 `env.translate` / `registerLocalePack`）。

**G3D 分阶段收口（对应执行计划 36 批中的平台批 `G3D`，位于 G3 与 P-ACT 之间，P-ACT 与后续所有批前置它）：**

- **G3D-a（统一基座 + 主壳公共页签）**：core `registerLocalePack` 与 vamis/editor 注册委托、`editor-i18n.ts`（`EDITOR_LOCALES`、`registerEditorLocales`、`EditorTranslateKey`/`EditorEventTranslateKey`、`useEditorTranslate`）、`VamisEditor` 唯一 computed translator 与响应式 `editorPanelEnv`、`EventEditorRenderer` 与 `ContractReadonlyPropertyControl` 复用 `useEditorTranslate`、`SchemaControls`（及同类 `MobileDeviceToolbar`/`EventSchemaForm`）继承祖先 env；主壳左面板标题（组件/视图结构/源码/全局变量）、右侧普通 `properties`/`appearance`/`events` 与 CRUD `general`/`api`/`other` 页签显示、预览/编辑及安全可映射的公共组（`basic`/`state`/`validation`/`other-properties`）展示副本。
- **G3D-b（公共控件收口）**：共享弹窗（动作/API/源码/上下文/向导弹窗的标题与确认取消）、通知、主题/样式构建器公共控件（ThemeColor/BoxModel/Shadow/Font 等）、事件公共控件与 `dataSchema` 变量提示、API 配置与 remark 提示开关等公共控件文案；G3D-a 未覆盖的其他公共外壳文案也在此收口。已交付首切片（动作/事件配置/上下文/向导/插入与子组件抽屉/QuickEdit 弹窗抽屉与事件动作公共界面、主壳剩余 tooltip/左轨/快捷键弹窗、Manager 剪贴板通知按实例 translator 解析、`EditorPaletteItem` 与 `EditorSourcePanel` 内层 `VamisRoot` locale/translate 转发）与 G3D-b remainder（ThemeColor/BoxModel/Shadow/Font/ThemeBaseFields/CssCodeEditor 及样式尺寸/色板纯展示副本、ApiConfig* 与 `buildApiErrorKeys` 错误键随语言切换、RemarkSwitch、KvDataEditor、ListItemsEditor、MobileDeviceToolbarControl、ScaffoldFetchColumns 公共文案，`Editor.styleContract.*` 与 `Editor.contractProperty.*` 共 15 键迁入 `EDITOR_LOCALES` 统一走 `registerLocalePack`，`EDITOR_LOCALES` 达 548 键；`EditorFrame` 独立 app 独立 Pinia 与显式 `locale`/`translate` 转发、`previewEnv` 与桌面画布 `VamisRoot` 显式 `locale`/`translate` 已落地并验证节点级 `en-US` schema 覆盖和 `replaceText` 原语义）。事件 `dataSchema` 变量提示随后在 G3D-c 实现并验收，G3D-b 的公共文案与 env 传递范围已收口。
- **G3D-c（存量守卫、`dataSchema` 变量提示与全工作区验收，已完成）**：已交付自动化守卫 `scripts/editor-i18n-guard.mjs`（Vitest 9 条）与逐文件基线 `test-fixtures/editor-i18n-baseline.json`（100 个生产文件扫描、49 个含中文文件/2278 处上限只减不增；TS AST + Vue template AST 排除注释/属性键/`value`/`defaultValue` 子树/测试/fixtures/词包中文），私有 `makeTranslator`/`extendLocale`/`provideEnv` 白名单守卫（内联 `provideEnv(createDefaultEnv(...))` 全禁）；已清理 `EditorNodeToolbar`「更多」、`GlobalVariablesPanel`、`EditorOutlineDrop` 提示、`ContextJsonTreeNode` aria/计数与 `preview.ts` 内置画布占位（自定义 `region.placeholder`/`label` 不动）。事件 `dataSchema` 变量提示最小实现已交付：`EditorEventOption.dataSchema` 深拷贝与 `localizeEventDataSchema` 递归翻译 `title`（函数型 `dataSchema(manager)` 保留引用、无 manager 不调用不伪造），`flattenEventVariables` 展平相对路径（`context`、`context.nativeEvent`，数组项子路径 `rows[].name`），`EventEditor` 按 `draftEventName` 传给 `EventActionDialog` 只读「可用事件变量 / Available event variables」区（不做自动插入表达式、不改动作参数，无 dataSchema 不渲染空框），真实运行时 `${event.context.nativeEvent.type}` 对应 `context.nativeEvent`。并排双实例 Chromium 全工作区矩阵 19/19 通过、0 pageerror；根 `pnpm test` **3140/3140**、editor **560/560**、typecheck 0 与 i18n guard 通过，G3D 八项 Checklist 已全部勾选。
- **组件专有边界**：G3D-a/b/c 已完成设计器公共机制与公共 UI 验收；组件专有 legacy 面板字段、物料描述与专有说明仍在各 CCP 批按契约迁移，并受存量基线只减不增约束，不能把 G3D 完成解释为 155 个组件已全部契约化或全部双语。

## 9. 新增能力时如何同步

### 9.1 新增属性

1. 在组件契约声明字段、类型、默认值、选项和翻译键。
2. 在运行时实现真实消费，必要时复用契约默认值或枚举。
3. 编辑器从契约生成或补全字段，保留场景布局。
4. 先写失败测试，再验证“修改面板 → Schema 写回 → 画布/运行时行为变化 → 撤销重做恢复”。
5. 迁入契约的键同步补齐 zh-CN 和 en-US，其他语言和运行时缺键仍须可回退。

### 9.2 新增样式区域或状态

1. 在契约声明 `className`、状态、能力和选择器。
2. 运行时挂载对应 `useCustomStyle` / `wrapperCustomStyle` 消费点。
3. 外观面板从契约生成控件。
4. 用计算样式验证目标 DOM 和状态，不只检查 `themeCss` 键存在。

### 9.3 新增事件

1. 在契约增加稳定事件标识、显示键和 `dataSchema`。
2. 运行时使用契约标识派发事件，payload 与数据契约一致。
3. 编辑器事件下拉自动获得该事件。
4. 真实用户操作必须执行对应 `onEvent`，语言切换不得改变配置键。

### 9.4 删除、重命名与旧页面保护

- **弃用先于移除**：从新增选项中去掉弃用项，已有值仍可识别并提示替代项。移除后保留旧字段、未知枚举、`themeCss` 区域、`onEvent` 及其动作参数，显示原始标识和兼容性提示；编辑其他字段、保存、撤销、降级再打开均不得吞值。保留数据不等于新版运行时仍会执行旧能力。
- **重命名不是换翻译键**：若承诺兼容，由运行时先支持双读；新旧键同时存在时新键优先，事件不得双派发。旧文档不自动改写；显式迁移须预览差异、检测冲突并可一次撤销。语义、类型或枚举映射不唯一时不猜测转换。
- **缺省行为也是契约**：修改默认值、收窄枚举、改变事件 payload 或同名动作含义，都要用旧页面验证。缺省字段无法反推作者使用的包版本；没有可靠版本来源时保留旧语义或要求显式选择，不能打开即补值。
- 对比上个发布基线的规范化契约快照（测试夹具，不参与运行时解析）：按类型和稳定标识区分新增、删除、值域变化、默认值变化与翻译键变化，忽略纯布局顺序和翻译内容。破坏性差异没有兼容说明、旧 Schema 用例与处置策略时不允许发布；禁止只刷新快照绕过。快照无法识别纯函数行为变化，仍须运行时测试。

## 10. 分阶段实施计划

### CC-01：编辑器插件协议基线（已完成）

- `5ebc159a` 保留 `events`/`actions` 插件协议、Manager 索引、宿主扩展和回退。
- 该基线用于对照和回退，不随实验分支后续提交移动。

### CC-02：Button 事件单一真源（已完成）

- `5faca834` 建立 `Action.meta.ts` 和 `@maxid-open/vamis/contracts`。
- 运行时 Action 与编辑器 button/action 及回退共同消费。
- 删除编辑器独立 `BUTTON_EVENTS` 真源。

### CC-03：Button 事件 i18n（已完成）

- `ca4e8533` 增加稳定翻译键、zh-CN/en-US、宿主覆盖与语言响应式切换。
- 保持 Schema、事件标识和 Manager 原始元数据不被翻译污染。

### CC-04a：先验证契约解析与升级（已完成，在 `dev` 工作区）

1. `contracts` 已交付 `protocol: 1` 纯查询 `getComponentContract` / `getComponentContractLocales`（及工厂 `createComponentContractQuery`），索引沿用 `RENDERER_DEFS` 静态 type/alias，区分 `found`/`absent`/`unsupported` 并给出含 `type`/`path`/`reason` 的诊断，旧导出保留；纯入口不注册语言包、不拉入 SFC 或 editor。editor 产品代码已去除对 `ACTION_EVENTS`/`ACTION_EVENT_LOCALES` 的直接导入，语言资源改经通用资源查询按资源包身份与规范化 locale 去重并以 `extendLocale(..., false)` 注册，保留宿主预置与后续覆盖。
2. `resolveEditorEvents` 由 Manager `getPluginEvents` 与无 Manager `eventsForType` 共用：请求类型宿主显式元数据（含动态 `events(schema)` 与显式 `[]` 接管）→ 允许继承的规范类型（`action`）宿主显式元数据 → 内建契约（请求键等于契约 `canonicalType` 自身，或既有 `button`/`action`；`submit`/`reset` 等其它 alias 不盲目继承契约事件数组）→ legacy（含 `submit` 类型回退与 `reset` 通用回退）。`builtins.ts` 预填事件单独标记，不再进入宿主覆盖表；`unsupported` 不落入 legacy 生成假能力，返回 `[]` 并经 `manager.getEventContractDiagnostics()` 或纯解析返回值提供诊断，不影响其他组件；事件解析不影响 `actions`。A/B 夹具（§12.1 第 1 项）已证明同一 editor 代码与宿主配置下 B 新增真实 `mouseenter` 与中英文、Manager/无 Manager 菜单各出现一次，且可从 B 菜单绑定 `toast` 在画布真实触发一次并匹配 payload。
3. 普通页签（`properties`/`appearance`/`events`）、CRUD 页签（`general`/`api`/`appearance`/`events`/`other`）及内建分组已带 `__editorId`（`basic`/`state`/`validation` 及与字段内容/顺序无关的创建时固定 ID）。无 ID 外部旧布局回退按 `title` 解析，`panelTabTitlesForBody` 中文旧 API 保留；`withCommonPropertyGroups`、`collectTopLevelFields`（`legacyFieldsForPanel`/`fieldsForType` 同源）、`VamisEditor` 的 `rightTab` 与 `SchemaControls` 渲染 key 均 ID 优先。中文组装保持等价；同一生产面板仅替换展示 title 的英文副本下公共状态、校验、remark 不重复，活动页签、选中节点、Schema、撤销栈与 collapse 展开/收起状态保持，不写业务 Schema 或触发 `patch`/`change`。

### CC-04b：Button 属性契约（已完成：P-ACT 48 属性与完整门禁）

按垂直切片逐项推进，不一次性搬完整个 `panelBody`：

1. **已完成 `block`**：删除手写开关，布尔适配器验证默认提示、真实写回、布局变化与撤销重做；A/B 夹具验证未放置字段被“其他属性”收集且不重复。
2. **已完成 `label`**：通过 `contract-property` 显式引用保留基本组位置，中文/英文标题与业务值分离，覆盖缺省、`title` 回退、空串、`false` 和模板。
3. **已完成 `level` / `size`**：迁移枚举与选项翻译，`activeLevel` 复用 `level` 契约选项；保留 `primary` 和纯图标尺寸的动态缺省，A/B 实验覆盖已有枚举新增值。
4. 最后处理 tooltip、badge、二次确认等复杂面板；其场景布局可继续由编辑器拥有。
5. 每迁一组就删除对应重复元数据，不能长期保留两份可独立修改的清单。

已交付通用 `resolveEditorProperties` / `composePropertyContractPanel`：请求类型与规范类型宿主显式属性（含动态函数和 `[]`）优先于内建契约，`unsupported` 返回空能力和诊断；受支持的顶层布尔/字符串/枚举 `auto` 字段可自动收集，显式引用记录消费并防止重名、丢失和手写冲突。Manager 保存未组合基础布局，在构建面板时应用宿主接管；翻译只作用于展示副本，字段和选项可同实例切换语言。`block` 默认值仅作面板提示，`label` 的 `false` 仅在面板数据中显示为空串，清空契约文本字段可写回真正的 `''`，不会回填 `title` 或求值后的模板。

`level` / `size` 不声明会误表示运行时动态缺省的静态 `defaultValue`。显式引用可用白名单展示偏好把枚举 `select` 调整为 `button-group-select`，但不能重写契约值域、选项、标签或默认值；`size` 借此保留原分段按钮外观。未知旧枚举不被首项覆盖，切换语言、编辑其他字段和撤销重做均保留原值。

完成标准：Button 基础属性不再分别维护“运行时默认值/枚举”和“编辑器默认值/枚举”；复杂布局仍有明确编辑器归属。

### CC-04c：Button 运行时 i18n 闭环（已完成）

- **已交付通用运行时机制（G3）**：`packages/vamis/src/component-runtime-locale.ts` 提供 `registerComponentRuntimeLocales(pack)` 与 `translateComponentRuntime(env, key, options)`。组件显式传同目录语言包，按资源包对象身份 + core `normalizeLocale` 去重调用 `extendLocale(locale, messages, false)`；宿主预置翻译不被覆盖、宿主后续 `extendLocale` 可覆盖且组件重复注册不复活旧值，`env.translate` 显式优先，支持 `data` `{{}}` 插值与缺失 key 回退（`env.translate` 未命中再经 `makeTranslator(env.locale)`，再 `fallbackKey`/`fallback`，最终回退 key）。helper 不 import editor/SFC/`register.ts`/`contracts`，`contracts` 纯入口零 locale 注册，不做全量语言包副作用注册，也未新增 i18n 库或第二套 locale 状态。
- **已验证 Action 平台载体**：`Action.vue` setup 显式注册自己的 `ACTION_EVENT_LOCALES`，两处 catch 的非 `Error` 兜底改用稳定 `Action.runtime.failed`（zh-CN「操作失败」、en-US「Operation failed」入 `Action.locale.ts`）；`Error.message` 原样保留、用户 `confirmText` 不覆盖；运行时资源不依赖 editor 的 `event-locale.ts`。独立 Vue `VamisRoot`（含第二 catch 分支与 `translate` prop/预置及后续 `extendLocale` 覆盖）、源码 `vamis.embed`（初始 en、`updateProps` zh↔en、双实例隔离）、lazy 路径（加载 Action chunk 前 key 未注册、加载后自注册翻译、无需 editor）均已通过真实点击与真实通知队列测试。`pnpm sdk:build` 后另以真实 Chromium 加载 `dist/sdk.js`（经典 loader + `sdk.esm.js` chunks）实测双实例、`updateProps`、宿主预置与 `Error('dist-exact-message')`，0 pageerror。
- **编辑器同实例切换**：`VamisEditor` 同实例 zh→en→zh 下字段、选项、事件、样式标签同步变化，运行时新触发的兜底通知跟随当前语言；只验证新触发通知，不声称已入队/已显示 toast retroactive 改写。Schema、undo、`activeId`、`rightTab` 与左栏源码面板未提交草稿均不变。
- **P-ACT 运行时文案进展（2026-12-26 工作区）**：`Action.runtime.failed`、倒计时默认模板 `Action.runtime.countDown`、空 toast 兜底 `Toast.fallback`、ajax/download 失败兜底 `Action.requestFailed` 均已接入运行时 locale 并通过源码/独立 Vue/SDK `updateProps` 双语测试（详见 §13 P-ACT 收口段）；宿主 `translate`/`extendLocale` 优先，`Error.message` 与业务 `msg` 不翻译。P-ACT `i18n` 维度与最终批次均已验收，标准根 `pnpm test` **3208/3208** 通过。

### CC-05：Button 样式契约（className 与 iconClassName 已契约化，P-ACT styles 已实证）

- **已完成（G2 通用样式框架）**：`packages/vamis-editor/src/style-contract.ts` 交付 `resolveEditorStyles`（请求 type 宿主显式含函数/`[]` → 通用 canonical 宿主 → 内建 `contract.styles` → `none`，`unsupported` 空能力+诊断，深拷贝并复用词包注册）、`contract-style` 显式引用（仅 `className` 标识，`extra` 只作面板附加字段不覆盖契约）与 `composeStyleContractPanel`（复用 `themeBaseGroup`/`themeBaseFieldsSchema`/`singleCssGroup`，能力映射与 padding/margin 分别隐藏、selectors → `wrapperCustomStyle[root或selector]`、只向已有 appearance 页按契约顺序自动收集未放置区域、排除与重复/丢失/手写冲突诊断、重组合幂等、稳定 `__editorId`）、`localizeStyleContractPanel`（同实例切 zh-CN/en-US 更新组 title、selector label 与能力/状态标题，rightTab/选中/collapse/Schema/undo 不变）。Manager/插件 `styles` 与无 Manager `buildPanelBody`/`panelBodyForType` 均已接入，`contracts` 纯入口不变。
- **已完成（Action `className` pilot）**：`ACTION_CONTRACT.styles` 只增加 `className` 一个区域（`default`/`hover`/`active`、`font/background/border/padding/margin/radius`、根 `.vamis-button` isRoot 与内容 `span` 选择器，中英文 `labelKey` 齐全）；`buildButtonPanel` 删除手写 `themeBaseGroup(className)` 与 `singleCssGroup`，改用携带 `iconSize` 手写 `extra` 的 `contract-style` 引用，`level`/`activeLevel`/`size` 不动，全面板基础组与 `自定义样式` 组、root/span 字段各一份。
- **P-ACT 样式收口进展（2026-12-26 工作区）**：`className` 与 `iconClassName`（`default`/`hover`/`active`、`font` 能力、`i` selector、`iconSize` extra）两个运行时挂载的样式区域均已入契约，hover/active 权重补 `:not(:disabled):not(.is-disabled)` 守卫并经真实 Chromium `getComputedStyle` 验证；`themeCss`/`wrapperCustomStyle` 数据形状不变。Amis 有而 Vamis 未挂载的 `rightIconClassName`/`loadingClassName` 不伪造样式区域。`#16/#18` 已同步标记已完成，`unit:action` 已勾选。
- **计算样式验收**：独立 fixture 契约+词包 A/B 证明仅 B 新增未引用样式区域即自动出现并生效；真实 Chromium（Playwright）实测真实 `ThemeColorControl` 修改后 Action 按钮 `getComputedStyle` 背景 `rgb(255, 255, 255)` → `rgb(26, 43, 60)`、undo/redo 精确恢复目标 class 与 `<style>` 规则、切英文保持业务 Schema 与计算样式不变，fixture `useCustomStyle` 目标背景 `rgba(0, 0, 0, 0)` → `rgb(26, 43, 60)` 同验通过。

### CC-06：其余首批事件契约（input-text 已由 P-IT 完成；form 已由 B-FormCore 完成；page/crud 待实施）

**第 2 步 `form`（B-FormCore，2026-12-27 已完成并通过根门禁）**：11 个专有 legacy 事件逐一核对真实派发路径、时机、次数、payload 与 `prevented` 差异后全部入 `FORM_CONTRACT.events`，另加 Form 真实支持且不在 `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES` 豁免集的 3 个宿主鼠标事件（`click/mouseenter/mouseleave`），共 **14** 项契约事件；catalog 旧名 `validateFail` 未迁移。已删除 `FORM_EVENTS`、`TYPE_EVENTS.form`、`BUILTIN_PLUGIN_EVENTS.form` 与 `KNOWN_EVENT_EXTRAS` 的 form 展开，内建 form 插件不再挂手写 `.events`，`crud`/`page`/`submit` 原回退保留。逐事件 payload/`prevented` 表见 §13 B-FormCore。`page`（第 3 步）与 `crud`（第 4 步）仍待实施，`form < page < crud` 顺序约束不变。

按 `input-text` → `form` → `page` → `crud` 串行迁移，每个组件独立完成：

- 事件名称与真实派发对齐。
- 事件 payload 与 `dataSchema` 对齐。
- 文案翻译键与语言包对齐。
- 删除对应 editor 重复清单后再进入下一个组件。

### CC-07：属性/样式推广与漂移守卫（执行计划已建，全量按清单推进）

全量 155 项的属性、事件与样式契约摸底和分批执行以[组件契约全量执行计划](../plans/2026-12-26-vamis-component-contract-execution-plan.md)为清单真源。该计划由 `scripts/component-contract-plan.mjs` 从 TODO「实现复杂度评估」155 行主表、真实契约查询、`resolveEditorEvents`、`panel-metadata` 专用面板构建器与运行时 `useCustomStyle` 挂载实时审计生成；`pnpm contract:plan` 重新生成，`pnpm contract:plan:check` 校验 155 完整性、编号/type/批次、规范契约单元不拆批、CC-06 顺序与文档无漂移，并已接入 G3 通用漂移守卫（纯评估器 `scripts/component-contract-drift.mjs`，只对 `found` canonical 及其专用面板/索引检查契约与 locale、索引冲突、内部唯一、真实 `buildPanelBody`/`EditorManager` 双路径字段与样式引用、运行时 `useCustomStyle` 挂载、事件 `contract` 来源与 legacy 去重，对真实漂移 exit 1；覆盖与不能覆盖范围见计划 §5.3）。不接入根 `test`，避免给未迁移旧组件加门禁。

推广放行门槛仍按本节原约束：**先完成 Button（CC-04b 收尾、CC-04c 运行时 i18n、CC-05 样式）与 InputText 表单试点验证，并交付共享 FormItem/Options 契约阶段**，之后才推广到依赖它们的广泛表单项和其余组件。全量实施单元划分、批次规模（常规 4–12 单元、重型 1–3 单元）、并行 lane 条件与共享文件串行规则、每批 Definition of Done 和状态回写规则统一执行该计划清单，不另维护第二份 155 列表。

计划内推进范围：

- 共享表单项（FormItem / Options / Control）契约与通用 Options/FormItem 属性片段。
- 通用 `number` 属性适配与 `object`/`array`/`schema` 的 `custom`/`readonly` 边界、通用样式解析器/外观构建器与样式能力复用。
- 从契约派生或校验外观面板与逐字段核对清单（以运行时真实挂载与 Amis/设计文档核对为前提，不从种子计数生成假字段）。
- 将已验证的升级（A/B 或等效）、zh-CN/en-US 完整性和运行时计算样式/payload 检查推广到全部 155 项；`--check` 为审计与计划一致性校验，不替代各组件包测试与根 `pnpm test` / `pnpm typecheck` 门禁。契约迁移本身不上调组件 TODO 完成度。

## 11. TDD 工作规程

每个编码任务必须按垂直切片执行：

```text
一个可观察行为测试
→ 运行并确认因目标能力缺失而 RED
→ 最小实现
→ 同测试 GREEN
→ 必要时重构并复跑
→ 下一个行为
```

禁止先写完全部测试再写完全部实现。测试优先通过公共接口和真实路径：

- 编辑器：`VamisEditor` / `SchemaControls` / `EventEditorRenderer` / `EventEditor`。
- 运行时：真实 SDK `embed` 或现有真实组件测试入口。
- 回写：Schema、`manager.updateField`、undo/redo。
- 样式：真实 DOM 计算样式。
- i18n：真实 locale 切换、宿主覆盖和回退。

不采用以下替代验收：

- 只断言契约文件存在或导出了某个常量。
- 只断言 JSON 多出一个键。
- 只测私有转换函数而不测面板或运行时。
- 为匹配实现而修改原本正确的行为期望。

## 12. 测试矩阵与门禁

| 维度 | 必测行为 |
|---|---|
| 契约消费 | 内建面板和运行时读取同一契约，无重复清单 |
| 宿主扩展 | 显式插件元数据覆盖内建值，普通字符串保持兼容 |
| 属性 | 面板写回、运行时消费、撤销重做 |
| 样式 | 正确 DOM、正确状态、正确计算样式 |
| 事件 | 下拉出现、真实操作触发、payload 符合契约 |
| i18n | zh-CN 基线、en-US、缺失回退、宿主覆盖、响应式切换 |
| 数据稳定 | locale 和面板解析不修改 Schema、事件名或原始契约 |
| 别名 | 别名共享契约，场景差异不复制清单 |
| 包边界 | contracts 不拉入 SFC/editor，不形成反向依赖 |

### 12.1 最小升级实验

> 进度：第 1 项事件、第 2 项属性/枚举/未知控件升级、第 3 项 B→A→B 完整保真均已完成；第 4 项全量字段/选项/运行时提示同实例随 locale 切换依赖 CC-04b/c。协议不支持不从 legacy 造可编辑假能力已覆盖事件、属性及完整 roundtrip 隔离回归。

在测试中准备 A、B 两组同协议的组件入口，**同一套 editor 生产代码、布局和宿主配置**分别对接两组。每组包含匹配的组件实现、契约、词包；隔离模块缓存、渲染器和语言注册表。用测试入口或模块别名切换，不在产品中增加读版本的分支，也不能直接给插件塞入 B 的事件列表。

1. **A → B，事件（已完成）**：A 只有 `click`；B 增加真实派发的 `mouseenter` 及中英文文案。断言 A 菜单没有它，B 的 Manager 和无 Manager 菜单各出现一次；从 B 菜单绑定动作，在画布或 SDK 触发一次且 payload 匹配。测试显式写出预期标识，不能只把契约数组和它自己的映射比较。
2. **A → B，属性（已完成）**：A 不含 `block`，B 仅修改契约/词包即可自动出现并驱动真实布局；B 给已有 `level` 增加 `danger` 同样自动出现且支持写回、撤销重做和中英文。显式 `[]` 与新增字段不重复已覆盖。B 新增 `customLayoutSpec` 对象/`custom` 属性时，A 不出现，B 只读提示出现一次，无对象字符串化或可写控件，点击可真实展开当前节点源码，业务 Schema 与历史不变。
3. **B → A → B，保真（已完成）**：带 `block: false`、`onEvent.mouseenter`、嵌套动作参数、未知 `level` / `size` 及未知 `themeCss` 的页面在 A 只通过真实输入框修改 `label`，导出后除该路径外与原数据深度相等；切语言/页签不增加历史，撤销直达原值。B 重开后字段与事件恢复，`mouseenter` 在画布触发一次且 payload/参数保持。协议不支持时属性/事件均为空能力并给出诊断，不从 legacy 造可编辑假能力。
4. **同一 B，两种语言**：真实面板停在同一页签，由中文切英文再切回；字段、选项、事件、运行时兜底提示都更新，未触发 `change`，Schema、撤销栈、选中节点不变。再在完全未加载 editor 的 Vue / SDK 环境验证运行时提示。

### 12.2 持续门禁

- 对已迁移范围检查规范类型能匹配注册表、字段/事件唯一、控件可解析、各语言键非空、插值参数集合一致，缺键测试要直接核对原始资源，避免中文回退掩盖漏译。
- 运行时只读契约、编辑器读契约以及 SDK/lazy 的构建边界分开验收。对纯 `contracts` 做入口依赖检查；对 lazy 预览检查未加载组件资源和既有体积预算。`pnpm registry:check` 仅校验渲染器注册生成物，不代替契约检查。

每个编码切片至少运行相关包测试和 `pnpm typecheck`。阶段收口运行：

```bash
pnpm test
pnpm typecheck
```

修改包 exports、Vite alias 或构建入口时另跑：

```bash
pnpm build
```

纯元数据重构无可见 UI 变化时，不机械执行截图对照；涉及面板结构、样式或交互变化时，按项目规则补双站实测。

## 13. 当前实现状态与已知边界

CC-02 / CC-03 已验证的基线（首批实验合入主线的历史记录）：

- Button/Action 事件来自组件旁契约。
- 运行时 click/mouseenter/mouseleave 与契约标识一致。
- 编辑器 button/action 与无 Manager 回退不再持有独立 Button 事件清单。
- Button 事件文案支持 zh-CN/en-US、宿主覆盖和 locale 响应式切换。
- 既有切片记录：根测试 2949/2949、`pnpm typecheck` 0；Button 契约切片阶段 `pnpm build` 通过。
- 当时方案复核：`pnpm version:check`、`pnpm registry:check` 通过；editor 全部 366 项、SDK `button-events-contract-ui` / `button-variants` / `i18n` 定向 13 项通过。仅校验现有行为，未更改实现。

CC-04a 已在 `dev` 工作区验证：

- `getComponentContract` / `getComponentContractLocales`（含 `createComponentContractQuery`）区分 `found`/`absent`/`unsupported`，沿用 `RENDERER_DEFS` 静态别名；`contracts` 纯入口不自动注册语言包、不拉 `.vue`/`register.ts`/editor；`button`/`action` 共享 `action` 契约，`submit`/`reset` 保留类型/通用回退。
- 共享事件解析链覆盖请求类型与规范类型宿主显式声明、动态 `events(schema)`、显式 `[]` 空能力接管、内建预填与宿主覆盖隔离、宿主 `actions` 不受空事件影响、`unsupported` 阻断 legacy 假能力且诊断含 `type`/`path`/`reason`（Manager 经 `getEventContractDiagnostics()` 暴露，纯解析返回值亦含 `diagnostics`），且不波及其他组件。
- §12.1 第 1 项 A/B 事件升级实验通过（A 无 `mouseenter`，B 两条菜单各出现一次、菜单绑定动作并画布真实派发匹配 payload）；稳定 `__editorId` 与字段内容/顺序解耦，中文等价、无 ID 旧布局回退、英文标题副本下公共状态/校验/字段提取完整且活动页签与 collapse 展开状态保持。
- 本轮门禁记录：`pnpm --filter @maxid-open/vamis-editor test` **384/384**、`pnpm typecheck` **0**、`git diff --check` 通过、`pnpm build` 通过（SDK + playground 构建与 `preview:size` 预算通过）。文档回写后已复核根 `pnpm test` **2977/2977**（formula 185 + core 1377 + pro 6 + editor 384 + SDK 1025），`pnpm typecheck` **0**。本轮无可见样式/交互变化，未做截图对照。

CC-04b 的 `block` / `label` / `level` / `size` 切片已在 `dev` 工作区验证：

- `ACTION_PROPERTIES` 与组件同置并带 zh-CN/en-US；通用属性解析、宿主接管、诊断、布尔/字符串/枚举适配器、显式引用与“其他属性”自动收集已接入 Manager 和无 Manager 面板。Button 手写 `block` / `label` / `level` / `size` 控件已删除，`label` / `level` / `size` 通过引用保持原位，`block` 自动进入属性页“其他属性”且全面板只出现一次；`activeLevel` 复用 `level` 契约选项。
- 真实 `VamisEditor` + `Action.vue` 覆盖默认提示不写 Schema、显式 `false`、真实写回与按钮布局/样式/尺寸、撤销重做、同实例字段与选项中英文切换；`label` 的缺省/`title` 回退、空串、`false`、模板原文编辑与运行时求值均保持原语义。`level` 的 `primary` 回退、纯图标 `size` 缺省及未知旧 `level` / `size` 字符串均保持动态运行时行为，不被首项覆盖。
- §12.1 第 2 项 `block` 和 `level` A/B 升级实验通过：A 无 `block`，B 仅增加组件契约和词包即自动出现一个开关；B 仅给已有 `level` 增加 `danger` 选项和词包即自动出现一个菜单项。两者写回只增加目标路径并驱动夹具真实布局，撤销重做及 locale 切换不污染其他数据。
- 门禁：根 `pnpm test` **3024/3024**（formula 185 + core 1378 + pro 6 + editor 430 + SDK 1025），`pnpm typecheck` **0**，`git diff --check` 通过。双站 Button 编辑器真实浏览器审计 1/1 通过（选中、实时编辑、页签及 Vamis 无 JS 错误），截图位于 `/tmp/vamis-contract-cc04b-verify/screenshots/pair-button.png`；差异是 Vamis 按本规格把 `block` 放入“其他属性”，不据此声称整个 Button 面板已与 Amis 对齐。`level` / `size` 切片保持原控件位置和外观，未引入新的视觉结构差异。

CC-04b 的保真与未知控件只读切片已在 `dev` 工作区验证：

- 未放置、未排除的顶层 `custom` / `readonly` / 无适配器 `auto` 及当前值不可表示字段自动进入“其他属性”只读项；只读节点没有业务 `name`，不会进入 `ValueHost`、`pipeIn` / `pipeOut` 或历史，也不会把对象/数组值字符串化。字段标题随组件词包切换语言。
- editor 专用只读控件提供中英文提示与“打开源码”入口，经 provide/inject 调用现有 `selectLeftPanel('source')`，真实展开左栏并打开当前节点 YAML/JSON 源码；独立 `SchemaControls` 无回调时入口禁用。
- §12.1 第 2、3 项已收口：B→A→B 完整数据除显式 `label` 外深度相等，重开 B 可恢复编辑并真实触发一次 `mouseenter`；协议不支持不回落 legacy。保真实验未要求产品修复，验证了现有写回链本身具备保真能力。
- 本切片门禁：根 `pnpm test` **3031/3031**（formula 185 + core 1378 + pro 6 + editor 437 + SDK 1025），`pnpm typecheck` **0**，`git diff --check` 通过。

仍未完成：

#### P-ACT 字段差量与运行时文案收口（2026-12-26 工作区，根 `pnpm test` 前）

**规模与面板落位**：`ACTION_PROPERTIES` 为 **48** 项（**31 `auto`** + **17 `custom`**，`defaultValue` 仅原 `block: false`），样式 `ACTION_STYLES` 2 个区域（`className`/`iconClassName`），事件 3 项。`buildButtonPanel` 保留 15 个 `contract-property` 原位 ref（基本组 `label`/`icon`/`rightIcon`/`tooltip`/`disabledTip`/`tooltipPlacement`/`confirmText`/`confirmTitle`，点击动作组 `actionType`/`api`/`msg`/`url`，外观基本组 `level`/`activeLevel`/`size`）与 2 个 `contract-style` 引用；其余未引用字段由 `composePropertyContractPanel` 在属性页唯一 `other-properties` 组按契约数组顺序一次收集（先 `block`、再原未引用 `badge` 只读项，随后 18 个新 auto 控件与 13 个新 custom 只读项的相对顺序严格按契约声明；所有新 auto 无 `defaultValue`，不会预写 Schema）。`TYPE_CATALOGS` 种子表本身不改（继续供补全提示），40 个种子属性中 **39 个入契约、唯一 `link` 走明确其他 owner**。

**A.1 `TYPE_CATALOGS` 剩余 23 个种子字段差量表**（前 17 个种子字段已在前期批次入契约）：

| 字段 | 值域 | 默认与动态回退 | 真实消费点 | 契约策略与槽位 | 验证 / 既有运行时测试 |
|---|---|---|---|---|---|
| `primary` | boolean | 缺省 undefined；仅 `level` 空/非字符串时 `primary===true` 回退 `'primary'`（Amis `filter(level) || primary`） | `utils/action.ts` `actionLevel` → `Action.vue` variant | `boolean/auto`，无默认；`other-properties` switch | `action-auto-fields-editor.test.ts`；`action-button.test.ts` |
| `active` | boolean | `=== true` 才真，缺省 false | `actionActive` → `Action.vue` `isActive`/`buttonClass` | `boolean/auto`，无默认 | `action-auto-fields-editor.test.ts` |
| `activeClassName` | string | 空串/非字符串回退 `'is-active'` | `actionActiveClassName` → `buttonClass` | `string/auto`；空串原样写回、运行时仍回退 `is-active` | `action-auto-fields-editor.test.ts` |
| `countDown` | number（秒） | `Number` 有限且 >0 取 floor，否则 0（不启用） | `actionCountDown` → `Action.vue` `startCountDown` | `number/auto`（`input-number`），无静态默认 | `action-auto-fields-editor.test.ts`；`action-button.test.ts` |
| `countDownTpl` | string 模板 | 非空字符串优先，否则本地化 `Action.runtime.countDown` | `Action.vue` `displayLabel`（倒计时中 `filterTpl` 插 `${timeLeft}`） | `string/auto`，原文与 `''` 保真 | `action-auto-fields-editor.test.ts`、SDK `action-countdown-runtime-locale-ui.test.ts` |
| `hotKey` | string | `trim` 非空生效，支持逗号多组合 | `actionHotKey`/`matchHotKey` → `Action.vue` `onHotKey`（挂载时注册 window keydown） | `string/auto` | `action-button.test.ts` hotKey 用例 |
| `loading` | boolean | `true` 强制加载、`false` 强制不加载、非布尔回退 `loadingOn` | `actionSchemaLoading` → `Action.vue` `isLoading`/spinner/disabled | `boolean/auto`，无默认（不写 `false`） | `action-auto-fields-editor.test.ts` |
| `loadingOn` | string 表达式 | 非空表达式 `evalExpression`，否则 false | `actionSchemaLoading` | `string/auto` | `action-auto-fields-editor.test.ts` |
| `body` | SchemaNode 或数组（`false`/空也允许） | 非空且 `actionType!=='email'` 时转容器渲染，否则回按钮外观 | `actionBody`/`actionIsContainer` → `Action.vue` 容器分支；亦作 email `body` 经 `actionMailto` | `schema/custom` → 只读+源码（不字符串化） | `action-complex-remaining-properties.test.ts`；`action-button.test.ts` |
| `redirect` | string 模板 | 空/未写不跳转 | `run.ts` `finishAjax` → `env.jumpTo(filterTpl(redirect), {blank})` | `string/auto` | `actions.test.ts` ajax finish / redirect 用例 |
| `feedback` | string 或 Dialog SchemaObject | 字符串包成 `{title}`；空/null 不开；`skipRestOnCancel/Confirm` 控制后续 | `run.ts` `feedbackDialog`/`openActionFeedback`/`skipAfterFeedback` | `schema/custom` → 只读+源码 | `actions.test.ts` feedback 用例 |
| `downloadFileName` | string | 未写回退 `api.downloadFileName` → `payload.fileName` → `'download'` | `run.ts` `download` 处理器与 `triggerBlobDownload` | `string/auto` | `actions.test.ts` download/saveAs 用例 |
| `fileName` | string | `filterTpl` 后非空优先，否则 `fileNameFromUrl(url)` | `run.ts` `saveAs` 处理器 | `string/auto` | `actions.test.ts` saveAs 用例 |
| `blank` | boolean | `true` 或 `args.blank===true` 为真，缺省 false | `actionBlank` → `link`/`url`/`jump`/`finishAjax redirect` 的 `jumpTo` options | `boolean/auto` | `action-auto-fields-editor.test.ts`（jumpTo `{blank:true}`） |
| `copyFormat` | string（MIME） | 非空字符串优先，否则 `'text/plain'`；`'text/html'` 走 `ClipboardItem` | `actionCopyFormat` → `run.ts` `copy` → `copyToClipboard`（亦读 `args.copyFormat`） | `string/auto`（不限死枚举以兼容任意 MIME） | `action-auto-fields-editor.test.ts`（clipboard write/writeText 切换） |
| `dialog` | Dialog SchemaObject | 未写回退 `args.dialog` 或 `action` 自身 | `run.ts` `dialog` 处理器 → `overlay.openDialog` | `schema/custom` → 只读+源码 | `action-complex-remaining-properties.test.ts`；`actions.test.ts` |
| `drawer` | Drawer SchemaObject | 未写回退 `args.drawer` 或 `action` 自身 | `run.ts` `drawer` 处理器 → `overlay.openDrawer` | `schema/custom` → 只读+源码 | `action-complex-remaining-properties.test.ts` |
| `nextCondition` | boolean 或 string 表达式 | 缺省 true；字符串按候选行 `evalExpression` 求值 | `run.ts` `nextConditionPass`/`findNavIndex`/`withRowNav`（next/prev/dialog/drawer 导航） | `schema/custom`（联合值不用 string auto 强转）→ 只读+源码 | SDK `action-next-condition-ui.test.ts` |
| `link` | string 模板 | `args.url || args.link || rec.url || rec.link` 顺序取目标 | `actionJumpUrl` → `link`/`jump` 跳转 | **本刀不纳入 `ACTION_PROPERTIES`**（owner：契约 `url` 字段以 `actionType=url/link` 条件显示已覆盖跳转地址，旧 `schema.link` 运行时回退与深等保真保留，避免双同义输入） | `action-button-remaining-properties.test.ts`、`action-full-contract-roundtrip.test.ts` |
| `title` | string（Action 回退标题/提示） | 无 `label` 时作 `actionLabel` 回退；无 `tooltip` 时作 tooltip 内容；若出现非字符串 `title`（false/object）自动降级只读保护 | `utils/action.ts` `actionLabel`/`actionShowLabel`/`actionTooltipSource` | `string/auto`，对象当前值只读不字符串化 | `action-auto-fields-editor.test.ts`；`action-button.test.ts` |
| `toast` | object（`items`/`position`/`timeout`/`closeButton`/`showIcon` 等） | 缺省 `{}`，`toastNotices` 合并 `args` 后产单条 notice | `utils/toast.ts` `toastNotices` → `notifyToasts` | `object/custom` → 只读+源码 | `toast.test.ts` |
| `close` | `boolean | string` | falsy 不关；`true` 关当前层；非空字符串按 name 关祖先 Dialog/Drawer；浮层内 submit 默认 `close!==false` | `run.ts` `closeAfterAction` / `submitDialogAction` / `runAction` 收尾 | `schema/custom`（联合值）→ 只读+源码，布尔 true 与字符串均保真 | `action-complex-remaining-properties.test.ts`；SDK `action-overlay-close-ui.test.ts` |
| `required` | `string[]` | 非数组回退 `[]`（映射去空项）；在动作前校验 | `actionRequiredNames` → `runAction` `ctx.form.validate(required)`，失败 notify `Form.validateFailed` 并中断 | `array/custom` → 只读+源码 | `action-complex-remaining-properties.test.ts`；`action-button.test.ts` |

**A.2 种子外运行时字段与非契约 owner 差量表**：Action.vue 直接消费或 Amis `ActionProps` 声明的非种子字段全部说明。其中 9 个字段进入 `ACTION_PROPERTIES`：`iconOnly`（`boolean/auto`，动态回退 `icon && !label && level!=='link'`，不写默认）、`tooltipRootClose`（`boolean/auto`，`actionTooltipRootClose` `===true`）、`tooltipTrigger`（`schema/custom` 联合 string|string[]，`actionTooltipTriggers` 默认 `['hover','focus']`）、`vendor`（`string/auto`，`iconVendor` 传给 `resolveSchemaIcon`）、`popOverContainerSelector`（`string/auto`，`overlayContainerFrom` 供 `VamisTooltipLayer` 挂载容器）、`reload`（`string/custom` 只读，`finishAjax`→`reloadAfterAction` 支持 `'window'` 或目标名，亦是 `reload` 动作共享参数）、`args`（`object/custom` 只读，`runAction` 多处 `args.api/msg/url/params/messages` 读取）、`messages`（`object/custom` 只读，`resolveActionMessage` 读 `messages.success/failed`）、`onClick`（`schema/custom` 只读，`Action.vue` `runSchemaOnClick` 支持函数或 `env.trusted` 字符串脚本）。

其余不进入 `ACTION_PROPERTIES` 的运行时/通用字段全部由同置导出的 `ACTION_NON_PROPERTY_FIELDS`（从 `@maxid-open/vamis/contracts` 纯导出）声明 `{ owner, reason }`，测试保证与契约属性名零交集且覆盖全部未入契约种子键：

| 字段（显式键名） | 明确 owner / 真实消费点 | 不纳入 `Action.properties` 理由 |
|---|---|---|
| `link` | 契约 `url` 槽位 + `actionJumpUrl` `rec.link` 回退 | 避免与 `url` 同义重复；旧 `link` 运行时继续生效 |
| `onEvent` | 事件页 `EventEditor` + `ACTION_CONTRACT.events` | 事件页负责事件绑定 |
| `target` | `runAction` `resolveActionTargets`/`actionComponents`/`reload` 处理器 + `EventActionDialog` `componentId` | 通用动作目标参数，`Action.vue` 渲染不读 `target` |
| `copy` | `runAction` `copy` 处理器（`action.copy`）+ `EventActionDialog` `copy` 字段 | `copy` 动作内容参数；按钮顶层值经 `runAction` 透传兼容 |
| `content` | `runAction` `copy` 处理器回退 `action.content`/`args.content` | `copy` 内容回退参数，与容器 `body` 区分 |
| `componentId`、`componentName` | `runAction` `findTargetComponent`/`actionComponents` + 事件动作弹窗 | 通用组件目标定位参数（`componentId` 优先） |
| `value`、`data`、`dataMergeMode` | `runAction` `applySetValue`/`reload`/`broadcast` 数据参数 | 通用动作数据参数 |
| `outputVar`、`waitForAction` | `runAction` 结果变量写入与 dialog/drawer 等待分支 | 通用动作控制参数 |
| `expression`、`preventDefault`、`stopPropagation`、`ignoreError` | `runAction` 条件闸门、传播控制与 catch 分支 | 通用动作执行控制参数 |
| `ignoreConfirm` | `Action.vue` 点击先执行自身 `confirmText` 后固定传 `ignoreConfirm: true` | 内部防二次确认参数，不重复暴露 |
| `mergeData` | Vamis `runAction` 未读顶层 `mergeData`（Amis 兼容位） | 未伪造消费点，合并由 `dataMergeMode`/`args` 控制 |
| `to`、`cc`、`bcc`、`subject` | `actionMailto`（`runAction` `email` 处理器合并 `action.args`） | email 动作参数，非按钮渲染属性 |
| `disabled`、`visible`、`visibleOn` | 属性页公共 `stateGroup`（`switch disabled`/`visible`/`visibleOn`） | 公共状态组手写控件已覆盖，避免面板重复 |
| `className`、`iconClassName`、`themeCss`、`wrapperCustomStyle` | `ACTION_STYLES` 与 `CustomStyle` 外观页控件/CSS 编辑器 | 样式通道归外观页 |
| `type` | `SchemaRenderer` 节点 `type` / `RENDERER_DEFS` 别名 | 节点类型身份标识 |
| `name`、`id` | 通用节点标识（`countdownStorageKey` 读取 `name`/`id`） | 通用标识字段 |
| `__cardAction` | Card 宿主内部卡片动作标记 | 内部 `__` 布局标记 |

**Amis 声明但 Vamis 当前未消费的字段（诚实排除，不伪造契约能力）**：`rightIconClassName`、`loadingClassName`（Amis `Action.tsx` 传给 `Button`/`Icon`，Vamis `Action.vue` 左右图标统一只用 `iconClassName`）、`requireSelected`、`disabledOnAction`、`tabIndex`、`href`、`asyncApi`（全仓渲染/动作源码无 Action 消费点）。若后续补齐运行时消费再独立按 TDD 入契约。

**B. 三处运行时兜底 i18n 收口**：
1. 倒计时默认模板：组件词包 `Action.runtime.countDown`（zh `'${timeLeft} 秒'` / en `'Wait for ${timeLeft}s'`，保留 `${timeLeft}` 公式模板，lazy 加载 Action chunk 前不注册、保持纯入口零副作用），`actionCountDownTpl(schema, fallback?)` 第二参可选默认模板，`Action.vue` 以 `translateComponentRuntime(env, 'Action.runtime.countDown', { fallback: '${timeLeft} 秒' })` 解析；作者非空 `countDownTpl` 优先，宿主 `extendLocale` 与实例 `locale` 切换生效。
2. 空 toast 兜底：core `locale.ts` `Toast.fallback`（zh `'提示'` / en `'Notice'`），`notifyToasts` 增加可选第 4 参 `{ fallback?, translate? }`（旧 3 参默认 `'提示'` 兼容）；`runAction` toast 分支传 `translate` 经 `env.translate('Toast.fallback')`（回退 `makeTranslator(env.locale)`）；`body`/`title`/`bodySchema`/`titleSchema`/`allowEmpty` 分支原样保留（显式空 `msg` 不变成兜底文案）。
3. ajax/download 失败兜底：core `locale.ts` `Action.requestFailed`（zh `'请求失败'` / en `'Request failed'`），`run.ts` ajax 与 download `!result.ok` 分支用 `translateCoreRuntimeKey(ctx.env, 'Action.requestFailed')` 作 `resolveActionMessage` fallback；用户 `api.messages.failed`/`action.messages.failed`/`args.messages.failed` 与 `payload.msg` 优先（download 补齐传 `action`，使顶层 `messages.failed` 对 download 同样生效），抛出 `Error(failed)` 与 fetcher 抛出的 `Error.message` 语义不变，`console.error` 诊断日志不翻译。

**C. 样式计算值与 A/B 收口**：`Action.vue` `className`/`iconClassName` 的 hover/active weights 增加 `suf: ':not(:disabled):not(.is-disabled)'`（与 Amis `Action.tsx` 对齐，生成 `.cls:not(:disabled):not(.is-disabled):hover` 与 `:hover:active`），default 保持 `important: true` 无后缀，`focused`/`disabled` 仍 `:focus-visible`/`:disabled`（`states` 契约保持已实证的 `default/hover/active`）。`CssCodeEditor` 经真实 Monaco 会话与真实 Chromium 回退输入框改写 `wrapperCustomStyle[root]`/`[i]` 均实测保留其它 selector 并 undo/redo 恢复。完整 Action A/B 采用 `action-full-roundtrip-fixtures.ts`（A=旧 17 属性 + 仅 `className` 样式；B=全 48 属性 + `betaActionHint` B 专属字段 + `className`/`iconClassName` 样式，词包同步）与真 `Action.vue` roundtrip，理由与结论：通用框架已分别证明字段/样式自动收集与升级，而完整 Action 实验额外覆盖 31 个 auto 字段真实控件、17 个只读项与真实 `Action.vue` 点击/mouseenter 运行时在同一进程多代 `vi.resetModules` 下的深等保真与行为恢复，不只依赖 `ACTION_CONTRACT` 自复制断言（`ACTION_UPGRADE_BASE_PROPS` 48 项为手写显式预期清单）。`typeProps`/`fieldsForType` 由 `legacyFieldsForPanel` 从同一 `buildPanelBody` 派生且键唯一（中文兼容快照按主规格保留），真实漂移守卫与 `contract:plan:check` 通过。标准根 `pnpm test` **3208/3208** 通过，`P-ACT:gates`/`P-ACT:writeback` 已勾选，`unit:action` 与 `#16/#18` 已同步完成。

- 非公共分组的 `__editorId` 由创建时标题与语义键哈希生成并固定（公共组为固定 `basic`/`state`/`validation`）；多份不同契约条目占用同一静态 type/alias 键已由查询显式拒绝（返回 `unsupported`）并由 G3 `--check` 漂移守卫阻断。无 Manager 的 `eventsForType` 在不支持协议时返回 `[]`，纯解析 `resolveEditorEvents` 返回 `diagnostics`，未另设无 Manager 诊断收集器。
- `form`/`crud`/`crud2`/`page` 事件仍使用 editor 内清单和普通中文 label（其他组件事件迁移属 CC-06）；`input-text`/`input-password` 已改由 P-IT 契约按场景接管（`input-email`/`input-url` 等非单元 alias 保持 generic 回退）。
- `dataSchema` 已本地化并被动作弹窗最小只读变量提示消费（G3D-c 交付：路径相对 dataSchema 根，如 `context.nativeEvent`，运行时公式经 `event.context.nativeEvent.type` 命中；函数型 `dataSchema(manager)` 无上下文时不调用不伪造，自动插入表达式未实现）。G3D 整批收口后 `G3D:*` 8 项已全部勾选（根 `pnpm test` 3140/3140 已验）。
- 组件专有 `actions` 尚未按组件契约迁移（事件空列表不影响 `actions` 或全局通用动作）。
- core 语言注册表本身不是响应式数据源，单独注册语言包不会自动重绘已挂载面板。
- 跨组件契约基线审计器与全量执行计划生成器已交付（`scripts/component-contract-plan.mjs`，覆盖 TODO 155 项）；用于自动生成编辑器面板 Schema 的文档/面板代码生成器仍无。

#### P-DIV Divider 完整契约试点审计与验收记录（2026-12-26，已完成）

**范围与 canonical**：独立 canonical `divider`（`RENDERER_DEFS` 仅 `{ type: 'divider', file: 'Divider.vue' }`，`register.ts` 独立注册，无静态 alias；`PANEL_ALIASES` 无 divider 映射）。同置纯数据 `packages/vamis/src/renderers/Divider.meta.ts` 与 `Divider.locale.ts`（`DIVIDER_EVENT_LOCALES`），`contracts.ts` `DEFAULT_ENTRIES` 增加 `{ contract: DIVIDER_CONTRACT, locales: DIVIDER_EVENT_LOCALES }` 并纯导出 `DIVIDER_CONTRACT`/`DIVIDER_PROPERTIES`/`DIVIDER_STYLES`/`DIVIDER_EVENTS`/`DIVIDER_EVENT`/`DIVIDER_NON_PROPERTY_FIELDS`/`DIVIDER_EVENT_LOCALES` 及相关类型。纯入口零注册副作用、零 `.vue`/`register.ts`/editor 依赖由 `contracts-pure-entry.test.ts` 与 `divider-contract.test.ts` 实证。`Divider.vue` 与 `packages/vamis-core/src/utils/divider.ts` 运行时渲染逻辑未改。组件 TODO 百分比不上调。

**A. 7 个种子字段审计与契约落位**（`TYPE_CATALOGS.divider` 恰好这 7 个属性；`DIVIDER_PROPERTIES` 全部不设 `defaultValue`）：

| 字段 | 真实值域与运行时消费点 | 默认/动态回退 | 契约策略与面板槽位 |
|---|---|---|---|
| `lineStyle` | `'solid' \| 'dashed'`，`dividerLineStyle` → `data-line` → styles.css 横/竖 `border-bottom-style`/`border-inline-start-style` | 非 `'dashed'` 回退 `'solid'` | `string/auto`，options `solid`/`dashed`，select；属性页 `基本` ref |
| `direction` | `'horizontal' \| 'vertical'`，`dividerDirection` → `data-dir` 与 `dividerHasTitle`（vertical 不画标题） | 非 `'vertical'` 回退 `'horizontal'` | `string/auto`，options `horizontal`/`vertical`；属性页 `基本` ref |
| `color` | CSS 颜色字符串或 `linear-gradient(...)`，`dividerLineColor` → 根 div 内联 `borderColor` 或 `borderImage = color + ' 10'` | 非非空字符串返回 `{}` 用皮肤 `var(--border)` | `string/auto`（input-text，ref placeholder `#e5e7eb`）；外观 `分割线颜色` 组 ref（原手写 `text('color')` 已删） |
| `rotate` | 数值角度（Amis 插件声明 number `-360..360`），`dividerTransform(undefined, rotate)` → 根 div 内联 `transform: rotate(<n>deg)`（非空非 false 才拼，数字 0 在 core `dividerTransform` 会拼 `rotate(0deg)`，与原运行时一致） | `null`/`false`/`''` 回退空 transform | `number/auto`（input-number，precision 10），未显式放置由自动收集进唯一 `other-properties` 组一次 |
| `title` | `string \| number \| SchemaNode`（Amis `AMISchemaCollection`）；`dividerHasTitle` 排除 vertical/null/false/`''`；字符串/数字经 `filterTpl` 插值，对象/数组经 `SchemaRenderer` 渲染在 span 内 | vertical 或空值不显示；`titlePosition` 缺省 `center` | `schema/custom`，`title` ref 带 `customField: { type: 'input-text', __editorKeepEmptyString: true, clearValueOnEmpty: true }`：字符串/模板原文编辑、数字 title 输入 `pipeOut` 转回有限 number（原字符串 `'2024'` 不转数字），对象/数组/boolean 返回 null → `contract-property-readonly` 只读卡 + 源码入口，绝不字符串化 |
| `titleClassName` | 字符串 class，`String(schema.titleClassName \|\| '')` → span `class` | 空串/非字符串回退 `''` | `string/auto`，自动收集进 `other-properties`（位于 `rotate` 之后） |
| `titlePosition` | `'left' \| 'center' \| 'right'`，`dividerTitlePosition` → `data-title` | 非 left/right 回退 `'center'` | `string/auto`，options `left`/`center`/`right`；属性页 `基本` ref 保留原 `hiddenOn: "direction === 'vertical'"` |

为支持数字 title 经 `customField` 文本框编辑，`property-contract.ts` 的 `customFieldControlForContract` 最小扩展：`type` 允许 `input-text`/`textarea`/`input-number`，`valueOk` 接受有限 `number`（`input-number` 模板拒绝非数字当前值），仅当 `currentValue` 原本就是有限 number 且模板未自带 `pipeOut` 时给 `input-text` 附加「非空数字字符串转 Number、非数字原文保留」的 `pipeOut`；`string` 当前值不附加转换，保持字符串不被数字化。对象/数组/false 仍走只读源码。

**B. 种子外/通用字段与非契约 owner（`DIVIDER_NON_PROPERTY_FIELDS` 11 键，与 7 属性零交集）**：`type`（SchemaRenderer/RENDERER_DEFS 节点类型）、`id`（SchemaRenderer `nodeId` 与 `useCustomStyle` 样式 ID 后缀——注意 `useCustomStyle` 的 `themeClass`/`themeCss` 注入要求 schema 有 `id`）、`name`（通用节点标识，Divider 不消费）、`className`（落在 `SchemaRenderer.vue` 外层 `.vamis-node` 包裹 div 的 `nodeClass`，非 Divider.vue 内根节点；外观 `formItemAppearance` 已有 `className` 字段）、`style`（外层 `.vamis-node` `nodeStyle` 内联样式；外观已有 `style.width/height/background/color`，`Divider.vue` 的 `dividerTransform` 首参为 `undefined` 不读 `style.transform`）、`themeCss`（由两个 `contract-style` 区域 `theme-base-fields` 编辑）、`wrapperCustomStyle`（见下方样式审计，未挂类名故不声明 selector，字段值透传深等保真）、`onEvent`（事件页 `EventEditor` + 事件契约）、`disabled`/`visible`/`visibleOn`（属性页公共 `stateGroup` 与 `SchemaRenderer` 显隐）。无其它 Amis Divider 专有种子外运行时字段。

**C. 样式审计（对照运行时 `DIVIDER_CUSTOM_STYLE_CLASSES`、styles.css、Amis `Divider.tsx`/`_divider.scss` 与插件 `Divider.tsx`）**：
- 运行时 `useCustomStyle` 的 `DIVIDER_CUSTOM_STYLE_CLASSES` 有 **3 个数组项但 2 个 key**：`titleWrapperControlClassName` 以 `weights.default = { suf: '::before', important: true }` 和 `{ suf: '::after', important: true }` 两项挂载，`titleControlClassName` 以 `{ default: { important: true } }` 挂载；与 Amis `Divider.tsx` `CustomStyle` config 完全一致。契约 `DIVIDER_STYLES` 只声明 **2 个区域**（`titleWrapper` 不因 before/after 重复生成重复契约，`divider-contract.test.ts` 与 `evaluateContractDrift` 唯一性/消费断言保证全局 `contract-style:base:*` 各 1、`theme-base-fields` 各 1）：
  1. `titleWrapperControlClassName`：`states: ['default']`、`capabilities: ['border']`。面板 ref `extra` 无，`theme-base-fields` 产出 `themeCss.titleWrapperControlClassName.border:default`（值对象含 `bottom-border-width` 等键，`formatStyle` 映射为 `border-bottom-width` 等 CSS 并输出到 `.titleWrapperControlClassName-{id}::before` 与 `::after`）。运行时 `weights` 只给 `default`，`formatStyle` 对未声明 weights 的 `hover` 状态会丢 `suf: '::before/::after'`（只生成 `.cls:hover` 作用于外层 div 且重复两条），因此 `hover` 等状态不是真实线条伪元素样式通道，不声明。`capabilities` 只声明 `border`（`::before/::after` 高 0、靠 border-bottom 成线，背景/圆角/阴影在线条上无可验证效果）。
  2. `titleControlClassName`：`states: ['default']`、`capabilities: ['font','background']`。span 在水平有标题时始终挂 `themeClass('titleControlClassName')`。运行时 weights 只有 `default`（`important: true`）；浏览器矩阵实测当 default 字号为 `24px`（`!important`）时 hover 写入 `26px`（无 `important` 的 `.cls:hover`）计算字号仍保持 `24px`（hover 覆盖不了 default `!important`），故不声明 `hover` 状态。Amis 插件里的 `flex-basis` 距离控制属于 `themeCss.titleWrapperControlClassName` 单属性且 Vamis styles.css 已有 `[data-title='left']::before` `flex-basis: 5%` 默认样式，当前通用 `ComponentStyleContract` capability 集不含 flex-basis 专用控件，不伪造。
- **`selectors` 全部不声明（两区域均 `selectors: []`）**：`singleCssGroup` 生成的是 `wrapperCustomStyle[...]` 编辑器。`useCustomStyleEffect` 会把 `schema.wrapperCustomStyle` CSS 规则文本注入 `<style>`，但 `Divider.vue` 第 58 行 `const { themeClass } = useCustomStyle(...)` **未解构也未挂载 `wrapperClass`**（无元素带 `wrapperCustomStyle-{id}` 类）。Chromium 实测预设 `wrapperCustomStyle.root` `outline-width: 5px` 不生效（根计算 `outlineWidth` 非 5px、DOM 无 `wrapperCustomStyle-*` 类名）。遵守「未真实挂载就不声明 selector」，未改 `Divider.vue` 伪造挂载。
- **Amis 插件外观手写字段处理**：`buildDividerPanel` 原外观仅有 `formItemAppearance()`（`className`、`style.width/height/background/color`，非 `themeCss.title*` 故保留不冲突）与 `分割线颜色` 组（内嵌手写 `color` 改为 `contract-property` ref）；契约 2 个 `contract-style` 引用放在外观数组直接子级，组合后无手写 `themeCss.title*`/`wrapperCustomStyle[...]` 重复清单，构建与 Manager 双路径属性/样式/事件契约诊断均为 0。

**D. 事件审计与 payload**：
- **Amis 对照**：`../amis/packages/amis/src/renderers/Divider.tsx` 无 `dispatchEvent`/`emit` 专有事件；`../amis/packages/amis-editor/src/plugin/Divider.tsx` 未声明 `events`。
- **Vamis 真实宿主事件**：`SchemaRenderer.vue` 外层包裹 div 绑定 `@click="onHostEvent($event,'click')"`、`@mouseenter`、`@mouseleave`；`shouldHandleHostEvent` 仅要求 `schema.onEvent[eventName]` 存在且 type 不在 `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES`（`divider` 不在两个豁免集，且 `Divider.vue` 自身不派发事件，无双派）。`rendererApi.dispatch(eventName, undefined, native)` 生成 `VamisEvent`：`event.type = eventName`、`event.context.nativeEvent = { type: native.type, target: { className } }`，动作公式经 `eventEvalData` 可读 `${event.type}` 与 `${event.context.nativeEvent.type}`。
- 三个事件全部真实可配可触发，故 `click`（`defaultShow: true`）、`mouseenter`、`mouseleave` 以 `DIVIDER_EVENT` 常量 key 入 `DIVIDER_EVENTS`，`dataSchema` 与 Amis Button/Container 鼠标事件同形（`properties.context.properties.nativeEvent`，标题 key `Divider.event.data.context`/`Divider.event.data.nativeEvent`）。无专有其它事件可声明。
- **`resolveEditorEvents` 泛化（TDD 带回归）**：原代码 `lookup.status === 'found'` 内写死 `(key === 'button' || key === 'action')` 才返回 `source: 'contract'`，导致 divider 掉到 `includeGeneric` 的 `generic`。改为 `canonicalSelf`（`lookup.canonicalType.toLowerCase() === key`）或 `button`/`action` 才走契约 `events` 数组。第一轮直接去掉条件时回归套件立刻抓到 `submit`/`reset`（`action` 静态 alias）事件源被契约抢走（`dataSchema` 混入、`EventEditor` 多出 click 项），补 RED 断言后收紧条件：`divider` 来源稳定为 `contract`、菜单/Manager 3 项不重复，`submit`/`reset` 保持 `legacy`/`generic` 原基线；宿主显式 `events`（含动态与 `[]`）仍优先。`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 无 divider 条目可删（原本就走 generic）。

**E. 运行时内置文案扫描：无**。逐行核查 `Divider.vue` 与 `core/utils/divider.ts`：模板只渲染 `titleText`（作者 title 模板结果）与 `titleNodes` 子 Schema，无任何固定中文/英文提示、tooltip、按钮文字或 toast 文案；core `divider.ts` 纯枚举/样式计算无文案。因此不新增任何 `Divider.runtime.*` 键（测试断言词包无 `Divider.runtime.` 前缀键），不改 `Divider.vue` setup、不调用 `registerComponentRuntimeLocales`。`Divider.locale.ts` 仅含属性/选项/样式/事件元数据 key（24 键 × zh/en），纯 `contracts` 入口导入不注册，editor `resolveEditorProperties`/`resolveEditorStyles`/`resolveEditorEvents` 命中 `found` 时经既有 `registerComponentContractLocales` 注册。

**F. 面板、A/B 与 Chromium 证据**：
- **面板与 i18n**：`buildDividerPanel` 属性 `基本` 组 4 个 ref（`title` 带 customField、`lineStyle`、`direction`、`titlePosition` 带原 `hiddenOn`），`rotate`/`titleClassName` 自动收集到唯一 `other-properties`（顺序 `['rotate', 'titleClassName']`）；外观 `分割线颜色` 组为 `color` ref。`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键唯一。同一 `VamisEditor` 实例 zh→en→zh 切换字段/选项/样式组与状态能力标签/事件下拉菜单 label，`eventName`、业务 `title`/`color`/`onEvent`、undo 栈不变；宿主 `vamisEnv.translate` 对 `Divider.property.color` 覆盖优先。
- **A/B 与 B→A→B（`divider-roundtrip-fixtures.ts`/`divider-roundtrip.test.ts`）**：同一 editor 生产代码、同一布局 ref 与内置 Palette 插件（不塞宿主 B 清单），A 契约仅 5 个 ref 属性 + `titleControlClassName` 样式区域，B 完整 `DIVIDER_CONTRACT`（多出自动收集的 `rotate`/`titleClassName` 与 `titleWrapperControlClassName` 样式区域）+ 词包。B1 独有 3 项自动出现且 0 诊断，`rotate` 改为 30 真实生效；B1→A 面板这 3 项消失、Schema 原值不动，A 只改 `title` 后其余所有字段/未知 `themeCss` 区域与键/`wrapperCustomStyle`/未知 `onEvent.bizCustomEvent` 深等保真，A undo/redo 精确恢复；重开 B 面板控件、样式区域与运行时 `rotate` 全部恢复，真实 click/mouseenter 各触发一次。
- **真实 Chromium（`/tmp/vamis-pdiv-verify/`，`report.json` 14/14，0 pageerror）**：加载真实 `@maxid-open/vamis-ui/styles.css` 与源码 `VamisEditor` + `Divider.vue`。初始未写 `lineStyle`/`direction` 时 DOM 为 `data-line="solid"`/`data-dir="horizontal"` 且 schema 不预写。纯预览预设 `themeCss` 命中 `::before` 与 `::after`（均 3px dashed `rgb(10,20,30)`）及 span `font-size:19px`/`color:rgb(200,30,40)`/`background-color:rgb(250,240,200)`；外观真实 `theme-border-control` 写宽度 4px → `::before`/`::after` 计算 4px、undo 1px、redo 4px；真实 `theme-font-control` 字号 24px 与 `theme-color-control` 背景 token（`var(--colors-brand-5)`）改 span 计算字号/背景并 undo/redo 恢复；两个区域状态下拉均只有 `常规/Default` 1 项。`color` 渐变输入写 `borderImage` 且 computed `borderImageSource` 含 `linear-gradient`、undo 还原 `#336699`；`title` 输入、`direction` 切垂直隐藏标题 undo 还原均真实生效。Playwright 真实鼠标移入/移出/点击画布分割线按物理次序精确触发 `mouseenter`→`mouseleave`→`mouseenter`→`click` 各一次（无重派/漏派），payload 后缀与 `nativeEvent.type` 一致。切 `en-US` 后 Schema 字符串、span 文案 `'浏览器新标题'` 与计算字号完全不变。截图 `editor-zh.png`/`editor-en.png`/`editor-back-zh.png`；双站文档核对 Amis `http://localhost:8888/zh-CN/components/divider`（`amis-divider-doc.png`）与 Vamis `http://127.0.0.1:5173/components/divider`（`vamis-divider-doc.png`，正确 Vamis 路由不带 `/zh-CN` 前缀），基础实线与不同线型虚线视觉一致、两页 0 pageerror（渲染器与皮肤本轮未改）。注：Chromium 脚本初版曾因 harness 未引 `styles.css` 与 `main.ts` render 内联新 `value` 对象导致 locale 重渲染误传新初值引用出现 6/4 项失败，修正 harness 后真实产品逻辑全部一次通过。

**G. TDD RED→GREEN 记录（逐可观察行为）**：
1. S1 契约/词包/纯入口：`divider-contract.test.ts` 3 测试先 RED（导出 undefined、resolve source `none`）→ 新建 `Divider.meta.ts`/`Divider.locale.ts` 与 `DEFAULT_ENTRIES` → 18/18 GREEN。
2. S2 `title` customField 数字编辑/对象只读：`divider-title-custom-field.test.ts` 先 RED（number 42 落只读；另两处 label 因测试未走 `resolveEditorProperties` 注册词包而失败，修正测试路径后仍保留 number RED）→ `customFieldControlForContract` 数字支持与保型 `pipeOut` → 含 P-ACT customField 回归 49/49 GREEN。
3. S3 面板引用与样式清理：`divider-panel-contract.test.ts` 2 测试先 RED（手写 5 字段/options 仍在、样式 consumed `[]`）→ `buildDividerPanel` 改 ref → 相关面板套件 64/64 GREEN。
4. S4 事件契约接管与泛化：`divider-events-contract.test.ts` 先 RED（source `generic`、Manager `getPluginEvents` undefined）→ 泛化第一版导致 `event-contract-source.test.ts`/`plugin-events.test.ts` 的 `submit`/`reset` 回退 2 处失败 → 收紧 canonicalSelf+button/action 后 28/28 GREEN。
5. S7 样式状态真实性由 Chromium 反向补刀 TDD：实测 `titleControlClassName` hover 26px 被 default 24px `!important` 覆盖后，先把 `divider-contract.test.ts` 预期改为 `states: ['default']`（RED：`['default','hover']` ≠ `['default']`）→ 改 `Divider.meta.ts` `states` 收敛 → GREEN，Chromium 矩阵随后 14/14。

**H. Checklist 与门禁验收**：标准根 `pnpm test` **3264/3264** 通过（formula 185、core 1407、pro 6、editor 603、SDK 1063），`pnpm typecheck` **0**，`contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；真实 Chromium **14/14**、0 pageerror。执行计划 P-DIV 八项 Checklist 全部勾选，§6 `CCP-004`（#4）为 `已完成`，§7.4.2 `unit:divider` 已勾，§7.3 验收记录收口日期为 2026-12-26。下一阶段为 P-IT。

#### P-IT InputText / InputPassword 共享 canonical 契约审计与验收记录（2026-12-26，已完成）

**范围与 canonical**：本实施单元只收口 `CCP-084`（`input-text`）与 `CCP-067`（`input-password`）两行（同一实施单元 `unitKey: input-text`，两行已同步完成），不顺手迁移 `textarea` 或其他 CCP 单元，也不提前实施 G4。`RENDERER_DEFS` 将 `input-text` 的静态 alias 定义为 `['input-email', 'input-password', 'input-url', 'text', 'native-date', 'native-time', 'native-number']`（`packages/vamis/src/renderer-defs.ts:52`）。同置纯数据 `packages/vamis/src/renderers/InputText.meta.ts` 与 `InputText.locale.ts`（`INPUT_TEXT_EVENT_LOCALES`），`contracts.ts` 纯入口 `DEFAULT_ENTRIES` 增加 `{ contract: INPUT_TEXT_CONTRACT, locales: INPUT_TEXT_EVENT_LOCALES }` 并纯导出契约/常量/类型与 `selectContractProperties`/`selectContractEvents`。`contracts-pure-entry.test.ts` 与 `input-text-locale-pure.test.ts` 经传递本地 import BFS 证明纯入口不拉 `.vue`/`register.ts`/`component-runtime-locale.ts`/editor、不注册任何 locale 键；`InputText.locale.ts` 不在导入时自注册。组件 Amis 对齐百分比与 TODO banner 未改（`input-text` 95%、`input-password` 94% 保持原值）。

**最小公共协议扩展（先经解析公共 API 测试驱动）**（均在纯 `component-contract.ts`/`contracts.ts` 与 editor 解析器，保持 `protocol: 1` 不变、旧契约无这些可选字段时行为逐字节不变）：
- `ComponentPropertyContract.types?: readonly string[]`：按请求类型场景限定属性适用范围；纯函数 `selectContractProperties(contract, requestedType, schema?)` 按 `requestedType || schema.type || contract.type`（**请求类型优先**，修正过程中发现 `schema.type` 优先会让 `eventsForType('input-password', t, inputTextSchema)` 丢失密码事件）过滤，`resolveEditorProperties` 的 `found` 分支统一走该纯函数，`clonePropertyContract` 同步克隆 `types`。
- `ComponentEventContract.types?` / `requiresSuggest?` / `requiresCreatable?: boolean` 与 `ComponentContract.scenarioTypes?: readonly string[]`：纯函数 `selectContractEvents(contract, requestedType, schema?)` 先按 `types` 过滤，再对 `requiresSuggest` 用与 core `isTextSuggestMode` 同判据的纯局部函数 `contractSchemaHasSuggest`（`autoComplete !== false` 且 `source || autoComplete || (Array.isArray(options) && options.length)`；无 schema 时为 false）过滤，再对 `requiresCreatable` 排除 `schema.creatable === false`。`resolveEditorEvents` 内建契约继承条件从写死 `canonicalSelf || button || action` 泛化为再加 `scenarioTypes` 包含请求键；canonical 宿主 `events` 继承块也同步覆盖 `scenarioTypes`（因此 `input-text` 上宿主显式 `events` 在 `input-password` 无自身宿主 `events` 时也可继承，优先级仍低于 `input-password` 自身宿主 `events` 与显式 `[]`）。
- 其它 alias 事件**不继承**：`input-email`/`input-url`/`text`/`native-*` 不在 `scenarioTypes` 且非 canonicalSelf，事件保持原 `generic`（或 includeGeneric false 时 none）回退，未被 `input-text` 契约事件劫持；`input-email`/`input-url` 因共享 `inputTextPanel` 构建器与同一 `InputText.vue`，属性经 `selectContractProperties` 得到不含 `revealPassword` 的 29 个真实共享属性。`submit`/`reset` 仍为 `action` 静态 alias 的非契约 `legacy`/`generic` 回退。
- `composeStyleContractPanel` 最小补齐：样式 `autoCollect` 分支原只写 `consumedSet` 未写返回数组 `consumed`，导致自动收集样式被 `evaluateContractDrift` 误判未消费；已在 `autoCollect` 内同步 `consumed.push(style.className)`（显式 ref 与 auto 顺序稳定，`once`/`twice` 幂等测试与既有 9 条 style-contract 测试全过）。
- 漂移守卫场景化：`scripts/component-contract-plan.mjs` 对声明了 `scenarioTypes` 的契约将 `eventCheckTypes` 取 `[contract.type, ...contract.scenarioTypes]`（`input-text` 即 `input-text`、`input-password`；未声明时仍取原公式，Action 的 `action`/`button` 不变），并用 `selectContractEvents(contract, type)` 生成 `expectedEventsByType` 传给 `evaluateContractDrift`；评估器优先用 `entry.expectedEventsByType[type]`（未传时回退原全量 `contractEventNames`，既有 `contract-drift-guard.test.ts` 快照无需伪造），逐场景核对 `source === 'contract'`、`resolveEditorEvents`/`eventsForType`/`Manager.getPluginEvents` 集合等于场景期望且无重复、不含 legacy/generic 混入。`input-text-drift-guard.test.ts` 证明该守卫能抓出 `review` 泄入普通 `input-text`、密码漏 `review/encrypt` 与回退 legacy。

**A. 属性逐字段审计与契约落位（`INPUT_TEXT_PROPERTIES` 30 项：26 `auto` + 4 `custom`，覆盖 `TYPE_CATALOGS` 全部 26 个种子键 + 4 个真实非种子运行时字段）**。`InputText.vue` 全部 `props.schema.*`/`schema.*` 读取点已穷举（共 33 个键名，其中 `name`/`id`/`type` 归非契约 owner，其余 30 个进契约，另 `useFieldValue` 读 `schema.value` 初值故 `value` 也入契约）。所有属性经 `inputTextPanel` 显式 `contract-property` 引用（28 个通用 ref）或 2 个自动收集项（`inputControlClassName`/`nativeInputClassName`）与密码布局 ref（`revealPassword`）落位；`基本` 组由 `formItemGroup({ placeholder: false })` 去掉手写 placeholder 后插 `placeholder` ref 与尾部 `readOnly` ref；`输入设置`/`长度与样式` 组全部 ref 化，故 `properties` 页签组顺序固定为 `基本`/`输入设置`/`长度与样式`/`其他属性`/`状态`/`校验`（`其他属性` 内仅 `['inputControlClassName', 'nativeInputClassName']`，密码场景不再额外多出其它组）。

| 字段（种子标 `种`） | 运行时读取点（InputText.vue / core input-text.ts） | 值域与运行时动态回退 | valueType / edit（选项） | 面板槽位 |
|---|---|---|---|---|
| `placeholder`（种） | L123–125 filterTpl 转 String，L169 `nativePlaceholder` 在聚焦/有选中/有输入模型时不画占位 | 非 null 才转字符串，默认 `''`；输入非空时 DOM placeholder 为空是运行时设计 | string / auto | 基本 ref（ref `placeholderKey` 提示 请输入/Enter text） |
| `readOnly`（非种子，原手写 sw 已迁） | L95 `=== true`，native `:readonly`、`is-readonly`/`is-disabled`、禁 suggest/clear/click | 缺省 false（严格 `=== true`） | boolean / auto | 基本 ref |
| `value`（非种子，原手写 text 已迁） | resetValue L485 回退、useFieldValue 初始值来源 | 初值由 Form/useFieldValue 读取，面板不预写 | string / auto（非 string 当前值自动只读不数字化） | 输入设置 ref |
| `prefix`（种） | L126–130 非 null 非空才 filterTpl String 渲染 | 缺省不画前缀（`''`） | string / auto | 输入设置 ref |
| `suffix`（种） | L131–135 同 prefix | 缺省不画后缀 | string / auto | 输入设置 ref |
| `clearable`（种） | L94 `=== true`，L178–185 `showClear` 还需未禁用非只读且值非空，L688 按钮 | 缺省 false | boolean / auto | 输入设置 ref |
| `trimContents`（种） | L97 `!== false`，commitNormal 与 blur 去空白 | **动态默认 true**；契约 `defaultValue: true` 仅作面板提示（SchemaControls `buildPanelData` 仅 undefined 时补、patch 按字段写） | boolean / auto，`defaultValue: true` | 输入设置 ref |
| `clearValueOnEmpty`（种） | L98 `=== true`；`applyTextEmptyValue` 空串转 undefined，clearValue 同步处理 | 缺省 false | boolean / auto | 输入设置 ref |
| `revealPassword`（密码文档专有非种子） | `core/utils/input-text.ts` `showPasswordReveal`（`inputNativeType === 'password'` 且 `!== false`）与 InputText L118、L610 watch | 仅 `input-password` 生效且**动态默认 true**；`types: ['input-password']` 保证普通 text/email 元数据也不含它 | boolean / auto，`defaultValue: true`，`types: ['input-password']` | input-password 构建器在输入设置 extra 的 ref；input-text/input-email/input-url 无 ref 且解析属性已过滤（0 出现） |
| `addOn`（种） | L136 `normalizeAddOn`（string→text、actionType/button/submit/action→action、对象 label/icon/position，false/null 不画） | 缺省 null 不画；`position` 非 left 归 right | schema / custom，ref 带 `customField: { type: 'input-text', __editorKeepEmptyString: true }`（字符串可文本编辑、对象/false 当前值走只读卡+源码） | 输入设置 ref |
| `maxLength`（种） | L99–102 有限且 >0 才生效；native `:maxlength` 与 L173–177 计数器分母/超限类 | 非正有限数视为未设；schema 中显式 `0` 写入面板不丢 | number / auto | 长度与样式 ref |
| `minLength`（种） | L103–106 有限且 >0 才生效，native `:minlength` | 缺省 undefined | number / auto | 长度与样式 ref |
| `showCounter`（种） | L96 `=== true`，L708–711 渲染计数器 | 缺省 false | boolean / auto | 长度与样式 ref |
| `borderMode`（种） | L112–115 非 `half`/`none` 回退 `'full'`，L242 `vamis-text-control__input--<mode>` 类 | **动态回退 `full`**（未知旧字符串面板 select 不改写 Schema） | string / auto，options `full`/`half`/`none`（完整边框/半边框/无边框），无 defaultValue | 长度与样式 ref |
| `resetValue`（种） | L491 `clearValue` 与 L485 `resetValue` 优先于 schema.value/空串 | 缺省 `''`（clear 非 `resetValue` 时写 `''`，`clearValueOnEmpty` 再转 undefined） | string / auto（非 string 只读保护） | 输入设置 ref |
| `nativeAutoComplete`（种） | L120–122 `== null` 回退 `'off'`，native `:autocomplete` | 动态默认 `'off'` | string / auto（无 defaultValue） | 长度与样式 ref |
| `inputControlClassName`（种） | L245 `resolveClassName` 落在 `.vamis-text-control__input` 容器 div；同时是 themeCss 区域键 | 空串回退 `''`；与 `themeCss.inputControlClassName` 路径不同不冲突 | string / auto | 自动收集进 `其他属性` 第 1 项（A/B 升级探针） |
| `nativeInputClassName`（种） | L253 `resolveClassName` 落在原生 `<input>` class | 空串回退 `''` | string / auto | 自动收集进 `其他属性` 第 2 项 |
| `options`（种） | L139–141 `readTextOptions`（labelField/valueField）与 `isTextSuggestMode`（非空数组触发 suggest） | 缺省 []；数组/复合项无专用契约编辑器前不字符串化 | array / custom（只读卡 + 源码入口，G4 Options 片段接管候选） | 输入设置 ref（解析为 `contract-property-readonly`） |
| `source`（种） | L523–540 `loadSource`：`$var` 读数据域选项数组，否则 `isEffectiveApi`/`requestApi`；非空触发 suggest | 字符串 URL/`$` 引用可文本编辑；当前值为 API 对象时 `isContractValueRepresentable` false 自动回落只读卡不字符串化 | string / auto | 输入设置 ref |
| `autoComplete`（种） | L544–565 `scheduleAutoComplete`/`loadAutoComplete`（250ms 去抖、`${term}` 经 requestApi data 传入；`autoComplete === false` 关 suggest 和本地过滤） | `false` 或 API 对象当前值自动只读卡（不伪造文本）；字符串 URL 可文本编辑 | string / auto（不带 `accepts:[false]`，保护布尔 false 不被 pipeIn 成 `''`） | 输入设置 ref |
| `multiple`（种） | L90 `=== true`，suggest 多选值序列化/草稿/chips | 缺省 false | boolean / auto | 输入设置 ref |
| `creatable`（种） | L93 `!== false`；L463–468 回车创建门控、`appendCreatableOption`（另需 multiple） | **动态默认 true**，`defaultValue: true` 仅面板提示 | boolean / auto，`defaultValue: true` | 输入设置 ref |
| `joinValues`（种） | L91 `!== false`，`dumpTextValue`/`parseTextValue` | **动态默认 true**，`defaultValue: true` 仅面板提示 | boolean / auto，`defaultValue: true` | 输入设置 ref |
| `extractValue`（种） | L92 `=== true`，`dumpTextValue` 分支 | 缺省 false | boolean / auto | 输入设置 ref |
| `delimiter`（种） | L89 `String(schema.delimiter || ',')`，多选拼接分隔 | 动态默认 `,` | string / auto（ref placeholder `,`） | 输入设置 ref |
| `labelField`（种） | L87 `String(schema.labelField || 'label')`，`readTextOptions` | 动态默认 `label` | string / auto（ref placeholder `label`） | 输入设置 ref |
| `valueField`（种） | L88 `String(schema.valueField || 'value')`，`readTextOptions` | 动态默认 `value` | string / auto（ref placeholder `value`） | 输入设置 ref |
| `transform`（种） | L107–111 仅非数组对象才作为 `{lowerCase, upperCase}`；`transformInputText` 只处理键入文本（不改选项选中） | 缺省 undefined；`{lowerCase:true}` 对象走只读卡不字符串化 | object / custom（只读卡 + 源码入口） | 输入设置 ref |
| `loadingConfig`（非种子） | L198–204 `loadingSpinnerSchema.loadingConfig` 透传给右侧 `Spinner` schema | 缺省 undefined；对象配置不字符串化 | object / custom（只读卡 + 源码入口） | 输入设置 ref |

**非契约字段 owner 与 G4 共享需求（`INPUT_TEXT_NON_PROPERTY_FIELDS` 28 键，与 30 契约属性零交集）**：`type`（SchemaRenderer/RENDERER_DEFS + `inputNativeType` 决定 text/email/password/url/date/time/number）、`id`（nodeId/textApi/样式后缀）、`name`/`label`/`labelRemark`/`remark`/`description`/`required`/`validateApi`/`validateOnChange`/`validations`/`static`/`staticClassName`（FormItem 基本组、`withCommonPropertyGroups` 状态/校验组与 FormItem.vue 外壳，G4 FormItem 契约候选；现有手写 `name`/`label`/`description`/`labelRemark`/`remark`/`required`/`validateApi`/`validateOnChange` 保留原槽位）、`disabled`/`disabledOn`/`visible`/`visibleOn`（公共 `stateGroup` 与 SchemaRenderer；注意 FormItem.vue 根 `is-disabled` 类当前只读 `props.schema.disabled === true`）、`className`（SchemaRenderer 外层 `.vamis-node` 与 FormItem labelClass，外观页按 Amis 无 input-text 独立 className 组）、`style`（外层 `.vamis-node` 内联样式）、`size`/`labelAlign`/`labelWidth`/`inputClassName`（保留在 `表单项`/`标题样式` 非契约组与 FormItem 消费，owner 归 G4 FormItem/Control）、`labelClassName`（顶层字符串 class 归 FormItem labelClass；`themeCss.labelClassName` 由样式区域契约负责）、`descriptionClassName`（由 `FormItem.vue` 用独立 `${id}-item` 样式 ID 挂载，保留非契约 `描述样式` 组，不进 `INPUT_TEXT_STYLES` 冒领）、`themeCss`/`wrapperCustomStyle`（useCustomStyleEffect 与样式区域/选择器编辑）/`onEvent`（事件页与事件契约）。**供 G4 提取的共享需求清单（本批只记录不实施）**：① FormItem 基本组 `name`/`label`/`placeholder`（跨控件共用序列化）/`labelRemark`/`remark`/`description`/`static` 系、校验组 `required`/`validations`/`validateApi`/`validateOnChange`、状态组 `disabled`/`disabledOn`/`visible`/`visibleOn` 与 `size`/`labelAlign`/`labelWidth`/`labelClassName`/`descriptionClassName` 片段；② Options 片段 `options` 结构化选项编辑器（支持字符串/对象项、labelField/valueField 投影）、`source`/`autoComplete` 字符串与 API 对象双形态 `custom` 编辑器（消除字符串 auto 对 API 对象的只读回落依赖）、`multiple`/`creatable`/`joinValues`/`extractValue`/`delimiter` 值序列化组合（G4 抽取时须回测 InputText 无重复所有权）；③ Control 包裹契约的宽度/布局壳（`size` 与 FormItem `mode` 的边界）。Amis `InputText.tsx`/插件中 Vamis 未消费或未挂载的字段不伪报：`addOn.className` 在 `normalizeAddOn` 虽解析但模板未挂类（不声明为独立样式能力），组件专有动作未按契约迁移（仍走既有通用/组件动作体系，`doAction` 实际处理 `clear`/`reset`/`focus`/`review`/`encrypt`，`textApi` 暴露 `reload`/`getData`/`setData`）。

**B. 样式审计（3 个真实 `useCustomStyle` 区域 + `inputWrapperClass` 与 FormItem wrapper）**：
- `INPUT_TEXT_CUSTOM_STYLE_CLASSES` 3 个 key 与 `INPUT_TEXT_STYLES` 一一对应，不声明 `className`/`descriptionClassName` 伪造区域。`wrapperCustomStyle` **真实挂载**：InputText.vue L235 解构 `inputWrapperClass` 并挂在根 div `.vamis-text-control`（L623），`FormItem.vue` 也挂 `formItemWrapperClass` 到 `.vamis-form-item`；schema 有 `id` 且 `wrapperCustomStyle` 非空时 `.wrapperCustomStyle-{id}` 同时存在于这两层。`selectors` 共 **4** 个真实可达目标，删除了旧 `inputTextAppearance` 手写 `singleCssGroup` 5 项清单（其中 `.vamis-text-control` 重复出现两次）与手写 `themeCss` base 控件，组合后每区域恰 1 个 `theme-base-fields` 与对应 CSS 组、`wrapperCustomStyle[...]` 字段各 1 且 `selector` 值与 key 一致：
  - `inputControlClassName`：`states: ['default','hover','focused','disabled']`（4 态），`capabilities: ['font','background','border','radius','padding','margin']`；`selectors`: `root`（`isRoot: true`，selector `.vamis-text-control` → key `root`）与 `.vamis-text-control__native`（原生 input 元素）。**不声明 `active` 的实证**：运行时 weights 虽列了 5 个且全 `important: true`，但 mousedown 落在输入区会同步聚焦 native input 使根 `.is-focused` 成立，生成 CSS 中 `focused`（parent `.vamis-text-control.is-focused`）排在 `active`（`.cls:hover:active`）之后且同优先级，Chromium 实测 mousedown 按下时字号读到 focused `23px` 而非 active `21px`；且 Amis `inputStateTpl` 与旧面板本就只给 `default/hover/focused/disabled` 4 态。
  - `labelClassName`：`states: ['default','hover','active','disabled']`（4 态），`capabilities: ['font','padding']`；`selectors`: `.vamis-form-item__label`（key 同名，规则 `.wrapperCustomStyle-{id} .vamis-form-item__label` 经外层 `.vamis-form-item.wrapperCustomStyle-{id}` 命中 label）。**不声明 `focused` 的实证**：运行时 weight 为 `suf: ':focus-within'`，类挂在 `<label>` 上而 native input 是 label 的兄弟节点不在 label 内，Chromium 实测聚焦输入框时 label 字号仍为 default `13px`（不是 focused `24px`）；`active`（`:hover:active`）在按下 label 未移焦前实测生效为 `20px`。
  - `addOnClassName`：`states: ['default','hover','active','focused','disabled']`（5 态全实测生效），`capabilities: ['font','padding']`；`selectors`: `.vamis-text-control__addon`（`addOn` 存在时左右分支 div 都挂 `inputThemeClass('addOnClassName')`）。DOM 为 `.vamis-text-control__addon`（root `.vamis-text-control` 的子节点，`focusedParent`/`disabledParent` `.vamis-text-control.is-focused` / `.is-disabled` 均匹配；`is-disabled` 在 InputText 根对 `disabled || readOnly` 为真）。纯预览实测各态计算字号：default `14px`、hover `18px`、active `22px`（addon 按下不触发 input focus，active 真实胜出）、focused `26px`、disabled `30px`。

**C. 事件审计、场景选择、payload 与 `dataSchema`**：
- 运行时 `InputText.vue` 实际 `emitEvent` 点：`change`（`commitInput` 普通输入传 native InputEvent；`pickOption`/`removeSelected`/`onKeydown` Enter 后/`resetValue`/`clearValue` 后不传 native）、`focus`（`onFocus` 恒传 FocusEvent，`rawValue` 为当前 fieldApi 值）、`blur`（`onBlur` 恒传 FocusEvent；`trimContents` 失焦 trim 在 emit 前写域但 payload 读 `rawValue`）、`click`（仅 `.vamis-text-control__input` 容器 `onClick` 且 `suggest && !disabled && !readOnly` 才发，传 MouseEvent；`input-text` 族在 `SchemaRenderer` `SELF_CLICK_TYPES` 中所以宿主不重复派发，普通无 suggest 输入框点击因此 0 `click` 事件，与 Amis 插件注释掉 click 一致）、`enter`（仅 `onKeydown` 中 `suggest && typed 非空 && creatable !== false` 且未命中 highlight 选项分支，传 KeyboardEvent；无 suggest 时 L462 直接 return，不派 `enter`，与任务「不虚构无 suggest 回车」一致）、`clear`（`clearValue` 点清除按钮与 `doAction('clear')` 触发，随后再派一次 `change`，均不传 native；`resetValue` 初值取 `schema.resetValue ?? ''`，`clearValueOnEmpty` 下 `''`/`null` 再转 `undefined`）、`review`/`encrypt`（`toggleRevealPassword` 仅 `canRevealPassword`（原生 password 且 `revealPassword !== false` 且未禁用）可触发，先派事件，`!prevented && !(vetoStopped && stopped)` 后才翻转 `revealed`，`native` 传 `undefined`；`doAction('review'/'encrypt')` 只改显隐 state 不派事件）。
- `INPUT_TEXT_EVENTS` **8 项**（全部无 `defaultShow`，故空 `onEvent` 初始面板保持空态插图）：契约数组顺序为 `change, focus, blur, click, enter, clear, review, encrypt`；过滤后：
  - `input-text` 无 schema/普通无 suggest 基础事件 = **`['change', 'focus', 'blur', 'clear']`**；
  - `input-password` 基础事件 = **`['change', 'focus', 'blur', 'clear', 'review', 'encrypt']`**（`review`/`encrypt` 带 `types: ['input-password']`）；
  - suggest schema（如 `options` 非空或 `source`/`autoComplete` 非 false）追加 `click`，再且 `creatable !== false` 追加 `enter`（在契约数组顺序下基础+click/enter+clear 排成 `change, focus, blur, click, enter, clear`，密码再加 `review, encrypt`）；`autoComplete: false` 时 `isTextSuggestMode` 为 false 也不出现 click/enter。
- `dataSchema` 根为单个 `{ type: 'object', properties }`：所有 8 事件都有 `properties.data`（title key `InputText.event.data.data`）→ `value`（`InputText.event.data.value`，不设死 `type: 'string'` 以兼容多选数组/undefined/清空值），对应变量提示路径 `data` 与 `data.value`，在动作公式中对应 `${event.data}`、`${event.data.value}`（`eventEvalData` 同时把 `event.data` 摊平供 `${value}` 和 `[name]` 访问；同名字段 `event.data[name]` 由 `eventPayload` 写入但动态 name 不硬编码进静态 dataSchema，文档已说明）；只有**恒传 native 的** `focus`/`blur`/`click`/`enter` 额外声明 `context`（`InputText.event.data.context`）→ `nativeEvent`（`InputText.event.data.nativeEvent`）→ `type`（`InputText.event.data.nativeEventType`），提示路径 `context`、`context.nativeEvent`、`context.nativeEvent.type` 对应公式 `${event.context.nativeEvent.type}`。`change` 因选选项/清除/重置派发时无 native 而不声明 `context.nativeEvent`（实测键入 change 确有 nativeEvent、其它路径无）；`clear`/`review`/`encrypt` 无 native 故只声明 `data`。
- 已知运行时既有时间语义（未改）：`writeValue(next, 'input')` 走 `useFieldValue` 250ms lazy 写域，`change` 事件 payload 用新计算值而紧随其后的 `blur` 若未等 250ms 落域，`rawValue` 仍读已提交旧值（与 lessons 既有 wrapControl 条目一致；测试显式等待落域后验证 blur/clear 新值）。
- 旧清单清理与 alias 边界：已删 `INPUT_TEXT_EVENTS` 常量、`TYPE_EVENTS['input-text']`、`BUILTIN_PLUGIN_EVENTS['input-text']` 与 `KNOWN_EVENT_EXTRAS` 中的 `...INPUT_TEXT_EVENTS`；`review`/`encrypt` 不再进 `EVENT_LOOKUP`（普通 `input-text` 调 `eventOptionFor('review', ...)` 只回退 name 本身而不复活旧中文 label；`input-password` 因命中契约事件列表拿到本地化 label）；内建 `PalettePlugin`/`PanelOnlyPlugin` 对 input-text/input-password 均无 `events` 挂载，Manager `pluginEvents['input-text']` 为 undefined，事件全走 `contract` 源；`EventEditorRenderer` 经 `manager.getPluginEvents(name, schema)` 传实时 schema，suggest 配置变化时菜单事件项随场景更新。`EventEditor` 无 Manager 直用时 `eventsForType(componentType)` 给基础 4/6 事件（不含无上下文 suggest 的 click/enter）。

**D. 运行时固定 UI 文案与 i18n 审计（8 处全部接入，无遗漏）**：审计 `InputText.vue` 模板与脚本找到 8 个固定 UI 文案点，全部入 `InputText.locale.ts` 的 `InputText.runtime.*`（zh/en 各一份），在 `InputText.vue` `<script setup>` 顶层调用既有 `registerComponentRuntimeLocales(INPUT_TEXT_EVENT_LOCALES)`（每实例幂等，内部按包身份与 locale 去重）（内部走 core `registerLocalePack` → `extendLocale(..., false)`，宿主预置/后续覆盖优先且重复注册不回滚），渲染/读取经 computed 或渲染期函数调用 `translateComponentRuntime(env, key, { data?, fallback })`（内部读响应式 `env.locale` 并优先 `env.translate`，再回退 `makeTranslator(env.locale)` 与 fallback）：

| 位置 | 原硬编码 | key | zh-CN / en-US |
|---|---|---|---|
| 多选 chip 删除钮 aria（原 L659） | `移除` | `InputText.runtime.removeChip` | 移除 / Remove |
| 清除按钮 aria（原 L691） | `清除` | `InputText.runtime.clear` | 清除 / Clear |
| 密码显隐按钮 aria（原 L701） | `隐藏密码`/`显示密码` | `InputText.runtime.hidePassword` / `InputText.runtime.showPassword` | 隐藏密码 / Hide password；显示密码 / Show password |
| suggest 新建选项前缀（原 L733） | `新增：{{ option.label }}` | `InputText.runtime.createOption`（`data.label` 插值） | 新增：{{label}} / Add: {{label}}（业务 `label` 原文不翻译） |
| suggest 空结果加载中（原 L742） | `加载中…` | `InputText.runtime.loading` | 加载中… / Loading… |
| `loadSource` catch 非 Error 兜底（原 L537） | `选项加载失败` | `InputText.runtime.sourceLoadFailed` | 选项加载失败 / Failed to load options |
| `loadAutoComplete` catch 非 Error 兜底（原 L561） | `自动补全失败` | `InputText.runtime.autocompleteFailed` | 自动补全失败 / Autocomplete failed |

两处 catch 均保持 `error instanceof Error ? error.message : <localized fallback>`（`Error.message` 一字不动）。core 未新增重复 locale key（运行时键全部归组件 `InputText.locale.ts` 经 `registerComponentRuntimeLocales`→core `registerLocalePack` 注册）；业务 `label`/`placeholder`/`option.label`/`value`/`name`/`eventName`/`options.value` 均不翻译。元数据词包仍由 editor 解析契约时 `registerComponentContractLocales` 注册（`InputText.vue` 加载时也会经模块级注册使组件元数据键与运行时键同包就绪，但 `contracts` 纯入口零注册）。词包 zh/en **各 70 键**，键集完全一致、值非空、`createOption` 插值参数 `label` 一致，`validateComponentContractLocales` 返回 `[]`。editor i18n guard 只减不增：`event-actions.ts` 基线上限 234→224，`panel-metadata.ts` 897→834，总上限 **2278→2205**（文件数 49 不变，脚本与 9 条 guard 测试通过；上调下限所需的负例注入测试因上限同步下调而恢复有效）。

**E. 面板清理、Manager 双路径与 `legacy` 兼容**：`inputTextPanel` 删除 10 个手写属性/options（含 password 手写 `revealPassword` switch 改为 ref），`inputTextAppearance` 删除 `labelClassName` 手写 font/padding、`输入框样式` 手写 `themeBaseFieldsSchema`、`AddOn样式` 手写 font/padding 和 5 项手写 `singleCssGroup`，替换为 `inputControlClassName` 显式 `contract-style` ref 与 `labelClassName`/`addOnClassName` 自动收集（A/B 纯契约升级不依赖布局 ref 变化）。保留非契约 `表单项`（`__themeLabelHide`/`size` extra）、`标题样式`（`labelAlign`/`labelWidth` 两个 select，`visibleOn: 'this.label !== false'`）与 `描述样式`（`descriptionClassName` font/margin，`visibleOn: 'this.description'`）作为 G4 前的明确 owner 边界。`buildPanelBody` 向 `resolveEditorProperties` 补传 `options.schema`，`PANEL_BUILDERS['input-text'/'input-email'/'input-url']` 共享同一布局但 `revealPassword` 只由 `input-password` 布局加 ref 且解析层 `types` 过滤双重保证不污染普通 text。`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键唯一无重复（中文兼容快照由契约中文 label 派生）；`buildPanelBody` 与真实 `EditorManager.buildPanels()` 双路径（覆盖 `input-text`/`input-password`/`input-email`/`input-url`）属性/样式/事件诊断全为 `[]`，`evaluateContractDrift` 真实 workspace 0 错误 0 待核（`contract:plan:check` 输出 found canonical 3、面板类型 7、属性/样式/事件 85/7/14）。

**F. A/B 与 B→A→B（`input-text-roundtrip-fixtures.ts`/`input-text-roundtrip.test.ts`）**：三代均 `vi.resetModules` + `vi.doMock('@maxid-open/vamis/contracts')` 注入仅契约与词包差异（A 契约 28 元数据属性（`input-text` 解析后 27）+ 1 样式区域；B 30 元数据属性（`input-text` 解析后 29，`input-password` 解析后 30）+ 3 样式区域），editor 面板布局代码与宿主配置完全相同（用真实内建 Palette 插件 + 真 `VamisEditor` + 真 `InputText.vue`，无宿主伪造升级清单）。B1 自动收集出 A 没有的 `inputControlClassName`/`nativeInputClassName`（`其他属性` 内顺序固定）与 `labelClassName`/`addOnClassName` 两样式区域，0 诊断；改 `inputControlClassName` 为 `'new-input-cls'` 后画布 `.vamis-text-control__input` class 同步变化且 undo/redo 恢复；画布 focus 真实触发一次 `onEvent`（payload `IT-FOCUS:focus`）。A 重开 B1 导出的 Schema 后这 2 字段与 2 样式区域面板消失、原值仍在 Schema 且 0 诊断；A 只改 `placeholder` 为 `'A降级只改占位'` 后 `m.value` 与 `cleanNodeSourceValue(m.schema)` 均与 `expectedAfterA` 深等（新增字段、未知 `themeCss` 区域与内部 token、`wrapperCustomStyle` 未知选择器、未知字段、未知 `onEvent` 键全部保留），undo/redo 精确恢复；重开 B2 面板项/样式区域/画布 class/输入框值全部恢复且真实 focus 再触发一次 onEvent。`input-text-editor-writeback.test.ts` 另覆盖真实控件写回 `false`/`0`/`''`/`null`/未知枚举/对象与数组不字符串化、`trimContents` 等 4 个 `defaultValue: true` 提示不写入 Schema 与 `revealPassword` 开关驱动画布显隐钮并 undo/redo。

**G. 逐行为 RED→最小实现→GREEN 记录**（每轮只新增/修改一个可观察行为测试，记录真实失败原因；未把编译错误当 RED）：
1. S1 契约与纯入口：`input-text-contract.test.ts` 第 1 测试先 RED（`INPUT_TEXT_CONTRACT` 导出 undefined，`expected undefined to be truthy`）→ 新建 `InputText.meta.ts`/`InputText.locale.ts`、补类型并加入 `DEFAULT_ENTRIES` → 1/1 GREEN。
2. S2 属性场景过滤：`input-text-property-scenario.test.ts` RED（`input-text` 解析属性包含 `revealPassword`）→ `types` 字段、`selectContractProperties` 与 `clonePropertyContract` 克隆 → 4 文件 24/24 GREEN。
3. S3 事件基础场景与旧清单删除：`input-text-events-contract.test.ts` 第 1 测试 RED（input-text 走契约但拿到未过滤 8 事件 `change,focus,blur,click,enter,clear,review,encrypt`）→ meta 暂只 6 基础事件、`types` 过滤、`scenarioTypes` 继承、删除 `INPUT_TEXT_EVENTS` 及三处挂载 → GREEN。第 2 测试（suggest click/enter）先 RED（suggest 事件列表缺 click/enter）→ meta 加回带 `requiresSuggest`/`requiresCreatable` 的两项、`contractSchemaHasSuggest` 过滤、`eventsForType` 第 3 参 schema → 重跑暴露 `schema.type` 优先于 `requestedType` 导致 `eventsForType('input-password', t, textSchema)` 丢 review/encrypt（RED）→ 改 `requestedType` 优先 → 3 文件 GREEN。第 3 测试（Manager 与宿主覆盖）先 RED（canonical host `input-text` events 未继承到 `input-password`，返回契约 6 而非 `hostCanonicalEvt`）→ `resolveEditorEvents` canonicalHost 继承块扩展 `scenarioInheritTypes` → 本文件 3/3 GREEN；同时跑出 3 个明确断言「未迁移 input-text 旧基线」的旧测试失败（`event-actions.test.ts` 期望旧 5 事件、`plugin-events.test.ts` 期望 input-text 插件挂手写 events、`event-editor-i18n.test.ts` 期望 en 下中文 label），证明基线确已按需求改变后最小改这 3 处为契约预期并保留 form/crud/page 原断言 → 6 文件 34/34 GREEN。`component-contract.test.ts` 原断言 `input-text` lookup/locales `absent` 在全量测试中被证实与新注册冲突，更新为 `found`（另以 `form` 测 `absent`）。
4. S3 漂移守卫场景化：`input-text-drift-guard.test.ts` RED（评估器把两场景事件与全量 8 契约事件比较，产生 6 条 mismatch）→ `expectedEventsByType` 回退兼容逻辑 + 生成器 `eventCheckTypes` 场景分支与期望值注入 → 评估器单测 GREEN；`contract-drift-guard.test.ts` CLI 测试随后准确报出尚未迁移的面板 `themeCss`/`wrapperCustomStyle` 手写冲突（作为 S5 的输入），S5 完成后 9/9 GREEN。
5. S5 面板引用清理：`input-text-panel-contract.test.ts` 先 RED（raw 布局仍有 `placeholder`/`readOnly`/`value`/`prefix`/`suffix`/`clearable`/`trimContents`/`maxLength`/`showCounter`/`borderMode` 10 个手写契约同名字段）→ 重写 `inputTextPanel`/`inputTextAppearance` 为 ref/非契约保留槽、密码 `revealPassword` ref、`buildPanelBody` 传 schema → 依失败信息修正测试侧 3 处读法（custom 无 customField 的只读卡用 `fieldName` 而非业务 `name` 断言、测试环境需 `registerRenderer` 桩后 Manager 才有 `context.info` 生成 config 面板、`size` 在 `theme-base-fields.fieldConfigs[].customSchema` 内）→ 1/1 GREEN。旧 `theme-base-builder.test.ts`（外观组标题/字段数组）与 `panels.test.ts`（switch `pipeIn` 实现细节，保留并验证显式 false 不被覆盖主断言）属被新契约结构取代的断言，最小更新后相关 7 文件 53/56 中的其余 3 项一并复核全绿。
6. S4 真实运行时 payload 与 dataSchema：`input-text-events-runtime.test.ts` 第 1 测试初次失败为测试未包 `form` 导致 `schema.value` 不进独立字段域（`focus|||focus`）→ 包 `form` 后暴露 `reason:'input'` 250ms lazy 写域使立即 blur 读到旧 `rawValue`（`blur|start|start|blur`）→ 测试按既有 lazy 契约等待 320ms 落域后验证 → 通过；随后 review/encrypt 与 suggest click/enter 两测试验证真实次数、原生类型切换与 dataSchema 提示路径（`click`/`enter` dataSchema 查询须带 suggest schema，与 S3 契约一致），3/3 GREEN。
7. S6 运行时文案 4 轮独立 RED→GREEN（`input-text-runtime-locale.test.ts`，SDK `embed`）：① aria 三件套 RED（en 下仍 `移除/清除`）→ 4 个键 + computed + 模块级 `registerComponentRuntimeLocales` → GREEN（其间对齐测试点击奇偶次数对应的 reveal 状态预期）；② 新建选项前缀与双实例隔离 RED（`['新增：brandnew','新增：brandnew']` ≠ `['新增：brandnew','Add: brandnew']`；另先发现浮层 Teleport 到 body 需从 document 查询）→ `createOption` 插值键与 `createOptionText` → GREEN；③ 加载中 RED（en 下仍 `加载中…` ≠ `Loading…`）→ `loadingText` computed → GREEN；④ 网络非 Error 兜底与 Error.message RED（zh 实例 3 条全对、en 实例两条非 Error 仍中文）→ 2 个网络键与 catch 分支接入 `translateComponentRuntime`（首次脚本替换因缩进未命中，用 Read+Edit 精确替换后生效）→ 4/4 GREEN。`input-text-locale-pure.test.ts` 补纯入口零注册/闭包无 SFC 与宿主 `extendLocale`/`env.translate` 覆盖优先验证 → 2/2 GREEN。
8. S7 编辑器元数据 i18n 与组合器 `consumed`：`input-text-i18n-editor.test.ts` 实现中定位 4 个测试读法差异（有值时 InputText 自身隐藏原生 placeholder 属性、非契约 `表单项` 也是 `theme-base-fields` 第 4 个、事件添加菜单是内联 ul 由 `[data-add-event]` 切换关闭、`onEvent` 内部含 `$$id` 需读清洗 `m.value`），产品代码未改即 2/2 GREEN。为让 A/B 不依赖布局 ref 修改，测试先 RED（组标题缺 `其他属性`）→ 将 2 个类名字段与 2 个样式区域改为自动收集 → 再 RED（`styleCompose.consumed` 缺自动收集区域）→ `composeStyleContractPanel` autoCollect 补 `consumed.push` → 相关 8 文件 27/27 GREEN（`panel-stable-id.test.ts` 组标题预期同步含 `其他属性`）。
9. S7 A/B：初版断言 `input-text` `getPluginProperties` 30 项 RED（实际 29，因 `revealPassword` 限定 password）→ 修正场景计数断言（text 29/password 30，A text 27）后完整 B1→A→B2 一次通过（5.7s）。
10. S7 样式状态 Chromium 反向 TDD：`input-text-contract.test.ts` 新增 `states` 实测预期先 RED（`inputControlClassName` 含 active）→ 按 Chromium 实测把 `inputControlClassName.states` 收敛为 `['default','hover','focused','disabled']`、`labelClassName.states` 收敛为 `['default','hover','active','disabled']` → 2/2 GREEN；Chromium 复跑 20/20。

**H. 包级门禁与真实 Chromium 证据（标准根 `pnpm test` 按分工未由本执行者运行）**：
- `pnpm --filter @maxid-open/vamis-editor test`（标准配置 `maxWorkers: 2` / `testTimeout: 30000`，**无任何排除/阈值修改**）：**127 文件 / 621 测试全过**（基线 P-DIV 117 文件 / 603 测试全保留，新增 10 个测试文件 18 条测试；过程中首跑 619/620 唯一失败为 `component-contract.test.ts` 旧 `absent` 断言，修正后第 2 次全量 621/621 全过）。
- `pnpm --filter @maxid-open/vamis-core test`：**149 文件 / 1414 测试全过**。SDK 受影响与运行时 i18n 定向：**13 文件 / 57 测试全过**（含新 `input-text-runtime-locale.test.ts` 4 条、password/i18n/action 三处 lazy/embed 运行时 locale/custom-style/value-pipe/form 等），另早一轮 9 文件 47/47 亦全过。`pnpm typecheck` **0**（首轮曾报 `component-contract.ts` 回调隐式 any 2 处，标注 `(type: string)` 后为 0）；`pnpm version:check`（0.1.0-alpha.1 十包一致）、`pnpm registry:check`（163 注册/145 渲染器同步）、`node scripts/editor-i18n-guard.mjs` 通过。
- `pnpm contract:plan` + `pnpm contract:plan:check` 通过：执行计划 CCP-084 与 CCP-067 状态均已同步为 **`已完成`**，`P-IT` 八项 Checklist 与 `unit:input-text` 全部勾选；`--check` 输出 `found canonical 3 个、内建专用面板类型 7 个、属性/样式/事件 85/7/14 项，运行时挂载待核 0 项`。
- **真实 Chromium（`/tmp/vamis-pit-verify/`，`report.json` 20/20，`pageErrors: []`；临时 Vite 5197 与浏览器已在 finally 关闭）**：源码 `VamisEditor` + `InputText.vue` + 完整 `styles.css`。普通无 suggest input-text 菜单恰 4 事件、password 恰 6、input-email `generic` 3，零契约诊断。纯 `themeCss` 五态预设经真实鼠标 hover/mousedown/focus/disabled 切换测得：`inputControlClassName` 15/19（hover）/23（focused）/25（disabled）且 active 实测被 focused 覆盖为 23、`labelClassName` 13/17（hover）/20（active）/28（disabled）且 focused 实测仍 13、`addOnClassName` 14/18/22/26/30 五态全部生效；三组状态下拉选项数恰 4/4/5。预设 `wrapperCustomStyle` 四个选择器实测根 outline `solid 3px`/letterSpacing `6px`、native `7px`、label `8px`、addon `9px`；真实面板 font 控件写 `inputControlClassName` default 26px 到画布计算字号并 undo/redo 恢复；4 个契约 CSS 编辑器经 fallback 输入分别写 4/3/2/5px letter-spacing 到各自不同目标 DOM（互不串台），4 步 undo 全回 normal、4 步 redo 全恢复。普通输入真实 focus/change/blur 各触发一次 onEvent 且 click/enter 配置存在也不虚构派发；clear 点击恰好派 clear+change 各一次；密码点击显隐两次 `review`→`encrypt` 各一次且 payload `event.data.value` 与 `event.data.pwd` 同为 `topsecret`、input type `password→text→password`；zh→en→zh 编辑器与运行时 aria 同步切换且业务 Schema 深等不变。截图 `editor-zh.png`/`editor-en.png`/`editor-back-zh.png`（页面高、截图落在面板中部外观区与下方纯预览区，可核对英文 style 组名与保留的 CSS 改写值）以及双站同路径文档截图（先 Amis 后 Vamis、两页 0 pageerror）：`amis-input-text-doc.png`（`http://localhost:8888/zh-CN/components/form/input-text`）→ `vamis-input-text-doc.png`（`http://127.0.0.1:5173/components/form/input-text`）与 `amis-input-password-doc.png` → `vamis-input-password-doc.png`。逐张看图核对结论：`input-text` 基本用法的表头/字段标签 text/空输入框/右下蓝提交钮、半边框与无边框分节布局与 Amis 一致；`input-password` 标题、`密码` 标签、右侧显隐眼睛图标、`配置密码显/隐藏` 与 `revealPassword:false` 不画图标均对应一致。可见差异仅为文档站外壳（顶栏/侧栏/右侧 TOC 样式）、Vamis 实现进度 banner 与说明段（既有文案含「缺 themeCss」字样，本轮不改百分比），以及 Form 面板头灰底/紧凑皮肤细节——本刀未改这些外壳与文档文案。
- **最终门禁与单元验收**：标准根 `pnpm test` **3311/3311** 通过（formula 185、core 1414、pro 14、editor 621、SDK 1077），`pnpm typecheck` **0**，`pnpm contract:plan:check`（含场景漂移守卫）与 `git diff --check` 通过；因修改 contracts 入口，`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。P-IT 八项 Checklist 全部勾选，CCP-084/CCP-067 同步为 `已完成`，`unit:input-text` 已勾，§7.3 收口日期为 2026-12-26。下一阶段为 G4。组件 TODO 百分比未调整。

#### G4 FormItem / Options / Control 共享 canonical 契约审计与验收记录（2026-12-26，已完成）

**范围、canonical 与验收状态**：本批包含三个独立 canonical 单元/三行：`CCP-029` `formitem`、`CCP-031` `options`、`CCP-030` `control`。`formitem` 与 `options` 是 kernel 外壳/共享状态机契约，不在 `RENDERER_DEFS`，生产代码没有为它们新建 SFC 或调用 `registerRenderer`；`control` 在 `packages/vamis/src/renderer-defs.ts:142` 真实注册，实现为 `packages/vamis/src/renderers/rest/Control.vue`（28 行）。为 editor 专用面板新增的 `PANEL_BUILDERS` 条目只让 `builtins.ts` 注册 `disabledRendererPlugin: true` 的 `PanelOnlyPlugin` 元数据，不伪造运行时能力。三行已同步标记 **`已完成`**；§7.4.1 G4 八项 Checklist 与 §7.4.2 三个最终单元行均已勾选。生成器实际产出的 unitKey 与最终勾选 ID 为：`formitem` → unitKey `contract:formitem`、最终行 `unit:contract:formitem`；`options` → `contract:options` / `unit:contract:options`；`control` → `control` / `unit:control`（任务单口语的 `unit:formitem`/`unit:options` 对应前两者，主收口人同一笔回写时以生成器 ID 为准）。组件 TODO 完成度/百分比未调整，Select/Picker/Checkboxes/Textarea/Form 等后续 CCP 单元未标完成也未全量迁移。

**契约索引与数量总览**（`protocol: 1`，未新增协议必填/可选字段，`ComponentPropertyContract` 形状未变，旧契约无新字段时行为不变由 core/SDK/editor 全量回归实证）：

| canonical | unitKey / 最终勾选 ID | RENDERER_DEFS / SFC | 契约属性（auto/custom） | 契约样式 | 契约事件 | 同置 meta / locale 与索引词包 |
|---|---|---|---|---|---|---|
| `formitem` | `contract:formitem` / `unit:contract:formitem` | 无（kernel 外壳，生产零 renderer 注册） | **36**（**27 auto + 9 custom**，无静态 `defaultValue`） | **1**（`descriptionClassName`） | **0**（显式 `[]`） | `renderers/FormItem.meta.ts` / `FormItem.locale.ts`（`FORM_ITEM_LOCALES` zh/en 各 **56** 键） |
| `options` | `contract:options` / `unit:contract:options` | 无（`optionsControl.ts` + core `options.ts`，无独立 SFC/皮肤） | **18**（**17 auto + 1 custom**，`joinValues`/`checkAllBySearch` 两个动态默认 true 提示） | **0**（显式 `[]`） | **0**（显式 `[]`） | `renderers/Options.meta.ts` / `Options.locale.ts`（`OPTIONS_LOCALES` zh/en 各 **31** 键） |
| `control` | `control` / `unit:control` | 有，`rest/Control.vue` | **37**（**26 auto + 11 custom**，复用 FormItem 去 `placeholder` 35 项 + `body`/`control`） | **1**（`createFormItemStyles()` 复用 `descriptionClassName`） | **3**（`click`/`mouseenter`/`mouseleave`） | `renderers/Control.meta.ts` / `Control.locale.ts`（`CONTROL_LOCALES` zh/en 各 **67** 键 = FormItem 56 + Control 自有 11，零重叠） |

`DEFAULT_ENTRIES` 收录 3 个新规范条目（`type` 各唯一，`formitem`/`options` 非 alias，不建重复条目）；InputText `DEFAULT_ENTRIES` 的 `locales` 改为纯合并的 `INPUT_TEXT_CONTRACT_LOCALES`（zh/en 各 **157** 键 = FormItem 56 + Options 31 + InputText 70 纯 spread 合并，三份源键集零重叠），`InputText.vue` 运行时自注册包仍是原 `INPUT_TEXT_EVENT_LOCALES` **70** 键不变。`contracts` 纯入口零 `registerLocale`/`extendLocale` 副作用，`contracts-pure-entry.test.ts`/`input-text-locale-pure.test.ts` 的 BFS 传递 import 检查通过。

**公共纯 API（`@maxid-open/vamis/contracts` 稳定导出）**：
- 组合与克隆纯函数：`composeContractProperties(fragments, overrides?)`（按 `name` 首次出现保序去重、克隆所有 `options`/`accepts`/`types` 数组，再应用纯 overrides 并二次深克隆）、`cloneSharedProperties(properties, exclude?)`。每次调用返回独立数组与对象，消费方修改/覆盖不会改模块级源数组或其它调用结果。
- FormItem 片段工厂（均支持 `{ exclude?: readonly string[] }` 并返回独立深拷贝）：`createFormItemProperties`、`createFormItemBasicProperties`、`createFormItemRemarkProperties`、`createFormItemValidationProperties`、`createFormItemStateProperties`、`createFormItemLayoutProperties`；样式工厂 `createFormItemStyles`；常量 `FORM_ITEM_PROPERTIES`/`FORM_ITEM_STYLES`/`FORM_ITEM_EVENTS`/`FORM_ITEM_CONTRACT`/`FORM_ITEM_NON_PROPERTY_FIELDS`（9 键）与 `FORM_ITEM_LOCALES`。
- Options 片段工厂（均支持 `{ exclude }` 且独立深拷贝）：`createOptionsBaseProperties`（基础 11，InputText 与选择器共享）、`createOptionsSourceProperties`（`options`/`source`/`autoComplete` 3）、`createOptionsFieldProjectionProperties`（`labelField`/`valueField` 2）、`createOptionsValueSerializationProperties`（`multiple`/`joinValues`/`extractValue`/`delimiter` 4）、`createOptionsInteractionProperties`（`creatable`/`clearable` 2）——这四个细分片段按序拼接恰好等于 `createOptionsBaseProperties()`；`createOptionsSearchProperties`（选择器搜索/选择扩展 7，`createOptionsProperties` = 基础 11 + 扩展 7 = 18）；常量 `OPTIONS_*` 与 `OPTIONS_NON_PROPERTY_FIELDS`（10 键）及 `OPTIONS_LOCALES`。
- Control 工厂与常量：`createControlProperties`/`createControlStyles`/`CONTROL_PROPERTIES`/`CONTROL_STYLES`/`CONTROL_EVENTS`/`CONTROL_EVENT`/`CONTROL_CONTRACT`/`CONTROL_NON_PROPERTY_FIELDS`（8 键）/`CONTROL_LOCALES` 及 `ControlEventName`/`ControlEventContext` 类型。
- editor/守卫公共纯函数小扩展（均有先失败测试）：`composePropertyContractPanel` 的 `contract-property` ref 现在对 `customField` 模板支持 `remark-switch-control`（接受 `string`/`boolean`/普通对象/`undefined` 当前值）与 `api-config-control`（接受 `string`/普通对象/`undefined`），非法类型值仍回落只读卡；`applyContractRefDisplayPrefs` 增加 `clearable` 布尔透传；`localizePropertyContractPanel` 支持分组节点 `__editorTitleKey`（只改 `title` 展示副本）；`propertyControlForContract` 对契约布尔 `visible` 统一挂通用显隐 `pipeIn`/`pipeOut`。守卫侧 `scripts/component-contract-drift.mjs` 导出纯函数 `canonicalStyleScanFiles`（同步 `.d.mts`），把 kernel `formitem` 与 FormItem 包裹器 `control` 的样式 AST 扫描源补上共享壳 `FormItem.vue`，保留既有 Action/Divider/InputText 映射原值。

#### B. FormItem 36 个共享属性逐字段三方审计

运行时出处：`FormItem.vue`（行号为 G4 接入后当前文件）、`packages/vamis/src/formContext.ts`、`packages/vamis-core/src/utils/form-item.ts`、`packages/vamis-core/src/utils/form-horizontal.ts`、`packages/vamis-core/src/utils/options.ts`、`packages/vamis-core/src/validate.ts`、`packages/vamis/src/renderers/Form.vue`。Amis 对照出处：`../amis/docs/zh-CN/components/form/formitem.md:1775-1813`（属性表）与 `../amis/packages/amis-editor/src/plugin/Form/Item.tsx:104-245`（ItemPlugin 面板）及 Amis `packages/amis-core/src/renderers/Item.tsx`。全部 36 项 owner 均为 **`formitem` 共享契约**，不在 `FORM_ITEM_NON_PROPERTY_FIELDS` 重复出现；每次工厂调用深拷贝。

| 字段 | Vamis 读取点与值域 | 动态默认/回退 | edit 策略与 InputText 槽位 | Amis 对照与差异边界 |
|---|---|---|---|---|
| `name` | `formContext.ts` `useFieldValue`（L144-241）、`FormItem.vue` `data-name`/校验 key；string 路径（支持 `a.b`） | 未写不绑定表单字段（`name` 空串不读值） | `string`/`auto`；InputText/Control/FormItem `基本` ref | Amis `formitem.md:1779` 字段名；Control 复用同字段但语义不同见 D 节 |
| `label` | `FormItem.vue` L192-195 `showLabel`/`labelText`；string 模板或 `false`（`formItemHideLabel` `label === false`） | 未写/`''` 在 normal/inline/row 不显文字；horizontal 留标签列 | `string`/`auto`，`accepts: [false]`；`基本` ref | Amis `label` 支持模板或 `false`（`formitem.md:1781`）；对象值非 string 自动只读不字符串化 |
| `placeholder` | 跨控件序列化字段（`FormItem` 本身不渲染输入框，由消费控件如 `InputText.vue`/`optionsControl` 消费） | 消费控件各自回退（Options 控件回退 `Select.placeholder`，InputText 控件自身提示） | `string`/`auto`；InputText `基本` ref 带 `placeholderKey: InputText.property.placeholder.hint`，Control 排除 | Amis `formitem.md:1785`；由 FormItem 基本片段单一定义，Options 片段不重复声明 |
| `description` | `form-item.ts:117-133` `description ?? desc`；string 走 `filterTpl`+`v-html`，对象/数组转 SchemaNode | 无描述不渲染 `.vamis-form-description` | `string`/`auto`（string 可编辑；对象/数组当前值自动只读卡不字符串化）；`基本` ref | Amis `formitem.md:1784` 模板/Schema；`desc` 别名归 `FORM_ITEM_NON_PROPERTY_FIELDS` 不双写 |
| `labelRemark` | `FormItem.vue` L338-347 字符串→`{type:'remark',content}`，对象补 `type:'remark'` | 无值不渲染 remark 图标 | `object`/`custom`；ref `customField: remark-switch-control`（支持原 string 值与对象编辑，关开关写 `undefined`） | Amis `ItemPlugin` L150-156 `labelRemark` Remark 编辑器一致；非专用值（如 number）回落只读卡 |
| `remark` | `FormItem.vue` L348-357 字符串补 `placement:'top'`，对象合并 | 无值不渲染控件提示 | `object`/`custom`；ref `customField: remark-switch-control` | Amis `ItemPlugin` L146-149 `remark`（`mode: row`）→ 复用 Vamis 已有 Remark 专用控件 |
| `required` | `form-item.ts:46-52` `formItemRequired`：`required===true` 或 `requiredOn` 公式；`FormItem.vue` 星号 L390 | 未写时看 `requiredOn` 或 false | `boolean`/`auto`（无静态 defaultValue）；`校验` 托管组 ref | Amis `formitem.md:1793`；与 `requiredOn` 不冲突 |
| `requiredOn` | `form-item.ts:48-49` `evalExpression(schema.requiredOn, data)`；string 表达式 | 未写无表达式 | `string`/`auto`；`校验` ref | Amis `formitem.md:1794` 表达式必填 |
| `validations` | `core/validate.ts:58-` `schema.validations` 规则映射（对象 key 为规则名） | 未写无附加规则（required 另由 `formItemRequired` 并入） | `object`/`custom`（无 `customField` → ref 生成 `contract-property-readonly` 只读卡 + 真实节点源码入口） | Amis `formitem.md:1795` 规则对象；不字符串化为文本 |
| `validationErrors` | `core/validate.ts:445` `schema.validationErrors` 自定义错误文案映射 | 未写用规则默认 `validate.*` 文案（core locale） | `object`/`custom` 只读卡 + 源码入口 | Amis `ItemPlugin` L238 自定义校验错误；复杂对象不字符串化 |
| `autoFill` | `FormItem.vue` L55-128 `autoFillConfig`/`autoFillMapping`（`api`/`fillMapping`/`columns`/`filter`/`trigger`/`mode`/`showSuggestion` 等） | 无 `autoFill` 对象不注册参照/填充逻辑；内部 mode 默认 `popOver`、trigger 默认 `change` | `object`/`custom` 只读卡 + 源码入口；放进共享 `校验`/配置 ref 组（三面板同组引用一次） | Amis `formitem.md:1801-` `autoFill` 族复合配置；不伪造字符串编辑器 |
| `validateApi` | `Form.vue:495-505` `runValidateApi`：`isEffectiveApi(item.validateApi)` + `requestApi`，`validateApiMessage` | 未写不跑远程校验 | `object`/`custom`；ref `customField: api-config-control`（string URL 或 API 对象原位合并 url 编辑） | Amis `formitem.md:1796` API/表达式；旧面板纯文本框升级为已有 API 控件且不丢对象字段 |
| `validateOnChange` | `form-item.ts:227-231` `formItemValidateOnChange`：项布尔优先，回退 `form.validateOnChange === true` | 动态跟随表单 `validateOnChange`（表单缺省非 true 则不自动） | `boolean`/`auto`（无静态 defaultValue）；`校验` ref | Amis `ItemPlugin` L239 `validateOnChange` |
| `submitOnChange` | `form-item.ts:73-77` 项布尔优先，回退 `form.submitOnChange === true` | 动态跟随表单 `submitOnChange` | `boolean`/`auto`；`校验` ref | Amis `formitem.md:1788` / `ItemPlugin` L240 |
| `clearValueOnHidden` | `form-item.ts:332-347` `item.clearValueOnHidden` 为真且 `!isVisible` 时删路径值 | 未写不清值（falsy） | `boolean`/`auto`；`校验` ref | Amis `ItemPlugin` L227 隐藏时删除表单项值（`clearValueOnHidden` 在 `Item.tsx`/Form 内消费） |
| `disabled` | `SchemaRenderer.vue:243-246` props.disabled/状态库/`isDisabled`；`FormItem.vue` 根 `is-disabled` 类只认 `props.schema.disabled === true`；Options 控件 `props.disabled` | 缺省非禁用 | `boolean`/`auto`；`状态` 托管组 ref | Amis `formitem.md:1789`；与旧 `stateGroup` 一致（FormItem 根 `is-disabled` 只认字面 true 的边界如实记录） |
| `disabledOn` | `SchemaRenderer` `isDisabled(normalized, data)` 表达式状态解析 | 未写按 `disabled`/父级透传 | `string`/`auto`；`状态` ref | Amis `formitem.md:1790` 条件禁用（补齐旧 `stateGroup` 未暴露的 `disabledOn`） |
| `visible` | `SchemaRenderer.vue:238-241` `isVisible`/状态库；布尔 `visible !== false` 为可见 | 未写可见（true） | `boolean`/`auto`；`propertyControlForContract` 统一挂 `pipeIn: v => v !== false` 与 `pipeOut: v => v ? undefined : false`（与旧 `stateGroup` 逐字同一函数语义） | Amis `formitem.md:1791`；显式 `false` 保留，`true`/缺省清回 `undefined` 不污染 Schema |
| `visibleOn` | `SchemaRenderer` `isVisible`/`visibleOn` 公式 | 未写恒可见（除 `visible:false`） | `string`/`auto`；`状态` ref，`placeholderKey`（zh `条件` label 与 `表达式为真时显示` 提示保持旧面板文案） | Amis `formitem.md:1792`；label zh 保持旧 `'条件'` 兼容既有面板契约测试 |
| `static` | `form-item.ts:58-71` `formItemStatic`：动作覆盖 > `static:false` > `static:true` > `staticOn` > 表单 `isStatic` | 动态跟随表单 static；`false` 强制输入态 | `boolean`/`auto`（无静态 defaultValue）；`状态` ref | Amis `formitem.md:1809` 静态展示（纳入真实消费字段；`Control` 透传 `formItemSchema` 无 name 时静态值读空，属运行时既有行为） |
| `staticOn` | `form-item.ts:67-69` `staticOn` 表达式 | 未写按静态优先级链回退 | `string`/`auto`；`状态` ref | Amis StaticHoc 静态表达式（core 已接） |
| `staticSchema` | `form-item.ts:136-153` `formItemStaticSchema`：string/number/数组/type 对象转节点，`{limit}` 非自定义节点 | 未写走选择器 words/tags 或纯文本静态分支 | `schema`/`custom` 只读卡 + 源码入口 | Amis `formitem.md:1813` `SchemaNode`；数组/对象均不字符串化 |
| `staticPlaceholder` | `FormItem.vue` L333-337：非空 schema 值优先，否则 `staticPlaceholder`（非 `''`）否则 `'-'` | 动态缺省 `'-'`（无静态 defaultValue） | `string`/`auto`；并入 `状态` ref（InputText）或自动收集 | Amis StaticHoc 空态占位；作者文案不翻译，`-` 为非语言符号 |
| `staticClassName` | `FormItem.vue` L269/L303 静态态替换根/标签相关类名 | 未写保留原 `className` | `string`/`auto`；静态/状态 ref 槽位 | Amis `formitem.md:1810` |
| `staticLabelClassName` | `FormItem.vue` L269-273 静态态标签类名优先 | 未写回退 `labelClassName` | `string`/`auto` | Amis `formitem.md:1811` |
| `staticInputClassName` | `FormItem.vue` L289-294 静态值槽类名优先 | 未写回退 `inputClassName` | `string`/`auto` | Amis `formitem.md:1812` |
| `mode` | `FormItem.vue` L188 `schema.mode || formLayout?.mode || form?.mode || 'normal'`，L189-191 `inline`/`horizontal`/`row` 分支 | 表单布局或 `'normal'` | `string`/`auto`，options `normal`/`horizontal`/`inline`/`row`（4 个运行时真实分支）；外观 `表单项` ref | Amis `ItemPlugin` `formItemMode`；Vamis 额外支持 `row`（运行时 L204 类真实挂载，契约值域以 Vamis 真实消费为准） |
| `size` | `FormItem.vue` L218-224 `isControlSize`（`core/style.ts` `CONTROL_WIDTH` 5 键）→ `vamis-control--{size}`，picker 除外 | 未写/非法值回退 `vamis-control--fluid` | `string`/`auto`，options `xs`/`sm`/`md`/`lg`/`full`；外观 `表单项` `contract-property` ref（`clearable: true` + `placeholderKey` 自适应），**不再**放 `fieldConfigs.customSchema` | Amis `formitem.md:92` `size` 五档 `xs/sm/md/lg/full`；值域与运行时 `CONTROL_WIDTH` 完全一致 |
| `labelAlign` | `form-horizontal.ts:46-50` `formLabelAlignOf`：非 `inherit` 且非空优先，回退 `form.labelAlign`，再按 `raw==='left'?'left':'right'`；horizontal 时拼标签对齐类 | 动态回退表单 `labelAlign` 或 `'right'` | `string`/`auto`，options `inherit`/`left`/`right`；外观 `标题样式` ref（组 `visibleOn: this.label !== false` + `placeholderKey` 继承） | Amis `formitem.md:1782` 默认 `right` 且 horizontal 生效；旧 InputText 手写 `'top'` 选项在运行时 `formLabelAlignOf` 不消费（被映射成 `right`），已按审计移除伪值 `top` |
| `labelWidth` | `form-horizontal.ts:56-67` `formLabelWidthCss`：number 转 `${n}px`、数字字符串补 `px`、其它 CSS 长度原样；`FormItem.vue` 写 label inline width 与 `--form-item-label-width` | `item.labelWidth || formLabelWidth`，空/false 不设宽 | `string`/`custom` + `customField: { type: 'input-text' }`（已有 customField 逻辑支持当前值为 number 时数字回写保型）；外观 `标题样式` ref | Amis `Item.tsx` `labelWidth`/`formLabelWidth`；支持 `120px` 等字符串与数字，不字符串化未知复杂值 |
| `inline` | `FormItem.vue` L191 `schema.inline === true && !overlayIsMobile` → 值容器 `.is-inline` | 未写非 inline 控件 | `boolean`/`auto`；外观 `表单项` ref | Amis `formitem.md:1786` / `ItemPlugin` `formItemInline`（注意运行时 `mode:'inline'` 是排版模式，`inline` 是控件行内标记，两者分开建模） |
| `horizontal` | `form-horizontal.ts:38-41` `formHorizontalOf` 要求对象 `{left,right,offset,leftFixed,justify}`，非对象回退表单/默认 | 未写回退表单 horizontal 或 `{ leftFixed: true }` | `object`/`custom` 只读卡 + 源码入口（**不是 boolean switch**）；外观 `表单项` ref | Amis `ItemPlugin` `horizontal` 对象配置（纠正计划枚举里易被误当布尔的形状） |
| `labelOverflow` | `FormItem.vue` L196-198 `(schema.labelOverflow || form?.labelOverflow) === 'ellipsis'` → 标签 ellipsis 类与 title | 回退表单 `labelOverflow` 或未开启 | `string`/`auto`；外观 `标题样式` ref；也是 A/B 自动收集升级探针字段 | core `formContext.ts` `FormContext.labelOverflow` 注释与 `FormItem.vue` 真实消费 |
| `labelClassName` | `FormItem.vue` L273 `resolveClassName(schema.labelClassName)` 顶层作者 class 字符串落在 `<Label>` | 空串不追加 | `string`/`auto`；外观 `标题样式` ref | Amis `formitem.md:1778`；与 `themeCss.labelClassName` 样式区域路径（`schema.themeCss.*`）分开，不冲突 |
| `inputClassName` | `FormItem.vue` L289-295 `resolveClassName(schema.inputClassName)` 落在值/静态槽容器 | 未写只挂通用宽度类 | `string`/`auto`；外观 `表单项` ref | Amis `formitem.md:1777`；不是 InputText 的 `inputClassName` 原生 input（那是 `nativeInputClassName`） |
| `descriptionClassName` | `FormItem.vue` L299-301 顶层作者 class 落在 `.vamis-form-description` | 空串只挂 `themeCss` 生成类 | `string`/`auto`；外观 `描述样式` ref（与 `themeCss.descriptionClassName.*` 明确共享布局槽位并存，name 不冲突） | Amis ClassName 体系 `descriptionClassName`；顶层字符串 class 与 `themeCss` 区域键分属 `schema.descriptionClassName` 和 `schema.themeCss.descriptionClassName` |

`FORM_ITEM_NON_PROPERTY_FIELDS`（9 键，与 36 属性零交集）：`type`（SchemaRenderer/RENDERER_DEFS 类型身份）、`id`（nodeId 与 `${id}-item` 样式后缀）、`readOnly`（控件自有只读属性；FormItem 外壳不读 `readOnly`，小写 `readonly` 运行时也不消费，Amis/Vamis 均为 camelCase `readOnly`）、`desc`（`description ?? desc` 兼容别名，编辑收敛到 `description`）、`className`（SchemaRenderer `.vamis-node` 与 FormItem label 回退）、`style`（SchemaRenderer 外层内联样式）、`themeCss`（嵌套区域对象由样式契约/共享槽位编辑）、`wrapperCustomStyle`（注入管道见样式审计）、`onEvent`（事件页与具体组件事件契约，FormItem 外壳自身不调用 `runOnEvent`/`dispatch`）。Amis `autoFill` 已入 `custom` 只读源码契约；其余如 `labelOverflow` 表单级配置归 Form CCP，不越界。

#### C. Options 18 个共享属性逐字段三方审计与两套运行时差异边界

运行时出处：`packages/vamis/src/optionsControl.ts`（`useOptionsControl` 状态机，765 行）与 `packages/vamis-core/src/utils/options.ts`（952 行纯函数）及 `InputText.vue` + `packages/vamis-core/src/utils/input-text.ts`（InputText 自有 suggest 实现）。Amis 对照：`../amis/packages/amis-core/src/renderers/Options.tsx`（字段声明 L84-277，`delimiter` 默认 `,` 见 L1386/1449，`creatable` 回退 `addApi` 见 L1429，`checkAll`/`clearable` 声明与 toggle 逻辑 L296/L713-750）与 `../amis/packages/amis/src/renderers/Form/Select.tsx`（`searchable`/`searchApi`/`checkAll`/`filterOption` 声明与默认 L102-189、菜单过滤 L531-619），以及 `../amis/docs/zh-CN/components/form/options.md:1631-1644`。

基础片段 11 项（owner = **`options` 基础片段**；InputText 的同名 11 项全部由 `createOptionsBaseProperties()` 组合产生，不再另写一份字面定义）：

| 字段 | Vamis 运行时值域与读取点 | 动态默认 | edit 与槽位 | Amis 对照/消费差异 |
|---|---|---|---|---|
| `options` | `optionsControl.ts` L101-104 `normalizeOptions`（支持数组/字符串/字典，children 递归）；InputText L154 `readTextOptions` | 未写 `[]`（InputText 空 options 不进 suggest） | `array`/`custom` 只读卡 + 源码入口（保留复杂项/children/额外字段，不字符串化） | Amis `options.md:1633` `Array<object>`/`Array<string>`；基础共有字段 |
| `source` | `optionsControl.ts:524-545` `isOptionsVariableSource`（`$` 变量）/`isEffectiveApi` + `requestApi`；InputText `loadSource`（`$` 变量或 API） | 未写不拉远程源 | `string`/`auto`（字符串 URL/`$` 表达式可文本编辑；API 对象当前值因 `isContractValueRepresentable` false 自动落只读卡不字符串化） | Amis `options.md:1634` API 或数据映射；字符串/API 对象双形态保护 |
| `autoComplete` | `optionsControl.ts` `isOptionsAutoComplete`（`raw && raw !== false`）/`loadAutoComplete`（带 `term` 250ms 去抖）；InputText `scheduleAutoComplete` | 未写关闭 | `string`/`auto`（无 `accepts:[false]`：布尔 `false` 当前值自动只读卡，不被 pipeIn 成 `''`，API 对象同样只读保护） | Amis `Options.tsx`/`Select.tsx` `autoComplete`（API 类型）；InputText 与 Options 状态机都消费 |
| `labelField` | `options.ts:96-98` `optionsLabelField`；InputText `labelField` 计算与 `readTextOptions` | `schema.labelField` 非空否则 `'label'` | `string`/`auto`（无静态 defaultValue，ref `placeholder: 'label'`）；字段投影子片段 | Amis `options.md:1636`（文档表误写类型 boolean，实际为字段名 string，契约按真实 string） |
| `valueField` | `options.ts:100-102` `optionsValueField`；InputText `valueField` | `schema.valueField` 非空否则 `'value'` | `string`/`auto`（ref `placeholder: 'value'`）；字段投影子片段 | Amis `options.md:1637`（同上，实际 string） |
| `multiple` | `options.ts:116-118` `optionsMultiple`（`multiple===true` 或 type 为 `multi-select`/`checkboxes`）；InputText 为 `multiple === true` | Select 等默认 false，`checkboxes`/`multi-select` 类型强制 true；InputText 默认 false | `boolean`/`auto`（不设静态 defaultValue）；值序列化子片段 | Amis `options.md:1635` 默认 false；类型隐含多选差异记入文档不强写 `defaultValue` |
| `joinValues` | `options.ts:108-110` `joinValues !== false`；InputText `props.schema.joinValues !== false` | 动态默认 `true` | `boolean`/`auto`，`defaultValue: true` 仅面板提示（不落 Schema）；值序列化子片段 | Amis `options.md:1639` 默认 `true`；两侧运行时一致 |
| `extractValue` | `options.ts:112-114` `extractValue === true`；InputText `extractValue === true`（均在 `joinValues` false 分支提取值数组/首值） | 默认 `false` | `boolean`/`auto`（无静态 defaultValue）；值序列化子片段 | Amis `options.md:1640` 默认 `false`，仅 `joinValues:false` 生效（契约描述/面板不伪造额外 pipe） |
| `delimiter` | `options.ts:104-106` 非空 `delimiter` 否则 `','`；InputText `String(schema.delimiter || ',')` | 默认 `','` | `string`/`auto`（ref `placeholder: ','`）；值序列化子片段 | Amis `Options.tsx` L1386/L1449 默认 `','` |
| `creatable` | `options.ts:170` `optionsControlConfig.creatable`：`false` 关闭，否则 `creatable===true || addApi != null`；InputText 为 `creatable !== false` | **两侧动态默认不同**：Options 状态机无 `creatable`/`addApi` 时默认 false；InputText 默认 true | `boolean`/`auto` **共享片段不设静态 `defaultValue`**；InputText 用 `composeContractProperties` override 仅加 `{ defaultValue: true }` 面板提示（保留 P-IT 提示且不写 Schema） | Amis `Options.tsx:1429` `creatable !== false && isEffectiveApi(addApi)` 等条件；如实表达控件差异而不硬统一 |
| `clearable` | `options.ts:157` `clearable === true`（`optionsValueConfig`）；InputText `clearable === true` | 默认 false | `boolean`/`auto`；交互子片段（InputText `输入设置` ref） | Amis `Options.tsx:134` 默认 false；两侧一致 |

选择器搜索/选择扩展 7 项（owner = **`options` 搜索扩展片段**，由 `createOptionsSearchProperties()` / `createOptionsProperties()` 导出，**全部不进入 InputText**）：

| 字段 | Vamis 运行时值域与读取点 | 动态默认 | edit 策略 | 差异排除依据 |
|---|---|---|---|---|
| `searchable` | `options.ts:165` `schema.searchable === true`；`optionsControl.ts:126` 本地过滤分支与消费控件菜单搜索框 | 默认 false（Select 远程 autoComplete 另走 autoComplete） | `boolean`/`auto` | InputText 本地 suggest 由 `isTextSuggestMode` 决定、不读 `schema.searchable`（实测源码无引用） |
| `searchApi` | `optionsControl.ts:580` `schema.searchApi`、`isEffectiveApi`/`loadSearch`（250ms 去抖带 `term`） | 未写用本地过滤/`autoComplete` | `string`/`auto`（API 对象当前值自动只读卡） | InputText 不消费 `searchApi`（InputText 用 `autoComplete` 远程接口），不强加给 InputText |
| `filterOption` | `optionsControl.ts:127-133` `runSelectFilterOption`（仅 string 函数体且 `env.trusted` 编译，参数 `options/inputValue/option`） | 未写用 `filterOptionTree` 默认过滤 | `string`/`auto`（非 string 当前值落只读保护） | InputText 用 `filterTextOptions`/`rankTextOption` 排序匹配，不消费 `schema.filterOption`；字符串脚本仅 trusted（与运行时一致） |
| `selectFirst` | `optionsControl.ts:509` `config.selectFirst` → source 加载后默认选首个可选项并 `dumpOptionsValue` | 默认 false | `boolean`/`auto` | `optionsControlConfig` 字段，InputText 不消费 |
| `checkAll` | `options.ts:166` `checkAll === true` → `optionsControlConfig.checkAll` | 默认 false | `boolean`/`auto` | Select/复选类多选行为字段，InputText 不消费 |
| `checkAllBySearch` | `options.ts:167` `checkAllBySearch !== false`；`optionsControl.ts:235` 搜索关键字时全选范围 | 动态默认 `true` | `boolean`/`auto`，`defaultValue: true` 面板提示 | 全选附属配置，InputText 无全选状态机 |
| `hideSelected` | `optionsControl.ts:140` `schema.hideSelected === true` → `omitSelectedOptions` | 默认 false | `boolean`/`auto` | Options 菜单候选过滤字段，InputText 走自己的 `filterTextOptions` 未选排除逻辑（L201） |

`OPTIONS_NON_PROPERTY_FIELDS`（10 键，与 18 属性零交集）：`placeholder`（归 FormItem 基本片段；`optionsControl.ts:92` 缺省回退 `env.translate('Select.placeholder')`）、`value`（字段当前值走 `useFieldValue`/`name` 数据链或控件 `value` 契约）、`resetValue`（`optionsResetValue` 支持任意类型回退值，InputText 自有 string `resetValue` 契约已覆盖其自身，Options 基座不重复）、`searchPlaceholder`（消费控件搜索框外观文案，`optionsControl` 不消费）、`addApi`/`editApi`/`deleteApi`/`addControls`/`editControls`（Options 状态机 CUD API 与子表单 Schema 配置，留具体选择器 CCP 批次审计，保留复杂原值不字符串化）、`onEvent`（状态机内部对真实消费控件 schema 调用 `runOnEvent` 派 `change`/`focus`/`blur`，事件契约归 B-Opt*/控件自身批次，canonical `options` 伪类型声明 `events: []` 不预迁也不伪造鼠标事件）。

**不假装合并两套运行时状态机**：G4 只把**共有的 Schema 字段定义**收敛为纯片段工厂（名称/值类型/编辑模式/动态默认提示/options labelKey），运行时两条值/选项路径保持原样并回归：Options 选择器族走 `useOptionsControl` + `optionsValueConfig`/`getSelectedOptions`/`dumpOptionsValue`；InputText 走 `readTextOptions`/`parseTextValue`/`dumpTextValue`（如 `readTextOptions` 对自定义 `labelField` 有 `node.name` 等额外回退链，`parseTextValue` 输出 label/value 精简描述符，与 `normalizeOptions`/`getSelectedOptions` 的完整 item 展开不同）。

#### D. Control 37 个属性、事件与样式所有权

- **组合来源**：`createControlProperties()` 用纯函数从 `createFormItemProperties({ exclude: ['placeholder'] })` 取 35 个 FormItem 字段（每项深等 factory 单项，无复制字面量），拆出 `name` 置于首位、后接自有 `body`/`control` 两个属性、再接其余 34 个 FormItem 字段；去重后 **37** 个（26 auto + 11 custom）。FormItem 各字段语义与 B 表一致，但经 `Control.vue:12-15` `formItemSchema` 会**剥掉 `name`** 后传给内部 `<FormItem>`。
- **自有字段**：
  - `body`（`Control.property.body`，`schema`/`custom` 只读卡 + 真实源码入口）：`Control.vue:8` `asArray(props.schema.body ?? props.schema.control)`，`body` 优先，支持对象或数组且保真展开渲染子节点；复杂对象/数组面板不做字符串输入。
  - `control`（`Control.property.control`，`schema`/`custom` 只读卡 + 源码入口）：`body` 未写时的别名（Amis 仅 `body`，Vamis 保留兼容别名 `control`，`TYPE_CATALOGS.control` 3 种子 `body`/`control`/`label` 中 `label` 来自 FormItem 片段，3/3 种子全覆盖）。
  - `name`（来自 FormItem 基本片段 1 个字段，不重复定义）：`Control.vue:9-10` 仅用字符串 `name` 经 `getByPath(data, name)` 从数据链取值并作为 `:value="value"` prop 传给子 `SchemaRenderer`；由于 `formItemSchema` 去掉 `name`，外层 FormItem 根 `data-name` 属性为 null、不会把 `name` 注册成 Form 字段。真实 `VamisEditor` 测试把 Control `name` 从 `foo` 改为 `foo2`，画布内层 input 值由 `'bar'` 变为数据链新路径值 `'baz'`，外层 FormItem `data-name` 仍为 null（`g4-control-editor-writeback.test.ts`）。
  - `disabled`（来自 FormItem 状态片段 1 个字段）：`Control.vue` 把 `props.disabled`（由 SchemaRenderer 根据 `disabled`/`disabledOn`/状态库解析后传入）透传给每个子 `SchemaRenderer`（真实面板 switch 写 `disabled:true` 后内层 input `.disabled` 变 true 并 undo/redo 恢复）；同时 `formItemSchema` 也带 `disabled` 供 FormItem 外壳 `is-disabled` 类使用。
  - `placeholder` 明确**排除**在 Control 属性外并写入 `CONTROL_NON_PROPERTY_FIELDS`：Control 自身不渲染 placeholder 输入提示，子 Schema 的 placeholder 归子 Schema 自己的属性槽位，避免给 Control 摆一个画布无效果的死字段。

#### E. 事件审计与真实派发结果

| canonical / 类型 | 事件契约数与事件名 | 真实派发位置与 payload / `dataSchema` | 编辑器来源与回退核对 |
|---|---|---|---|
| `formitem` | **0**（`[]`） | `FormItem.vue` 全文无 `runOnEvent`/`dispatch` 调用；只是外壳组件 | `resolveEditorEvents({type:'formitem', includeGeneric:true})` 来源 `contract`、`events: []`，`eventsForType` 与 `Manager.getPluginEvents` 均 `[]`（无 generic 鼠标三事件伪造） |
| `options` | **0**（`[]`） | `useOptionsControl` 内部确实对消费控件 schema 调 `runOnEvent`（`change` L185、`focus`/`blur` L613-631），但那属于 Select/Picker 等具体控件事务；canonical `options` 伪类型不能伪造运行时挂载 | 同上，来源 `contract`、菜单/Manager 均 0 项；Select/Picker 等选择器事件契约留 B-Opt* 迁移 |
| `control` | **3**：`click`/`mouseenter`/`mouseleave`（`click.defaultShow: true`，三项 `dataSchema` 均含 `context`→`nativeEvent` 及双语 title） | `Control.vue` 自身无专有事件监听；`SchemaRenderer.vue:447-449` 外层 `.vamis-node` 绑宿主 `@click`/`@mouseenter`/`@mouseleave` → `onHostEvent` → `shouldHandleHostEvent`（`control` 不在 `SELF_CLICK_TYPES` 与 `SELF_POINTER_TYPES` 中）→ `rendererApi.dispatch(eventName, undefined, native)` → `createVamisEvent(eventName, data, native)`，`event.context.nativeEvent.type`/`event.type` 与 `dataSchema` 一致 | `resolveEditorEvents` canonicalSelf 返回 `source: 'contract'`，菜单（`eventsForType` zh 点击/鼠标移入/鼠标移出，en Click/Mouse enter/Mouse leave）与 Manager 均恰 3 项无 generic 叠加；宿主显式 `events`/`[]` 优先（单测覆盖 `[]`）；真实画布合成事件与 Chromium 真实 `page.mouse.move`/`click` 各触发 **恰好 1 次** toast，payload 为 `click|click|click` 等精确串，切语言后 `eventName`/`onEvent` 键与业务 Schema 不变（`control-events-runtime.test.ts`、`report.json`） |
| `input-text`（回归） | 契约 **8**（按 `selectContractEvents` 场景过滤不变） | `InputText.vue` 自有 `change`/`focus`/`blur`/`clear`/`review`/`encrypt`/suggest `click`/`enter` 真实派发未改 | 普通 `input-text` 基础 4 项、密码 6 项、suggest 条件项、普通节点无 `review`/`encrypt`；`submit`/`reset` 与未迁 `input-email`/`input-url` generic 回退全保留，P-IT 事件测试全绿 |

#### F. 样式逐区域核对与真实 Chromium 计算值证据

- **`formitem` 与 `control` 样式契约（各 1 区域，复用同一 `createFormItemStyles()` 工厂）**：只声明 `descriptionClassName`（labelKey `FormItem.style.descriptionClassName`），`states: ['default','hover','active','focused','disabled']`，`capabilities: ['font','background','padding','margin']`，**不声明 `selectors`**。
  - **为什么 `${id}-item` 是独立注入且能工作**：`FormItem.vue:245-248` 第一处 `useCustomStyle(() => props.schema, { inject: false })` 只计算类名（`formItemThemeClass('labelClassName')` 与 `formItemWrapperClass`）而**不注入 CSS**——这是运行时既有设计，避免和子控件同 `id` 的 `<style id="amis-{id}">` 互相覆盖。因此 `themeCss.labelClassName` 的 CSS 由 InputText 等消费控件的 `useCustomStyle`（其 `INPUT_TEXT_CUSTOM_STYLE_CLASSES` 含 `labelClassName`）注入，顶层 `labelClassName` 字符串则挂 DOM；`wrapperCustomStyle` 的类名 `formItemWrapperClass` 由 FormItem 挂在 `.vamis-form-item` 上，但其 CSS 注入依赖消费端（InputText 会注入；裸 `Control` 包裹纯 `tpl` 时没有注入端），故 G4 不声明依赖 `wrapperCustomStyle` CSS 的 `selectors` 区域，只在非属性表里如实记录。
  - 第二处 `useCustomStyle`（`FormItem.vue:261-268`）传 `id: descriptionStyleId`（`props.schema.id` 非空时为 `` `${id}-item` ``，L258-260）、`classNames: FORM_ITEM_DESCRIPTION_STYLE_CLASSES`（key `descriptionClassName`，`weights: themeStateWeights({ defaultImportant: true, disabledParent: '.vamis-form-item.is-disabled' })`）、`wrapperCustomStyle: () => undefined`。因此真实生成的样式元素是 `<style id="amis-{id}-item">`，CSS 选择器类名为 `.descriptionClassName-{id}-item`，与 `formItemDescThemeClass('descriptionClassName')` 挂到 `.vamis-form-description` 上的类名逐字一致（`setThemeClassName` 同样去掉 `u:` 前缀）。Control 通过内部 FormItem 同样挂载这一 DOM 与样式；InputText 根上同时有 FormItem 的 `formItemWrapperClass` 与自身 `inputWrapperClass`，InputText 专有 3 区域（`inputControlClassName`/`labelClassName`/`addOnClassName`）与 Chromium 状态数基线未改。
  - **生成选择器与权重核对**（`custom-style.ts` `formatStyle`/`STATUS_PSEUDO`/`themeStateWeights`）：default `.descriptionClassName-{id}-item`（`important` 开）；hover 加 `:hover`（`!important`）；active 为 `:hover:active`（`!important`）；focused 后缀 `suf: ':focus-within'`（`!important`）；disabled 父级 `parent: '.vamis-form-item.is-disabled'`（`!important`）。`FormItem.vue` 根 `.is-disabled` 类来自字面 `schema.disabled === true`，故 disabled 状态测试使用显式 `disabled: true`。
  - **真实 Chromium `getComputedStyle` 矩阵（`/tmp/vamis-g4-verify/run.mjs` → `report.json` 17/17 通过、`pageErrors: []`）**：对 InputText（`id: 'it-desc-style'`）与 Control（`id: 'ctrl-desc-style'`）各做独立真实挂载，结果全部通过：
    - `${id}-item`：断言 `<style id="amis-it-desc-style-item">`（及 `ctrl`）存在、选择器含 `.descriptionClassName-{id}-item`、`.vamis-form-description` 类列表同时含 `descriptionClassName-{id}-item`（`themeCss`）和 `author-desc-cls`（顶层 `descriptionClassName` 字符串），初始 `font-size:default: 21px` 计算值为 `21px`。
    - 四能力 `default` 预设一次写入并全部命中：`font-size` `22px`、`background-color` `rgb(12, 24, 36)`、`padding-top` `7px`、`margin-top` `9px`；随后 `updateSchema` 清掉 `themeCss`（或置 undefined），计算字号与背景回到非预设基线，`<style id="amis-...-item">` 被移除/清空不再含 `22px`。
    - `hover`（`font-size:hover: 29px`）：鼠标在元素外先测得基线字号（非 29px），`page.mouse.move` 移到描述区中心实测 `29px`，移回 `(2,2)` 恢复基线字号。
    - `active`（`font-size:active: 30px`）：鼠标移到描述区按住左键 `mouse.down()` 实测 `30px`，`mouse.up()` 移开后恢复基线字号（验证 `:hover:active`）。
    - `focused`（`font-size:focused: 32px`）：鼠标停在 `(2,2)` 不悬停，对描述内真实 `<a>` 锚点 `.focus()` 实测 `32px`（证明 `:focus-within` 生效），`blur()` 后恢复基线字号。
    - `disabled`（`font-size:disabled: 33px` + `disabled: true`）：外层 `.vamis-form-item.is-disabled` 存在，描述计算字号 `33px`；`updateSchema` 改 `disabled: false` 并去 `themeCss` 后恢复基线字号（验证父级选择器与 `is-disabled` 类联动）。
    - 卸载：`rtUnmount` 后对应 `<style id="amis-{id}-item">` 从 document 移除（`before=true, after=false`）。
    - 同一浏览器会话另实测真实鼠标 `page.mouse` 移入/点击/移出 Control 触发 `mouseenter`/`click`/`mouseleave` toast 各 **1 次**且 `nativeEvent.type` 匹配，以及真实挂载 `VamisEditor` 用面板 `fill` 改 Control `label` → 画布文字变化 → undo/redo → 切 `en-US` 且契约 `descriptionClassName` 计算字号 `19px` 与 `descriptionClassName-ed-ctrl-1-item` 类在画布生效，双路径契约诊断 0。
- **`options` 样式契约**：`OPTIONS_STYLES = []`（明确空数组）。`optionsControl.ts` 与 `options.ts` 无 DOM 无独立皮肤，样式归各消费选择器自身 SFC（本批不迁），面板 appearance 页为空、无伪造 `theme-base-fields` 区域。
- **`input-text` 样式边界**：`INPUT_TEXT_STYLES` 保持原 **3** 区域与状态/能力/selector 原配置不变（P-IT Chromium 基线不重算也不倒退）；`descriptionClassName` 的 `themeCss` 编辑仍用 InputText `描述样式` 外观组（`themeFontField` + margin-top select + `visibleOn: 'this.description'`）作为明确共享布局槽位，顶层 `descriptionClassName` 作者 class 由同组一个 `contract-property` ref 编辑，二者 `name` 不重复。

#### G. 运行时固定文案统一 i18n 审计

| 位置 | 审计到的固定文案 | 处理与 key | 默认/回退与边界 |
|---|---|---|---|
| `FormItem.vue` `validateFormItem`（当前 L167、L171） | 两处 `'表单验证失败'`（`validateControl()` 返回 `false` 与 catch 非 `Error` 兜底） | 改 `translateComponentRuntime(env, 'FormItem.runtime.validateFailed')`；`FormItem.vue` setup 调 `registerComponentRuntimeLocales(FORM_ITEM_LOCALES)`；zh `表单验证失败` / en `Form validation failed` | `error instanceof Error ? error.message : ...` 分支一字未动；宿主 `VamisRoot` `translate` prop（即 `env.translate` 来源）覆盖优先实测通过 |
| `FormItem.vue` `staticPlaceholder`（L333） | 默认 `'-'` | 保持 `'-'`（非语言符号，不伪造 locale 键） | 作者 `staticPlaceholder` 原值渲染，en-US 下业务中文占位原文逐字保留（SDK 实测） |
| `Control.vue` | 源码 **0** 个固定界面文案 | 无新增 runtime key、未改 `Control.vue` | 外壳文案复用 FormItem 同一机制 |
| `core/utils/options.ts` 纯助手（`optionsKindLabel`/`optionsCreateBtnLabel`/`optionsEditDialogTitle`/`optionsNameControl`/`optionsFormControls`/`optionsAddDialogSchema`/`optionsEditDialogSchema`） | `'选项'`、`'新增…'`、`'编辑…'`、`'请输入名称'` | 尾部加可选 `translate?: TranslateFn`（`import type { TranslateFn } from '../locale'`，纯类型导入零 core→vamis 反向依赖）：有 translate 时走 `Options.runtime.option`/`createLabel`（`新增{{label}}`）/`editLabel`（`编辑{{label}}`）/`namePlaceholder`，无 translate 时逐字返回原中文；`optionLabel`/`createBtnLabel` 作者自定义值永远优先且不翻译 | 旧调用方不传 `translate` 的结果逐字不变（core 全量 1414 全绿，含 `options.test.ts` 37 项）；业务 `optionLabel`（如 `'城市'`）作 `{{label}}` 参数传入保留原文 |
| `optionsControl.ts` | 内联 `defaultEditControls` `'请输入名称'`、4 处 CUD `failureMessage`（删除/编辑/编辑/新增失败）、3 处 catch 非 `Error` 兜底（`'选项加载失败'`、`'自动补全失败'`、`'搜索失败'`） | `useOptionsControl` 内建 `t = (key, data) => translateComponentRuntime(env, key, { data })` 并模块级 `registerComponentRuntimeLocales(OPTIONS_LOCALES)`，统一替换为 10 个 `Options.runtime.*` 键（zh/en 双语各 31 键含元数据键）；`createLabel` 计算属性改传 `t` | 3 处网络 catch 与 `persistOptionMutation` 的 `Error.message` 优先逻辑未动，SDK 实测 `Error('EXACT-OPTIONS-UPSTREAM')` 原样通知、非 Error 拒绝随实例语言显示 `选项加载失败`/`Failed to load options`，双实例互不串语言 |
| 其它保留项（不顺手改） | core `deleteConfirm` 默认文案（`optionsDeleteConfirmText` 走 `env.translate('deleteConfirm')`）、`Form.vue:502` `runValidateApi` 兜底 ``表单项「${name}」校验失败``、Select 的 `Select.placeholder` | 未改：`deleteConfirm` 与 `Select.placeholder` 已是 core 词包键（`locale.ts` zh/en 已存在，en 既有拼写原样保留）；`Form.vue:502` 归 `form`（CCP-028）运行时批，遵守「不顺手改 Form 运行时功能」边界留 `B-FormCore` 审计（**B-FormCore 已收口**：该项已迁入 `FORM_RUNTIME_LOCALES` 的 `Form.runtime.validateApiFailed` 并实测双语与宿主覆盖，见 §13 B-FormCore） | 业务 `label`/`placeholder`/`option.label`/`option.value`/`name`/`onEvent` 事件名与 option `value` 一律不翻译（测试断言保护） |

#### H. 面板清理、fallback 基线与 `Manager`/`buildPanelBody` 双路径诊断

- **Control 迁移前真实 fallback 基线（实测记录，非猜测）**：开工前用 Vite SSR 加载真实 `builtins`/`EditorManager`/`panel-metadata` 注册 `control` 渲染器探测：`hasDedicatedPanel('control')` 为 `false`、`buildPanelBody('control')` 为 `undefined`；`new EditorManager({ autoFocus: true }, { type:'control', name:'foo', label:'L', description:'D', body:{...} }).buildPanels()` 产生唯一 `config` 面板（FallbackMetadataPlugin）：`properties` 只有 `基本` 组 `[input-text name, input-text label, input-text description]`（从现有 schema 标量键过滤而来，`body`/`control` 因是对象被跳过）和 `状态` 组 `[switch visible, input-text visibleOn]`（`'control'` 不在 `DISABLED_PANEL_TYPES`，连 `disabled` 开关都没有）；`appearance` 仅通用 `基本样式`（`className`/`style.*` 5 项）；`events` 仅 `event-editor`。迁移后 `control` 进入 `PANEL_BUILDERS`（专用契约 ref 面板），原 fallback 不再承担 Control。
- **共享托管组与未迁面板兼容**：`withCommonPropertyGroups` 增加 `propBody.some(node => node.__editorContractGroup === true)` 分支，仅做按稳定 `__editorId` 去重保留原组顺序；未打标记的既有面板走**逐字未变的原 legacy 分支**。`options` canonical 面板用普通组 + `__editorTitleKey`，由公共分支追加标准 `状态` 组（`visible`/`visibleOn`），所以 `panel-coverage.test.ts` 对全部专用面板的 `状态` 组、唯一字段名、`visible` pipe 检查全部原样通过（未改该测试）。`panel-stable-id.test.ts` 也原样通过（InputText 属性组恢复 `['基本', '输入设置', '长度与样式', '其他属性', '状态', '校验']` 6 组）。`theme-base-builder.test.ts` 仅更新两处 G4 已变更的结构断言（`size` 从手写 `fieldConfigs.customSchema` 改为契约 select ref、`标题样式` 字段控件类型序列）。
- **legacy `PropField` 兼容快照**：`controlFor` 对 `api-config-control`/`remark-switch-control` 映射 `'text'`（仅用于 `legacyFieldsForPanel`/`typeProps`/`fieldsForType` 兼容列表的投影，真实面板仍渲染专用编辑器），因此 `validateApi` 等仍出现在 `typeProps['input-text']` 且 `seen` 保证键唯一不重复（`panel-stable-id.test.ts` 全过）。
- **InputText 组合与去重数字**：`INPUT_TEXT_PROPERTIES` 从 30 项变为 **65** 项元数据（`createFormItemProperties()` 36 + `createOptionsBaseProperties()` 11 + InputText 专有 18；**52 auto + 13 custom**），其中 `revealPassword` 仍 `types: ['input-password']`，经 `selectContractProperties` 普通 `input-text`（及 `input-email`/`input-url` 非密码场景）解析出 **64** 项、`input-password` 解析出 **65** 项。11 个基础 Options 字段（`options`/`source`/`autoComplete`/`labelField`/`valueField`/`multiple`/`joinValues`/`extractValue`/`delimiter`/`creatable`/`clearable`）和 `placeholder` 不再在 InputText meta 写字面定义；`searchable`/`searchApi`/`filterOption` 等 7 个选择器扩展字段**不在** InputText 属性中。`INPUT_TEXT_NON_PROPERTY_FIELDS` 从 **28** 键减到 **7** 键（`type`/`id`/`className`/`style`/`themeCss`/`wrapperCustomStyle`/`onEvent`），与 `INPUT_TEXT_PROPERTIES` 严格零交集。`defaultValue` 非空项仍恰 4 个动态默认 true 布尔（`joinValues` 来自 Options 基础片段、`trimContents`/`revealPassword` 来自 InputText 专有、`creatable` 由 InputText override 保留 P-IT 提示）。InputText 布局中除 `inputControlClassName`/`nativeInputClassName` 由自动收集进 `其他属性` 外，其余全部解析属性经显式 `contract-property` ref 各出现一次（每个契约属性 `__editorContractField` 节点数在 `buildPanelBody` 与真实 `EditorManager.buildPanels()` 中均恰为 1），`contract-property`/`contract-style` 残留 ref 为 0，诊断全为 `[]`。
- **三个新 canonical 面板**：`PANEL_BUILDERS` 增加 `formitem`/`options`/`control` 对应 builder（均走 `panelBody` tabs 布局、`contract-property` ref/自动收集与 `contract-style` 消费），因此 `hasDedicatedPanel` 为 true 并由生成器实时漂移守卫真实采集 `buildPanelBody` 与 `EditorManager` 双路径（found canonical 由 3 增至 **6**，内建专用面板类型由 7 增至 **10**，属性/样式/事件统计 **211/9/17**，0 错误 0 待核；`legacyFieldsForPanel`/`typeProps`/`fieldsForType` 键均无重复）。`contract:plan` 与 `contract:plan:check`（含 `contract-drift-guard.test.ts` CLI 正负例）通过。
- **未迁消费方不提前迁移**：`select`（含 alias `multi-select`）、`checkboxes`（无专用面板 builder）、`picker` 的 `getComponentContract` 仍为 `'absent'`；`buildPanelBody('select')` 仍是原手写 `list-items-editor` `options` 与 `searchable` 等选择行为字段 + 公共 FormItem 槽位，未出现 `contract-property` 的 `options` ref；Select/Textarea 的 `labelRemark`/`remark` remark 控件与 `required`/`validateApi` 校验组原样保留。Select 与 Checkboxes 的 TODO 百分比/CCP 行状态未动。

#### I. 消费方复用与隔离夹具（InputText + Select + Checkboxes）

测试 `packages/vamis-editor/src/options-consumers-reuse.test.ts` 用**真实纯工厂组合 + 真实序列化函数 + 真实面板构建**一次证明三件事：

1. **字段组合与单源**：Select 夹具 `composeContractProperties([createFormItemProperties(), createOptionsProperties()])` 54 项（`createFormItemProperties()` 36 + `createOptionsProperties()` 18 零重叠，测试断言所有 `projection` 项与 `createOptionsFieldProjectionProperties` 逐项深等、每个字段恰 1 次）；Checkboxes 夹具由 `createFormItemBasicProperties()` + `createOptionsSourceProperties({ exclude: ['autoComplete'] })` + 投影/序列化/交互子片段组装，证明不含 `searchable`/`searchApi`；Select 夹具也不含 InputText 专有的 `borderMode`/`revealPassword`。修改 Select 夹具某项 `edit` 不影响 Checkboxes 夹具与下次工厂返回。
2. **真实序列化差异（不同值形状与动态默认被准确保留）**：
   - Select schema `{ type:'select', labelField:'text', valueField:'id' }` + 业务项 `[{text:'业务甲',id:'A'},{text:'业务乙',id:'B'}]`：`optionsValueConfig` 投影后单选值 `'A'` `dumpOptionsValue` 输出 `'A'`；`multiple:true, delimiter:';'` 选中两项输出 `'A;B'`；`joinValues:false, extractValue:false, multiple:true` 输出 2 个完整项对象且首项为 `{ text:'业务甲', id:'A', label:'业务甲', value:'A' }`（对象不字符串化）。
   - Checkboxes schema `{ type:'checkboxes', options:['a','b','c'] }`：`optionsMultiple` 因 `type` 为 true；默认配置选中 `['a','c']` 输出 `'a,c'`，`delimiter:'|'` 输出 `'a|c'`，`joinValues:false, extractValue:true` 输出 `['a','c']`。
   - InputText 自有 `readTextOptions`/`dumpTextValue`：`dumpTextValue(textItems, true, true, false, ',')` 为 `'A,B'`，`dumpTextValue(textItems, false, false, true, ',')` 为 `'A'`，两条路径各自回归未混写。
3. **面板不交叉污染**：见 H 节 `select`/`checkboxes` 仍为 `'absent'` 与旧面板字段保留断言；`input-text` 契约中无 `searchable`/`searchApi`/`filterOption`/`selectFirst`/`checkAll`/`checkAllBySearch`/`hideSelected`。

#### J. A/B 与 B→A→B 完整保真证据（同一 editor 生产代码与布局，仅契约/词包差量）

- **共享 FormItem 片段新版本升级载体（`g4-contract-roundtrip-fixtures.ts`/`g4-contract-roundtrip.test.ts`）**：用三代 `vi.resetModules()` + `vi.doMock('@maxid-open/vamis/contracts')`（保留 `actual` 全部导出，仅替换 `getComponentContract`/`getComponentContractLocales` 为 `createComponentContractQuery` 对单条 Control 契约+词包的查询）挂载真实 `VamisEditor` + 真实 `Control.vue`/`FormItem.vue`。editor 布局代码与宿主配置三代完全相同，未给宿主插件塞伪造清单。
  - **A（旧共享片段版本）**：`CONTROL_CONTRACT` 属性去掉共享片段的 `labelOverflow`/`size` 2 项（其余 35 项，含全部布局 ref 字段与自动收集项），`mode` options 去掉真实运行时值 `'row'`（3 项），`styles` 为 `[]`（0 区域），事件同 3 项。
  - **B（新共享片段版本）**：完整 `CONTROL_CONTRACT`（37 属性、1 样式区域 `descriptionClassName`、3 事件）。
  - **B1 自动出现并生效**：`m.getPluginProperties('control')` 为 37，`getPluginStyles('control')` 为 `['descriptionClassName']`，属性/样式/事件诊断均 `[]`；`labelOverflow`/`size` 由 `other-properties` 自动收集各出现 1 次，`mode` options 含 `'row'`；`mode:'row'` 初始 Schema 让画布真实渲染 `.vamis-form-item--row`。在真实面板 `labelOverflow` 输入框输入 `'ellipsis'` 后 `m.schema.labelOverflow === 'ellipsis'` 且画布标签出现 `vamis-form-item__label--ellipsis` 类，`undo` 恢复无 `labelOverflow`/`canUndo` 初始态，`redo` 恢复 `'ellipsis'`；外观页 `descriptionClassName` 的 `theme-base-fields` 恰 1 个。画布宿主真实 `click` 恰好触发一次 `onEvent` toast `CTRL-CLICK:click` 且不改 Schema。
  - **B→A 降级保真**：A 打开 B1 导出的 Schema，`getPluginProperties('control')` 为 35、`getPluginStyles('control')` 为 `[]`，`labelOverflow`/`size` 面板项 0 个、外观 `descriptionClassName` 样式组 0 个，`mode` 契约 options 不含 `'row'`，但画布仍有 `.vamis-form-item--row`、Schema 与导出逐字节深等、`canUndo === false`、诊断全 0。A 中只把 `label` 改为 `'A降级只改标签'` 后，`m.value` 与 `cleanNodeSourceValue(m.schema)` 均深等于 `{...exportedB1, label:'A降级只改标签'}`：新增 `labelOverflow:'ellipsis'`、`size:'lg'`、`mode:'row'`、复杂 `body` 数组、`themeCss.descriptionClassName` 与未知 `themeCss.unknownCtrlTheme`（含嵌套 token）、`wrapperCustomStyle` 的 `root` 与未知 `'.unknown-ctrl-sel'` 选择器、未知 `unknownCtrlField` 与未知 `onEvent.bizCustomCtrlEvt` 全部深等保留；`undo`/`redo` 精确往返。
  - **重开 B2 恢复**：`mB2.value` 等于 A 结果且 `canUndo === false`、诊断 0，`labelOverflow`/`size` 面板项各 1 个且 `labelOverflow` input 值为 `'ellipsis'`、`label` 为 `'A降级只改标签'`，外观样式组恢复 1 个，画布 `.vamis-form-item--row` 与 `.vamis-form-item__label--ellipsis` 均在，再次真实点击触发一次 `CTRL-CLICK:click` 且 Schema 不变。
- **InputText P-IT 既有 A/B 与 B→A→B**：原 `input-text-roundtrip.test.ts`（三代 `vi.doMock` 同布局）与 `input-text-editor-writeback.test.ts` 继续保留并通过（仅按 G4 组合后的契约总数把 `29/30` 计数更新为 `64/65` 普通/密码，A 生成差量过滤逻辑不变），普通/密码场景边界与未知 `borderMode` 枚举保真无回退。

#### K. 逐行为 RED → 最小实现 → GREEN 记录

严格每次只新增一个可观察行为测试（一个 `it`），先跑出断言级失败再写最小实现；未把编译错误当 RED，后续命令均以文件日志 + 显式 `EXIT` 码判定而非管道末命令退出码。

| 轮次 | 单一行为/测试文件 | 实际观察到的断言级 RED | 最小实现与 GREEN 结果 |
|---|---|---|---|
| 1 | FormItem 片段纯工厂与深拷贝隔离（`formitem-contract.test.ts` 第 1 例） | `AssertionError: expected 'undefined' to be 'function'`（`createFormItemProperties` 未导出） | 新建 `FormItem.meta.ts` 五组源 + 克隆器与工厂并纯导出 `contracts.ts` → GREEN |
| 2 | Options 基础与搜索分离工厂（`options-contract.test.ts` 第 1 例） | `expected 'undefined' to be 'function'`（`createOptionsBaseProperties`） | 新建 `Options.meta.ts` 基础 11 + 搜索 7 工厂导出 → GREEN |
| 3 | `formitem` canonical 注册、样式与非属性 owner、纯导入零注册（同文件第 2 例） | `expect(contract).toBeDefined()` 失败（`FORM_ITEM_CONTRACT` undefined） | `FormItem.meta.ts` 补 canonical/样式/owner 常量，新建 `FormItem.locale.ts`，入 `DEFAULT_ENTRIES` 与纯导出 → GREEN |
| 4 | `options` canonical 注册与显式空样式/事件（`options-contract.test.ts` 第 2 例） | `contract` undefined 断言失败 | 补 `OPTIONS_CONTRACT`/`OPTIONS_LOCALES` 与 `DEFAULT_ENTRIES` → GREEN |
| 5 | `customField` 支持 `remark-switch-control`/`api-config-control`（`g4-custom-field-contract.test.ts` 第 1 例） | `remarkNodes` 长度 `expected 0 to be 1`（落成了只读卡） | `customFieldControlForContract` 增加两类专用控件的联合值白名单分支 → GREEN（英文断言首次因测试未走真实 `registerComponentContractLocales` 失败，补真实注册后全绿） |
| 6 | `control` canonical 组合、样式、宿主事件与来源（`control-contract.test.ts`） | `createControlProperties` undefined 断言失败 | 新建 `Control.meta.ts`/`Control.locale.ts` 并入索引与导出 → GREEN（`resolveEditorEvents` canonicalSelf 直接接管 `contract` 源） |
| 7 | `composeContractProperties` 与 `INPUT_TEXT_PROPERTIES` 组合（`input-text-shared-composition.test.ts`） | `composeContractProperties` undefined 断言失败 | `FormItem.meta.ts` 补纯组合函数，重写 `InputText.meta.ts` 属性组合并移除 nonProperty 重叠键，新增 `INPUT_TEXT_CONTRACT_LOCALES` 合并包入索引 → GREEN |
| 8 | `contract-property` ref `clearable` 透传（`g4-custom-field-contract.test.ts` 第 2 例） | `size` select `toMatchObject({ clearable: true })` 失败（默认 false） | `applyContractRefDisplayPrefs` 加 2 行布尔 `clearable` 透传 → GREEN |
| 9 | InputText 全契约 ref 面板与未迁面板保留（`g4-input-text-panel.test.ts`） | `raw handwritten` 断言失败，实测列出 `name`/`label` 等 14 个残留手写/公共插入字段 | 重写 `inputTextPanel`/`inputTextAppearance` 为契约 ref，给 `withCommonPropertyGroups` 加 `__editorContractGroup` 去重保留分支 → 新测试 GREEN；P-IT 既有测试 6 处失败逐一定因（属性数、placeholder 共享 labelKey、3 个 custom 有专用编辑器、`size` 迁入 ref、契约词包校验来源）最小更新断言后全过 |
| 10 | 三 canonical 专用面板与 Manager 双路径（`g4-shared-canonical-panels.test.ts` 第 1 例） | `control hasDedicatedPanel: expected false to be true` | `PANEL_BUILDERS` 注册 `formitem`/`options`/`control` 三个契约 ref 面板 builder → GREEN |
| 11 | 漂移守卫共享壳样式扫描源（同文件第 2 例） | `canonicalStyleScanFiles` `expected 'undefined' to be 'function'`；且此前生成器实时试跑报唯一漂移错误 `[style.runtime.mount] canonical "control" ... descriptionClassName`（FormItem.vue 未被扫入） | `component-contract-drift.mjs` 加纯映射 `canonicalStyleScanFiles`（formitem/control 补 `FormItem.vue`）+ `.d.mts` + 生成器 `canonicalFiles` 调用 → 守卫单测 GREEN，`contract:plan` + `--check` 0 错误 0 待核（含既有快照不变与空 keys 负例仍报错的断言） |
| 12 | Options 四个细分工厂与 Select/Checkboxes/InputText 复用隔离（`options-consumers-reuse.test.ts`） | 第 1 个细分工厂 `expected 'undefined' to be 'function'` | 实现并导出 4 个纯工厂 → 测试跑到末尾因自身把 `hasDedicatedPanel` 误从 contracts 导入报 TypeError，修测试 import 后显式 `EXIT=0` GREEN |
| 13 | FormItem 运行时校验兜底双语（SDK `formitem-runtime-locale.test.ts`） | en-US 实例 B 返回 `expected '表单验证失败' to be 'Form validation failed'` | `FormItem.vue` 注册 `FORM_ITEM_LOCALES` 并将两处 `'表单验证失败'` 换为 `translateComponentRuntime` → i18n 断言全过；后续夹具静态值非空导致占位不显示（修夹具 data）与宿主覆盖通道（`VamisRoot` 的 `env.translate` 由 `translate` prop 生成）改测试走真实 `VamisRoot` `translate` prop → 显式 `EXIT=0` GREEN |
| 14 | Options 运行时标题/占位/失败兜底双语（SDK `options-runtime-locale.test.ts`） | `expected '选项加载失败' to be 'Failed to load options'`（en-US 下 source 失败通知仍为中文） | `options.ts` 纯函数加可选 `translate`（无参旧行为不变），`optionsControl.ts` 统一 `t` 替换 8 处中文字面并注册 `OPTIONS_LOCALES` → `EXIT=0` GREEN；core `options.test.ts` 37、SDK 定向 141 回归绿 |
| 15 | 真实编辑器写回与真实事件链路验证（`g4-control-editor-writeback.test.ts`、`control-events-runtime.test.ts`、`g4-input-text-shared-writeback.test.ts`） | 首跑失败均为测试定位/事件派发位置假设（Control label 猜测 DOM parent 链错；`mouseenter` 不冒泡发到内层元素而后到达不了外层宿主监听；`cleanNodeSourceValue` 前 `$$id` 与 label redo 期望） | 运行时/契约面板逻辑本身已按预期工作（写回/点击计数已先于断言成功），修正测试用已验证的宿主 `.vamis-node` 定位与 clean 比较后全部 `EXIT=0` GREEN，未改运行时事件逻辑 |
| 16 | G4 契约组标题 `__editorTitleKey` 双语（`g4-group-title-i18n.test.ts`） | `itZhTitles['FormItem.group.shell']` 为 undefined（`expected undefined to be '表单项'`） | 词包补 `FormItem.group.*`/`Options.group.*`/`Control.group.body` 键，`localizePropertyContractPanel` 支持 `__editorTitleKey` → `title`，`buildPanelBody` 末尾统一 `localizePropertyContractPanel` → GREEN |
| 17 | 同实例/双实例/宿主预置与后改覆盖（`g4-shared-editor-i18n.test.ts`） | 首跑因只读卡用 `fieldName` 而非 `data-name` 定位及右栏停在事件页导致查询 undefined（`fieldLabel` undefined 断言） | 补只读卡 label 查询回退与切回属性页步骤后全绿（Schema 深等与 `canUndo:false` 断言通过） |
| 18 | 完整 Control A/B 与 B→A→B（`g4-contract-roundtrip.test.ts`） | 无需伪造失败：基于前述已 RED→GREEN 的契约组合/自动收集/样式管线，一次真实挂载即 GREEN | 三代真实 `VamisEditor` 全链路断言一次通过（10.6s） |
| 19 | 反向 TDD：全量回归抓出的 `visible` pipe 真实语义回归（既有 `panel-coverage.test.ts`） | 首轮 editor 全量 **639 测 634 过/5 失败**：其中 `runs visible pipeIn/pipeOut` 实测 `buildPanelData(fields, {}).visible` 为 `undefined`（期望 true） | 在 `propertyControlForContract` 为布尔 `visible` 恢复 `pipeIn (v !== false)`/`pipeOut (v ? undefined : false)`，`visibleOn` zh label 恢复 `'条件'` + placeholderKey；静态补充字段并入 `状态` 组恢复 P-IT 6 组标题，`options` 保留公共 `状态` 组，`controlFor` 补 legacy 投影；更新 2 个 `theme-base-builder` 布局位置断言后全部转绿（含一次测试辅助函数参数顺序错误修正并加严 collapse body 数组断言防假绿） |
| 20 | 浏览器截图肉眼复查发现的 placeholder 不随语言切换（`g4-group-title-i18n.test.ts` 追加断言） | `AssertionError: expected '自适应' to be 'Auto'`（英文态 `size` placeholder 仍为中文） | `size`/`labelAlign` ref 改 `placeholderKey`（词包补 `FormItem.property.size.placeholder`/`labelAlign.placeholder` 双语），复跑 `EXIT=0` GREEN；`panel-metadata.ts` 中文字面量 828→826 |

#### L. 门禁、i18n 与验证汇总（截至本执行者交付；标准根 `pnpm test` 留主收口人）

- **包测试（均显式记录退出码 0，无排除、无阈值修改）**：
  - editor 标准配置（`maxWorkers: 2` / `testTimeout: 30000`）无排除全量：最终代码状态标准配置无排除全量复跑为 **141 文件 / 639 测试全过**（`/tmp/g4-editor-full2.log`，基线 P-IT 127 文件 / 621 全保留，新增 14 个测试文件、净增 18 条测试；首轮全量曾出现的 5 处失败全部修复后两次全量全绿）。
  - core 全量：**149 文件 / 1414 测试全过**（`/tmp/g4-core-full.log`）。
  - SDK 全量：**132 文件 / 1102 测试全过**（`/tmp/g4-sdk-full.log`，含新增 `formitem-runtime-locale.test.ts` 与 `options-runtime-locale.test.ts` 及既有全量回归）。
  - `pnpm version:check`（`0.1.0-alpha.1` 十包一致）与 `node scripts/gen-renderer-defs.mjs --check`（163 注册/145 渲染器文件同步）通过。
- **静态与守卫**：`pnpm typecheck` **0** 错误；`node scripts/editor-i18n-guard.mjs` 通过，基线上限总和由 **2205 → 2197**（`panel-metadata.ts` 由 `834 → 826`，49 个含中文文件数不变，只减不增），`editor-i18n-guard.test.ts` 9/9 通过。`pnpm contract:plan` 后 `pnpm contract:plan:check` 通过（Checklist 部分勾选与 `进行中` 一致，最终单元未勾与状态强一致；漂移守卫 found canonical 6、专用面板类型 10、属性/样式/事件 211/9/17、运行时挂载待核 0）。`git diff --check` 通过。
- **真实浏览器证据（均在 `/tmp/vamis-g4-verify/`，不入 git）**：
  - 计算样式/事件/编辑器脚本 `run.mjs`（临时 Vite 端口启动后已在 finally 正常关闭）：最终代码状态报告 `report.json` **17/17 通过，`pageErrors: []`**，截图 `editor-control-zh.png`/`editor-control-en.png`/`editor-input-text-zh.png`/`editor-input-text-appearance-zh.png`/`editor-input-text-appearance-en.png` 均已逐张人工查看：英文态 G4 字段 label、契约分组标题（`Form item`/`Label style`/`Description style`/`Wrapped content`/`Other properties`）、只读卡标题与说明、样式组标题、事件菜单 label 均切英文，`Label align` placeholder 实测显示 `Inherit`（`size` placeholder `Auto` 由 `g4-group-title-i18n.test.ts` 断言验证），而业务标题（`浏览器新标签`/`G4输入框新标题`）、业务描述与画布业务文字保持原文不翻译。截图中可见两处非 G4 缺口如实保留：外观组里 `隐藏标题`（`themeBaseFieldsSchema` 内部 `extra` 开关）在英文态仍为中文（P-IT 既有面板内部 extra，不在 G4 契约属性内，未为其改 ThemeBaseFields 管线）；左侧物料清单名称在 en 下为中文（物料数据既有名称）；画布左上选中工具条浮标遮挡标签一角是编辑器既有选中 chrome。
  - 双站同路径文档截图（`docs-shots.mjs` → `docs-screenshots.json`）：**严格先拍完全部 Amis `http://localhost:8888/zh-CN/...`（200）再拍 Vamis `http://127.0.0.1:5173/...`（200）**，`formitem`/`control`/`input-text` 三组共 6 张 + Vamis 真实 `/editor` 页截图，`pageErrors` 为 0。已逐张看图核对：`Control` 基本用法的表单头、`文本输入` 标签/输入框横排、示例湖景图与二维码、右下蓝 `提交` 按钮位置和结构与 Amis 一致；`FormItem` 基本用法的 `文本框`/`密码` 标签、通栏输入框与表单容器一致；`InputText` 基本用法与 `不同边框风格` 的 `text`/`半边框`/`无边框` 表单示例一致。可见差异均为文档站外壳（顶栏/侧栏/TOC/配色，Vamis 另有进度 banner）与既有组件差异：Vamis `control` banner 85%、`formitem` 95%、`input-text` 95% 原样未上调；`FormItem` 密码 label 颜色与示例间距为既有皮肤/文档排版细节，本批未改文档示例文案。
- **最终门禁与单元验收**：标准根 `pnpm test` **3362/3362** 通过（formula 185、core 1414、pro 22、editor 639、SDK 1102），`pnpm typecheck` **0**，`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。§6 `CCP-029`/`CCP-030`/`CCP-031` 已同步为 `已完成`，`unit:contract:formitem`/`unit:control`/`unit:contract:options` 与 G4 八项 Checklist 全部勾选，§7.3 收口日期为 2026-12-26。后续 B-* 批次按执行顺序推进。
  3. 若主收口人复拍最终 placeholder 修复后的英文外观截图，可用 `/tmp/vamis-g4-verify/run.mjs` 重跑覆盖（已自含临时软链无关的干净配置，不会写仓库源码）。

#### B-L01 基础容器与盒布局 8 个独立 canonical 审计与验收记录（2026-12-26，已完成）

**范围、canonical 与当前状态边界**：本批严格覆盖 8 个独立 canonical / 8 行：`CCP-002` `container`、`CCP-005` `flex`、`CCP-006` `grid`、`CCP-007` `grid-2d`、`CCP-008` `hbox`、`CCP-011` `panel`、`CCP-013` `wrapper`、`CCP-015` `switch-container`。8 个 type 在 `RENDERER_DEFS` 均无静态 `alias`，各建一份同置 `<Component>.meta.ts` / `<Component>.locale.ts`（`grid-2d`/`hbox`/`switch-container` 位于 `renderers/layout/`），全部以唯一 `contract.type` 加入 `DEFAULT_ENTRIES` 并经 `@maxid-open/vamis/contracts` 纯导出；生成器实际 unitKey 与最终验收 ID 为 `unit:container`、`unit:flex`、`unit:grid`、`unit:grid-2d`、`unit:hbox`、`unit:wrapper`、`unit:switch-container`、`unit:panel`（与 §7.4.2 磁盘行完全一致）。不为 Grid 列、HBox 列、Grid2D 格子或 SwitchContainer 状态项建伪 canonical。运行时 8 个 SFC 源码未改一行；`core` 协议与事件解析代码未改；组件 TODO 百分比/状态未动，未启动 B-L02。

按任务分工，本 lane 已完成实现与可独立复核的证据，并将 8 行状态标为 `进行中`、勾选 §7.4.1 `B-L01:props`/`events`/`styles`/`i18n`/`upgrade`/`cleanup` 前六项（生成器 `BATCH_CHECKLIST_OVERRIDES['B-L01']` 同步记录证据），填写 §7.3 实际 AI 分钟与证据路径，更新生成器 B-L01 `focus` 与 8 行 `rowNotes`。**`B-L01:gates`、`B-L01:writeback`、8 个最终 `unit:*` 与八行 `已完成` 按指令留给主代理在标准根 `pnpm test`（及因 `contracts` 入口变更的 `pnpm build`/`preview:size`）通过后同一笔统一处理。**

**开工与迁移前真实右栏实测（非“无 builder 即无面板”）**：用真实 `VamisEditor`（happy-dom 挂载、含真 `Manager` 与 `builtins` 插件）实测了 4 个非专类型的右栏（原始快照 `/tmp/vamis-bl01-verify/fallback-audit.json`）：
- `grid`（`columns`/`gap`/`align`/`valign` 都在 schema 中）与 `switch-container`（`items`）因属 `paletteGroups` 而走 `PalettePlugin` 的 `panelFor`：在迁移前 `typeProps`/`fieldsForType` 为空，右栏属性页**只有重复的 `className` 文本框与 `visible`/`visibleOn`**，`grid` 的 `gap`/`align`/`valign` 根本不在面板上；外观页仍是通用 `className`/`style.width` 等；`m.getPluginEvents(type)` 返回 `undefined`（`includeGeneric:false` 无 legacy 项），事件页 `event-editor` 新增菜单来自 `eventsForType` 的 `generic` 3 项。
- `grid-2d`（`cols:6, gap:8, rowHeight:'60px', width:'500px'`）与 `hbox`（`gap/align/valign/subFormMode`）走 `FallbackMetadataPlugin.panelBodyCreator` → `buildFallbackPanelBody`：只按当前节点 schema **已经存在的顶层原始标量键**生成 `input-text`/`input-number`/`switch`（label 多为英文键名，如 `cols`/`gap`/`rowHeight`），schema 未写的运行时字段不显示，字段值类型影响控件类型（如 `gap:8` 给 `input-number`，`gap:'sm'` 给 `input-text`）；`columns`/`grids`/`items` 数组一律不出现在属性页；`Manager.getPluginEvents` 同样为 `undefined`。`PANEL_BUILDERS` 新增 `grid`/`grid-2d`/`hbox`/`switch-container` 4 个专用契约引用 builder 后，`grid`/`switch-container` 由 `PalettePlugin`（`contractPanelLayout:true`）使用，`grid-2d`/`hbox` 由 `registerPanelOnlyPlugins` 的 `PanelOnlyPlugin` 注册；`buildPanelBody` 与真实 `EditorManager` 双路径属性/样式/事件诊断均 `[]`。

**非契约 owner 与公共槽位总则（8 组件一致且互不重叠）**：每个组件的 `*_NON_PROPERTY_FIELDS`（`{owner, reason}` 结构，已从 `contracts.ts` 纯导出）记录 `type`（`RENDERER_DEFS`/节点 type）、`id`（`SchemaRenderer nodeId` 与样式 id）、`className`（`SchemaRenderer` 外层 `.vamis-node nodeClass`，外观通用 `className` 槽位编辑）、`style`（除 Container/Flex/Grid/Panel/SwitchContainer 落外层 `.vamis-node` 外，Wrapper 的 `style` 还由 `Wrapper.vue` `innerStyle` 合并进内层 `[data-vamis-wrapper]`）、`themeCss`、`wrapperCustomStyle`、`onEvent`（事件页 `event-editor` + 各契约 `events`）、`visible`/`visibleOn`（公共 `状态` 组 `stateGroup`：`visible` 保留 `pipeIn(v!==false)`/`pipeOut(v?undefined:false)`，`visibleOn` label `'条件'`）。`disabled` 不重复进契约：Container/Flex/Grid/Panel/Grid2D 不读 `disabled`（Panel 既有 `panel-coverage` 明确无 `disabled` 开关）；Wrapper 与 SwitchContainer 的 `disabled` 由 `SchemaRenderer` 计算后作为 prop 传入 SFC 再透传给 body 子 `SchemaRenderer`（已在真实画布验证子输入框 `disabled=true`）。外观页保留通用 `formItemAppearance()` 非契约 `className`/`style.width`/`style.height`/`style.background`/`style.color`（Container 与 Panel 因结构唯一性用单个 `className` 槽位 + `contract-property` 引用，不重复 `className`）。`event-actions.ts` 的 `TYPE_EVENTS`（仅 `submit/form/crud/crud2/page`）与 `BUILTIN_PLUGIN_EVENTS` 原本就没有这 8 个 type 的手写事件清单，无需删事件键，迁入后 generic 兜底不再混入（`submit`/`reset` legacy/generic 回退与 `input-password` 等场景回退测试全保留）。

##### 1. 属性逐字段核对表（共 55 项：32 `auto` + 23 `custom`）

默认值列均指**运行时动态回退**；凡动态计算或随 env/父表单回退的字段一律不写契约 `defaultValue`（唯一例外是布尔恒默认 true 的 `wrapperBody` 与 `wrap`，设 `defaultValue: true` 仅作 switch 显示提示，已实证不写 Schema）。`customField` 仅用于联合标量或字符串模板字段；纯对象/数组/嵌套 Schema 一律 `custom` 无 customField → `contract-property-readonly`（`fieldName` 字段而非 `name`，不进 `ValueHost`/`pipeIn`/`pipeOut`/历史，按钮真实打开当前节点 YAML 源码且对象结构不字符串化）。

**CCP-002 `container`（4 项 = 3 auto + 1 custom；词包 16 键）**

| 字段 | Vamis 运行时读取点 | Amis renderer / plugin / 文档 | 运行时默认与回退 | valueType / accepts | edit 与槽位 | 写回与测试锚点 / zh·en 键 |
|---|---|---|---|---|---|---|
| `wrapperComponent` | `Container.vue:33-37`（`SAFE_WRAPPER_TAGS` 10 标签白名单） | `Container.tsx` / `plugin/Container.tsx:379`（注释掉的 select）/ 文档 `wrapperComponent` | 字符串 trim 小写后在白名单内才用，否则 `'div'`（无静态 default） | `string` / — | `auto` → `input-text`（ref `placeholder: 'div / section / main'`，属性页 `basic`） | 实测 `section`→画布 `<section>`、`not-a-safe-tag` 与 `''` Schema 保真且回退 div、undo/redo 删键恢复；`Container.property.wrapperComponent`（容器标签 · Wrapper tag） |
| `body` | `Container.vue:31` `asArray(schema.body)` | `Container.tsx` `body` / 文档 `body` | 空/缺省渲染空列表 | `schema` | `custom`（ref 无 customField）→ 只读卡（`container-content` 组） | 单对象与数组形态均保真，YAML 源码深等不字符串化；`Container.property.body`（容器内容 · Container body） |
| `bodyClassName` | `Container.vue:40` `resolveClassName(schema.bodyClassName)` → `.vamis-container-body` | `Container.tsx:180` `bodyClassName` / `ContainerProps` | 空则仅默认类 | `string` | `auto` → `input-text`（外观 `container-css-class` 的 `CSS 类名` 组 `contract-property` ref，`__editorTitleKey: Container.group.cssClass`） | 真实写 `my-body-cls` 画布加类、undo 删键、redo 恢复；`Container.property.bodyClassName`（内容区 CSS 类名 · Body class name） |
| `wrapperBody` | `Container.vue:38` `schema.wrapperBody !== false` | Amis 6.13 `Container` 无同名顶层分支（Vamis 已消费语义） | `!== false` → 默认 true，显式 `false` 不包 `.vamis-container-body` | `boolean` | `auto` → `switch`（`defaultValue: true` 仅提示；不进布局 ref，自动收集进 `other-properties`） | 初始开关 checked true 而 schema 无键、不写历史；点击写 `false` 画布 body div 消失，undo 删键恢复；`Container.property.wrapperBody`（包裹内容层 · Wrap body layer） |

非契约补充：`size` 在 palette 部分 container snippet 携带（如自由容器 `size:'xs'`），但 `Container.vue` 从不读取 `schema.size`——记入 `CONTAINER_NON_PROPERTY_FIELDS.size` 而不伪造属性；`disabled` 同理不读。

**CCP-005 `flex`（7 项 = 4 auto + 3 custom；词包 45 键）**——出处：`Flex.vue:38-42`（`flexResolvedSchema` 后 `items ?? body`）与 `packages/vamis-core/src/utils/flex.ts`（`flexJustify`/`flexAlignItems`/`flexAlignContent`/`flexDirection` 均 `pick(schema,key,fallback)` 非空字符串回退；`flexLayoutStyle` 内联到根 flex div；`flexResolvedSchema` 在 `isMobile` 且 `mobile` 为纯对象时浅合并并删 `mobile`）。Amis 对照 `packages/amis/src/renderers/Flex.tsx:34-96`（`defaultProps` direction `row`/justify `center`/alignItems `stretch`/alignContent `center`）与 `plugin/Layout/FlexPluginBase.tsx`（Amis 6.13 文档/插件未列 `mobile`，Vamis core 与种子真实消费 `mobile`）。

| 字段 | valueType / edit | options 数与 value（值不翻译） | 运行时默认 | 面板槽位 | zh · en label |
|---|---|---|---|---|---|
| `direction` | `string` / `auto` | 4：`row`/`column`/`row-reverse`/`column-reverse` | `'row'`（无 `defaultValue`） | `flex-layout` ref（`select`） | 主轴方向 · Direction |
| `justify` | `string` / `auto` | 8：`start`/`flex-start`/`center`/`end`/`flex-end`/`space-around`/`space-between`/`space-evenly` | `'center'` | `flex-layout` ref | 主轴对齐 · Justify content |
| `alignItems` | `string` / `auto` | 7：`stretch`/`start`/`flex-start`/`flex-end`/`end`/`center`/`baseline` | `'stretch'` | `flex-layout` ref | 交叉轴对齐 · Align items |
| `items` | `array` / `custom` | — | `resolved.items ?? resolved.body`，缺省空 | `flex-items` 只读 ref | 子节点列表 · Flex items |
| `body` | `schema` / `custom` | — | `items` 缺省回退源 | `flex-items` 只读 ref | 子节点别名（body） · Body fallback |
| `mobile` | `object` / `custom` | — | 仅窄屏（`matchMedia('(max-width: 767px)')`）纯对象合并 | `flex-items` 只读 ref | 窄屏布局覆盖 · Mobile overrides |
| `alignContent` | `string` / `auto` | 8：`normal`/`stretch`/`flex-start`/`flex-end`/`center`/`space-between`/`space-around`/`space-evenly` | `'center'` | 不进布局 ref，自动收集进 `other-properties`（恰 1 次） | 多行对齐 · Align content |

注：编辑器画布会给空 `items` 区域注入克隆体预览占位（`preview.ts` `injectRegionPlaceholders`，不写回业务 Schema）；单测中实测占位渲染而 `m.schema.items` 仍为 `null`/未改，纯运行时 `VamisRoot` 浏览器验证无编辑器占位干扰。`alignContent` 的 8 个选项补齐了旧手写 `buildFlexPanel` 只 5 项且选项不同的残缺枚举。

**CCP-006 `grid`（5 项 = 3 auto + 2 custom；词包 30 键）**——`Grid.vue:29`（`asArray(props.schema.columns || props.schema.body)`，注意 `columns: []` 为真值空数组时**不**回退 `body`，已实测列数为 0）、`core/utils/grid.ts`（`gridGapToken` 合法集 `xs/sm/base/none/md/lg` 外回退 `undefined`，默认 CSS 间距 8px；`gridHAlign` `left/right/between/center`；`gridVAlign` `top/middle/bottom/between`）。Amis `Grid.tsx`（`gap/valign/align` 类型与 `defaultProps={}`）与 `plugin/Grid.tsx`（`gap` button-group-select 6 项、`align`/`valign` 按钮组及 `subFormItemMode` 模板）。

- `gap`（`string`/`auto`，6 选项 `xs/sm/base/none/md/lg`，zh `极小/小/正常/无/中/大`，无静态 default，`grid-settings` ref → `select`）；`align`（`string`/`auto`，4 选项 `left/right/center/between`，无静态 default，`grid-settings` ref）。
- `columns`（`array`/`custom` 只读）与 `body`（`schema`/`custom` 只读列别名）在 `grid-columns` 组各 1 只读卡；`valign`（`string`/`auto`，4 选项 `top/middle/bottom/between`）不在布局 ref，自动收集进 `other-properties` 恰 1 次。
- **列内嵌字段边界（不提升为顶层属性，不建伪 canonical）**：`columns[i]`/`body[i]` 上的 `xs`/`sm`/`md`/`lg`（`colToken` 支持 `number` 1–12 或 `'auto'` 或纯数字字符串）与 `span`（无断点键时回退 `colToken('md', span)`）决定 `data-col` 类 token；`columnClassName`（`colClass` `resolveClassName`）、`valign`（`data-col-valign`）、`mode`/`horizontal`（`gridColumnMode`/`gridColumnHorizontal` 进 `ColumnFormScope`）、`body`（`gridColumnBody` 或列自身为 SchemaNode）均由列项消费；列 `style` 由 `colStyle` `resolveInlineStyle` 挂列 div。
- **列 `themeCss`/`wrapperCustomStyle` 嵌套 owner 边界**：`Grid.vue` 对每列算 `colThemeClass`（`setThemeClassName({ name:'baseControlClassName', id: col.id, themeCss: col.themeCss })`）与 `colWrapperClass`（`name:'wrapperCustomStyle'`），并渲染 `<CustomStyle :id="col.id" :theme-css="col.themeCss" :wrapper-custom-style="col.wrapperCustomStyle" :class-names="GRID_COLUMN_CUSTOM_STYLE_CLASSES">`。`setThemeClassName` 与 `useCustomStyleEffect` 均要求非空 `id` 才产出类名和注入 `<style>`；已实测列 `id:'col-a'` 时列 div 得 `baseControlClassName-col-a` 类且 `<style id="amis-col-a">` 注入 `font-size:17px`，而 Grid 根 `[data-vamis-grid]` 不带该类。根契约 `GRID_STYLES` 只声明根自己的 1 个 `baseControlClassName`。

**CCP-007 `grid-2d`（7 项 = 1 auto + 6 custom，覆盖全部 7 个种子键；词包 15 键）**——`Grid2D.vue:18-25`（`grids` 过滤 `isVisible` 后传给 `grid2dContainerStyle`；格子类 `resolveClassName(grid.gridClassName)`，格子样式 `grid2dCellStyle`，子节点 `layoutNodes(grid)`）与 `core/utils/grid2d.ts`（`grid2dCols` `Number` 有限且 `>0` 否则 `12`；`grid2dGap` `gap ?? 0`、`gapRow ?? rowGap ?? gap`；`grid2dCssLen` 非零整数补 `px`、`0` 保持 `0`；`rowHeight` 默认 `'3.125rem'`；`width` 默认 `'auto'`）。Amis `Grid2D.tsx:130-134`（`defaultProps` `cols:12,width:'auto',gap:0,rowHeight:'3.125rem'`）与 `docs/zh-CN/components/grid-2d.md:260-277`（Amis 文档只列 `rowGap`，Amis 代码用 `gapRow`，Vamis core 两者都兼容且优先级 `gapRow > rowGap > gap`）。

- `cols`：`number`/`auto`（`input-number` `precision:10`），无 `defaultValue`，不进布局 ref 由自动收集；显式 `0` 写 Schema 保留数值 `0` 而运行时 `grid2dCols` 回退 12 列（Chromium/单测实证）。
- `grids`：`array`/`custom` 无 customField → 只读卡 + YAML 源码。格子内嵌字段 `x/y/w/h`（`axis` 正数否则 1）、`width`/`height`（覆盖模板列宽/行高，真值判定 `if (grid.width)`）、`align`（`left/center/right/auto` → `start/center/end/stretch`）、`valign`（`top/bottom/middle/auto` → `start/end/center/stretch`）、`gridClassName`（格子 div 类名）与 `grids[i].body`（`layoutNodes`：无 `type` 时取 `body`；有非布局壳 `type` 时格子自身即 SchemaNode 渲染）均属 `grids[i]` 内嵌 owner，不进顶层 `properties`；格子 `grid.style` 不被 `grid2dCellStyle` 读取（如实记录）。
- `gap`/`gapRow`/`rowGap`/`rowHeight`/`width` 5 个 `number | string` 字段：`valueType:'string'`、`edit:'custom'`，布局 ref 统一挂 `grid2dUnionRef`（`customField: { type:'input-text', pipeOut: numericStringOut }`），字符串 `'1.5rem'`/`'64px'` 原样保留、数字文本 `'24'`/`'0'` 转 number（`pipeOut` 单次 spy 断言恰调用 1 次），清空 `''` 经 `convertPanelWriteValue` 转 `undefined` 删键恢复动态默认；对象/布尔/`null` 当前值回落只读卡（`gapRow:null` 实测保留 `null`）。

**CCP-008 `hbox`（7 项 = 4 auto + 3 custom；种子 5 项全覆盖 + 非种子运行时字段 `subFormMode`/`subFormHorizontal`；词包 33 键）**——`HBox.vue:29-58` 与 `core/utils/hbox.ts`：`columns`（`asArray(schema.columns || schema.body)` 过滤 `isVisible`，`columns:[]` 真值优先于 `body` 已实测）、`body` 别名、`gap`（合法 token 外默认 `'xs'`，无 `defaultValue`）、`align`（`left/right/between/center` 否则 `undefined`）、`valign`（`top/middle/bottom/between` 否则 `undefined`）、`subFormMode`（非空字符串才传 `ColumnFormScope`，默认继承父表单）、`subFormHorizontal`（纯对象 `FormHorizontal`）。

- `gap`（`string`/`auto` 6 选项）/`align`（`string`/`auto` 4 选项）在 `hbox-layout` 组 ref；`subFormMode`（`string`/`auto` 4 选项含 `value:''` 继承 + `normal`/`inline`/`horizontal`，ref `clearable:true`）也在该组；`valign` 不在布局 ref，自动收集进 `other-properties`。`columns`/`body`/`subFormHorizontal` 在 `hbox-columns` 组 3 只读卡。
- **列内嵌 owner**：`columns[i]` 的 `width`/`height`（`hboxColumnStyle` 写入列 inline style；`hboxColumnWidthMode` 映射 `data-hbox-width="custom"|"auto"`）、`style` 合并、`columnClassName`、`valign`（`data-hbox-valign` 与 CSS `justify-content`）、`mode`/`horizontal`（`colMode = hboxColumnMode(col) || hboxSubFormMode(schema)`）、`label`（ListItem 字段模式 `hboxColumnLabel`）与列内容推导（`hboxColumnBody`：`body` 优先，无 `body` 且非 `hbox-column` `type` 时列自身即子节点，有 `name/label/popOver` 时转 `{type:'field',...col}`）全部在列项内，不伪造顶层 `width`/`mode` 属性。
- **运行时既有边界（不改运行时）**：`ColumnFormScope.vue` 仅在 setup 时 `props.mode || props.horizontal` 已非空才调用 `provideFormLayout`；HBox 初始未写 `subFormMode` 时后续改成非空只更新 props，不会新建 provide。单测改用初始 `subFormMode:'inline'`（`ColumnFormScope` 已提供响应式 getter）后实测真实 select 切 `horizontal`/`''` 继承时内层 FormItem 的 `--inline`/`--horizontal`/`--normal` 类响应式切换；选 `''` 选项经 `convertPanelWriteValue` 将 `''` 归一为 `undefined` 删除键恢复继承（显式预设 `subFormMode:''` 在编辑其他字段时仍原样保留不被覆盖）。此差异如实记录，不改 `ColumnFormScope` 协议。

**CCP-013 `wrapper`（4 项 = 3 auto + 1 custom；词包 18 键）**——`Wrapper.vue:21-31` 与 `core/utils/wrapper.ts`：`size`（`SIZES` 含 `xs/sm/md/lg/xl/none` 6 项，非法回退 `'md'`——`xl` 比 Amis `Wrapper.tsx` TS 联合多但 Vamis `SIZES` 与 `--gap-xl:24px` 均真实消费，种子也列了 `xl`）、`wrap`（`wrap !== false` 默认 true，`defaultValue:true` 仅提示）、`innerClassName`（`resolveClassName` 挂内层 `[data-vamis-wrapper]` div，仅 `wrap!==false` 时渲染）、`body`（`wrapperBody` `toNodes`）。`wrap` 自动收集进 `other-properties`（不在布局 ref），其余 3 个在 `basic`/`wrapper-body` 组 ref。`style` 同时出现在 `SchemaRenderer` 外层 `.vamis-node` 与 Wrapper 内层 `innerStyle`（`padding` + `resolveInlineStyle` 合并），已记入 `WRAPPER_NON_PROPERTY_FIELDS.style`；`disabled` 透传链已在真实子输入框实测。实测 `size:'xl'` 改 `data-size` 与 `var(--gap-xl)` 内边距、`size:'none'` 时内层 `padding:''`（无内边距 token）、`size:'weird-size'` 回退 `data-size="md"` 但 Schema 值保真。

**CCP-015 `switch-container`（1 项 = 0 auto + 1 custom；词包 13 键）**——`SwitchContainer.vue:22-27` 与 `core/utils/switch-container.ts`：SFC 只从 `switchContainerActive(props.schema, data.value)` 取首个 `isVisible(item, data)` 命中的 item 并用 `switchContainerBody(active)` 渲染其 `body`，同时把 `props.disabled` 传给子 `SchemaRenderer`。唯一业务顶层字段为 `items`（`array`/`custom` 只读卡，`basic` 组 ref）。核实两个易错点：`switchContainerActive` 的第三参 `activeIndex` 是 core 函数可选形参（默认 `-1`），SFC 并未把 `schema.activeIndex` 传进去，故 `activeIndex` 记入 NON_PROPERTY 而不伪造属性；状态项 `title` 在 `SwitchContainer.vue` 中不渲染（仅作状态项标识/条件配置的一部分），属 `items[i]` 内嵌字段。浏览器实测两个都命中 `step===2` 的状态只渲染首个、`step===1` 状态不渲染，`disabled:true` 透传使命中项内输入框禁用。

**CCP-011 `panel`（20 项 = 14 auto + 6 custom；词包 50 键）**——`Panel.vue` 与 `core/utils/panel.ts`，Amis `Panel.tsx` / `plugin/Panel.tsx` / `docs/zh-CN/components/panel.md`。逐字段三方核对如下：

| 字段 | 运行时出处（Panel.vue / core） | Amis 对应 | 默认/动态回退与语义 | valueType / accepts | edit 与槽位 |
|---|---|---|---|---|---|
| `title` | `core/panel.ts:23` `panelTitle`（有 `header` 或 `!title` 时 undefined）；`Panel.vue:70` `titleIsSchema`/`titleText` `filterTpl` | `title?: SchemaTpl` | 字符串/数字走模板；对象走 `<SchemaRenderer>`；`''`/`false`/null 视为无标题（无 header 时隐藏标题栏） | `schema` | `custom` + ref `customField:{type:'input-text',__editorKeepEmptyString:true}`（`basic` 组；对象/数组/false 自动回落只读卡） |
| `header` | `core/panel.ts:17` `panelHeader`（`!header` 视为 undefined）；`Panel.vue:143` `headerNodes` | `header?: AMISSchemaCollection` | 优先于 `title`；非空按子 Schema 渲染 | `schema` | `custom` 只读卡（`basic` 组） |
| `body` | `core/panel.ts:39` `panelBody` `toNodes` | `body` | `null`/`false`/`''` → 空列表；Panel 体在 `!collapsed` 时渲染 | `schema` | `custom` 只读卡（`basic` 组） |
| `footer` | `core/panel.ts:45` `panelFooter` / `panelFooterPresent`（`Boolean(footer)`） | `footer?: AMISSchemaCollection` | `[]` 空数组也算写了 footer（Amis 原语义），`''`/`false`/`null` 不算 | `schema` | `custom` 只读卡（`basic` 组） |
| `actions` | `core/panel.ts:50` `panelActions` | `actions?: Array<ButtonSchema>` | 非数组 → `[]`；字符串/数字项转 button schema，对象缺 `type` 补 `'button'`（仅渲染副本，Schema 原数组不改） | `array` | `custom` 只读卡（`basic` 组） |
| `affixFooter` | `core/panel.ts:71` `Boolean(schema.affixFooter)`；`Panel.vue:192` `data-affix` | `affixFooter?: boolean \| 'always'` | `Boolean(...)`；`'always'` truthy 贴底 | `boolean`，`accepts:['always']` | `auto` `switch`（当前值 `'always'` 时回落只读卡保真）；`panel-behavior` 组 ref |
| `collapsible` | `core/panel.ts:79` `schema.collapsible === true` | `collapsible?: boolean` | 仅 `=== true` 开启，默认 false；切换 `collapsed` 是本地 UI state 不进 Schema/undo | `boolean` | `auto` `switch`（无 `defaultValue`），`panel-behavior` 组 ref |
| `mobileUI` | `Panel.vue:34-40`：`true`/`false` 显式优先，否则 `env.mobileUI===true`；`mobileUI && collapsible` 初始收起 | Amis `Panel` 构造器 `props.mobileUI && props.collapsible` 初始 `collapsed` | env 动态回退，不写静态 `defaultValue`；`collapsed` 仅 setup 初始化一次 | `boolean` | `auto` `switch`，`panel-behavior` 组 ref |
| `subFormMode` | `Panel.vue:43` `schema.subFormMode ? String(...) : parentForm?.mode ?? parentLayout?.mode` | `subFormMode?: 'normal'\|'inline'\|'horizontal'` | 空值回退父 Form/layout mode | `string` | `auto` `select`（4 选项含 `''` 继承，经 `convertPanelWriteValue` 删键）`panel-behavior` ref |
| `subFormHorizontal` | `Panel.vue:48` 纯对象直用，否则父 `form.horizontal`/`layout.horizontal` | `subFormHorizontal?: FormHorizontal` | 对象继承/覆盖 `provideFormLayout` | `object` | `custom` 只读卡，`panel-behavior` ref |

**Panel 10 个顶层作者类名/色档属性（全部 `valueType:'string'`, `edit:'auto'`，与 `themeCss` 键严格区分）**：Panel.vue 用 `resolveClassName` 读 9 个作者类字符串，`panelClassName` 走 `pickPanelTheme`：

| 顶层字段（Schema 字符串，不翻译值） | 模板落点 DOM（Panel.vue 行） | 默认类替换语义 | 是否同时是 themeCss key | 槽位 |
|---|---|---|---|---|
| `headerClassName` | `headingClass`（:90）→ `[data-vamis-panel-heading]` | 非空时 `defaultHeadingClass`（`vamis-panel-heading`）置空——作者类替换默认皮肤类 | 否（themeCss 对应 `headerControlClassName`） | 外观 `CSS 类名` 组 ref → `input-text` |
| `headerControlClassName` | `headingControlClass`（:92）→ 标题栏 div | 附加在标题栏 | 是（同名 `themeCss` 键另由 `contract-style` 管理） | **不进布局 ref**，自动收集进属性页 `other-properties`（全局恰 1 次，也是 A/B B-only 属性位） |
| `headerTitleControlClassName` | `titleControlClass`（:95）→ `<h3 data-vamis-panel-title>` | 纯附加作者类 | 否！作者 `<h3>` 类键是 `headerTitleControlClassName`，而 themeCss 键是 `titleControlClassName`（已按要求核清，二者不混） | 外观 `CSS 类名` 组 ref → `input-text` |
| `bodyClassName` | `bodyClass`（:97）→ `[data-vamis-panel-body]` | 非空替换 `vamis-panel-body` | 否（themeCss 用 `bodyControlClassName`） | 外观 ref → `input-text` |
| `bodyControlClassName` | `bodyControlClass`（:99）→ body div | 附加作者类 | 是（`themeCss.bodyControlClassName` 独立存在） | 外观 ref → `input-text` |
| `footerClassName` | `footerClass`（:101）→ 内层 `[data-vamis-panel-footer]` | 非空替换内层 footer 默认类 | 否（themeCss 是 `footerControlClassName`） | 外观 ref → `input-text` |
| `footerWrapClassName` | `footerWrapClass`（:106）→ `[data-vamis-panel-footer-wrap]` | 纯附加 | 否 | 外观 ref → `input-text` |
| `actionsClassName` | `actionsClass`（:102）→ `[data-vamis-panel-actions]` | 非空替换 actions 默认类 | 否 | 外观 ref → `input-text` |
| `actionsControlClassName` | `actionsControlClass`（:104）→ actions div **且同时挂在**内层 footer div（Panel.vue 模板既有写法） | 附加 | 否 | 外观 ref → `input-text` |
| `panelClassName` | `panelThemeClass` `pickPanelTheme` 正则提取 `Panel--(default\|primary\|info\|success\|warning\|danger)` → 根 `[data-vamis-panel]` | `className` 或 `panelClassName` 命中 `Panel--*` 优先，否则 `'Panel--default'` | 否 | 外观 ref → `select` 6 选项 `Panel--default/primary/success/info/warning/danger`（label `默认/主色/成功/提示/警告/危险`，值不翻译） |

`headerControlClassName` 与 `bodyControlClassName` 同时作为顶层字符串字段和 `themeCss` 键时：属性控件 `name` 为裸键名而样式控件走 `themeCss.<key>.*` 路径（`theme-base-fields` 无 `name`），`composePropertyContractPanel` 与 `composeStyleContractPanel` 冲突检查互不误判，`buildPanelBody` 与 `Manager` 全部 `name` 全局唯一、每个契约属性 `__editorContractField` 节点数恰 1（单测对全 20 字段逐一断言通过）。

##### 2. 事件核对表与真实 payload（8 组件一致，每 canonical 3 个事件）

| 事件（`eventName` 不翻译） | 运行时真实派发位置与触发 | Amis 声明 | payload / `dataSchema` | 迁移前来源 → 迁移后来源 | labelKey / zh·en | 实测 |
|---|---|---|---|---|---|---|
| `click` | 各 SFC 均无 `dispatchEvent`；`packages/vamis-core/src/SchemaRenderer.vue:447` 外层 `.vamis-node` `@click="onHostEvent"` → `rendererApi.dispatch('click', undefined, native)` → `runOnEvent` 动作链 | `Container`/`SwitchContainer` 插件 `events`（`plugin/Container.tsx:83`、`plugin/SwitchContainer.tsx:224`，`nativeEvent` dataSchema）；`Container`/`switch-container` 文档事件表 `click` | `event.context.nativeEvent`（公式读 `.type` 得 `'click'`）与 `event.type === 'click'`；契约 `dataSchema` 结构 `{context:{nativeEvent:{title:...}}}` | 迁移前 `generic`（Manager `getPluginEvents` 在无 legacy 时返回 `undefined`，右栏菜单用 generic）→ `resolveEditorEvents` `source:'contract'`、`eventsForType` 与 `Manager.getPluginEvents` 恰好 3 项无重复 | `<Prefix>.event.click` / `click.description`（点击 · Click） | 单测真 `VamisEditor` 画布 DOM 事件与 Chromium 纯运行时 `page.mouse` 真实鼠标序列：每次移入 `mouseenter` +1、移出 `mouseleave` +1、点击 `click` +1 且其余两事件不额外加，toast msg 严格等于 `<type>\|<ev>\|<ev>\|<ev>` 零重复，累计次数逐位核对 |
| `mouseenter` | `SchemaRenderer.vue:448` `@mouseenter`（8 type 均不在 `SELF_POINTER_TYPES = action/button/submit/reset/tag`） | 同上 | `context.nativeEvent.type === 'mouseenter'`，`event.type === 'mouseenter'` | 同上 | `<Prefix>.event.mouseenter`（鼠标移入 · Mouse enter） | 同上 |
| `mouseleave` | `SchemaRenderer.vue:449` `@mouseleave` | 同上 | `context.nativeEvent.type === 'mouseleave'`，`event.type === 'mouseleave'` | 同上 | `<Prefix>.event.mouseleave`（鼠标移出 · Mouse leave） | 同上 |

8 个 type 也均不在 `SELF_CLICK_TYPES`（action/button/submit/reset/nav/navigation/input-*/text/native-*/image/static-image/tag），故宿主 3 事件对它们全部真实派发且不会与 SFC 自派发叠加（无双发）。`click` 设 `defaultShow: true`（对齐 Divider/Control 既有形态），`dataSchema` 由纯工厂 `host-mouse-events.ts` 每次调用返回新对象（测试断言 `resolved.events[0].dataSchema !== contract.events[0].dataSchema` 深等非同引用）。宿主显式 `events`（自定义 1 项事件）与显式 `events: []` 通过自定义 `BasePlugin` 在真实 `EditorManager` 验证优先于契约（返回 1 项 / `[]`），无宿主覆盖的 `eventsForType` 不受影响。`eventName` 与业务 `onEvent`（含未知 `biz*` 事件键）切语言后深等不变。组件专有 `actions`：8 组件均无自有 `doAction` 专有动作，契约未声明 `actions`。

##### 3. 样式区域核对表（9 区域、15 个 selector 项，全部双向对齐运行时挂载与 Chromium 计算值）

| className | 运行时 `useCustomStyle` 数组与 weights | 真实挂载 DOM（class 落点） | `wrapperCustomStyle` / `selectors` 目标 | states / capabilities | labelKey（zh · en） | Chromium `getComputedStyle` 实测值 |
|---|---|---|---|---|---|---|
| `baseControlClassName`（container） | `CONTAINER_CUSTOM_STYLE_CLASSES` 仅 `{key}`（无 weights） | 默认（`flattenSelf && wrapBody`）挂 `.vamis-container-body` body div；`wrapperBody:false` 挂外层 tag 且 `outerHasCustomStyle` 使外壳去 `display:contents` 成真实盒；非 div 标签（`wrapperComponent:'section'`）挂外层标签；`wrapperClass` 同随 `customClasses` 落同一位置 | `wrapperClass` 与 themeClass 同一元素：`root`（`isRoot:true`）与 `.vamis-node`（descendant selector） | `['default','hover','active']`（无 weights 时 `focused`/`disabled` 无 suf/important 且 pseudo 为空，选择器退化为 `.cls` 与 default 完全碰撞，故不声明这 2 态）；caps 6（`font/background/border/radius/padding/margin`） | `Container.style.baseControlClassName`（内容区样式 · Content box style）；selector `root`/`child` | 默认外壳 `div` computed `display === 'contents'`；body 字号 default `15px` → hover `19px` → mousedown active `23px` → 移开恢复 `15px`；body `letter-spacing` `4px`、内子 `.vamis-node` `6px`；`wrapperBody:false` 外壳 display `block`、字号 `16px`、`letter-spacing` `4px`；`section` 外壳 `display:block`、字号 `17px`；卸载后 `<style id="amis-bl-c-def">` 与 `<style id="amis-wrapperCustomStyle-bl-c-def">` 均移除 |
| `baseControlClassName`（flex） | `FLEX_CUSTOM_STYLE_CLASSES` `{key}` 无 weights | Flex 根 flex div（同时带 `:style="layoutStyle"` inline `display:flex` 等） | `wrapperClass` 同挂根 div：`root` 与 `.vamis-node` | `['default','hover','active']`，caps 6 | `Flex.style.baseControlClassName`（弹性容器样式 · Flex container style） | 根 computed `display:'flex'`、字号 `14/18/22/14px`、root `letter-spacing` `5px`、子 `.vamis-node` `3px`；`mobile:{direction:'column'}` 在 375px 视口 computed `flex-direction:column`，回 1600px 恢复 `row` |
| `baseControlClassName`（grid） | `GRID_CUSTOM_STYLE_CLASSES` 根 `{key}`（另有 `GRID_COLUMN_CUSTOM_STYLE_CLASSES` 同名 key 仅传给列 `<CustomStyle>`，AST 扫描 keys 合并去重仍为 `baseControlClassName`，契约不重复声明列键） | 根 `[data-vamis-grid]` div | `wrapperClass` 同挂根：`root` 与 `.vamis-node` | `['default','hover','active']`，caps 6 | `Grid.style.baseControlClassName`（栅格容器样式 · Grid container style） | 根字号 `13/17/21/13px`、root `letter-spacing` `4px`、后代 `.vamis-node` `3px`；列 `col-nested` 的 `baseControlClassName-col-nested` 只在列 div（字号 `18px`），根不带该类 |
| `baseControlClassName`（switch-container） | `SWITCH_CONTAINER_CUSTOM_STYLE_CLASSES` `{key}` 无 weights | 内层 `[data-vamis-switch-container]` 根 div | `wrapperClass` 同挂根：3 个 selector——`root`（根自身）、`.vamis-node`（状态 body 内子节点）、`.vamis-switch-container__body`（内层 body 直接子 div） | `['default','hover','active']`，caps 6 | `SwitchContainer.style.baseControlClassName`（状态容器样式 · Switch container style） | 根字号 `14/18/22/14px`；`letter-spacing` 根 `'4px'`、`.vamis-switch-container__body` `'6px'`、内子 `.vamis-node` `'5px'`（3 个 selector 各打各的目标互不串值） |
| `baseControlClassName`（panel） | `PANEL_CUSTOM_STYLE_CLASSES` `weights: themeStateWeights({ defaultImportant:false })`（default 无 important，hover/active/focused/disabled `important:true`） | 根 `[data-vamis-panel]`（同时 `themeClass` `Panel--*` 与 `wrapperClass` 在此） | `wrapperClass` 在根：`root` 与 `.vamis-node` | 全 5 态（选择器 `.cls`、`.cls:hover`、`.cls:hover:active`、`.cls:focus-within`、`.cls.is-disabled` 全部互不碰撞）；caps 6 | `Panel.style.baseControlClassName`（基本样式 · Base style） | 根目标 5 态字号 `15/19/23/27/31px` 全中，移开/去 `is-disabled` 恢复 `15px` |
| `headerControlClassName`（panel） | 同上但 `suf: '.vamis-panel-heading'` → default `.cls.vamis-panel-heading`，focused `.cls.vamis-panel-heading:focus-within`，disabled `.cls.vamis-panel-heading.is-disabled` | `[data-vamis-panel-heading]` div（默认含 `vamis-panel-heading` 类——作者覆盖 `headerClassName` 会移除该默认皮肤类，契约选择器以默认皮肤类未覆盖为前提） | selector `.vamis-panel-heading` → `.wrapperCustomStyle-id .vamis-panel-heading` | 全 5 态，caps 6 | `Panel.style.headerControlClassName`（标题区样式 · Header region style） | 标题栏 5 态 `16/20/24/28/32px` 全中；selector `letter-spacing` 标题栏 `'7px'` |
| `bodyControlClassName`（panel） | `themeStateWeights({ defaultImportant:false })` | `[data-vamis-panel-body]` div | selector `.vamis-panel-body` → `.wrapperCustomStyle-id .vamis-panel-body`（默认类未覆盖时） | 全 5 态，caps 6 | `Panel.style.bodyControlClassName`（内容区样式 · Body region style） | body 5 态 `17/21/25/29/33px` 全中；selector `letter-spacing` body `'5px'` |
| `titleControlClassName`（panel） | `themeStateWeights({ defaultImportant:false })` | `<h3 data-vamis-panel-title>`（`header == null` 且 `title` 非空时渲染） | selector `h3` → `.wrapperCustomStyle-id h3` | 全 5 态，caps 6 | `Panel.style.titleControlClassName`（标题文字样式 · Title text style） | `<h3>` 5 态 `18/22/26/30/34px` 全中（focused 用 DOM 设 `tabIndex=0` 后真实 `.focus()` 触发 `:focus-within`）；selector `letter-spacing` `<h3>` `'6px'` |
| `footerControlClassName`（panel） | `themeStateWeights({ defaultImportant:false })` | **`[data-vamis-panel-footer-wrap]`**（`customThemeClass('footerControlClassName')` 在 footer-wrap 外层，不在内层 `[data-vamis-panel-footer]`；内层 footer div 有 `footerClass`/`actionsControlClass`） | selector `.vamis-panel-footer` → `.wrapperCustomStyle-id .vamis-panel-footer` 命中内层 footer div（有 `footer` 时存在） | 全 5 态，caps 6 | `Panel.style.footerControlClassName`（底部区样式 · Footer region style） | footer-wrap 目标 5 态 `19/23/27/31/35px` 全中；内层 `.vamis-panel-footer` selector `letter-spacing` `'8px'`；卸载 `<style id="amis-bl-p1">` 与 wrapper style 移除 |

无挂载组件 `styles` 显式 `[]` 实证：`grid-2d`、`hbox`、`wrapper` 在预设 `themeCss.baseControlClassName` 与 `id` 的纯运行时挂载中均无 `baseControlClassName-<id>` 类、无 `<style id="amis-...">` 注入，面板外观页 `.vamis-theme-base-fields` 与 `.vamis-css-code-field` 均为 0 个；`getPluginStyles` 返回 `[]` 而非 `undefined`。同时实测它们的真实计算盒模型（非 themeCss）：`grid-2d` `columnGap:'8px'`/`rowGap:'12px'`/`gridTemplateRows:'40px'`/`width:'600px'`/4 列轨；`hbox` `justify-content:center`、列 `justify-content:flex-end` 与 `sm` 列 `padding-inline-start:4px`；`wrapper` `size:'xl'` `padding-top` 等于 `--gap-xl` 解析值（非 0）及 `wrap:false` 无内层 div。

`capabilities` 与面板 `theme-base-fields` 对应：6 个 `font/background/border/radius/padding/margin` 经 `styleCapabilityOrder` 合并 `padding+margin` 为 5 个 `fieldConfigs`（label `文字/背景/边框/圆角/边距`）。外观面板真实改样式控件写回与 undo/redo 已在 happy-dom 和 Chromium 双测：Chromium 编辑器外观页对 Container/Flex/Grid/SwitchContainer 根 `baseControlClassName` 与 Panel `bodyControlClassName` 用真实 `ThemeFontControl` 字号下拉选 `26px` 后，画布目标元素 computed `font-size` 实测变为 `'26px'`，`undo` 回到写前值（非 `26px`），`redo` 恢复 `'26px'`。各样式区域状态选择器 `stateOptions` 数量经单测断言恰为 3（无 weights 组件）或 5（Panel 5 区），`stateOptions` label 走 `Editor.styleContract.state.*` 中英切换。

##### 4. 运行时文案与元数据 i18n 审计

- **运行时固定文案逐组件审计**：`Container.vue`/`Flex.vue`/`Grid.vue`/`Grid2D.vue`/`HBox.vue`/`Wrapper.vue`/`SwitchContainer.vue` 均无内置固定提示文案（HBox 渲染的 `label` 与 SwitchContainer 子 body 文本都是业务 Schema 值，不翻译）；故这 7 个组件词包**不含任何 `.runtime.` 键**、未改 SFC `setup`、未加运行时 locale 注册器。`Panel.vue:170` 折叠按钮已有 `env.translate('Panel.collapse')`，该键由 core `locale.ts` 词包提供（zh `'折叠'` / en `'Collapse'`）——按主规格 §8.1“已有 core 公共键继续复用，不在每个组件复制一份”，`PANEL_LOCALES` 显式不含 `Panel.collapse`（单测断言 `'Panel.collapse' in PANEL_LOCALES['zh-CN'] === false`，纯 `contracts` 导入下 `makeTranslator('zh-CN')('Panel.collapse') === '折叠'` 与组件元数据键未注册同时成立）；实测 `VamisEditor` 画布折叠箭头 `aria-label` zh `'折叠'` → en `'Collapse'` 随实例语言切换。
- **原始词包完整性**：8 个 `*.locale.ts` 的 zh/en 键集合逐一相等、非空、插值参数一致（`validateComponentContractLocales` 全 `[]` 诊断），键数分别为 `container` 16、`flex` 45、`grid` 30、`grid-2d` 15、`hbox` 33、`wrapper` 18、`switch-container` 13、`panel` 50（每语言合计 220 键，前缀分别为 `Container./Flex./Grid./Grid2D./HBox./Wrapper./SwitchContainer./Panel.` 零跨组件撞键；共享宿主鼠标事件的 8 键模板由纯函数 `host-mouse-events.ts` 生成 fresh 副本）。词包含字段 label、全部 option labelKey、事件 label/description/dataSchema `context.nativeEvent` 标题、样式区域 label 与全部 selector labelKey（以及 Container/Panel 的 `*.group.cssClass` 组标题键）。
- **纯入口零注册副作用**：`.meta.ts`/`.locale.ts` 只 import 类型、`host-mouse-events.ts` 纯工厂与同包纯词包对象，不调 `registerLocale`/`extendLocale`/`registerLocalePack`。不 import editor 模块的独立测试文件 `b-l01-pure-locales.test.ts` 与既有 `contracts-pure-entry.test.ts` 均通过；`*.meta.ts` 导出 `*_NON_PROPERTY_FIELDS` 并与各组件 `*_PROPERTIES` 键集合严格零交集（单测遍历断言）。
- **编辑器注册与宿主优先级**：复用 editor 既有 `resolveEditorProperties`/`resolveEditorStyles`/`resolveEditorEvents` 内的 `registerComponentContractLocales` → core `registerLocalePack`（按包身份与 `normalizeLocale` 去重，`extendLocale(..., false)`）。测试覆盖：`registerLocale('zh-CN', {preKey:'宿主预设'})` 后 `registerLocalePack` 内建不覆盖；`extendLocale` 后改覆盖生效（finally 恢复原值不污染后续测试）；缺键回退原 key；宿主 `vamisEnv.translate` 函数覆盖指定 `labelKey` 其余委托 `makeTranslator('zh-CN')` 的回退。同一已挂载 `VamisEditor` `zh-CN → en-US → zh-CN`（属性 label、`select` 选中项与下拉 option label、事件菜单 label 与 `dataSchema` title、样式区域/selector/state label/只读卡文案/打开源码按钮与 `CSS 类名` 组标题）同步变化，业务 `title`/`body`/`columns`/`items`、模板原文、选项 `value`、事件 `eventName` 与 `onEvent` 键、选中与 undo 栈均不变（有未撤销编辑时切语言后 `undo`/`redo` 精确执行）；并排双实例不同 locale 同时显示中英互不干扰。已知非本批边界的 editor 外壳存量文案（左侧物料名在英文态仍为中文，来自既有 `palette.ts` 物料数据基线）保持原状，符合 G3D 存量基线规则。

##### 5. A/B 与 B→A→B 升级保真实证设计（8 单元全跑真实执行）

8 个 `*-roundtrip.test.ts` 均仿 `g4-contract-roundtrip` 自包含模块代际隔离：不在文件顶层 import `VamisEditor` 或 `@maxid-open/vamis`，只用 `vi.resetModules()` + `vi.doMock('@maxid-open/vamis/contracts', ...)` 换 `getComponentContract`/`getComponentContractLocales`（`actual.createComponentContractQuery([{contract, locales}])` 生成，其余导出用原模块），再动态 `import('@maxid-open/vamis')` 与 `import('./VamisEditor.vue')`。A 契约由共享纯夹具 `bl01-roundtrip-fixtures.ts` 按**显式字段/选项/事件/selector 排除清单**过滤 B 契约生成（测试内写死预期数量、字段名列表与行为结果），locale 词包两组共用，生产布局 `PANEL_BUILDERS` 完全同一套代码。所有 A 的 `__editorContractField` 布局 ref 都在 A 契约中存在（B-only 属性均为不进布局 ref 的自动收集字段，B-only selector 均在已共有的 `contract-style` ref 的 `selectors` 数组内，B-only 事件走 `events` 列表无布局 ref），故 **A 的属性/样式/事件契约诊断全部为 `[]`**。

| canonical | A 缺少而 B 出现的项（显式差量） | B1 实测新增生效 | A 降级只改字段与保真内容 | B2 恢复 |
|---|---|---|---|---|
| `container` | `wrapperBody` auto 属性（B 4 / A 3）+ `baseControlClassName` 的 `.vamis-node` selector（A 只 `root`） | `other-properties` 出现 `wrapperBody` 开关（提示 true 不写 Schema），真实点击写 `false` 且画布 `.vamis-container-body` 消失、undo 删键恢复、redo 再隐藏 | A 只改 `wrapperComponent` 为 `'main'`；`wrapperBody:false`、复杂 `body` 数组、未知 `themeCss` 区域与 `extraToken`、未知 `wrapperCustomStyle` 选择器、`unknownContainerField`（含 `null/0/false/''`）、`onEvent.bizCustomRtEvt` 全深等保真 | `wrapperBody` 开关（false）与 `.vamis-node` selector 恢复，真实 click 一次 toast |
| `flex` | `alignContent` auto 属性（B 7 / A 6）+ `justify` 的 `space-evenly` 枚举值（A 选项无此项） | `alignContent` select 写 `space-between` 改内联 `alignContent`；`justify` 选 `等距分布` 写 `space-evenly` 改 `justify-content` | A 只改 `direction` 为 `'row'`；A 选项无 `space-evenly` 但 Schema `justify:'space-evenly'` 原值不被覆盖，`alignContent`/`mobile`/`items`/`themeCss`/`wrapperCustomStyle`/未知字段/`onEvent` 全保真 | `alignContent` 控件与 `justify` 新选项恢复，画布 inline 样式保持，真实 `mouseenter` 一次 |
| `grid` | `valign` auto 属性（B 5 / A 4）+ `.vamis-node` selector | `valign` select 写 `middle` → 根 `data-valign="middle"` | A 只改 `gap` 为 `'lg'`；`valign:'middle'`、列数组（含列 `id` 与嵌套列 `themeCss`）与根 `themeCss`/未知选择器/`onEvent` 全保真 | `valign` 与 selector 恢复，画布 `data-valign`/`data-gap` 及列类恢复，click 一次 |
| `grid-2d` | `cols` number auto 属性（B 7 / A 6） | `input-number` 写 `8` 使 `grid-template-columns` 变 8 轨，写 `'0'` 使 Schema `cols === 0`（数值）而运行时仍 12 轨 | A 只改 `rowHeight` customField 为 `'64px'`；`cols:0` 在 A 面板无控件但 Schema 数值 `0` 与 `grids`/`themeCss`/`wrapperCustomStyle`/未知字段/`onEvent` 全保真 | `cols` number 输入显示值数值为 0，行高 64px 与格子类生效，click 一次 |
| `hbox` | `valign` auto 属性（B 7 / A 6） | `valign` select 写 `bottom` → 根 `data-valign="bottom"` | A 只改 `gap` 为 `'xs'`；`valign:'bottom'`、`columns`/`subFormHorizontal` 对象、未挂载但透传的 `themeCss`/`wrapperCustomStyle` 与未知 `onEvent` 深等保真 | `valign` select 恢复，真实 `mouseenter` 一次 |
| `wrapper` | `wrap` boolean auto（`defaultValue:true`，B 4 / A 3） | `wrap` 开关提示 true 不落 Schema，点击写 `wrap:false` 后内层 `[data-vamis-wrapper]` 消失而业务子内容仍渲染，undo 恢复 | A 只改 `size` 为 `'md'`；A 无 `wrap` 控件但 Schema `wrap:false` 与 `size`、复杂 `body`、未挂载 `themeCss`/`wrapperCustomStyle`/未知字段/`onEvent` 全保真 | `wrap` 开关（false）恢复且再次真实点击切回 `wrap:true` 让内层 div 重现（undo 回到 false），click toast 一次 |
| `switch-container` | `.vamis-switch-container__body` selector（A 2 / B 3）+ B 比 A 多 `mouseenter` 事件（A 事件 `['click','mouseleave']`，B 3 个） | 该 selector 的真实 CSS fallback textarea 填 `letter-spacing: 7px;` 写入 `wrapperCustomStyle['.vamis-switch-container__body']` 且保留原 `.keep-sc-rt` 块，注入 `<style>` 生效，undo/redo 精确 | A 事件插件菜单 `getPluginEvents` 恰 2 项（无 `mouseenter`），CSS 编辑器无该 body selector 字段；A 只改外观 `className` 为 `'a-downgrade-cls'`，Schema 中新增的 `wrapperCustomStyle` 块、`onEvent.mouseenter`（含 `bizCustomScRt`）及复杂 `items`/未知 `themeCss` 全部保留 | B2 恢复 3 事件菜单与 body selector 字段，真实 `mouseenter` 触发一次 `onEvent.mouseenter` toast（payload `RT-SC-ENTER:mouseenter`）且不改 Schema |
| `panel` | `headerControlClassName` auto 属性（B 20 / A 19）+ `subFormMode` 的 `'horizontal'` 选项（A 仅 `['','normal','inline']`）+ `mouseenter` 事件（A 2 / B 3）+ `baseControlClassName` 的 `.vamis-node` selector | B1 `headerControlClassName` 输入写 `'b-only-header-cls'` 落标题栏 DOM 类；`subFormMode` 写 `horizontal`；`.vamis-node` CSS 字段 1 个 | A 只改 `title` 输入为 `'A降级修改标题'`；全部 B-only 值、`affixFooter:'always'` 只读值、复杂 `body/footer/actions` 数组、未知 `themeCss` 区域与 `wrapperCustomStyle` 选择器、未知字段深等保真，A undo/redo 精确 | B2 恢复 20 属性/3 事件/6 selector 字段与原值，画布标题为 A 所改新值，真实 `mouseenter` 一次 toast 且不改 Schema |

注：按任务要求，`container` 与 `panel` 的完整升级路径全程跑真实 `VamisEditor`；其余 6 个同样跑在各自自包含真实 `VamisEditor` 三代实例上（不是只跑纯函数映射），故亦满足了“生产面板公共 API/真实实例”的验证强度。

##### 6. 旧清单清理与既有测试边界

- **删除的 `panel-metadata.ts` 手写清单**：`buildContainerPanel` 的 `text('wrapperComponent')`、手写 `themeBaseGroup` 与手写 `bodyClassName` 文本；`buildPanelPanel` 手写 `text('title')`（旧文本框遇对象标题会字符串化）、`text('header')`/`text('footer')`/`text('actions')`、4 个 `needState:false` 手写 `themeBaseGroup`、内嵌 `themeFontField('themeCss.titleControlClassName.font')`、`subFormMode` button-group-select extra 与 `affixFooter` switch extra、手写 `customCssGroup(cssCodeField('wrapperCustomStyle'...))` 与 `appearanceGroup('CSS 类名')` 的 6 个手写 `text(...ClassName)`；`buildWrapperPanel` 手写 `innerClassName`；`buildFlexPanel` 手写 4 个 `sel(...)` 与 4 组 options 数组。新增/替换为 `contract-property`/`contract-style` ref 加自动收集，以及新建 `buildGridPanel`/`buildGrid2DPanel`/`buildHBoxPanel`/`buildSwitchContainerPanel` 加入 `PANEL_BUILDERS`（`PANEL_ALIASES` 未新增别名）。`PANEL_BUILDERS` 静态对象字面量计数与 `dedicatedPanelTypes()` 一致性检查通过（无展开运算符）。
- **保留的非契约槽位**：通用 `formItemAppearance()`、Container 与 Panel 外观单个 `className` 槽位（与契约属性零同名）、公共 `状态` 组 `visible`/`visibleOn`（中文标题、`可见`/`条件` label 按 `panel-coverage` 既有约定原样保留，故 `panel-coverage`/`panels`/`crud-appearance`/`theme-and-order`/`panel-stable-id` 5 个既有守卫测试文件全部**未改一行**即通过）。Container 与 Panel 的 `CSS 类名` 组补 `__editorTitleKey`（`Container.group.cssClass`/`Panel.group.cssClass`），中文 `title:'CSS 类名'` 与 `collapsed:false` 不变，英文态切为 `'CSS classes'`。
- **唯一改动的既有断言（有明确需求变化证据）**：`theme-base-builder.test.ts` 第 3 个用例中 Panel `'内容区样式'` 组两行断言——旧断言期望手写 `bodyControlClassName` 组 `needState:false` 和 `['边框','圆角','边距','背景','阴影','表单展示模式']` fieldConfigs（含内嵌 `subFormMode` extra）。迁移后该组来自 `PANEL_STYLES` 契约 `bodyControlClassName`（真实 `useCustomStyle` `themeStateWeights` 全 5 态，`needState:true`、`stateOptions` 5 态值 `default/hover/active/focused/disabled`，capabilities 对应 `['文字','背景','边框','圆角','边距']`），而 `subFormMode` 已按契约属性迁到 `contract-property` ref 并在属性页出现且仅 1 次。仅更新该组 `needState`/新增 `stateOptions` 值断言与 `fieldConfigs` label 断言，其余断言原样保留。未删除任何既有测试，未调整 vitest timeout/maxWorkers 配置，未排除任何测试文件。

##### 7. RED→GREEN 垂直 TDD 记录（断言级 RED，不用编译错误冒充）

执行顺序为 `container → flex → grid → grid-2d → hbox → wrapper → switch-container → panel`。每个 canonical 分 6–7 轮独立可观察行为测试（每轮只新增一个测试 `it` 并先运行该轮文件/用例拿 RED，再做最小实现到 GREEN），词包随当轮新增 labelKey/selector/option 同步补齐以保持 `validateComponentContractLocales` 每轮 0 诊断。共享纯工具只新建了 `renderers/host-mouse-events.ts`（3 宿主事件 meta 与词包片段纯工厂，每次 fresh 对象）与 8 组 `*.meta.ts`/`*.locale.ts`（无运行时注册副作用）。

代表性实测 RED 断言（均经 Vitest 跑出 `AssertionError` 而非模块解析/编译错误）：
- **契约注册 RED（8 次全实测）**：各单元 R1 `expect(lookup.status).toBe('found')` 实测 `Received: "absent"`。`b-l01-pure-locales` 的纯导入零注册检查在独立不引 editor 模块的文件中完成（过程中发现 `builtins.ts` 模块初始化会调用 `buildPanelBody`→`resolveEditorProperties` 预注册面板词包，避免把“已注册后仍应为未注册”的假断言混在面板测试里）。
- **面板迁移 RED**：Container R2 `contract-property` ref `wrapperComponent` 实测 `0` 期望 `1`；Grid2D R2 `gapRow` 属性缺失；HBox R2 `hasDedicatedPanel('hbox')` 实测 `false` vs `true`；Wrapper R2 `size` ref `0` vs `1`；SwitchContainer R2 `hasDedicatedPanel('switch-container')` 实测 `false` vs `true`；Panel R2 `collapsible` 手写无 ref 实测 `contract-property` 计数 `0`。**如实说明一处 TDD 顺序偏差**：Grid R2（`hasDedicatedPanel` 与专用 builder）测试与实现写在了同一批编辑里，随后一次运行即 GREEN，未在写实现前单独运行该条测试；其迁移前缺口由实现前独立的真实 `VamisEditor` fallback 探针（`fallback-audit.json` 中 `grid` 面板只有 `className`/`visible`/`visibleOn`）实证。除此之外全部计划轮次均在最小实现写入前先跑出断言级 RED。**Grid R2 漏跑前置 RED 的补偿性反向变异补验（完成后事后补验，不改变上述原始开发顺序事实）**：保留全部测试不动，临时仅撤销 `packages/vamis-editor/src/panel-metadata.ts` 中 `PANEL_BUILDERS` 的 `grid: buildGridPanel` 一行注册，运行 `cd packages/vamis-editor && pnpm vitest run src/grid-contract.test.ts` 实测 `RED_EXIT=1`（2 测中 1 过 1 失败，R2 用例在 `src/grid-contract.test.ts:65` 报 `AssertionError: expected false to be true`，即 `expect(hasDedicatedPanel('grid')).toBe(true)`，日志 `/tmp/vamis-bl01-verify/grid-r2-reverse-mutation-red.log`）；随后立即从字节级备份恢复原文件（恢复后 sha256 与变异前完全一致：`b808fc377decb08e370b6fe61a0bea134725c08cbd94d5e722f82fe4df19f305`，`cmp` 逐字节相同），重跑同一命令实测 `GREEN_EXIT=0`、2 测全过（21:12:30，日志 `/tmp/vamis-bl01-verify/grid-r2-reverse-mutation-green.log`）。
- **复杂/联合字段与真实写回 RED**：Container R3 缺 `body`；Flex R3 缺 `items/body/mobile`；Grid R3 缺 `columns/body`；Grid2D R3 缺 `grids`；HBox R3 缺 `columns/body/subFormHorizontal`；Wrapper R3 缺 `body`；Panel R3 缺 `title/header/body/footer/actions/subFormHorizontal`。实现过程中还由失败测试揭示并核实了多条真实平台语义：`m.schema` 嵌套子项带编辑器 `$id` 需用 `cleanNodeSourceValue` 比对导出视图；`select` 的 `''` 选项在 `convertPanelWriteValue` 统一转 `undefined` 删键（恰符合“恢复缺省删字段”）；`input-number` 按 `precision:10` 显示 `0.0000000000` 而 Schema 是数值 `0`；union `customField` 遇 `null` 回落只读卡；`useData` provide/inject 向下继承使根 Panel 模板变量来自祖先数据域；编辑器空 `items` 区域预览占位只改克隆体不写 Schema；`ColumnFormScope` setup 条件 `provideFormLayout` 的既有运行时边界。以上均对齐真实语义记录，未改运行时 SFC 或放宽契约边界。
- **事件迁移 RED（8 次全实测）**：8 个组件 R4 在加入 `contract.events` 前均实测 `expect(CONTRACT.events?.map(...)).toEqual(['click','mouseenter','mouseleave'])` 收到 `undefined` 失败；最小实现仅把 `*_EVENTS` 挂到 `*_CONTRACT.events` 即 GREEN。
- **样式与 i18n RED**：5 个样式组件 R5 在 `*_STYLES = []` 时实测样式 key 数组断言失败。样式组件的 i18n 轮 RED 分别为 Container/Flex/Grid 的 `.vamis-node` selector 缺失（实测 `['root']` vs 含 `.vamis-node`）、Panel `mobileUI` 缺失（`undefined`）与 SwitchContainer `.vamis-node` selector 缺失；非样式 3 组件（Grid2D/HBox/Wrapper）在 R5 各留一个真实运行时字段当轮引入（`rowGap`/`subFormMode`/`innerClassName`）跑出字段或 labelKey 缺失 RED。Container/Panel `CSS 类名` 组标题补 `__editorTitleKey` 收尾小切片也先跑出 2 条 `AssertionError: expected ... to contain 'CSS classes'` RED 再加键 GREEN。
- **A/B 升级 RED（8 次全实测）**：每单元在最终 B-only 字段/selector 写入 meta/locale **之前**先写并运行 `*-roundtrip.test.ts` 跑出断言 RED——Container/Flex/Grid/Grid2D/HBox/Wrapper B 的 `getPluginProperties` 数量少于期望（如 `3` vs `4`、`6` vs `7` 或属性名列表缺失），SwitchContainer B1 `.vamis-switch-container__body` CSS 字段 `0` vs `1`，Panel `.vamis-node` CSS 字段 `0` vs `1`；随后只做契约属性/selector 与词包的最小补充（不改面板布局代码）即转 GREEN。
- **净增测试统计**：共新增 **30** 个 `*.test.ts` 文件与 **3** 个 `-fixtures.ts` 辅助文件（`-fixtures.ts` 不计 i18n 守卫中文、不被 vitest 当测试收集；纯 code-highlight mock 夹具拆为独立的 `bl01-code-highlight-fixtures.ts` 避免 `vi.mock` 工厂引用 SFC 循环依赖）。30 个测试文件分布：`b-l01-pure-locales.test.ts` 1 个；container/flex/grid/switch-container/panel 各 4 个文件（共 20）；grid-2d/hbox/wrapper 各 3 个文件（共 9）。各文件测试数相加恰为新增 **53** 条：8 个契约类文件含基础 2 测，`-editor` 文件分别为 container 2、flex 2、grid 2、grid2d 3、hbox 3、wrapper 3、switch-container 1、panel 2，5 个 `*-styles-i18n` 各 2 测，8 个 `*-roundtrip` 各 1 测，纯守卫 1 测，合计 53；editor 全量文件数由 **141 → 171**、测试数由 **639 → 692**。

##### 8. 本 lane 已执行的门禁与验证结果（根 `pnpm test` 与 `build` 按指令留主代理）

| 命令 | 结果 |
|---|---|
| 逐轮定向 `pnpm vitest run src/<...>.test.ts`（8 单元各轮 RED→GREEN） | 全部最终 GREEN；过程失败均逐一定因（见上 TDD 记录），无遗留失败 |
| `pnpm --filter @maxid-open/vamis-editor test`（标准配置无排除、`maxWorkers:2`/`testTimeout:30000`；最终代码含组标题小切片后完整复跑，日志 `/tmp/vamis-bl01-verify/editor-full-final.log`） | **171 文件 / 692 测试全部通过**（G4 基线 141 文件/639 测试全保留；含 Action/Divider/InputText/G4 全部契约与 A/B、i18n guard、`contracts-pure-entry` 与 `panel-*`/`crud-appearance`/`theme-*` 守卫） |
| `pnpm typecheck`（根全仓 `vue-tsc --noEmit`） | **0 错误**（exit 0） |
| `auditEditorI18n`（同 `editor-i18n-guard.mjs` 逻辑，`editor-i18n-guard.test.ts` 已在全量中通过） | **0 错误**；硬编码中文总数 **2197 → 2160**，基线上限 `panel-metadata.ts` **826 → 789**（只降不升，`editor-i18n-baseline.json` 已同步 789），0 新增含中文文件、0 超基线文件 |
| `pnpm contract:plan` 后 `pnpm contract:plan:check` | 通过：155 项完整、Checklist/状态一致、漂移守卫 `found canonical 14`（原 6 + B-L01 8）、内建专用面板类型 18、属性/样式/事件 `266/18/41`、**运行时挂载待核 0 项**、`0` 错误 |
| `pnpm version:check` 与 `pnpm registry:check` | 通过（版本 `0.1.0-alpha.1` 十包一致；`163` 注册 / `145` 渲染器文件已同步） |
| `git diff --check` | 通过（exit 0） |
| Core 全量 `pnpm --filter @maxid-open/vamis-core test`（日志 `/tmp/vamis-bl01-verify/core-full.log`） | 运行时刻实测 **1414 passed / 9 failed（150 文件 148 过 2 失败）**——通过的 1414 恰等于 G4 基线 core **1414/1414** 全量（含 `package-boundary.test.ts`、`mock-brand.test.ts`、core 事件/locale/style 测试）。9 个失败逐一定因**全部来自外部并行 lane**且本 lane 未触碰：`__tests__/action-output-outcome.test.ts`（并行 lane 新未跟踪测试文件，8 测失败：`runActionWithOutcome is not a function` 与 `outputVar` 预期未实现）和 `__tests__/spec-layout.test.ts`（外部并行提交 `bcd7dcfd docs(pro)` 在 `docs/superpowers/specs/` 根目录新增 `2026-12-26-vamis-generic-flow-and-crypto-design.md` 但未同步 `spec-layout.test.ts` 根白名单，实测 29 vs 28）。运行后外部并行 lane 仍在继续修改 `actions/` 等文件；按要求未替外部 lane 修代码、未用排除掩盖失败，标准根 `pnpm test` 留主代理统一复核；**最新复探（21:05，外部 lane 实现与白名单修复后，`/tmp/vamis-bl01-verify/core-full-latest.log`）core 全量已转为 153 文件/1456 测全过（exit 0）**，最新 `pnpm typecheck` 复跑 **0 错误**（`/tmp/vamis-bl01-verify/typecheck-latest.log`） |
| SDK 受影响定向 18 文件 `vitest run`（`action-*-i18n`/`locale`/`button-events-contract-ui`/`custom-style-ui`/`formitem-runtime-locale`/`i18n*`/`input-text-runtime-locale`/`select-options-events` 等） | **18 文件 / 200 测试全部通过**（exit 0） |

##### 9. 真实浏览器矩阵与双站截图证据（均在 `/tmp/vamis-bl01-verify/`，不提交；未新增依赖）

1. **浏览器计算样式/事件/写回矩阵（`main.ts` + `run.mjs`，临时 Vite 端口 `5211` 在 `finally` 关闭，`lsof` 确认端口已释放）**：报告 `/tmp/vamis-bl01-verify/report.json` **51/51 通过，`pageErrors: []`**（exit 0）。明细：
   - 18 项纯运行时 `VamisRoot` `getComputedStyle` 断言：覆盖 Container 默认 `display:contents` 落 body/`wrapperBody:false` 外壳成盒/`section` 外壳与卸载 `<style>` 清理、Flex 3 态与 `mobile` 375px 覆盖、Grid 根与列嵌套 `themeCss` 分离、SwitchContainer 3 态与 3 selector、Panel 5 区域×5 态（25 个状态值全中）+ 5 个 selector 精确命中 + 卸载清理，以及 `grid-2d`/`hbox`/`wrapper` 无 themeCss 挂载（`styles: []`）下的真实盒模型 computed 值。
   - 8 项纯运行时真实鼠标 `page.mouse` 序列：8 个组件逐一完成“移入→移出→点击→移出”真实鼠标操作，每次操作对目标事件恰好 `+1`、其它事件不额外触发，`onEvent` toast payload 精确等于 `<type>\|<ev>\|<ev>\|<ev>`（证明 `dataSchema` 对应 `context.nativeEvent`），全程零重复触发。
   - 25 项真实浏览器 `VamisEditor` 断言：8 组件逐一验证契约来源 P/E/S 数量与 3 事件唯一、`buildPanelBody`/`Manager` 诊断全 `[]`；8 组件真实面板/样式控件写回画布并验证 DOM/计算样式及 undo/redo 精确恢复；8 组件挂载实例 `zh→en→zh` 字段/选项/只读文案与事件菜单英文 label 同步切换且 Schema JSON 完全不变；Panel 外观英文标签组（含 `CSS classes` 组标题）实测命中。截图 `screenshots/editor-container-appearance-zh.png`、`editor-panel-appearance-zh.png`、`editor-panel-appearance-en.png` 已逐张人工查看：中文外观显示契约样式组、`常规` 状态与字号控件及双 selector 编辑器（`根容器自定义样式`/`子内容自定义样式`）；英文外观显示 `Base style`、`Default` 状态、`Custom CSS`（`Root custom CSS`/`Panel child custom CSS`）与 `Header region style`；画布业务标题 `新编辑标题`、业务 `内项` 标签与 `确定` 文案保持中文业务值不翻译。画布左上蓝色选中工具条浮标部分遮挡选中标题是编辑器既有选中 chrome；左栏物料名称在 en 下仍为中文属既有物料数据基线，均非本批回归。
2. **双站同路径文档截图（`docs-shots.mjs` → `docs-screenshots.json` 与 `docs/*.png` 共 16 张，全部逐张人工查看）**：严格先循环拍完 Amis `http://localhost:8888/zh-CN/components/...` 8 张再循环拍 Vamis `http://127.0.0.1:5173/components/...` 8 张。当前 8888 监听进程为 `/Users/maxid/Develop/IdeaProjects/github/amis-r/node_modules/.bin/vite`（PID 30507，既有服务，本 lane 未重启或杀该进程；5173 亦为既有运行服务）。8 个 Amis URL 与 8 个 Vamis URL 均返回 HTTP 200：
   - 其余 7 个组件 Amis 文档 `h1` 与 Vamis 文档正文 `h1` **逐字一致**（`Container 容器`、`Flex 布局`、`Grid 水平分栏`、`Grid 2D 布局`、`HBox 布局`、`Panel 面板`、`Wrapper 包裹容器`）。逐张查看结果：Container 两侧基本用法同为灰边框内容盒 `'这里是容器内容区'` 与同类右侧目录（含 click/mouseenter/mouseleave 事件目录项），Vamis 多出本站进度 banner；Flex 两侧基本用法同为蓝/绿/红三色块水平居中排布且子节点水平分布示例排布一致；Grid 两侧 2 栏绿蓝均分与 3 栏绿蓝红均分比例一致；Grid2D 两侧基本用法彩色格子 `x/y/w/h` 跨格位置一致，Vamis banner 明示 `余 themeCss` 与本契约空样式边界吻合；HBox 两侧基本用法两列深色横条均分与第二行 `w-md` 半宽蓝条布局比例一致（Amis 截图首行右半条内文字未显示，Vamis 显示 `Col B`，属文档活示例文本皮肤既有细节，运行时 SFC 未改）；Panel 两侧 `'面板标题'` 灰头 + `'面板内容'` 盒结构与底部按钮面板结构一致，Vamis TOC 覆盖色档/区域类名/子表单模式/折叠/自定义皮肤；Wrapper 两侧带淡边框内边距内容盒 `'内容'` 与 `动态获取` 段落一致（Vamis banner 明示 Amis 无 `themeCss`）。两侧可见差异均为文档站外壳与文档自身文字编排，非运行时组件回归。
   - **`switch-container` 的 Amis 路由缺口（如实记录不虚称双站正文一致）**：Amis 源码仓存在 `docs/zh-CN/components/switch-container.md` 独立文档文件，但 `examples/components/Components.tsx`（`../amis` 与正在运行的 `amis-r` 两份源码核对一致）**没有注册 `switch-container` 路由**，侧栏也未收录该条目。实测 Amis 8888 同路径 `/zh-CN/components/switch-container` HTTP 200 但 `h1` 为空、正文区为空白（截图 `docs/amis-switch-container.png` 仅侧栏与顶栏）。Vamis 5173 同路径 `/components/switch-container` 正常渲染 `switch-container 状态容器` 完整文档页与状态切换示例（截图 `docs/vamis-switch-container.png`）。该 Amis 站点路由缺口如实记录，未越权修改对照仓。`switch-container` 的运行时能力已在浏览器矩阵独立实测通过。
3. **编辑器面板变化核对说明**：本批只改编辑器元数据/面板布局（8 个组件运行时 SFC 未改），Amis 对照站是文档/演示站非 Vamis 编辑器，不存在与 Vamis 逐像素相同的右栏面板页；因此按规则核对对应组件 Amis/Vamis 文档同路径（验证组件运行时活示例外观未因契约迁移改变），并用真实浏览器编辑器截图与 51 项浏览器矩阵验证 Vamis 新面板控件、状态选择器、selector 编辑器、写回画布计算样式与双语变化。本批未改运行时静态 schema 或全局 token，按 `.cursor/rules/compare.mdc` 批次档口径未机械重跑 `compare`。

**最终门禁与单元验收**：标准根 `pnpm test` **3468/3468** 通过（formula 185、core 1456、pro 22、editor 692、SDK 1113），`pnpm typecheck` **0**，`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。§6 八行已同步为 `已完成`，§7.4.2 `unit:container`/`unit:flex`/`unit:grid`/`unit:grid-2d`/`unit:hbox`/`unit:panel`/`unit:wrapper`/`unit:switch-container` 与 B-L01 八项 Checklist 全部勾选，§7.3 收口日期为 2026-12-26。下一阶段为 B-L02。

#### B-L02 折叠/页签/门户/分页 5 实施单元 / 6 canonical 审计与验收记录（2026-12-26，已完成）

**范围、canonical 与边界**：本批覆盖 `CCP-003`（`collapse/collapse-group` 一行双 type，生成器 `unitKey` 为 `collapse+collapse-group`，最终验收 ID `unit:collapse+collapse-group`）、`CCP-012`（`tabs`）、`CCP-014`（`portlet`）、`CCP-009`（`pagination`）、`CCP-010`（`pagination-wrapper`）。**建 6 份独立 canonical 契约**而非 5 份：`COLLAPSE_CONTRACT`（`contract.type: 'collapse'`，`Collapse.vue`）、`COLLAPSE_GROUP_CONTRACT`（`type: 'collapse-group'`，`CollapseGroup.vue`）、`TABS_CONTRACT`（`tabs`，`Tabs.vue`）、`PORTLET_CONTRACT`（`portlet`，`layout/Portlet.vue`）、`PAGINATION_CONTRACT`（`pagination`，`Pagination.vue`）、`PAGINATION_WRAPPER_CONTRACT`（`pagination-wrapper`，`layout/PaginationWrapper.vue`），各自同置 `<Component>.meta.ts`/`<Component>.locale.ts`（`pagination`/`collapse`/`collapse-group`/`tabs` 在 `renderers/`，另两份在 `renderers/layout/`），全部以唯一 `contract.type` 加入 `DEFAULT_ENTRIES` 并经 `@maxid-open/vamis/contracts` 纯导出。`pagination` 在 `RENDERER_DEFS` 的静态 alias 为 `['pager']`，契约索引按现有 canonical 策略将 `pager` 解析到 `canonicalType: 'pagination'`，但不把 `pager` 列入 `scenarioTypes` 也不加 `PANEL_ALIASES`（详见事件与面板边界）。

**最终门禁与单元验收**：标准根 `pnpm test` **3552/3552** 通过（formula 185、core 1485、pro 26、editor 729、SDK 1127），`pnpm typecheck` **0**，`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。§6 五行已同步为 `已完成`，§7.4.2 五个最终单元与 B-L02 八项 Checklist 全部勾选，§7.3 收口日期为 2026-12-26。组件 TODO 百分比与 Amis 对齐完成度未动，下一阶段为 B-F01。

**开工与迁移前真实右栏实测（基线存档 `/tmp/vamis-bl02-verify/fallback-audit.json`，用 Vite SSR 调真实 `hasDedicatedPanel`/`buildPanelBody`/`buildFallbackPanelBody`/`EditorManager`/`resolveEditorEvents`）**：
- `pagination` 虽在 `paletteGroups` 但无专用 builder，右栏由 `PalettePlugin.panelFor` 提供：迁移前属性页**只有通用 `className` 与 `状态` 组 `visible`/`visibleOn`**（`total`/`perPage`/`mode` 等业务字段在真实编辑器右栏一个都没有；直接 `buildFallbackPanelBody` 非调色板路径才会按 schema 已有标量键给 `total/perPage` 两个 `input-number` 与 `mode` `input-text`）。
- `portlet` 与 `pagination-wrapper` 走 `FallbackMetadataPlugin` 动态标量 fallback：只把 schema 当前已写顶层原始标量渲成 `input-text`/`input-number`/`switch`（如 `position` 给英文键名 `position` 的文本框、`perPage` 给数字框），未写入 schema 的运行时字段不出现，`body`/`tabs` 等数组不显示，外观页是通用 5 字段。
- `pager` 同非专 fallback；`collapse`（原 builder 手写 6 控件 + 2 外观类文本）、`collapse-group`（手写 4 控件）、`tabs`（手写 12 字段 + 外观手写类/3 个无状态 `themeColorField`）为原专用 builder 但含手写清单。
- 迁移前 6 个 type 的 `Manager.getPluginEvents`（`includeGeneric:false`）均为 `undefined`，`eventsForType` 与 `resolveEditorEvents(includeGeneric:true)` 均为 `generic` 3 鼠标事件；`pluginStyles` 均为 `null`。迁移后 `pagination`/`portlet`/`pagination-wrapper` 成为专用面板：palette 内 `pagination` 由 `PalettePlugin`（`contractPanelLayout:true`）使用，非 palette 的 `portlet`/`pagination-wrapper` 由 `registerPanelOnlyPlugins` 的 `PanelOnlyPlugin`（`disabledRendererPlugin:true`、`contractPanelLayout:true`）使用，`Manager` 双路径诊断全 `[]`（已在 Vitest 与真实 Chromium `VamisEditor` 双重验证）。

**非契约 owner 与公共槽位总则（6 canonical 一致且 `NON_PROPERTY_FIELDS` 与 `properties` 键严格零交集）**：各 `*_NON_PROPERTY_FIELDS`（结构 `{owner, reason}` 并经 `contracts` 纯导出）记录 `type`、`id`、`className`、`style`、`themeCss`、`wrapperCustomStyle`、`onEvent`、`visible`/`visibleOn`（公共 `状态` 组 `visible` 保留 `pipeIn(v!==false)`/`pipeOut(v?undefined:false)`、`visibleOn` label `条件`）。顶层 `className` 一律落 `SchemaRenderer` 外层 `.vamis-node`，外观保留通用 `formItemAppearance()`/`appearanceBody()` 非契约 `className`/`style.width`/`style.height`/`style.background`/`style.color` 槽位（`tabs`/`collapse` 等均为非 `STRUCTURED_APPEARANCE_TYPES`，满足 `panels.test.ts` 外观槽位断言）。`style` 的挂载层逐组件核清：`pagination`/`collapse`/`collapse-group`/`pagination-wrapper`/`tabs` 的 `RENDERER_DEFS` 无 `styleToComponent`，内联 `style` 由外层 `.vamis-node` `nodeStyle` 承接；**`portlet` 有 `styleToComponent: true`**，`Portlet.vue:58,160` 自行用 `resolveInlineStyle` 把 `style` 绑到内层根 `div[data-vamis-portlet]` 而 `.vamis-node` 不重复写内联样式（Chromium `getAttribute('style')` 与 `.vamis-node` 对比实测通过）。`themeCss`/`wrapperCustomStyle` 在 5 个无 `useCustomStyle` 组件上均记为「无运行时挂载，原值透传深等保真」。组件 `doAction` 支持（`collapse` `expand/collapse`、`tabs` `changeActiveKey/deleteTab`）在运行时经 `scoped` 注册表真实生效并已测试，但 editor `Manager.getPluginActions` 原本就无这 6 个组件的内建 `plugin.actions` 列表，契约 `actions` 亦未接入 editor 动作选择器，故本批不为 `contract.actions` 声明无法被编辑器消费的条目，仅在审计中记录 `doAction` 验证结果。

##### 1. 属性逐字段核对表（共 87 项：66 `auto` + 20 `custom` + 1 `readonly`；词包每语言合计 230 键）

`defaultValue` 仅用于无条件 `!== false` 布尔项作 switch 显示提示（已实证不写 Schema、显式 `false` 不被覆盖），动态/env 回退一律不设静态 `defaultValue`。字符串 `auto` `input-text` 带 `__editorKeepEmptyString: true`（显式 `""` 写 Schema 保留，运行时按动态回退处理）；带 options 的 string `auto` 默认 `select`，布局 ref 需要清除回默认时传 `clearable: true`（清空经 `convertPanelWriteValue` 写 `undefined` 删键）。`custom` 无 `customField` 时渲 `contract-property-readonly`（用 `fieldName` 而非 `name`，不进 `ValueHost`/`pipeIn`/`pipeOut`/历史，按钮真实打开当前节点 YAML 源码，对象/数组深等不字符串化）；`custom` 配 `customField` 时字符串/有限数字可编辑、对象/数组/布尔/`null` 当前值自动回落只读卡。

**CCP-010 `pagination-wrapper`（9 项 = 8 auto + 1 custom；词包 zh/en 各 26 键；`PAGINATION_WRAPPER_LOCALES` 含合并运行时占位键）**
出处：`PaginationWrapper.vue:20-58` 与 `core/utils/pagination-wrapper.ts`（`paginationWrapperInputName/OutputName/PerPage/Position/Items/LastPage/Slice/Locals/PagerSchema`）；Amis `renderers/PaginationWrapper.tsx`（`inputName/outputName/perPage` + `mode/maxButtons/showPageInput` 透传说明）与 `docs/zh-CN/components/pagination-wrapper.md`（Amis 属性表 `position: top/bottom/none` 默认 `top`、`perPage` 默认 `10`、`showPageInput` 默认 `false`、`maxButtons` 默认 `5`）。非种子但运行时真实读取的 `mode`/`ellipsisPageGap` 等全部核清：`paginationWrapperPagerSchema` 把 `mode`/`ellipsisPageGap` 直接传给内嵌 `pagination`，`maxButtons != null` 才传 `maxButtons`，`rec.showPageInput` 为真才置 `showPageInput: true`。

| 字段 | 运行时读取点 / Amis | valueType / edit / 默认与 options | 面板槽位与写回测试点 | zh · en label（`PaginationWrapper.property.*`） |
|---|---|---|---|---|
| `body` | `asArray(schema.body)`（:35）；Amis `body` | `schema` / `custom` | `pagination-wrapper-body` ref → 只读卡；YAML 源码深等原数组，不写历史；空时显示运行时 `请配置内容` | 分页内容 · Pagination body |
| `perPage` | `paginationWrapperPerPage` → `paginationPerPage` 默认 10（>0 否则 10）；Amis `perPage` | `number` / `auto`（无 `defaultValue`） | `pagination-wrapper-paging` ref → `input-number`（G1 适配 `precision:10`，Schema 写数值；显示 `5.0000000000` 而 Schema 为数值 `5`，已核）；写 `4`/`0`/清空删键 undo/redo 实测 | 每页条数 · Items per page |
| `position` | `paginationWrapperPosition`：仅 `bottom`/`none` 有效否则 `top`；Amis `position` | `string` / `auto`（options `top/bottom/none`，无 `defaultValue`） | ref `clearable:true` → `select`；选「底部」后 `[data-vamis-pagination-wrapper]` 末子元素为 `[data-vamis-pagination-wrapper-pager]`，undo 回顶部首子元素；未知枚举不覆盖 | 分页位置 · Pagination position |
| `inputName` | `paginationWrapperInputName` 非空字符串否则 `'items'`（:32，`readPath` 支持点路径/`[n]`） | `string` / `auto` | `pagination-wrapper-data` ref → `input-text`；写 `rows`/`""` 与 undo 实测（`""` Schema 保留而运行时回退 `items`） | 输入字段名 · Input field name |
| `outputName` | `paginationWrapperOutputName` 非空字符串否则 `'items'`（:33，`paginationWrapperLocals` 下发 `[outputName]`） | `string` / `auto` | `pagination-wrapper-data` ref → `input-text`；Schema 保留与 YAML 深等实测 | 输出字段名 · Output field name |
| `showPageInput` | `if (rec.showPageInput) pager.showPageInput = true` → 内嵌 `paginationLayout` 追加 `go` 跳页输入（`PaginationWrapper` 属性表 `showPageInput`） | `boolean` / `auto`（无 `defaultValue`） | `pagination-wrapper-paging` ref → `switch`；点击写 `true` 使内嵌 `[data-pagination="go"]` 渲染并 undo/redo | 显示跳页输入 · Show page jump input |
| `maxButtons` | `rec.maxButtons != null` 才透传内嵌 → `paginationMaxButtons`（默认 5，`>0`） | `number` / `auto`（无 `defaultValue`） | `pagination-wrapper-paging` ref → `input-number`；数值写回/undo 与 Schema 类型断言 | 最大页码按钮数 · Maximum page buttons |
| `mode` | `paginationMode(schema)`：`simple` 否则 `normal`，透传内嵌 `pagerSchema.mode` | `string` / `auto`（options `normal/simple`） | ref `clearable:true` → `select`；改 `simple` 后内嵌 `data-mode="simple"` | 分页模式 · Pagination mode |
| `ellipsisPageGap` | `paginationEllipsisGap`（默认 5，`>=1`）透传内嵌 | `number` / `auto`（无 `defaultValue`） | **不进布局 ref**，自动收集进 `other-properties` 恰 1 次（也是 A/B B-only 位）；写 `9` undo 回 `7` 实测 | 省略号跳页间隔 · Ellipsis page gap |

`disabled` 不在 `DISABLED_PANEL_TYPES` 且 `PaginationWrapper.vue` 不消费，记入 NON_PROPERTY；内嵌分页的 `activePage`/`total`/`lastPage` 等由内嵌器 schema 根据本地 `page`/`lastPage`/`perPage` 生成，不伪报为 wrapper 顶层字段。内嵌 `Pagination` 由 `<Pagination :schema="pagerSchema" @page-change="onPageChange">` 直接挂载（不经子 `SchemaRenderer` 包 `.vamis-node`），`pagerSchema` 不含 `onEvent`，内嵌 `change` 只走 Vue `page-change` 更新 wrapper 本地 `page`/`perPage`（SDK 与 Chromium 实测点击内嵌第 2 页切片从 `甲/乙` 变 `丙` 且 wrapper `onEvent.change` 0 次）。

**CCP-009 `pagination`（19 项 = 17 auto + 2 custom；词包 zh/en 各 42 键；静态 alias `pager` 共用 canonical 属性索引）**
出处：`Pagination.vue:45-183` 与 `core/utils/pagination.ts`（`paginationMode/Size/ActivePage/PerPage/LastPage/MaxButtons/EllipsisGap/PerPageAvailable/Layout/PagerItems/TotalText/Num`）；Amis `renderers/Pagination.tsx` 与 `plugin/Pagination.tsx:85-315`（`mode` button-group `normal/simple`、`layout` combo 含 `total/perPage/pager/go` 四项——插件 `layoutOptions` 原文 `perPage` 而 Vamis `paginationLayout` 认 `perpage` 小写后过滤有效部件，按 Vamis 运行时真实值域记录、`perPageAvailable`、`perPage`、`maxButtons`、`ellipsisPageGap`、`size`；Amis 插件注释掉的 `hasNext/activePage/lastPage/total/showPerPage` Vamis 运行时仍真实消费故入契约）与 `docs/zh-CN/components/pagination.md`。

| 字段 | valueType / edit / 默认与 options | 运行时语义（`core/utils/pagination.ts` 与 `Pagination.vue` 行号） | 面板槽位与写回验证 | zh · en label |
|---|---|---|---|---|
| `mode` | `string`/`auto`，options `normal/simple`，无 `defaultValue` | `mode === 'simple' ? 'simple' : 'normal'`（:38；`data-mode` 与 `mode==='simple'` 分支切换） | `pagination-mode` ref `clearable:true` → `select`；Chromium 真实点选「简约分页」`data-mode` 变 `simple` 并 undo/redo | 分页模式 · Pagination mode |
| `size` | `string`/`auto`，options `sm/md` | `size === 'sm' ? 'sm' : 'md'`（:50）→ 根 `data-size` | `pagination-mode` ref `clearable:true` → `select` | 分页尺寸 · Pagination size |
| `perPage` | `number`/`auto`，无 `defaultValue` | `resolvedNum(schema.perPage, paginationPerPage(schema))`（:65）——`resolvedNum` 直接调 `paginationNum` 对数值 `0` 原样返回 `0`（不经 `>0` 回退 10） | ref `input-number`；写 `20` Schema 数值 `20` 且 `lastPage=5` 页码钮 5 个；写 `0` Schema 保留 `0` 且运行时 `lastPage` 退为 1（见注） | 每页条数 · Items per page |
| `total` | `number`/`auto` | `resolveValue` 后 `paginationLastPage` `total && perPage` 时 `Math.ceil(total/perPage)`；`totalText` 优先显 `共 N 条`（:73-104） | `pagination-pages` ref `input-number` | 总条数 · Total items |
| `lastPage` | `number`/`auto` | `paginationLastPage` 在无 `total` 时用 `paginationNum(lastPage)` | ref `input-number` | 总页数 · Last page |
| `activePage` | `number`/`auto` | `syncFromSchema`（:64）：`schema.activePage ?? schema.value` 经 `resolveValue` 后 `paginationNum`，初始 `>0` 否则 1；`activePage:null` 在面板回落只读卡不字符串化 | `pagination-pages` ref `input-number`（`null` 当前值实测只读卡） | 当前页码 · Active page |
| `value` | `number`/`auto` | `props.schema.activePage ?? props.schema.value`（:64）作为 `activePage` 缺省回退 | ref `input-number` | 页码默认值 · Default page value |
| `showPerPage` | `boolean`/`auto` | `paginationLayout`：`rec.showPerPage && !list.includes('perpage')` 时 `unshift('perpage')`（非 mobileUI 时渲染 `PaginationPerPage`） | `pagination-widgets` ref `switch` | 显示每页条数切换 · Show per-page selector |
| `showPageInput` | `boolean`/`auto` | `paginationLayout`：`rec.showPageInput` 时追加 `go`（非 mobileUI 渲染 `[data-pagination="go"]` 跳页输入） | `pagination-widgets` ref `switch` | 显示跳页输入 · Show page jump input |
| `hasNext` | `boolean`/`auto` | `Boolean(schema.hasNext)`（:53）：`lastPage` 计算与 next 禁用判断回退（无 `lastPage` 时 `lastPage=activePage+1`，`page>=lastPage && !hasNext` 禁 next） | `pagination-widgets` ref `switch` | 还有下一页 · Has next page |
| `layout` | `array`/`custom` 只读 | `paginationLayout`（:107）：数组或逗号字符串转小写数组，保证含 `pager` 并合并 `showPerPage/showPageInput`，再过滤有效部件 `pager/perpage/total/go` | ref → 只读卡 + YAML 源码数组深等（默认未给 `layout` 时只有 `pager` 不含 `total`，测试夹具已核实） | 分页部件顺序 · Pagination layout widgets |
| `perPageAvailable` | `array`/`custom` 只读 | `paginationPerPageAvailable`（:101）：数组中非零数字项过滤，非空才用否则 `[10,20,50,100]` | ref → 只读卡 + YAML 源码深等 | 每页条数选项 · Per-page options |
| `disabled` | `boolean`/`auto`，无 `defaultValue` | `locked = isDisabled(schema, data)`（:52，`schema.disabled===true` 或 `disabledOn` 表达式）→ `emitChange` 首行 `if (locked) return`（0 派发 0 更新）；根加 `.disabled` 类与输入禁用 | **不进布局 ref** 自动收集恰 1 次（`pagination` 不在 `DISABLED_PANEL_TYPES` 故状态组无重复 `disabled`）；切 `true` 点 next 0 `change`，切回 `false` 点 next 1 `change` | 禁用分页 · Disable pagination |
| `mobileUI` | `boolean`/`auto`，无 `defaultValue` | `props.schema.mobileUI ?? env.mobileUI === true`（:54）→ `data-mobile` 与 mobile 分支 `prev/simple/next` 及 `[data-pagination="simple-input"]` | 自动收集 `switch`；写 `true` 画布 `data-mobile="true"` 且渲染 simple input，undo 回显式 `false` | 移动端模式 · Mobile UI |
| `maxButtons` | `number`/`auto` | `paginationMaxButtons`（`>0` 否则 5）控制页码按钮数与省略号布局 | `pagination-mode` ref `input-number`；写 `7` Schema 数值 7 | 最大页码按钮数 · Max page buttons |
| `ellipsisPageGap` | `number`/`auto` | `paginationEllipsisGap`（`>=1` 否则 5）控制点省略号跳页跨度 | `pagination-mode` ref `input-number`；写 `3` 删键恢复动态默认（`undefined`）undo/redo | 省略号跳页间隔 · Ellipsis page gap |
| `name` | `string`/`auto` | `props.schema.name`（:63,123）表单字段名：`syncFromSchema` 经 `field.getValue(name)` 读值、提交后 `field.setValue(name, next)` 写页码（非 Form 时 `useFieldValue` 走 scope `getByPath`/`set`） | 自动收集 `input-text`；写 `pageNum` undo 删键实测 | 页码绑定字段名 · Page field name |
| `popOverContainerSelector` | `string`/`auto` | 传给 `PaginationPerPage` `:pop-over-container-selector`（:237），后者透传选择器浮层容器 | 自动收集 `input-text`；写 `.biz-pop-container` 实测 | 每页下拉容器选择器 · Per-page popover selector |
| `buttonType` | `string`/`auto`，options `icon/text`，无 `defaultValue` | `schema.buttonType === 'text' ? 'text' : 'icon'`（:55）→ `data-button-type` 与 prev/next 内层 `<span>{{env.translate(...)}}</span>` 文字 vs `<VamisIcon>` 图标（:198-199,223-224） | **不进布局 ref**（P-R6 A/B 轮才入 meta，B 仅改 meta/locale 自动收集，面板代码零改动）；B1 选「文字按钮」画布 `data-button-type="text"` 且 prev 文字为 `上一页` | 翻页按钮形态 · Pager button type |

`perPage: 0` 特殊真实行为备注（不改运行时代码，已实测记录）：`paginationPerPage` 有 `>0` 保护，但 `Pagination.vue` `resolvedNum` 用 `paginationNum(value) ?? fallback` 而 `paginationNum(0)` 返回数值 `0`，随后 `paginationLastPage` 的 `if (total && perPage)` 因 `perPage` 为 `0` falsy 跳过按 total 计算，回退到 `activePage`（本例 1）故 `lastPage=1`；Schema 中数值 `0` 完整保留且不被面板覆盖。`disabledOn` 表达式通道记入 NON_PROPERTY 归 core `isDisabled`。`PAGINATION_LOCALES` **不含** core 已有 `Pagination.prev/next/goto/go/select/totalCount/totalPage` 任何键（单源验证断言通过）。

**CCP-003 canonical A：`collapse`（16 项 = 10 auto + 6 custom；词包 zh/en 各 38 键；`disabled` 归公共状态组）**
出处：`Collapse.vue:33-207` 与 `core/utils/collapse.ts`（`standaloneCollapsed/collapseItemKey/collapseBodyMounted/collapseFieldSetEnabled`）；Amis `renderers/Collapse.tsx`（`title/header/collapsed/active/disabled/showArrow/collapsable/expandIcon/expandIconPosition` 及 `handleCollapseChange` 164 行附近的 change→toggle 顺序）与 `plugin/Collapse.tsx:59-264`（`change/expand/collapse` 三事件与 `header/showArrow/collapsable` 等面板项；Amis `themeCss` 在 Vamis `Collapse.vue` 未接 `useCustomStyle`，故不声明）。种子另有 `label`/`key`/`body`/`headingClassName`/`bodyClassName` 与非种子 `mountOnEnter`/`unmountOnExit`/`enableFieldSetStyle` 全部逐项覆盖。

| 字段 | valueType / edit / 默认与 options | 运行时语义与默认值 | 面板槽位与写回验证 | zh · en label |
|---|---|---|---|---|
| `collapsed` | `boolean`/`auto`，无 `defaultValue` | `standaloneCollapsed`：`collapsed===false \|\| active===true` 则展开，否则默认 `true`；`watch([collapsed,active])` 非分组时同步 `localCollapsed` | `collapse-behavior` ref `switch`；Schema 无键时开关未勾选且不落键，初始折叠态由运行时算 | 默认折叠 · Collapsed by default |
| `collapsable` | `boolean`/`auto`，`defaultValue: true` | `schema.collapsable !== false`（:34）；为 `false` 时 `collapsed` 强制 `false` 展开且 `setCollapsed` 早退、箭头隐藏 | ref `switch` 提示 checked true 而 Schema 无键不写历史；点开关写 `false` 后画布强制 `aria-expanded="true"` 且点 header 不再切换 | 可折叠 · Collapsable |
| `showArrow` | `boolean`/`auto`，`defaultValue: true` | `schema.showArrow !== false` 且 `collapsable` 才渲染 `.vamis-collapse__arrow`（:234） | ref `switch` 写 `false` 箭头 DOM 消失、undo 恢复 | 显示箭头 · Show arrow |
| `title` | `schema`/`custom`，ref `customField` input-text `__editorKeepEmptyString:true` | `headerNode = header ?? title ?? label`（:59）；字符串/数字 `filterTpl` 模板求值显示，对象走 `<SchemaRenderer>`，原始 Schema 保留模板串不求值回填 | `collapse-header-body` ref：字符串输入（`模板 ${bizName} 原文` 原样入 Schema）写画布标题、undo/redo；`title` 为对象 Schema 时 `buildPanelBody` 该 ref 自动回退只读卡不字符串化；`title:false` 时 `headerNode` 为 `false` 而 `headerText` 非字符串/数字回退默认文案（真实行为记录） | 标题 · Title |
| `header` | `schema`/`custom`，ref `customField` input-text | 优先级最高的 `headerNode`（`??` 语义：`header` 非 `null/undefined` 即优先于 `title`）；对象 Schema 回退只读卡 | ref 同 `title`；`header:'字符串头'` 实测为可编辑 `input-text` 而对象标题只读 | 自定义头部 · Custom header |
| `label` | `schema`/`custom`，ref `customField` input-text | 第三顺位标题来源（`header ?? title ?? label`） | ref 同 `title`（对象回退只读卡） | 标题别名（label） · Label fallback |
| `key` | `string`/`custom`，ref `customField` `pipeOut: numericStringOut` | `collapseItemKey(schema, 0)`（:33）：`key` 非空时 `String(key)` 作组内识别 key，缺省 `'0'`（分组 `items` 归一化也读子项 `item.key`） | ref `input-text` 数字/字符串分流：`key:0` 数值 `0` 编辑 `'0'` 回 number `0`，字符串键原样保留；A/B 中 `key:0` 数字类型保真 | 面板标识 key · Panel key |
| `body` | `schema`/`custom` 只读 | `asArray(props.schema.body)`（:71）在 `.vamis-collapse__body` 内逐个 `<SchemaRenderer>` 渲染 | ref → 只读卡（`fieldName` 无 `name`）+ YAML 源码 | 折叠内容 · Collapsed body |
| `expandIcon` | `schema`/`custom` 只读 | `schema.expandIcon \|\| group?.expandIcon.value`（:57），有值时 `.vamis-collapse__arrow--custom` 内渲染 `<SchemaRenderer>` | ref → 只读卡不字符串化（分组 fallback 边界记录） | 自定义展开图标 · Custom expand icon |
| `expandIconPosition` | `string`/`auto`，options `left/right` | `props.schema.expandIconPosition \|\| group?.expandIconPosition.value` 为 `'right'` 时 header 加 `is-icon-right`（:53-56） | ref `clearable:true` → `select`；子项或继承组 position 均为 `'right'` 时 header `is-icon-right` 实测 | 箭头位置 · Arrow position |
| `active` | `boolean`/`auto`，无 `defaultValue` | `active === true` 使 `standaloneCollapsed` 初始展开（`watch` 亦响应变化） | ref `switch`；点击后 `m.schema.active===true` 且 header `aria-expanded="true"`，undo 删键恢复折叠 | 默认展开（active） · Active by default |
| `mountOnEnter` | `boolean`/`auto`，无 `defaultValue` | `schema.mountOnEnter === true`（:74）：关闭初态未打开过 `collapseBodyMounted` 为 false 不渲染 wrapper；首次展开后挂载，`unmountOnExit:false` 时收起保留 | ref `switch`；懒挂载实例初始 DOM 无 `.vamis-collapse__wrapper`，展开后挂载，收起（未开 `unmountOnExit`）仍在 DOM | 首次展开才挂载 · Mount on first enter |
| `unmountOnExit` | `boolean`/`auto`，无 `defaultValue` | `schema.unmountOnExit === true`（:75）：退场 `leaving` 期间保留 DOM，200ms 高度过渡结束后销毁 | **不进布局 ref**（A/B 轮才入 meta，自动收集进 `other-properties` 恰 1 次，面板代码零改动）；B1 写 `true` 并收起后 wrapper 从 DOM 移除，undo/redo 精确 | 收起后卸载 · Unmount on exit |
| `headingClassName` | `string`/`auto` | `String(schema.headingClassName \|\| '')` 挂 `.vamis-collapse__header` button（:72,225） | 外观 `标题区样式` 组（`__editorTitleKey: Collapse.group.headingStyle`）ref → `input-text`；写 `biz-heading-cls` header classList 命中并 undo（`crud-appearance` 分组断言原样通过） | 标题区类名 · Header class name |
| `bodyClassName` | `string`/`auto` | 挂 `.vamis-collapse__body` div（:73,254） | 外观 `内容区样式` 组 ref → `input-text`；写 `biz-body-cls` body classList 命中 | 内容区类名 · Body class name |
| `enableFieldSetStyle` | `boolean`/`auto`，`defaultValue: true` | `collapseFieldSetEnabled`：`false`/`0` 为 false，非空字符串走 `evalExpression`，缺省/`true` 为 true；还须真实 DOM 在 `.vamis-form` 内（`inFormDom`）且独立时（有组则用组 `enableFieldSetStyle`） | ref `switch`（提示 true 不落 Schema、写 `false` 保留）；当前值为 `'${fsEnabled}'` 表达式字符串时自动回退只读卡不字符串化 | FieldSet 风格 · FieldSet style |

`disabled` 不重复进契约：`collapse` 在 `DISABLED_PANEL_TYPES` 中，`commonStateGroup('collapse')` 在 `状态` 组提供唯一 `sw('disabled','禁用')`，`Collapse.vue:50` `locked = props.disabled === true \|\| props.schema.disabled === true` 消费（锁定 button `:disabled` 且 `setCollapsed` 早退）。`name` 在 `Collapse.vue:198-203` 用于 `scoped` 组件动作注册别名（非表单 `field.setValue`），连同 `collapseName` 行为记入 NON_PROPERTY。

**CCP-003 canonical B：`collapse-group`（7 项 = 3 auto + 4 custom；词包 zh/en 各 25 键；与 `collapse` 完全独立 `contract.type`）**
出处：`CollapseGroup.vue:26-95` 与 `core/utils/collapse.ts`（`normalizeActiveKeys/toggleCollapse/collapseItemKey/collapseFieldSetEnabled`）；Amis `renderers/CollapseGroup.tsx`（`defaultProps` `enableFieldSetStyle:true`、`accordion`、`activeKey`）与 `plugin/CollapseGroup.tsx:74-321`（仅 `change` 事件、`accordion`/`activeKey`/`enableFieldSetStyle`/`expandIconPosition`/`expandIcon` 面板字段）。非种子 `accordions` 为运行时 `asArray(props.schema.body \|\| props.schema.accordions)`（:46）真实别名。分组自身**无内置固定文案**（只渲染子 `Collapse`，子标题走 `Collapse` 自身 i18n）。

| 字段 | valueType / edit / 默认与 options | 运行时语义与默认值 | 面板槽位与写回验证 | zh · en label |
|---|---|---|---|---|
| `accordion` | `boolean`/`auto` | `schema.accordion === true`（:26）：`normalizeActiveKeys` 最多取 1 个 key，`toggleCollapse` 手风琴切换 | `collapse-group-options` ref `switch`；开启后点未展开项只保留 1 个 `aria-expanded="true"`（点已开项自身收起得 0 展开亦实测为真实逻辑） | 手风琴模式 · Accordion mode |
| `expandIconPosition` | `string`/`auto`，options `left/right` | `schema.expandIconPosition === 'right' ? 'right' : 'left'`（:30-32）→ 组 class `icon-position-right` 并经 `provideCollapseGroup` 下发子项默认 `iconRight` | ref `clearable:true` → `select`；选「右侧」组根类与未单独指定 position 的子 header `is-icon-right` 同时生效（测试先 `setActiveId` 重选根节点避免画布点选子项后写到子面板） | 图标位置 · Icon position |
| `body` | `schema`/`custom` 只读 | `asArray(schema.body \|\| schema.accordions)`（:46），对象无 `type` 补 `collapse`，`key` 空补 `collapseItemKey`（或下标字符串），原始标量包 `{type:'collapse', key:String(i), body}` | ref → 只读卡；复杂子 Schema 数组保真。编辑器对空 `body` 会在预览克隆体注入区域占位（不写回 Schema），此时占位 `body` 优先于 `accordions` 是编辑器既有行为，已在审计与测试分离说明 | 子折叠器列表 · Child collapse items |
| `accordions` | `schema`/`custom` 只读 | 非种子运行时别名（`body` 为 falsy 时取 `accordions`；`body:[]` 为真值空数组时不回退） | ref → 只读卡；编辑器内验证 YAML 深等与业务 `body` 不被占位写入，纯 `VamisRoot`（无编辑器占位）验证 `accordions` 真实渲染子 `Collapse` 标题 | 子折叠器别名（accordions） · Accordions fallback alias |
| `activeKey` | `string`/`custom`，ref `customField` input-text `numericStringOut` | `normalizeActiveKeys(schema.activeKey, accordion)`：支持数组或标量并转 `string[]`（accordion 截 1）；`watch([schema.activeKey, accordion])` 同步 `activeKeys` | ref `input-text`：标量 `'1'`/数字输入转 number 并驱动对应默认索引子项展开、undo 恢复；当前值为数组 `['a','b']` 时自动回退只读卡，YAML 源码 `activeKey` 仍数组深等不字符串化 | 激活面板 key · Active panel key |
| `expandIcon` | `schema`/`custom` 只读 | `schema.expandIcon` 经 `provideCollapseGroup` 传给未自设 `expandIcon` 的子 `Collapse`（:29） | ref → 只读卡 + 源码保真 | 自定义展开图标 · Custom expand icon |
| `enableFieldSetStyle` | `boolean`/`auto`，`defaultValue: true` | `enableFieldSetStyle`（:33）：**无 `useForm()` 时恒 false**，在 Form 内时走 `collapseFieldSetEnabled`（缺省 true）→ 根 `data-fieldset="true"` | 自动收集进 `other-properties` 恰 1 次（G-R4 才入 meta/locale，自然 RED）；开关提示 true 不落 Schema、点写 `false`、undo 删键 | FieldSet 风格 · FieldSet style |

`mobileUI` 在 `CollapseGroup.vue:27` 只看 `env.mobileUI === true`（不读 `schema.mobileUI`），已记 NON_PROPERTY 防止假配置。

**CCP-014 `portlet`（12 项 = 9 auto + 3 custom；词包 zh/en 各 37 键；`styles: []`）**
出处：`layout/Portlet.vue:46-150` 与 `core/utils/portlet.ts`、`core/utils/tabs.ts`（`tabsFromSource/tabsInitialActive/tabKey/tabBody/tabTitle/tabDisabled/portletHideHeader/portletDivider/portletDescription/portletMountOnEnter/tabsUnmountOnExit/portletToolbarItems/portletTabsMode/portletTabUnmountOnExit`）；Amis `renderers/Portlet.tsx`（`defaultProps` `className:''/mode:'line'/divider:true` 与 `activeKey`、`tabsMode`、`tabs/source/toolbar/description/hideHeader` 等）与 `docs/zh-CN/components/portlet.md`。Amis `plugin` 目录无独立 Portlet 插件文件（已 grep 核实，故属性/事件以 Amis renderer 与文档表对照）。

| 字段 | valueType / edit / 默认与 options | 运行时语义与默认值 | 面板槽位与写回验证 | zh · en label（`Portlet.property.*`） |
|---|---|---|---|---|
| `tabsMode` | `string`/`auto`，9 options `line/card/radio/vertical/chrome/simple/strong/tiled/sidebar` | `portletTabsMode`：`tabsMode({ tabsMode: rec.tabsMode \|\| rec.mode }, data)` → `tabsMode`（`TAB_MODES` 9 项，非法回 `'line'`；空串退回 `rec.mode`）→ `data-mode` 与 `.vamis-tabs--<mode>` | `portlet-display` ref `clearable:true` → `select`（补齐旧种子只 10 字段缺的 9 模式全集）；选「卡片标签」画布 `data-mode="card"` 与类 `vamis-tabs--card` | 栏目样式 · Portlet tabs mode |
| `description` | `string`/`auto` | `portletDescription`：`null/false/''` → `''`，否则 `filterTpl(String(raw), data)` → `[data-vamis-portlet-desc]` | ref `input-text`；写 `'说明 ${bizTag} 模板'` 原模板串入 Schema、画布 `filterTpl` 后不残留 `${bizTag}` 字面量，undo 恢复 | 栏目描述 · Description |
| `hideHeader` | `boolean`/`auto` | `portletHideHeader` `=== true` → `data-header="hidden"` 且 `.vamis-tabs__nav` `v-if="!hideHeader"` 不渲染 | ref `switch`；切 true 导航 DOM 消失，undo 回初始显式 `false` 导航恢复 | 隐藏头部 · Hide header |
| `divider` | `boolean`/`auto`，`defaultValue: true` | `portletDivider`：`divider !== false` 默认 true；false 时 `data-divider="none"` 与 `.vamis-portlet__tabs--no-divider` | ref `switch` 提示 true 不落 Schema；切 false 分割线属性变化 | 显示头部分隔线 · Show header divider |
| `mountOnEnter` | `boolean`/`auto` | `portletMountOnEnter` `=== true` 默认 **false**（与 Tabs 默认 true 相反）：false 时 `visited` 预置全部 tab key | ref `switch`；未写时 Schema 无键且全部 pane 挂载（B1 初始 2 个 pane 实证） | 点中才挂载 · Mount on enter |
| `tabs` | `array`/`custom` 只读 | `tabsFromSource` 的模板数组 `tabsTemplates(schema)`（`tabs[i].body ?? tab` 内容、`title` 对象或字符串） | ref → 只读卡；含嵌套 `body`/`toolbar` 的栏目数组 YAML 源码深等不字符串化 | 栏目 tabs · Portlet tabs |
| `toolbar` | `array`/`custom` 只读 | `portletToolbarItems`（全局 `schema.toolbar` 与激活 tab 的 `tab.toolbar`）：对象缺省补 `type:'button', level:'link', size:'sm'`，字符串转 label | ref → 只读卡；YAML 数组深等 | 全局工具栏 · Global toolbar |
| `activeKey` | `string`/`custom`，ref `customField` `numericStringOut` | `tabsInitialActive`（`Portlet.vue:106` watch）：优先 `name` 绑定值（`tabsNamedValue`）再 `activeKey`（`hash`/`key` 优先于索引字符串，`tabsNormalizeActive` 支持 key 或索引回退），显式非空 `activeKey` 变化同步 `active` | ref `input-text`：写 `'sec-b'` 第二栏目激活，写 `'0'` Schema 数值 `0` 保留而 `tabsNormalizeActive` 索引回退到首 tab，undo 精确 | 初始/受控激活栏目 key · Active tab key |
| `tabsClassName` | `string`/`auto` | `resolveClassName` 挂内层 `.vamis-tabs` div（:55,166） | 外观 `CSS 类名` 组（`__editorTitleKey: Portlet.group.cssClass`）ref `input-text`；写类命中画布 | 栏目容器 CSS 类名 · Tabs container class |
| `linksClassName` | `string`/`auto`（种子漏列，prompt 补核） | `resolveClassName` 挂 `.vamis-tabs__links`（:56,180） | 同 `CSS 类名` 组 ref `input-text` | 标签栏 CSS 类名 · Links bar class |
| `contentClassName` | `string`/`auto` | `resolveClassName` 挂 `.vamis-tabs__content`（:57,231） | 同 `CSS 类名` 组 ref `input-text`；写 `my-portlet-content` 命中并 undo 删键 | 内容区 CSS 类名 · Content region class |
| `unmountOnExit` | `boolean`/`auto` | `tabsUnmountOnExit`（`=== true` 默认 false），`portletTabUnmountOnExit(tab, global)` 优先级 `tab.reload` 布尔 > `tab.unmountOnExit` 布尔 > 全局 | **不进布局 ref**（P-R6 A/B 轮才入 meta/locale，自动收集 `switch`）；B1 写 `true` 后点击切换栏目使旧 pane 从 DOM 卸载（2→1），undo/redo 恢复开关状态 | 切走卸载栏目 · Unmount on exit |

`mode`（`tabsMode \|\| rec.mode` 回退别名）、`disabled`（`Portlet.vue` 顶层不消费，tab 禁用经 `tabDisabled` 读 `tab.disabled`）均记 NON_PROPERTY；`style` owner 见总则 `styleToComponent:true`（已实测根 div 内联样式生效而外层 `.vamis-node` 不重复写 `background-color`）。

**CCP-012 `tabs`（24 项 = 19 auto + 4 custom + 1 readonly；词包 zh/en 各 62 键；3 顶层样式区域）**
出处：`Tabs.vue:62-710` 与 `core/utils/tabs.ts`（`TAB_MODES` 9 项与全部导出助手）；Amis `renderers/Tabs.tsx` 与 `plugin/Tabs.tsx:78-515`（插件 `events` `change`/`delete`、actions `changeActiveKey`/`deleteTab`、`tabsMode` 10 选项含 `value:''` 默认项 + `sidePosition`、`titleControlClassName`/`toolbarControlClassName`/`contentControlClassName` 外观，Tab 子项面板 `title/iconPosition/hash/unmountOnExit/panelControlClassName` 属子 tab 配置而非顶层）与 `docs/zh-CN/components/tabs.md`。

| 字段 | valueType / edit / 默认与 options | 运行时语义与默认值 | 面板槽位与写回验证 | zh · en label |
|---|---|---|---|---|
| `tabsMode` | `string`/`auto`，9 options（`line/card/radio/vertical/chrome/simple/strong/tiled/sidebar`） | `tabsMode`：`rec.tabsMode ?? rec.mode` 经 `resolveValue` 且在 `TAB_MODES` 内才用，否则 `'line'`（旧手写面板只有 6 项且漏 `strong/tiled/sidebar`） | `tabs-display` ref `clearable:true` → `select`；Chromium 真实点选「卡片」后 `data-mode="card"` 并 undo/redo | 展示形式 · Tabs mode |
| `sidePosition` | `string`/`auto`，options `left/right` | `tabsSidePosition`：`'right'` 否则 `'left'`，用于 `mode==='sidebar'` 时根类 `vamis-tabs--sidebar-<pos>` | ref `clearable:true` → `select`（布局 ref 显式放置一次） | 侧边位置 · Side position |
| `tabs` | `array`/`custom` | 模板选项数组 `tabsTemplates`（`tabs[i]` 嵌套 owner 见下）；专用编辑器 `list-items-editor` | **不进 `contractPropRef`**：在 `tabs-list` 组保留单个 `listItemsField('tabs', ...)` 并附 `__editorLabelKey: 'Tabs.property.tabs'`（标签双语），靠 `handWritten` 使 `autoCollect` 跳过不生成重复只读卡；全 panel/Manager 中 `tabs`（`name` 或 `fieldName`）恰 1 次且 `type` 为 `list-items-editor`（`panel-coverage` 原断言通过） | 选项卡 · Tabs items |
| `source` | `string`/`auto` | `tabsFromSource`：`source == null/false/''` 用 `tabs` 模板；否则 `resolveValue(source, data)` 为数组时把每个源数据作为 `__item` 复制模板生成 tab（`tabScope` 合并 `__item`） | ref `input-text`（placeholder `${tabs}`）编辑表达式字符串；当前值为数组时 `auto` 适配器判不可表示自动回退只读卡不字符串化 | 数据源 · Data source |
| `defaultKey` | `string`/`custom`，ref `customField` `pipeOut: numericStringOut` | `tabsInitialActive`（`tabs.ts:255`）：顺序 `name` 表单值 → `activeKey`（`tabsResolveActiveKey`）→ location hash（有匹配 key 时）→ `defaultKey` → 首项；`tabsNormalizeActive` 先匹配 key，否则整数下标索引回退 | ref `input-text`：直接 `pipeOut('2')` 为数值 2、`pipeOut('tab-a')` 为字符串、`activeKey.pipeOut('')` 为 `''`（`panels.test.ts:251-253` 原断言零修改通过）；编辑器写 `'1'` Schema 数值 1 并 undo 回字符串 | 默认激活项 · Default active key |
| `activeKey` | `string`/`custom`，ref `customField` `pipeOut: numericStringOut` | `tabsResolveActiveKey`（`rec.activeKey` 空/`''`/NaN 视为未指定）；`Tabs.vue:122-137` watch 在显式非空 `activeKey` 时更新 `active`；另有 `data.key` 与 `tabsNamedValue` watch（:139-162） | ref `input-text`；写 `'c'` 第三 tab 激活、undo 删键恢复 `defaultKey`；`0`/`''` 语义按 `tabsNormalizeActive` 与回退保留 | 激活项 · Active key |
| `toolbar` | `array`/`custom` 只读 | `asArray(schema.toolbar)`（:87）在 `[data-vamis-tabs-toolbar]` 内 `SchemaRenderer` 渲染，影响 nav `is-toolbar` 类 | ref → 只读卡 + YAML 源码；`toolbar` 非空时 `toolbarControlClassName` 元素在 DOM 可测 | 顶部工具栏 · Top toolbar |
| `closable` | `boolean`/`auto` | `tabClosable`：tab `closable === false` 隐藏、`true` 强制显示，否则看顶层 `closable === true`；关闭按钮带 core `Tabs.close` aria | `tabs-behavior` ref `switch`；写 `true` 出 3 个关闭钮且 aria `关闭`，点关闭只改本地 tab 数不改业务 `schema.tabs` 长度 | 可关闭标签 · Closable tabs |
| `addable` | `boolean`/`auto` | `schema.addable === true` → `.vamis-tabs__add` 按钮；`addTab` 向 `localTabs` 推 `{title: defaultTabTitle(...), tab:''}` 并激活本地 key，**不改 `props.schema.tabs`** | ref `switch`；开启并点按钮后本地链接数增加而业务 `tabs` 数组长度不变 | 可新增标签 · Addable tabs |
| `editable` | `boolean`/`auto` | `schema.editable === true` → dblclick tab link `startEdit` 显示 `[data-vamis-tabs-edit]` input（对象 `title` 跳过编辑），Enter/blur `commitEdit` trim 后写本地 tab 标题（不提交业务 Schema） | ref `switch`；开启后真实 dblclick 出输入框、设值 Enter 后输入框消失且标签文字更新 | 可编辑标题 · Editable title |
| `draggable` | `boolean`/`auto` | `useSortableDrag` `enabled: () => props.schema.draggable === true`：拖拽结束重排 `localTabs` 并经 `tabsRemapAfterReorder` 重映射 `active`/`visited` | ref `switch` 写 `true` 与 undo 实测 | 可拖拽排序 · Draggable order |
| `swipeable` | `boolean`/`auto` | `schema.swipeable === true` 且 `env.mobileUI === true`（`swipeEnabled`）时 pane touch 手势速度 >0.25 切相邻 tab 并走 `onSelect` | ref `switch` 写 `true`（env 门控记录） | 支持滑动切换 · Swipeable |
| `mountOnEnter` | `boolean`/`auto`，`defaultValue: true` | `tabsMountOnEnter`：`schema.mountOnEnter !== false` 默认 true（首次只挂激活项，`tabsVisitedKeys`） | ref `switch` 提示 checked true 而 Schema 无 `mountOnEnter` 键不落历史 | 点中才挂载 · Mount on enter |
| `unmountOnExit` | `boolean`/`auto` | `tabsUnmountOnExit` `=== true`；`tabUnmountOnExit` 单 tab 另有 `tab.reload` 布尔 > `tab.unmountOnExit` 布尔 > 全局回退 | ref `switch` 写 `true` | 切走卸载标签 · Unmount on exit |
| `collapseOnExceed` | `number`/`auto` | `tabsCollapseOnExceed`（有限正数 `floor` 否则 0）：`0` 表示 `tabsUseAutoOverflow` 自动溢出（按盒模型隐藏项进 `more`），正数 `n` 超 `n` 项时折叠后 `n-1` 项进固定 `more` | 自动收集 `input-number`；写数值 Schema 保留。Chromium 设 `collapseOnExceed:3` + 5 tab 实测 `.vamis-tabs__more` 点击展开 `.vamis-tabs__more-menu` 含 3 个隐藏项、点第 2 项后激活更多宿主项 | 超过数量折叠阈值 · Overflow collapse threshold |
| `linksClassName` | `string`/`auto` | `resolveClassName(schema.linksClassName, data)` 挂 `.vamis-tabs__links`（:85,727） | 外观 `CSS 类名` 组 `contractPropRef` → `input-text`（替换旧手写文本，组名计数不冲突） | 标签栏 CSS 类名 · Links class name |
| `toolbarClassName` | `string`/`auto`（非种子） | `resolveClassName(schema.toolbarClassName, data)` 挂 `.vamis-tabs__toolbar`（:88,836） | `CSS 类名` 组 `contractPropRef` → `input-text` | 工具栏 CSS 类名 · Toolbar class name |
| `contentClassName` | `string`/`auto` | `resolveClassName(schema.contentClassName, data)` 挂 `.vamis-tabs__content`（:86,844） | `CSS 类名` 组 `contractPropRef` → `input-text` | 内容区 CSS 类名 · Content class name |
| `addBtnText` | `string`/`auto` | `tabsAddBtnText`：`addBtnText` 非空白字符串用原文，否则默认 `'新增'`（对齐 Amis `defaultProps.addBtnText='新增'` 注释“不好改翻译”，作为非翻译默认审计保留） | 自动收集 `input-text`；写 `'加一页'` 按钮文字改变并 undo 回 `'新增'`，en-US 下默认仍 `'新增'` 实证 | 新增按钮文案 · Add button text |
| `collapseBtnLabel` | `string`/`auto` | `tabsCollapseBtnLabel`：非空白 `collapseBtnLabel` 原值否则 `'more'`；`Tabs.vue` 传 `env.translate` 后经 core 已有 `'more'` 键得 `更多`/`More`（自定义业务文案保持原文） | 自动收集 `input-text`；写 `'展开更多自定义'` 即时变，清空写 `''` Schema 保留且运行时回退默认；zh `'更多'` ↔ en `'More'` 随实例 locale 切换 | 折叠按钮文案 · Overflow more label |
| `showTip` | `boolean`/`auto` | `props.schema.showTip` truthy 时 `onTipEnter` 开 tooltip（`tipOf` 取 `tab.tip` 非空值否则 tab 标题，`tipConfig` placement `top`） | 自动收集 `switch`；写 `true` Schema 值保留 | 悬停显示提示 · Show tooltip on hover |
| `showTipClassName` | `string`/`auto` | `tipConfig` 中 `tooltipClassName = schema.showTipClassName`（:553） | 自动收集 `input-text`；写 `'my-tip-cls'` Schema 保留 | 提示框 CSS 类名 · Tooltip class name |
| `onSelect` | `string` / **`readonly`** | `fireOnSelect`（`Tabs.vue:189-203`）：`change` `runOnEvent` 未 prevented 且状态处理后调用；函数直接 `(key, selectProps())` 执行，字符串经 `compileTabsOnSelect(raw, env.trusted===true)` 编译执行，失败 `console.warn` | `edit: 'readonly'` 自动收集为只读卡（`fieldName: 'onSelect'`，不进 `ValueHost` 不写历史），YAML 源码字符串脚本逐字深等 | onSelect 脚本（只读） · onSelect script (readonly) |
| `name` | `string`/`auto` | `writeValue`（:174-177）：`name` 为非空字符串且无 `source` 时 `field.setValue(name, tabFormValue(tab, key))`（`tabFormValue` 取 `tab.value ?? 非空 title ?? key`）；`tabsNamedValue` watch 反向把表单值映射回激活 tab key | **不进布局 ref**（T-R7 A/B 轮才入 meta/locale，B 仅改 meta/locale 自动收集恰 1 次、面板代码零改动）；B1 写 `'activeTabField'` undo/redo 精确，B2 输入框值恢复 | 激活值字段名（name） · Form value field name |

**`tabs[i]` 嵌套 owner 与 `panelControlClassName` 边界（逐项核清，未误写第 4 个顶层样式）**：`TABS_PANEL_CUSTOM_STYLE_CLASSES`（`Tabs.vue:684-686`）只有 `{ key: 'panelControlClassName' }`（无 weights，default 规则 `.panelControlClassName-<tab.id> { ... }`）。其 `themeCss` 来自**每个 tab 项** `tabs[i].themeCss`（`tabPanelThemeClass` :693-700 把类挂到 `.vamis-tabs__link` :742 与 `.vamis-tabs__pane` :853 两处；`<CustomStyle :id="tab.id" :theme-css="tab.themeCss" :class-names="TABS_PANEL_CUSTOM_STYLE_CLASSES" :data="tab.data">` :868-873 负责注入 `<style id="amis-<tabId>">`，未传 `wrapper-custom-style`，故 `tabs[i].wrapperCustomStyle` 不经该 `<CustomStyle>` 注入）。生成类名要求非空 `tab.id`（`setThemeClassName` `if (!id \|\| !themeCss) return ''`）。嵌套 tab 其他内嵌字段（`title` 支持 SchemaNode 或模板字符串、`body`/`tab` 由 `tabBody` 取 `body ?? tab`、`hash`/`key` 由 `tabKey` 优先 `filterTpl(hash)` 再 `key` 再 `String(index)`、`value` 由 `tabFormValue`、`icon`/`iconPosition` 由 `tabIconPosition` 左默认右 `'right'`、`disabled`/`disabledOn` 由 `tabDisabled` → `isDisabled`、`visible`/`visibleOn` 由 `tabsVisible` → `isVisible`、`closable` 单 tab 覆盖、`reload`/`unmountOnExit` 单 tab 覆盖、`tip` 在 `showTip` 下显示、`className` 由 `paneClass` 挂 pane）全部记录于 `TABS_NON_PROPERTY_FIELDS['tabs[i]']`，不提升为顶层属性。`mode`（`tabsMode ?? mode` 回退）、顶层 `disabled`（`Tabs.vue` 未合并进 `tabDisabled`）亦记入 NON_PROPERTY。

##### 2. 事件核对表与真实 payload（8 个专有事件 + 18 个宿主鼠标事件 = 26 项，每 canonical 集合与场景严格一致）

6 个 type（含 `collapse`/`collapse-group`/`tabs`/`portlet`/`pagination`/`pagination-wrapper`）均**不在** `SchemaRenderer.vue` 的 `SELF_CLICK_TYPES` 或 `SELF_POINTER_TYPES`（该二集合内容已逐项读取核对），因此外层 `.vamis-node` `@click/@mouseenter/@mouseleave` 经 `onHostEvent` → `rendererApi.dispatch(eventName, undefined, native)` 真实派发宿主 `click`/`mouseenter`/`mouseleave`（`createVamisEvent` 带 `nativeEvent` 故 `event.context.nativeEvent = { type, target:{className} }` 存在），契约用 B-L01 `host-mouse-events.ts` 的 `createHostMouseEvents(prefix)` + `hostMouseEventLocalePair(prefix)` 声明（含 `defaultShow: true` 于 `click`、`dataSchema` 为 `{context:{nativeEvent}}` 双语 title，fresh 深拷贝不共享引用）。宿主事件与组件专有事件名互不重叠（除 group 场景下子组件派发在子 schema `onEvent` 上而非组 schema 上，已实测无双派）。

| canonical（迁移后来源均为 `contract`） | 专有事件（`dataSchema` 真实字段，均在 `data` 下，不伪造 `context.nativeEvent`） | 契约事件全集（菜单/Manager/`eventsForType` 恰好一次，顺序同左） | 运行时真实派发位置、顺序与 prevented 实测 |
|---|---|---|---|
| `collapse` | `change`、`expand`、`collapse`：`data.collapsed`（`type:'boolean'`） | `['change','expand','collapse','click','mouseenter','mouseleave']`（6） | `Collapse.vue:165-181` `emitChange` 先 `await rendererApi.dispatch('change',{collapsed})` 再 `await dispatch(next?'collapse':'expand',{collapsed})` 后返回 `!changeEvent?.prevented && !toggleEvent?.prevented`——即 **`change` 被 prevented 时 toggle 事件仍会派发一次**，但两者任一 prevented 均不更新状态；`setCollapsed` 先判 `locked` 与 `!collapsable` 与目标同态早退。实测展开时序列 `C-CHG\|false` 在 `C-EXP\|false` 之前、各 1 次、`C-TOG/collapse` 0 次、`ajax` `api.data` 映射收到原始 boolean `false`（`typeof` 验证）；点 header 冒泡触发宿主 `click` 恰 1 次（无双发）；`preventDefault` 后 `aria-expanded` 不变且重试仍同样阻断。 |
| `collapse-group` | `change`：`data.activeKeys`（`type:'array', items:{type:'string'}`）、`data.collapseId`（`string`）、`data.collapsed`（`boolean`） | `['change','click','mouseenter','mouseleave']`（4，**无 `expand`/`collapse`**） | `CollapseGroup.vue:61-83` `toggle`/`setCollapsed` **先更新 `activeKeys.value` 再 `emitChange`**；`setCollapsed` 已在目标态直接 return 不派。实测：(a) 子项在组内被点收起时，子 `Collapse` 先派自身 schema 的 `change`/`collapse`（`CHILD-CHG`→`CHILD-COL`）并 await 完成后才执行 `group.setCollapsed` 派组的 `change`——顺序 `CHILD-CHG < CHILD-COL < G-CHG`，组 `change` 恰 1 次不双派，组 `click` 宿主事件每次 DOM 点击恰 1 次；(b) 即便业务在 group `onEvent` 上配置了 `collapse`/`expand` 监听器，分组点击也**从不触发**它们（分组只派 `change`）；(c) `preventDefault` 加在 group `change` 上时，`activeKeys` 已在派发前更新且**不回滚**，对应子项 `aria-expanded` 仍切到新状态（与独立 `Collapse` 不同，已专项实测记录）。`doAction` 未在 group 声明，只由子项各自注册。 |
| `pagination` | `change`：`data.page`（`number`）、`data.perPage`（`number`）、`data.dir`（`string`：`forward`/`backward`；点具体数字页、改 `perPage` 或 `go` 时 `dir` 为 `undefined`） | `['change','click','mouseenter','mouseleave']`（4） | `Pagination.vue:106-125` `emitChange`：`locked` 早退（0 派发）；`payload = {...data.value, page:next, perPage:nextPerPage, dir}`，`createVamisEvent('change', payload)` + `runOnEvent`；`event.prevented` 时 return（**不写 `page/perPage` ref、不写 `field.setValue`、不 `emit('pageChange')`**），但 `runActions` 不检查 `prevented` 所以同链后续 toast 动作仍执行。实测在自定义 `notify` 回调里同步读画布激活页文本仍是旧页（`1`/`3`）而 `${event.data.page}` 已是新页（`2`/`4`），flush 后 DOM 才更新——直接证明先 `onEvent` 后写状态；点下一页 payload toast `'2\|10\|forward'` 恰 1 次、点击同页数字页仍派一次 `change`（无同态跳过）；关闭/禁用时不误派。 |
| `portlet` | `change`：`data.value`（`type:'string'`，`tabKey` 为 `hash` filterTpl 后非空值 / `key` 字符串 / 索引字符串） | `['change','click','mouseenter','mouseleave']`（4） | `Portlet.vue:126-150` `onSelect`：`if (tabDisabled(...) \|\| key === active.value) return`——**点当前已激活栏目或禁用栏目 0 次 `change`**（与 Tabs 不同）；payload `{...data.value, value:key}` 经 `runOnEvent`，`event.prevented` 时不更新 `active`/`visited`（实测点击 tab 2 `change` 1 次 `PO-BLK` 亦只 1 次而激活高亮仍留 tab 1）；点击链接冒泡宿主 `click` 各 1 次。 |
| `tabs` | `change`、`delete`：各含 `data.value`（`type:'string'`，被点/被删 tab 的 `tabKey`） | `['change','delete','click','mouseenter','mouseleave']`（5） | `Tabs.vue:209-240` `onSelect`：禁用 tab 早退；否则先 `runOnEvent('change')`（`payload={...data.value, value:key}`），`event.prevented` return 不切换不 `writeValue` 也不 `fireOnSelect`；未 prevented 时 `syncHash`、`changed` 时更新 `active`/`visited`/`writeValue(name)`，再 `fireOnSelect`——**点当前已激活 tab 仍派发 `change` 一次**（`changed` 只门控状态写入不门控 `runOnEvent`，已实测）。`closeTab`（:438-470，模板 `@click.stop` 且函数首行 `event.stopPropagation()`）：先派 `delete`（payload `value:key`），`ev.prevented` 则不删 tab，未 prevented 则从 `localTabs` splice 并在关激活 tab 时切邻项；**关闭钮点击宿主 `click` 0 增量、`change` 0 增量、`delete` 恰 1 次、业务 `schema.tabs` 数组不变**（真实 Chromium 与 happy-dom 均验证）。`doAction`（:562-583）：`changeActiveKey` 数字或严格数字字符串按 1 基下标转 index 再 `selectIndex`→走 `onSelect` 同一 `change` 路径（非 1 基数字串如 `'tab-a'` 按 `keyOf` 匹配），`deleteTab` 按 `deleteHash` 匹配 `keyOf` 后走同一 `closeTab`（SDK 实测触发 `change`/`delete` 各 1 次且不写业务 `tabs` 数组）。 |
| `pagination-wrapper` | **无专有事件**（不声明 `change`） | `['click','mouseenter','mouseleave']`（3 宿主事件） | 自身 SFC 无 `dispatchEvent`/`runOnEvent`；内嵌 `Pagination` 的 `onPageChange` 只更新本地 `page`/`perPage` ref（即使外层 `schema.onEvent.change` 配了 toast，内嵌翻页点击也 0 次触发）；内嵌点击冒泡到 wrapper `.vamis-node` 触发宿主 `click` 恰 1 次。补充真实 DOM 边界：`SchemaRenderer.onHostEvent` 为 `async`，在 `await rendererApi.dispatch(...)` 之后才调 `native.preventDefault()`，已过同步 `dispatchEvent` 的「派发中」窗口，故浏览器/happy-dom 的 DOM `defaultPrevented` 不会因异步链置真（本批未伪造该断言，prevented 语义由上述 5 个组件状态阻断测试覆盖）。 |

所有 6 canonical 的 `resolveEditorEvents({includeGeneric:true/false})` 均为 `source:'contract'`、`Manager.getPluginEvents` 与 `eventsForType` 与 `contract.events` 集合完全一致无重复，`dataSchema` 深等且非同引用（`pluginEventsFromContract` 深拷贝）。6 个 canonical 各经 `BasePlugin` 自定义 `events`（1 项自定义事件）与显式 `events: []` 在真实 `EditorManager`（`disableBultinPlugin:true, plugins:[...]`）验证宿主覆盖最高优先（返回 1 项或 `[]`，不误回退契约/generic）。

**`pager` alias 边界（按现有 canonical 策略，不污染场景）**：`getComponentContract('pager')` 返回 `status:'found'`、`canonicalType:'pagination'`；`resolveEditorProperties({type:'pager'})` 经 `lookup.canonicalType` 返回 `source:'contract'`（与 canonical 同属性清单，因为渲染器本就是同一 `Pagination.vue`）；`resolveEditorStyles` 同理。事件侧因 `resolveEditorEvents` 只对 `canonicalSelf \|\| button/action \|\| scenarioTypes.has(key)` 走契约，本批**未把 `pager` 加入 `scenarioTypes`**，故 `pager` 的 `resolveEditorEvents(includeGeneric:true)` 为 `source:'generic'` 且事件名为 `['click','mouseenter','mouseleave']`（**不出现 `change`**，不误继承 canonical 场景事件），`includeGeneric:false` 为 `none`，`Manager.getPluginEvents('pager')` 为 `undefined`（与开工基线 `fallback-audit.json` 完全一致）；`pager` 的宿主显式 `events` 与 `[]` 在 `getHostEvents('pager')` 层仍最高优先（已实测），`hasDedicatedPanel('pager')` 保持 `false`（未加入 `PANEL_ALIASES`/`PANEL_BUILDERS`），右栏布局不污染。`submit`/`reset` legacy/generic 回退、`button`/`action` 与 `input-password` 等其它契约场景回退未触碰（editor 全量回归全过）。

**专有 `doAction` 补充实测**：`Collapse.vue` 经 `scoped.register` 注册 `id`（同时 `name` 别名若非空且不同于 `id` 也注册），`getData()` 返回 `{collapsed}`，`doAction({actionType:'expand'|'collapse'})` 与点击 header 共用 `setCollapsed`——已用 SDK `embed` 实测 `getComponentById('col-act-1')` 与 `getComponentByName` 别名可查、`doAction expand` 展开并派发 `change`+`expand` 各 1 次且顺序 `change` 在前、同目标再调幂等 0 派发、`doAction collapse` 切回并派发 `change`+`collapse`、在 `onEvent.change` 加 `preventDefault` 时 `doAction expand` 同样被阻断。`Tabs.vue` `changeActiveKey`/`deleteTab` 的 `doAction` 行为见上表（SDK 实测数值 1 基 `2`、hash `'tab-a'`、严格数字串 `'2'` 切换与 `deleteHash:'tab-b'` 删除各触发一次且 `schema.tabs` 数组长度不变）。

##### 3. 样式区域核对表（仅 `tabs` 顶层 3 区域、4 个 selector 项；其余 5 canonical 显式 `styles: []`）

| className（仅顶层） | `TABS_CUSTOM_STYLE_CLASSES` weights 与真实选择器（`custom-style.ts` `formatStyle`） | 真实 class 落点 DOM（`Tabs.vue` 行号） | `wrapperCustomStyle` `selectors`（`wrapperClass` = `wrapperCustomStyle-<id>` 挂根） | states / capabilities | labelKey（zh · en） | Chromium `getComputedStyle` 实测 |
|---|---|---|---|---|---|---|
| `titleControlClassName` | weights 精确 4 键：`default:{important:true,inner:'> button'}` → `.cls > button`；`hover` 同 inner + `:hover` → `.cls:hover > button`；`focused:{suf:'.is-active',inner:'> button'}` → `.cls.is-active > button`；`disabled:{suf:'.is-disabled',inner:'> button'}` → `.cls.is-disabled > button`（**无 `active` weights，故不声明 `active`**；4 个选择器互不碰撞，无 weights 缺失导致的 default 退化） | `tabThemeClass('titleControlClassName')` 挂在每个 `.vamis-tabs__link` div（:740）上，规则经 `inner:'> button'` 作用于该 link 的直接 `<button>` 子元素（实测 class 在 link、计算字号读 button） | `root`（`isRoot:true`，生成 `wrapperCustomStyle[root]`，CSS 作用 `.wrapperCustomStyle-<id>` 即根 `[data-vamis-tabs]` 自身，因为 `tabsWrapperClass` 在 `rootClass` :708 挂根 div）+ `.vamis-tabs__text`（生成 `.wrapperCustomStyle-<id> .vamis-tabs__text` 作用标签文字 span） | `['default','hover','focused','disabled']`（`stateOptions` 实测恰 4 项值 `default/hover/focused/disabled`）/ 6 能力 `font,background,border,radius,padding,margin` | `Tabs.style.titleControlClassName`（标题区样式 · Title style）；selector `root`/`text`（根容器自定义样式 · Root custom CSS；标签文字自定义样式 · Tab text custom CSS） | 根 `id:'tabs-style-rt'` 时：激活第 1 tab 按钮 `focused` = `25px` 同时非激活第 2 tab default = `15px`（证明不串态）；`page.mouse.move` 只悬停第 2 tab（不点击切激活）computed = `19px`，移开回 `15px`；禁用第 3 tab button `27px`；4 个 selector `letter-spacing` 计算值精确分别为根 `'2px'`、`.vamis-tabs__text` `'3px'`、`.vamis-tabs__toolbar` `'4px'`、`.vamis-tabs__content` `'5px'` |
| `toolbarControlClassName` | weights 仅 `{ default: { important: true } }`（无 `suf`/`inner`）→ 规则选择器 `.toolbarControlClassName-<id>`（单一 default，若声明其他态会与 default 规则冲突/无效故不声明） | `tabThemeClass('toolbarControlClassName')` 挂在 `[data-vamis-tabs-toolbar]` div（:836，仅 `toolbar.length` 非空时渲染） | `'.vamis-tabs__toolbar'`（生成 `wrapperCustomStyle[.vamis-tabs__toolbar]` → `.wrapperCustomStyle-<id> .vamis-tabs__toolbar`） | `['default']` / 6 能力 | `Tabs.style.toolbarControlClassName`（工具栏样式 · Toolbar style）；selector `toolbar`（工具栏自定义样式 · Toolbar custom CSS） | 工具栏 div 自身计算 `font-size` = `'17px'` 且带 `toolbarControlClassName-tabs-style-rt` 类，`letter-spacing` = `'4px'` |
| `contentControlClassName` | weights 仅 `{ default: { important: true } }` → `.contentControlClassName-<id>` | `tabThemeClass('contentControlClassName')` 挂在 `.vamis-tabs__content` / `[data-vamis-tabs-content]` div（:844） | `'.vamis-tabs__content'`（生成 `wrapperCustomStyle[.vamis-tabs__content]` → `.wrapperCustomStyle-<id> .vamis-tabs__content`） | `['default']` / 6 能力 | `Tabs.style.contentControlClassName`（内容区样式 · Content style）；selector `content`（内容区自定义样式 · Content custom CSS） | 内容容器 div 计算 `font-size` = `'18px'`、`letter-spacing` = `'5px'` |

- **`root` selector 全局只声明一次**：漂移守卫要求每个 `fieldName = wrapperCustomStyle[<key>]` 在面板树中恰好 1 个节点，因此把 `root` 放在 `titleControlClassName` 的 `selectors` 中，其余两个区域只声明各自的非 `root` 子选择器。4 个 `fieldName`（`wrapperCustomStyle[root]`、`[.vamis-tabs__text]`、`[.vamis-tabs__toolbar]`、`[.vamis-tabs__content]`）互不相同，`composeStyleContractPanel` 与 Manager 面板中各恰 1 个 `contract-style` CSS 组/字段（`baseGroup === baseFields === 1` per region、残留 `contract-style` ref 为 0），外观面板总 `theme-base-fields` 恰 3 个。
- **嵌套 `panelControlClassName` 实测**：在 `tabs[0]` 设 `id:'tab-item-a'` 与 `themeCss:{panelControlClassName:{fontSize:'23px'}}` 的纯运行时挂载中，`.vamis-tabs__link[data-tab-index="0"]` 与激活 `.vamis-tabs__pane` 的 classList 均含 `panelControlClassName-tab-item-a`、两者计算 `font-size` 均为 `'23px'`，而根 `[data-vamis-tabs]` 不带该类，且 `getContract('tabs').s` 只有 3 个顶层 key 无 `panelControlClassName`。卸载 `VamisRoot` 后 `amis-tabs-style-rt`、`amis-wrapperCustomStyle-tabs-style-rt`、`amis-tab-item-a` 三份 `<style>` 全部从 DOM 移除（`styleIdCount` 引用计数清理正确）。
- **`wrapperCustomStyle` CSS 属性键写法边界（实测记录）**：`formatCustomStyle` 对子属性 `subKey` 原样拼接不跑 `kebabCase`（与 `themeCss` 的 `fn()` 会 `kebabCase` 不同），因此 `wrapperCustomStyle` 值对象须写 kebab-case CSS 属性名（如 `'letter-spacing': '2px'`）；浏览器忽略 camelCase `letterSpacing` CSS 文本属性。首轮矩阵夹具误写 camelCase 导致 `normal` 未生效，查明 `<style>` 文本后把**测试夹具**改为 kebab-case `'letter-spacing'` 即全部精确命中（产品代码未改）。
- **5 个 `styles: []` canonical 反向挂载实证**：`collapse`/`collapse-group`/`portlet`/`pagination`/`pagination-wrapper` 各自在带 `id:'nostyle-'+type` 且预置 `themeCss:{baseControlClassName:{fontSize:'40px'},titleControlClassName:{fontSize:'40px'}}` 与 `wrapperCustomStyle:{root:{fontSize:'40px'}}` 下纯运行时挂载，实测 `#rt-box` 内 `baseControlClassName-*`/`titleControlClassName-*`/`wrapperCustomStyle-*` 类计数为 0，`#amis-<id>` 与 `#amis-wrapperCustomStyle-<id>` 均不存在，`getPluginStyles` 返回 `[]`（`resolveEditorStyles` `source:'contract', styles:[]`），外观面板 `.vamis-theme-base-fields` 与 `.vamis-css-code-field` 均为 0 个。`Tabs` 的 `styles` 还替换了 `buildTabsPanel` 旧的 3 个无状态 `themeColorField`，补上 `crud-appearance.test.ts` 原本要求的 `'标题区样式'/'工具栏样式'/'内容区样式'` 组名（契约 `labelKey` zh 正好定为这 3 个原标题），该基线测试**零修改通过**。

##### 4. 运行时固定文案与元数据 i18n 审计

- **原始词包完整性**：6 个 `*.locale.ts` 的 `zh-CN`/`en-US` 键集合及键顺序完全一致、值非空、插值参数集合一致（`validateComponentContractLocales` 全部返回 `[]`），每语言键数：`PAGINATION_WRAPPER_LOCALES` 26、`PAGINATION_LOCALES` 42、`COLLAPSE_LOCALES` 38、`COLLAPSE_GROUP_LOCALES` 25、`PORTLET_LOCALES` 37、`TABS_LOCALES` 62（合计 230 键/语言）。前缀分别为 `PaginationWrapper.`/`Pagination.`（仅 `property.`/`event.`/`group.` 自有键，不含 core `Pagination.prev` 等）/`Collapse.`/`CollapseGroup.`/`Portlet.`/`Tabs.`，跨组件零撞键；`hostMouseEventLocalePair` 生成 fresh 对象。运行时键放在独立导出的 `*_RUNTIME_LOCALES`（`PaginationWrapper.placeholder`、`Portlet.defaultTabTitle`、`Tabs.defaultTabTitle`）并同时合并进契约 `*_LOCALES` 供 `getComponentContractLocales` 与完整性校验使用；**运行时 SFC `setup` 只调用 `registerComponentRuntimeLocales(*_RUNTIME_LOCALES)`**（委托 core `registerLocalePack` 按包身份+`normalizeLocale` 去重 `extendLocale(..., false)`），不在运行时 lazy/SFC 加载时强拉元数据全包；`Collapse` 直接复用 core 已在 `locale.ts` 的 `Panel.collapse` 故无需 SFC 注册。纯入口 `contracts` 导入本身零注册副作用（不引 editor 的独立测试 `b-l02-pure-locales.test.ts` 断言 6 份契约的样本元数据键与 `*.placeholder`/`*.defaultTabTitle` 在纯导入后 `makeTranslator('zh-CN')`/`('en-US')` 仍返回 key 本身，同时 core `Panel.collapse`/`Tabs.close`/`Pagination.prev`/`more` 可直接翻译）。运行时组件文件只改 `Collapse.vue`/`Tabs.vue`/`PaginationWrapper.vue`/`Portlet.vue` 4 个既有 SFC 的文案取值（无 `<style>`、无新依赖），`Pagination.vue`/`CollapseGroup.vue` 运行时实现零改动。
- **逐组件运行时固定文案结论与键归属**：
  - `Collapse.vue:69` 原本硬编码回退 `'折叠'`：改为 `translateComponentRuntime(env, 'Panel.collapse', { fallback: '折叠' })`，复用 core `Panel.collapse`（zh `'折叠'`/en `'Collapse'`，§8.1「已有 core 公共键继续复用」），词包刻意不含 `Panel.collapse` 也不含 `.runtime.` 键。实测 SDK 同实例 `updateProps({locale})` `折叠→Collapse→折叠`、双实例互不影响、宿主 `registerLocale`/`extendLocale` 覆盖优先与 `props.translate` 优先；业务 `title` 原样不翻译。其余模板属性仅 `aria-expanded` 布尔与 `aria-hidden`（非文案）。
  - `PaginationWrapper.vue:69` 硬编码 `<span>请配置内容</span>`：改 `{{ emptyText }}`，`computed(() => translateComponentRuntime(env, 'PaginationWrapper.placeholder', { fallback: '请配置内容' }))`，运行时词包 zh `'请配置内容'` / en `'Please configure content'`。实测宿主预置（挂载前 `registerLocale`）不被 SFC 运行时注册覆盖、后改 `extendLocale` 优先、`VamisRoot` 自定义 `props.translate` 优先（返回 `'HOST-CUSTOM-EMPTY'` 与带 `{{index}}` 模板均正确插值）、并排双实例隔离、同实例中英往返。
  - `Tabs.vue`：① 关闭按钮 aria 原本已是 `env.translate('Tabs.close')`（core `Tabs.close` zh `关闭`/en `Close`）——保持 core 单源，词包不重复打包 `Tabs.close` 并加断言，编辑器画布与浏览器切语言实测 aria 同步变化；② `collapseBtnLabel` 原本在 core `tabs.ts` 用硬编码 `TABS_LOCALE = { more: '更多' }`，与 Amis `Tabs.tsx` `__(collapseBtnLabel \|\| 'more')`（走 locale `'more'`：zh `更多`/en `More`）不完全一致——给 core `tabsCollapseBtnLabel` 加可选第二参 `translate?: TranslateFn`（不传时保持原 `TABS_LOCALE[raw] \|\| raw` 逐字行为使既有纯函数断言全保留；传入时 `translate(raw)` 对默认 `'more'` 命中 core `'more'` 而业务自定义 label 未命中 locale 键时 `makeTranslator` 原样返回字符串），`Tabs.vue` 改传 `env.translate`；③ 模板 2 处与 `addTab` 共 3 处硬编码 `Tab ${...}` 缺标题回退统一走 `defaultTabTitle(index)` → `translateComponentRuntime(env, 'Tabs.defaultTabTitle', { data:{index}, fallback:'Tab {{index}}' })`，默认词包值保持原文 `Tab {{index}}`（不改中文既有可见默认外观），宿主可经 `registerLocale`/`extendLocale`/`props.translate` 覆写（SDK 实测宿主自定义模板渲染、业务 `title` 不动）。
  - `addBtnText` 默认 `'新增'`：Amis `amis-ui/src/components/Tabs.tsx:218` `defaultProps` 明确写 `addBtnText: '新增', // 由于组件用的地方比较多，这里暂时不好改翻译`，且 Amis `handleAdd` 生成标题为 `tab${newTabDefaultId}`——故 `tabsAddBtnText` 保持默认 `'新增'` 不做翻译（已核实无既有测试冲突且文档说明），作者 `addBtnText` 业务字符串原样不翻译。
  - `Portlet.vue` 无标题回退 `Tab ${i+1}`：改经 `defaultTabTitle(i+1)` → `translateComponentRuntime(env, 'Portlet.defaultTabTitle', ...)`（`PORTLET_RUNTIME_LOCALES` zh/en `Tab {{index}}`），宿主预置 `'宿主Tab {{index}}'`/扩展 `'ExtTab {{index}}'` 与 `VamisRoot` `translate` prop `'CUSTOM-TAB-1'` 实测生效，业务 `title` 不翻译。Portlet 模板无其它 `aria-label` 固定文案。
  - `Pagination.vue` 与 `PaginationPerPage.vue` 原有 `env.translate('Pagination.prev'/'next'/'goto'/'go'/'select'/'totalCount'/'totalPage')` 全部复用 core `locale.ts` 键——`PAGINATION_LOCALES` 不含这 7 个键，浏览器实测 prev `aria-label` `上一页`↔`Previous page`、`totalText` `共 100 条`↔`total 100 items`（`Pagination.totalCount` 插值）随 `locale` 切换。`CollapseGroup.vue` 运行时内置文案审计为**无**（不造 runtime key、不改 SFC）。
- **编辑器元数据与宿主 i18n**：6 组契约自定义分组均带稳定 `__editorId` 与 `__editorTitleKey` 及 `*.group.*` 双语词包键（`CSS 类名` 组 `__editorTitleKey` 在 en 下渲染 `'CSS classes'`），字段 `labelKey`/`__editorLabelKey`（含 `tabs` 的 `list-items-editor`）、选项 `labelKey`、`localizePropertyContractPanel`/`localizeStyleContractPanel` 与 `composeStyleContractPanel` 的 `stateOptions`/capability label 均经 `registerComponentContractLocales` → `registerLocalePack` 注册。真实已挂载 `VamisEditor` `zh-CN → en-US → zh-CN` 测试覆盖字段 label、`select` 选中/下拉 option label、事件菜单 label 与 `dataSchema` title、只读卡提示与「打开源码/Open source」按钮、契约组与 `CSS 类名` 标题、样式组/selector/state label，同时业务 `title`/`body`/`tabs`/`onSelect` 脚本、`eventName`/`onEvent` 键、选中与 undo 栈不变（切语言前后有未撤销编辑时 `undo`/`redo` 精确执行）。并排双实例 `vamisEnv` 不同 locale 同时显示中英，宿主 `vamisEnv.translate` 自定义键覆盖、预置 `registerLocale` + `registerLocalePack` 不覆盖、后续 `extendLocale` 覆盖与缺键回退均实测通过。editor 硬编码中文守卫基线 `panel-metadata.ts` **789 → 754**（总 **2160 → 2125**），`editor-i18n-baseline.json` 只把该键 789 降为实测 754，守卫测试与 `contracts-pure-entry.test.ts` 通过。

##### 5. A/B 与 B→A→B 升级保真实证设计（5 个实施单元 / 6 canonical 全跑真实 `VamisEditor` 三代实例）

全部 6 个 `*-roundtrip.test.ts` 自包含模块代际隔离：不在文件顶层静态 import `VamisEditor`，只 `vi.mock` code-highlight（复用 `bl01-code-highlight-fixtures.ts`）与类型导入 `bl01-roundtrip-fixtures.ts`；每代 `vi.resetModules()` + `vi.doMock('@maxid-open/vamis/contracts', ...)` 用 `actual.createComponentContractQuery([{ contract, locales }])` 生成 B（未过滤的当前契约）或 A（`filterBl01Contract` 按显式排除表过滤 B）的 `getComponentContract`/`getComponentContractLocales`，再动态 `import('@maxid-open/vamis')` 与 `import('./VamisEditor.vue')` 挂载真实编辑器。不向宿主插件塞事件/字段清单，不改 editor 生产布局代码；所有 B-only 属性都是**自动收集**字段（不在布局 ref 中），B-only selector 在已有 `contract-style` ref 的 `selectors` 数组内，B-only 事件走 `events` 列表，故 **A 的 `getPropertyContractDiagnostics`/`getStyleContractDiagnostics`/`getEventContractDiagnostics` 全部为 `[]`**，缺失 ref 诊断 0 项。

| 单元 / canonical | B-only 差量（A 显式过滤项；A 数量 → B 数量） | B1 真实控件/运行时生效证据 | A 降级只改字段与深等保真内容 | B2 恢复证据 |
|---|---|---|---|---|
| `pagination-wrapper` | `excludeProps:['ellipsisPageGap']`（9P→8P）+ `excludeEvents:['mouseenter']`（3E→2E `['click','mouseleave']`） | `ellipsisPageGap` `input-number` 在 `other-properties` 恰 1 个，写 `7→9` Schema 数值变更，undo 回 7 | A 无 `ellipsisPageGap` 控件也无只读卡，事件菜单仅 2 项；只把 `position` 改为 `'bottom'` 后 Schema 中 `ellipsisPageGap:7`、复杂 `body`、`themeCss`、`wrapperCustomStyle`、含 `false/0/''` 的 `unknownPwRtField`、`onEvent`（含 `mouseenter` 与未知 `bizPwRtEvent`）全深等；undo/redo 往返精确 | 恢复 9P/3E、开关/输入值 7、`position:bottom` 画布分页位置；`mouseenter` 在画布 `.vamis-node` 触发 1 次 toast `'RT-PW-ENTER'` 且 Schema 不变 |
| `pagination` | `excludeProps:['buttonType']`（18P→19P）+ `excludeEvents:['mouseenter']`（4E→3E） | B 仅 meta/locale 加 `buttonType`（不动 `panel-metadata.ts`）即自动出现 `select`；选「文字按钮」写 `buttonType:'text'` → 画布 `data-button-type="text"` 且 prev 内层显示文字 `'上一页'`，undo 回 `'icon'`、redo 回 `'text'` | A 无 `buttonType` 控件/只读卡，事件菜单 3 项；只改 `mode` 为 `'simple'`（画布 `data-mode="simple"`）后 `buttonType:'text'`（画布仍渲染文字按钮）、`mobileUI:false`、`layout` 数组、未知 `themeCss`/`wrapperCustomStyle`/未知字段/`onEvent` 全深等，undo/redo 精确 | 恢复 19P/4E，`buttonType` 控件与值 `'text'`、画布 `mode:'simple'` 与 `buttonType:'text'`；`mouseenter` 一次 toast `'RT-PG-ENTER\|mouseenter'` 不改 Schema |
| `collapse` | `excludeProps:['unmountOnExit']`（15P→16P）+ `excludeEvents:['mouseenter']`（6E→5E） | B 仅 meta/locale 加 `unmountOnExit` 自动收集开关（初 false 提示不落 Schema）；写 `true` 后把 `active` 切 `false`，画布 `aria-expanded="false"` 且 `.vamis-collapse__wrapper` 从 DOM 卸载，undo/redo 精确 | A 无 `unmountOnExit` 控件/只读卡，事件 5 项；只改 `title` 为 `'A降级标题修改'` 后 `unmountOnExit:true`、`active:false`（wrapper 仍卸载）、`key:0` 数值类型（`typeof==='number'`）、`expandIconPosition:'right'` 与 header `is-icon-right` 类、复杂 `body`、未知 `themeCss`/`wrapperCustomStyle`/未知字段/`onEvent` 全深等，undo/redo 精确 | 恢复 16P/6E、`unmountOnExit` checked true；再切 `active` 展开后 wrapper 重现并含 `'RT正文'`，undo 回卸载；`mouseenter` 一次 toast 不改 Schema |
| `collapse-group` | `excludeEvents:['mouseenter']`（3E→4E）+ A 过滤 `enableFieldSetStyle`（6P→7P）+ A 过滤 `expandIconPosition` 的 `'right'` option（A 1 选项 `['left']`，B 2 选项 `['left','right']`） | B1 3 差量齐备：`enableFieldSetStyle` 开关提示 true 不写 Schema、写 `false` 后 undo 删键再写 `false` 留入导出；`expandIconPosition` 2 选项，`getPluginEvents` 4 项含 `mouseenter` | A 6 属性/3 事件、`expandIconPosition` 仅 `left` 选项且 A 3 诊断全 `[]`；无 `enableFieldSetStyle` 控件/只读卡；只点 `accordion` 开关写 `true` 后，`enableFieldSetStyle:false` 显式 false、`expandIconPosition:'right'` 枚举原值不被选项域覆盖、`activeKey:['a']` 数组、复杂 `body`、未知 `themeCss`/`wrapperCustomStyle`/字段/`onEvent`（含 `mouseenter`）全深等，undo/redo 精确 | B2 恢复 7P/4E/2 选项、`enableFieldSetStyle` 开关（false）、`accordion:true` 保持；画布 `mouseenter` 一次 toast `'RT-G-ENTER\|mouseenter'` 不改 Schema |
| `portlet` | `excludeProps:['unmountOnExit']`（11P→12P）+ `excludeEvents:['mouseenter']`（4E→3E） | B 仅 meta/locale 加 `unmountOnExit` 自动收集开关；写 `true` 后点击栏目 2 链接使 pane 从 2 个变 1 个且显示栏目二正文，undo 删键/redo 回 `true` | A 11 属性/3 事件；只改 `description` 为 `'A降级描述修改'`（画布 desc 同步更新）后 `unmountOnExit:true`、复杂 `tabs`、未知 `themeCss`/`wrapperCustomStyle`/未知字段/`onEvent` 全深等，undo/redo 精确 | B2 恢复 12P/4E 与 `unmountOnExit` checked true、描述新值；`mouseenter` 一次 toast 不改 Schema |
| `tabs` | `excludeProps:['name']`（23P→24P）+ `excludeEvents:['mouseenter']`（4E→5E）+ `excludeSelectors:{titleControlClassName:['.vamis-tabs__text']}`（A 的 title selectors 仅 `['root']`，B 2 个） | B1 `name` 输入写 `'activeTabField'` undo/redo；外观 `.vamis-theme-base-fields` 3 个，`wrapperCustomStyle[.vamis-tabs__text]` CSS 字段 1 个经真实 `css-fallback` textarea 写 `'letter-spacing: 6px;'` 后 `wrapperCustomStyle` 合并出 `.vamis-tabs__text:{'letter-spacing':'6px'}` 且保留 `.keep-tabs-rt` 块、`<style id*="wrapperCustomStyle-tabs-rt-style-1">` 文本含该规则，undo 删块/redo 恢复 | A 23 属性/4 事件/3 样式区（title 仅 `root` selector）；无 `name` 控件/只读卡、无 `wrapperCustomStyle[.vamis-tabs__text]` CSS 字段但 `wrapperCustomStyle[root]` 与 3 个 `theme-base-fields` 各 1；只把 `tabsMode` 改为 `'card'`（画布类 `vamis-tabs--card`）后 `name:'activeTabField'`、B 写入的 `.vamis-tabs__text` `wrapperCustomStyle` 块、未知 `themeCss`/未知字段/`onEvent`（含 `mouseenter`）全深等，undo/redo 精确 | B2 恢复 24P/5E/4 selectors、`name` 值与文本 CSS 字段；画布 `mouseenter` 一次 toast `'RT-TAB-ENTER\|mouseenter'` 不改 Schema |

说明：按任务要求，Tabs 与其余单元全部使用了完整真实 `VamisEditor` 三代实例路径（强度高于「至少一个额外真实编辑器完整升级路径」）；此外在普通 Vitest 中亦对各组件的生产面板公共 API（`buildPanelBody`/`composePropertyContractPanel`/`composeStyleContractPanel`/`resolveEditorProperties`/`resolveEditorStyles`）做了独立参数化组合断言。

##### 6. 旧清单清理与既有测试边界

- **删除的 `panel-metadata.ts` 手写清单**：`buildCollapseGroupPanel` 全部 4 个手写控件（`sw('accordion')`、`text('activeKey')`、`sw('enableFieldSetStyle')`、`sel('expandIconPosition', 2 options)`）重写为 6+1 个契约 ref/自动收集布局；`buildCollapsePanel` 手写 `text('title')`/`text('header')`（遇对象标题会字符串化）、`sw('collapsed')`、`swDefaultOn('collapsable')`、`swDefaultOn('showArrow')`、`sel('expandIconPosition')` 及外观 `标题区样式`/`内容区样式` 下 2 个手写 `text` 全部改为 `contractPropRef`（标题 3 项配 `customField` input-text 让对象回落只读卡，2 个外观类名 ref 放在同名 `'标题区样式'`/`'内容区样式'` 组并加 `__editorTitleKey`，满足 `crud-appearance` 原分组与 `input-text` 断言）；`buildTabsPanel` 手写 `sel('tabsMode')`（6 项残缺 options）、`text('defaultKey')`/`text('activeKey')` 内联 pipeOut、`text('source')`、手写 5 个交互 `sw`（后补 `mountOnEnter`/`unmountOnExit` 亦由契约 ref 一次生成）及外观 3 个手写 `text(...ClassName)`、3 个 `themeColorField('themeCss.*.background')` 全部删除，改为 `contractPropRef`（`defaultKey`/`activeKey` 在 ref `customField` 中引用同一个 `numericStringOut` 单一函数，保持 `panels.test.ts` pipeOut 断言）与 3 个 `contract-style` ref + 自动收集。`listItemsField('tabs')` 是编辑器专用列表项编辑器而非重复手写字段清单，明确保留并加 `__editorLabelKey` 双语标签，不与 `contractPropRef('tabs')` 混用。
- **新增 `PANEL_BUILDERS` 键**：`pagination`、`portlet`、`pagination-wrapper` 三个静态字面量键（无展开运算符，`dedicatedPanelTypes()`/`typeProps` 初始化一致）；未加 `PANEL_ALIASES`，`pager` 保持非专用面板与 generic/none 事件回退。`TYPE_EVENTS`（仍只 `submit/form/crud/crud2/page`）与 `BUILTIN_PLUGIN_EVENTS`（仍只 `form/crud/page`）及 `builtins.ts` 预填逻辑均未改——这 6 个 type 原本就没有手写事件清单可删，事件迁移由 `resolveEditorEvents` 的 `source:'contract'` 分支直接接管 canonical（generic 不再混入 canonical 菜单），同时 `pager` 按设计保留 `generic` 回退（不误删应保留的 alias 回退）。
- **唯一改动的既有基线断言（已先跑出失败证明需求变化）**：`packages/vamis-editor/src/theme-and-order.test.ts` 用例 `only adds themeCss keys consumed by Container and color controls on Tabs` 中，旧断言取 `namesOf(tabsAppearance)` 并要求包含 `'themeCss.titleControlClassName.background'`、`'themeCss.toolbarControlClassName.background'`、`'themeCss.contentControlClassName.background'`。迁移后 Tabs 外观这 3 个区域改由真实 `contract-style` → `theme-base-fields` 生成（`walkNamed` 只回调带 `node.name` 的节点，而 `theme-base-fields` 以 `fieldConfigs[].baseName` 配 `:default` 状态后缀表达字段），T-R5 实现后旧断言实测失败：`AssertionError: expected [ 'wrapperCustomStyle[root]', …(11) ] to include 'themeCss.titleControlClassName.backgr…'`（原始失败输出存档 `/tmp/vamis-bl02-verify/theme-and-order-old-assertion-red.log`）。仅将该段断言改为与同文件上方 Panel 断言（:48-56）逐字同构的 `themeBaseFieldBaseNames(group)` 方式，断言 `'标题区样式'/'工具栏样式'/'内容区样式'` 三组分别含 `themeCss.<对应className>.background`，其余断言与用例名未改。`crud-appearance.test.ts`、`panels.test.ts`、`panel-coverage.test.ts`、`panel-stable-id.test.ts`、`theme-base-builder.test.ts` 零修改通过。
- **其它测试文件变动说明**：`packages/vamis-core/__tests__/tabs.test.ts` 仅新增 1 个 `it`（`tabsCollapseBtnLabel` 可选 `translate`），原有 12 个 `it` 与断言全保留（文件内 13/13 全过）；`packages/vamis-editor/test-fixtures/editor-i18n-baseline.json` 只把 `panel-metadata.ts` 上限从 789 调低到实测 754（其它键不动）。本批新增的 31 个 editor 测试文件中在垂直切片增量扩展属性/事件/样式时同步更新过本批自己刚写的中间轮计数/列表断言（如中间轮 7→最终数量），均非基线既有断言；未删除任何既有测试，未调整 vitest `maxWorkers`/`testTimeout` 配置，未排除任何测试文件。

##### 7. RED→GREEN 垂直 TDD 记录（断言级 RED；少量漏排轮次按指令立即反向变异补 RED 并如实记录）

执行顺序按建议：`pagination-wrapper → pagination → collapse（及 collapse-group 双 canonical）→ portlet → tabs`。每轮只写一个 `it` 行为测试并在写入当轮最小实现前运行看到 RED（完整逐轮时间、断言与 sha256 记录在 `/tmp/vamis-bl02-verify/tdd-log.md`）。除下述专门说明的补偿性反向变异外，**绝大多数轮次（含全部 6 个契约注册 R1、绝大多数面板/字段/事件/样式/运行时 i18n 轮以及全部 6 个 A/B roundtrip 中的 4 个纯自然 RED）均在最小实现前跑出真实 `AssertionError`**（不用模块解析/编译错误冒充 RED——R1 均通过已存在的 `getComponentContract` 断言 `status==='found'` 得到 `'absent'` 的 `AssertionError`，事件轮先断言已存在的 `CONTRACT.events` 为 `undefined` 而非 `undefined` vs 数组 `AssertionError`）。

- **6 个 canonical 契约注册 RED（全实测 `AssertionError: expected 'absent' to be 'found'`）**：`pagination-wrapper`（21:38:01）、`pagination`（21:50:40）、`collapse`（约 21:57）、`collapse-group`（22:07 前）、`portlet`（22:15:2x）、`tabs`（22:23 前），每次 `lookup.status` 收到 `'absent'`，最小实现仅建当轮初始属性 meta/locale 并加 `DEFAULT_ENTRIES` 后转 `found` GREEN。
- **面板与属性自然 RED（每轮先缺字段或缺 builder/ref）**：`pagination-wrapper` R2 `hasDedicatedPanel` `false` vs `true`；`pagination` R2 `hasDedicatedPanel` `false` vs `true`、R3 `PAGINATION_PROPERTIES` 缺 `layout/perPageAvailable/disabled`（`ArrayContaining` 断言失败）、R5 缺 `mobileUI` 等 5 字段；`collapse` R2 缺 7 属性、R3 缺 `active/mountOnEnter`、R5 缺 `headingClassName/bodyClassName/enableFieldSetStyle`（切 en 后组标题仍中文的另一处自然 RED 出现在 wrapper R5 `expected ... to contain 'Paging & position'`，Received 仍是中文 `分页与位置`）；`collapse-group` G-R2 缺 4 字段、G-R4 属性长度期望 7 实得 6；`portlet` P-R2 `hasDedicatedPanel('portlet')` `false`、P-R3 缺 4 字段；`tabs` T-R2 缺 5 属性、T-R3 缺 7 交互字段、T-R5 `TABS_STYLES` `[]` vs 3 区域、T-R6b 属性长度 18 vs 23。
- **事件自然 RED（6 次全实测 `undefined` 数组断言）**：各组件事件轮在把 `*_EVENTS` 挂入契约前均跑出 `AssertionError: expected undefined to deeply equal [...]`（`pagination-wrapper` 21:43:36、`pagination` 21:53:10、`collapse` 约 22:01、`collapse-group` 约 22:08、`portlet` 22:17:5x、`tabs` 22:27 前）。最小实现仅加 `*_EVENTS` 与事件 locale 键及契约 `events` 字段即 GREEN。
- **运行时固定文案自然 RED（4 处 SFC/词包改动前全部实测 DOM 文本不符）**：`PaginationWrapper` `expected '请配置内容' to be '宿主预置空态'`（SDK 21:41:07，SFC 还硬编码所以宿主预置完全不生效）；`Collapse` `expected '折叠' to be 'Collapse'`（SDK 22:05:02，en-US 下仍中文硬编码）；`Portlet` 默认标签 `expected 'Tab 1' to be '宿主Tab 1'`（SDK 约 22:20）；`Tabs` 默认标签 `expected 'Tab 1' to be '宿主标签 1'`（SDK 约 22:32）以及默认溢出 label core 测试 `tabsCollapseBtnLabel({}, makeTranslator('en-US'))` 的 `expected '更多' to be 'More'`（core 22:30 前）。最小实现只改对应 SFC 文案计算/注册与 core 可选 `translate` 参数即 GREEN，既有 SDK `collapse-gaps-ui`/`tabs-gaps-ui`/`portlet-gaps-ui`/`pagination-wrapper-ui` 全数原样通过。
- **A/B roundtrip RED（4 个纯自然 RED + 1 个双 canonical 纯自然 RED，另 1 单元补偿反向变异）**：`pagination`（B1 属性期望 19 实得 18，21:55:39）、`collapse`（期望 16 实得 15）、`collapse-group`（B 事件列表期望含 `mouseenter` 实得 `['change','click','mouseleave']`）、`portlet`（B1 期望 12 实得 11）、`tabs`（B1 期望 24 实得 23，22:33:44）**均在把 B-only 属性/事件写入 B meta/locale 之前运行测试得到纯自然 `AssertionError`，随后最小实现只改 meta/locale（不改 `panel-metadata.ts`）转 GREEN**——直接证明「editor 零源码改动升级」。
- **补偿性反向变异 RED（如实披露漏跑前置 RED 的轮次，严格按指令临时撤销最小实现补做并恢复）**：`pagination-wrapper` 在 R1/R2 已把 9 个属性与专用面板全部做完，后续 R6a（写回）与 R6b（A/B）若直接写测试会即写即过。按任务规程对该两轮使用临时反向变异补明确 RED，未改测试断言本身：① R6a 用字节级备份临时移除 `panel-metadata.ts` 中 `'pagination-wrapper': buildPaginationWrapperPanel,` 一行（原文件 sha256 `baf27ec9bf356b34755c5c5fa5874675b5ff8cb1455e9e2829bdb4a471395c2c`），运行 `pagination-wrapper-writeback.test.ts` 得 `AssertionError: expected to have a length of 1 but got +0`（exit 1，日志 `/tmp/vamis-bl02-verify/pw-r6a-reverse-red.log`）；恢复文件后 sha256 完全相同（逐字节一致）再跑同一测试 GREEN。② R6b 临时从 `PaginationWrapper.meta.ts` 移除 `ellipsisPageGap` 属性块（原 sha256 `eab58dfe4017c7515a33b0f4d5450b70173ee5bc6828f1757bf40ffe009f4f2c`），运行 `pagination-wrapper-roundtrip.test.ts` B1 `expect(getPluginProperties).toHaveLength(9)` 得 `AssertionError: expected ... to have a length of 9 but got 8`（exit 1，日志 `pw-r6b-reverse-red.log`）；恢复后 sha256 完全一致，重跑 GREEN。纯入口守卫 `b-l02-pure-locales.test.ts` 是 6 个词包均已就位后写的零副作用不变量检查（一次通过，非新功能 RED 轮次）。
- **TDD 过程中由测试揭示并核实记录的真实运行时语义（均未为迎合测试篡改正确行为）**：`pagination` `resolvedNum` 对数值 `0` 不经 `>0` 回退而 `lastPage` 在 `perPage=0` 时回 1；`paginationLayout` 未写 `layout` 时默认只含 `pager` 不含 `total`；`Collapse` `collapsable:false` 时强制展开且禁切换；`CollapseGroup` 子项默认 key 为索引字符串 `'0'/'1'`；`accordion` 点击已展开项自身收起得 0 展开；编辑器画布对空 `body` 注入预览占位使 `body \|\| accordions` 先取占位（纯 `VamisRoot` 验证 `accordions`）；画布点击子项 header 同时触发编辑器选中子节点使右栏切到子面板（测试在操作分组字段前 `setActiveId` 重选根节点）；`onHostEvent` 异步 `await` 后调 `native.preventDefault()` 晚于同步 DOM 派发期；`formatCustomStyle` 子属性名需 kebab-case；hover 测试不可对标签做 click 否则先切了激活 tab。另有一处 python 脚本自身断言失败但因 shell 未用 `&&` 串联导致后续测试照跑（编辑未落盘），已改为显式断言+`&&` 后重新落盘验证，如实记录。

##### 8. 本 lane 已执行的门禁与验证结果（标准根 `pnpm test` 与 `pnpm build`/`preview:size` 按指令留主代理）

| 命令 / 门禁 | 结果 |
|---|---|
| 逐轮定向 Vitest（`packages/vamis-editor`、`packages/vamis-core`、`packages/vamis-sdk` 本批各测试文件，30+ 轮 RED→GREEN） | 全部最终 GREEN，过程失败均逐一定因（测试期望/夹具修正均不改正确运行时行为；见上记录），无遗留失败 |
| editor 标准配置**无排除**全量 `pnpm --filter @maxid-open/vamis-editor test`（日志 `/tmp/vamis-bl02-verify/editor-full.log`） | **202 文件 / 729 测试全部通过（exit 0）**（B-L01 基线 171 文件/692 测试全保留：本批净增 31 个 editor 测试文件、+37 个测试；未改 vitest workers/timeout 配置） |
| Core 全量 `pnpm --filter @maxid-open/vamis-core test`（含 `package-boundary.test.ts`、`mock-brand.test.ts`、`tabs.test.ts` 等，日志 `core-full.log`） | **158 文件 / 1485 测试全部通过（exit 0）**（基线后外部主线 core 已增至 1484，另加本批 1 个 `tabsCollapseBtnLabel` 新测试） |
| SDK 受影响定向 `vitest run tabs collapse portlet pagination custom-style locale i18n`（日志 `sdk-targeted.log`，含 `custom-style-ui` 12 测、`pagination-wrapper-ui` 3 测及 4 个新增运行时 locale 测试） | **20 文件 / 66 测试全部通过（exit 0）**（本批另 4 个 SDK 运行时测试文件各 1 测均在其中通过） |
| `pnpm typecheck`（根全仓 `vue-tsc --noEmit`） | **0 错误（exit 0）**（首轮报 6 处测试 TS 参数/断言类型小误——`flush(rounds=8)` 无参签名与 `pipeOut` 双参调用类型收窄，全部修正测试标注后复跑 0 错误，产品源码首轮即无 TS 错误） |
| `editor-i18n-guard` 审计与测试（`auditEditorI18n` 同 `scripts/editor-i18n-guard.mjs` 逻辑） | **0 错误**，`increasedFiles:[]`、`newFilesWithChinese:[]`；硬编码中文总数 **2160 → 2125**，`panel-metadata.ts` **789 → 754**（基线 JSON 同步降至 754）；`editor-i18n-guard.test.ts` 通过 |
| `pnpm contract:plan` 后 `pnpm contract:plan:check`（含漂移守卫） | 通过：155 项完整、Checklist/最终验收勾选与 `进行中` 状态一致（5 行保持 `进行中`，前六项勾 `[x]`，`gates`/`writeback` 与 5 个 `unit:*` 未勾）；漂移守卫 **found canonical 20**（原 14 + 本批 6）、内建专用面板类型 24、属性/样式/事件 `353/21/67`、**运行时挂载待核 0 项、0 错误** |
| `pnpm version:check` 与 `pnpm registry:check` | 通过（版本 `0.1.0-alpha.1` 11 份 `package.json` 一致；渲染器注册生成物 `--check` 已同步无漂移） |
| `git diff --check` | 通过（exit 0） |

##### 9. 真实浏览器矩阵与双站截图证据（均在 `/tmp/vamis-bl02-verify/`，不提交 git；未新增依赖；临时服务 `finally` 清理）

1. **Chromium 计算样式/事件/写回/双语矩阵（`main.ts` + `run.mjs`，临时 Vite 端口 `5223` `strictPort` 在 `finally` 关闭，`lsof` 确认端口已释放）**：报告 `/tmp/vamis-bl02-verify/report.json` **42/42 通过（`passed:42, failed:0`），`pageErrors: []`（exit 0）**。明细：
   - 10 项 Tabs 样式与契约/清理断言：P24/E5/S3 且 `panelControlClassName` 不在顶层；`titleControlClassName` 激活 `focused` 25px 与非激活 default 15px 并存、`page.mouse.move` 纯悬停 19px、移开恢复 15px、禁用 27px；toolbar 17px、content 18px；4 个 `wrapperCustomStyle` selector `letter-spacing` 2/3/4/5px 各打各目标；嵌套 `tabs[0]` `panelControlClassName` 在 link 与 pane 计算字号 23px 且不挂根；卸载后 3 个 `<style>` 全清。
   - 5 项无样式组件预置 `themeCss`/`wrapperCustomStyle` 反向验证：5 个 canonical `styles:[]` 一致且 0 伪类 0 `<style>` 注入。
   - 14 项纯运行时真实 `page.mouse` 鼠标序列与组件交互：Collapse `mountOnEnter` 首次点开才挂载、过渡期间高度内联动画与 200ms 后非 0 自动高度、`unmountOnExit` 退场期 DOM 仍在且过渡后销毁；`change`→`expand`/`collapse` 顺序与单次计数、布尔 `collapsed`；Group 子点击组 `change` 一次不双派、组不派 `expand/collapse`、宿主 click 一次；Tabs 切换 `change(value)`、关闭 `delete(value)` 一次不增宿主 click/change、加号新增本地 tab；`collapseOnExceed` 更多下拉展开 3 个隐藏项并点选激活；Portlet 当前/禁用 tab 0 `change`；Pagination `change` `page/perPage/dir` 一次 + core `totalCount`/`prev` 中英切换；PaginationWrapper 内嵌页码更新本地文本而 wrapper `change` 0 次、宿主 click 一次。
   - 4 项运行时双语与宿主优先级：`Collapse` 默认标题同实例 `折叠→Collapse`、双实例独立语言切换、`extendLocale` 宿主覆盖 `HostCollapseOverride`；`PaginationWrapper` `请配置内容↔Please configure content`；`Tabs`/`Portlet` 默认 `Tab N` 在 `VamisRoot` `translate` prop 覆盖下显示 `HOST-1`。
   - 9 项真实浏览器 `VamisEditor` 断言 + 外观写回：6 个 canonical 逐一 `managerInfo` 验证契约 P/E/S 数量与事件名、`pd/sd/ed` 全 `[]`、事件菜单不重复；6 个 canonical 逐一在右栏真实输入/开关/select 点选驱动画布 Schema/DOM 并 `undo`/`redo` 精确恢复；`tabs` 外观真实 `ThemeFontControl` 字号下拉选 `26px` 后画布激活 tab 按钮 `getComputedStyle` `font-size` 变 `'26px'`，undo 回非 26px，redo 回 `'26px'`；切 `en-US` 后外观英文 `Title style`/`Toolbar style`/`Content style`/`Tab text custom CSS`/`CSS classes` 同步显示且 Schema JSON 完全不变。4 张编辑器截图（`screenshots/editor-tabs-appearance-zh.png`、`editor-tabs-appearance-en.png`、`editor-collapse-properties-zh.png`、`editor-pagination-properties-zh.png`）已逐张查看：英文外观 26px 只作用在激活 tab `样式甲`（明显大于未激活的 `样式乙`）而业务文案保持中文；Collapse 面板 `可折叠`/`显示箭头`/`FieldSet 风格` 开关为蓝色提示态但 Schema 未写入键，`body`/`expandIcon` 只读卡带「打开源码」、`其他属性` 恰 1 个 `收起后卸载`、`状态` 组含 `禁用`；Pagination 面板分组与只读卡 `layout`/`perPageAvailable` 正确（数字输入显示 `10.0000000000`/`100.0000000000` 是 G1 `input-number` `precision:10` 显示特性，Schema 为数值）。画布左上选中浮标部分遮挡首标签与 en 下左侧物料名仍中文均为编辑器既有 chrome/物料基线（同 B-L01 记录），非本批回归。
2. **双站同路径文档截图（严格先循环拍完 Amis `http://localhost:8888/zh-CN/components/<slug>` 6 张再循环拍 Vamis `http://127.0.0.1:5173/components/<slug>` 6 张，`docs-shots.mjs` → `docs-screenshots.json`；8888 为既有 `/Users/maxid/Develop/IdeaProjects/github/amis-r` Vite 服务 PID 30507，5173 为既有本仓 `playground` Vite 服务 PID 21595，本 lane 未重启或杀这两个进程）**：另补拍两侧 `collapse` 文档「手风琴模式」章节同位置图各 1 张（`accordion-shots.mjs` → `accordion-shots.json`，同样先 Amis 后 Vamis），共 **14 张文档截图 + 4 张编辑器截图 = 18 张，全部逐张人工查看**：
   - **5 个两侧均有文档正文的 slug（HTTP 200，`docs-screenshots.json` 记录两侧文档 h1）**：`collapse`（Amis h1 `Collapse 折叠器`，Vamis 同 h1）：基本用法第 1 项展开灰底内容 `'这里是内容1'` 与 `标题2/标题3` 收起，结构一致；**`collapse-group` 在两站都合写在 `collapse.md` 内**——补拍的手风琴章节截图显示两侧手风琴三项框体、展开箭头与 `这里是内容1` 内容视觉一致，且两侧右侧 TOC 均有 `CollapseGroup 属性表`/`CollapseGroup 事件表`。`tabs`（两侧 h1 `Tabs 选项卡`）：基本 `Tab 1`（蓝字下划线激活）`Tab 2` `Content 1` 与下方案例 `收入`/`支出` `金额：199元` 视觉一致。`portlet`（两侧 h1 `Portlet 门户栏目`）：基本 `标题` 激活下划线 + `标题2` + `这是一段描述信息` + `Content 1` 框线结构一致。`pagination`（Amis h1 `Pagination 分页组件`，Vamis h1 `Pagination 分页`）：基本 `共 999 条` `10条/页` 页码第 2 页蓝框激活 `1..5 ... 100` `跳转至` 输入与 `前往` 按钮排布一致。`pagination-wrapper`（两侧 h1 `PaginationWrapper 分页容器`）：顶部分页框体页码 1..5 与下方 `分页表格` `Engine`/`Version` 两列行结构一致（可见差异是宿主 mock 行字符串不同：Amis `Trident` vs Vamis `Trident - wbga2`/`Trident - kjlK0r`，来自文档示例的各自 mock 数据，非组件回归）。
   - **`collapse-group` 独立 URL 两侧均无独立正文（如实记录不虚称一致）**：Amis `../amis/examples/components/Components.tsx`（及运行中的 `amis-r`）只注册 `/zh-CN/components/collapse` 而未注册 `/zh-CN/components/collapse-group`（手风琴与 CollapseGroup 属性/事件表在 `collapse.md` 内）；实测 Amis 8888 访问 `/zh-CN/components/collapse-group` 返回 HTTP 200 SPA shell 但页面无 `h1`、正文区空白（截图 `docs/amis-collapse-group.png` 仅顶栏与侧栏）。Vamis 5173 访问 `/components/collapse-group` 同样无独立文档（`website/src/components/` 只有 `collapse.md` 无 `collapse-group.md`），页面正文明确显示 `没有这份文档：/components/collapse-group`（截图 `docs/vamis-collapse-group.png`）。两侧组件合并文档路径均为各自的 `/collapse` 文档页，该页上的手风琴实际组件视觉已在补拍截图中核对一致。
   - 其余可见差异均为两站各自外壳、顶栏/侧栏/TOC 编排与 Vamis 实现进度 banner（进度百分比未因本批契约迁移调整）以及 Vamis 正文重写编排；运行时 SFC 默认皮肤在本批只改了固定回退文案的翻译取值（zh-CN 默认文案逐字不变），未改布局 CSS。

**本 lane 交付边界**：6 份 canonical 契约、词包、纯入口导出、专用/契约引用面板与自动收集、专有/宿主事件 `dataSchema` 与单源迁移、Tabs 顶层样式与嵌套 owner 分离、运行时文案 i18n、A/B 与 B→A→B 保真、Chromium 与双站截图均已交付验证。**标准根 `pnpm test`（含 `version:check`/`registry:check`）与因 `contracts` 入口变更的 `pnpm build`/`preview:size` 留主代理收口**；主代理通过后再把 §6 CCP-003/009/010/012/014 五行改 `已完成` 并与 §7.4.2 的 `unit:collapse+collapse-group`（生成器 unitKey 实测为 `collapse+collapse-group`）、`unit:pagination`、`unit:pagination-wrapper`、`unit:tabs`、`unit:portlet` 五勾选同一笔同步，同时勾 `B-L02:gates`、`B-L02:writeback`。下一阶段为 B-F01。

#### B-F01 功能族 9 实施单元 / 9 canonical 审计与验收记录（2026-12-27，已完成）

##### 1. 范围、canonical 与状态边界

本批严格覆盖 **9 个独立实施单元 / 9 行 CCP / 9 份 canonical**：`CCP-019` `button-group`、`CCP-033` `button-toolbar`、`CCP-020` `breadcrumb`、`CCP-021` `custom`、`CCP-022` `dropdown-button`、`CCP-024` `nav`、`CCP-025` `anchor-nav`、`CCP-026` `tooltip-wrapper`、`CCP-027` `popOver`（宿主属性契约）。其中前 8 个业务 type 均在 `RENDERER_DEFS`（`button-toolbar` `isFormItem:true`，`custom` `wrap:false`，`breadcrumb` `styleToComponent:true`，`nav` 静态 alias `navigation`，`tooltip-wrapper` 静态 alias `tooltip`），各自建同目录同置 `<Component>.meta.ts` / `<Component>.locale.ts`（`custom`/`dropdown-button` 在 `renderers/rest/`，`anchor-nav`/`tooltip-wrapper` 在 `renderers/layout/`）。`popOver` 是**宿主属性契约**（Amis/Vamis 文档与两侧源码一致确认 `popover 不是一个独立组件`，由 `PopOverHost.vue` 挂在 `tpl`/`static`/table 列/list/cards 等宿主上），契约 `contract.type = 'popover'`（与 catalog key 一致），不在 `RENDERER_DEFS`：借助 `createComponentContractQuery` 的小写键索引，`getComponentContract('popOver')` 与 `getComponentContract('popover')` 均 `found` 且 `canonicalType: 'popover'`、`requestedType` 原样保留。生成器 `unitKey` 因 token 不在 `RENDERER_DEFS` 走 `contract:${tokens[0].toLowerCase()}` 得到 **`contract:popover`**，最终验收 itemId 实测为 **`unit:contract:popover`**，三者完全一致（先写公共查询测试 R22）。

9 份 `contract` 与 `locales` 全部加入 `packages/vamis/src/contracts.ts` `DEFAULT_ENTRIES` 并从 `@maxid-open/vamis/contracts` 纯导出；`contracts-pure-entry.test.ts` 与 `b-f01-pure-locales.test.ts` 证明 `contracts` 依赖图不含 `.vue`/register/editor/component-runtime-locale，纯导入不调用 `registerLocale`/`extendLocale`/`registerComponentRuntimeLocales`。九行 CCP、B-F01 八项 Checklist 与九个最终单元现已全部完成。组件 TODO 百分比、Amis 对齐完成度与 `status` 未上调，未改任何 `renderer-defs.ts`/`renderer-loaders.ts` 生成物或新增注册 type，下一阶段为 B-FormCore。

##### 2. 九单元属性、事件、样式与面板实测统计

| canonical（contract.type） | meta / locale 位置 | 属性（auto+custom） | 事件（contract 来源） | 样式 | 词包键数（zh/en 各） | 专用面板与 A/B 差量（B vs A） |
|---|---|---|---|---|---|---|
| `button-group` | `renderers/ButtonGroup.meta.ts` | **7**（5 auto + 2 custom） | **3**：`click/mouseenter/mouseleave` | `[]` | 32 | `buildButtonGroupPanel` 契约引用 + 单 `buttons` list-items；B 多自动收集 `disabled`（7P vs 6P）、`mouseenter` |
| `button-toolbar`（isFormItem:true） | `renderers/ButtonToolbar.meta.ts` | **35**（24 auto + 11 custom） | **3** 宿主鼠标事件 | `[]` | 69（含 G4 `FORM_ITEM_LOCALES`） | `buildButtonToolbarPanel` G4 refs + 共享按钮 list-items；B 多 `inline`（35P vs 34P）、`mode.row` 枚举 |
| `breadcrumb` | `renderers/Breadcrumb.meta.ts` | **12**（8 auto + 4 custom） | **3** 宿主鼠标事件 | `[]` | 28（含 `Breadcrumb.dropdown`） | `buildBreadcrumbPanel` 全契约化（11 显式 ref + `popOverContainerSelector` 自动收集）；B 多 `popOverContainerSelector`（12P vs 11P）、`tooltipPosition.right` |
| `custom`（wrap:false） | `renderers/rest/Custom.meta.ts` | **11**（4 auto + 7 custom） | **3** 自派鼠标事件（契约 `createHostMouseEvents` 形状） | `[]` | 22 | 新建 `buildCustomPanel` 入 `PANEL_BUILDERS`；B 多自动收集 `inline`（11P vs 10P）、`mouseenter` |
| `dropdown-button` | `renderers/rest/DropdownButton.meta.ts` | **27**（21 auto + 6 custom） | **3** 宿主鼠标事件 | `[]` | 66 | `buildDropdownButtonPanel` 22 refs + 单 `buttons` list-items + 4 自动收集；B 多 `mobileUI`（27P vs 26P）、`mouseenter` |
| `nav` | `renderers/Nav.meta.ts` | **25**（15 auto + 10 custom） | **7**：`click/change/toggled/collapsed/loaded` + `mouseenter/mouseleave` | `[]` | 63（含 4 个 `Nav.*` 运行时键） | `buildNavPanel` 24 refs + `collapsed` 自动收集；B 多 `collapsed`（25P vs 24P）、`mouseenter`（7E vs 6E） |
| `anchor-nav` | `renderers/layout/AnchorNav.meta.ts` | **5**（3 auto + 2 custom） | **3** 宿主鼠标事件 | `[]` | 17 | 新建 `buildAnchorNavPanel` 入 `PANEL_BUILDERS`（4 refs + `direction` 自动收集）；B 多 `direction`（5P vs 4P） |
| `tooltip-wrapper` | `renderers/layout/TooltipWrapper.meta.ts` | **21**（14 auto + 7 custom） | **3** 宿主鼠标事件 | `[]` | 39 | 新建 `buildTooltipWrapperPanel` 入 `PANEL_BUILDERS`（19 refs + `mouseLeaveDelay`/`disabled` 自动收集）；B 多 `mouseLeaveDelay`（21P vs 20P） |
| `popover`（查询兼容 `popOver`） | `renderers/PopOver.meta.ts` | **5**（4 auto + 1 custom） | **0**：显式 `events: []` | `[]` | 10（含 `PopOver.viewDetail`/`PopOver.close`） | **不建专用面板**（无 `PANEL_BUILDERS`/`PanelOnlyPlugin`/调色板/独立 renderer）；纯导出宿主布局槽位 `popOverHostPropertyPanelLayout()` 在真实宿主 `tpl` 三代验证；B 多 `popOverEnabled` 与 `textOverflow.ellipsis` 选项 |
| **合计** | 9 组同置文件入 `DEFAULT_ENTRIES` | **148**（**98 auto + 50 custom**；`edit` 字段无 `readonly`，只读呈现由 custom 自动降级） | **28**（23 宿主鼠标/指针项 + 5 Nav 专有） | **0**（全部 `styles: []`） | **346 / 语言**，9 包之间键零交集 | found canonical **29**（原 20 + 9）、内建专用面板类型 **32**、运行时挂载待核 **0** |

所有 `contract.properties` 均无重复名，无静态 `defaultValue` 除唯一无条件 `dropdownButtonCloseOnOutside`（运行时 `!== false`）的 `defaultValue: true` 面板提示（真实编辑器与 Chromium 实测初始 `checked === true` 而 `'closeOnOutside' in m.schema === false`、`canUndo === false`）。布尔动态回退（`vertical`/`tiled`/`showArrow`/`enterable`/`rootClose`/`stacked`）、数值回退（`labelMaxLength` 16、`indentSize` 16、`mouseLeaveDelay` 200）、`mode` 与 `stacked` 联动默认、`activeKey`/`defaultIsOpened` 挂载初值均未写死静态 `defaultValue`。

##### 3. 逐字段三方审计、共享片段复用、owner 与安全边界

1. **种子非全集与未消费字段防伪造**（逐行对照 Vamis SFC、`vamis-core/src/utils/*` helper、Amis 6.13 renderer/`amis-editor/src/plugin/*` 与编辑器真实面板）：
   - `button-group`：`core/utils/button-group.ts` 只消费 `buttons ?? body`、`vertical === true`、`tiled === true`、`btnLevel`、`size != null`、`disabled === true`（`vertical || tiled` 补子项 `block`）。Amis 种子里的 `btnActiveLevel`、`btnClassName`、`btnActiveClassName`、`options`（`Form/ButtonGroupSelect` 点选 options）在 Vamis `buttonGroupButtons` 与 SFC 中**均不读取**，全部记入 `BUTTON_GROUP_NON_PROPERTY_FIELDS` owner 而不伪造面板能力。
   - `button-toolbar`：SFC 读 `schema.buttons || schema.body`（`asArray`）并内挂 `<FormItem :schema="schema">`。复用 G4 `createFormItemProperties({ exclude: ['placeholder', 'visible', 'visibleOn'] })` 共 33 项（`placeholder` 在 FormItem.vue 与 ButtonToolbar 均无渲染消费故排除，`visible`/`visibleOn` 归公共 `stateGroup` 单一槽位）+ `createButtonCollectionProperties('ButtonToolbar')` 共享片段；`name`/`label`/`labelRemark`/`remark`/`required`/`mode` 等全部直接克隆 G4 属性对象（测试逐项 `toEqual` 且非同一引用、`options` 深拷贝不共享），不另写第二份 name/label/校验 options 清单。Amis `FormBaseControlWithoutSize` 外观在 Vamis 经 G4 FormItem `size`/`mode` 真实外壳消费；`styles: []` 不伪造 ButtonToolbar 自有 themeCss。
   - `breadcrumb`：补齐非种子 `tooltipPosition`（core `breadcrumbTooltipPosition`）、`dropdownClassName`/`dropdownItemClassName`（SFC `resolveClassName` 实消费）与 `popOverContainerSelector`（`overlayContainerFrom`）；`items ?? links ?? options` 与 `source` 变量/接口回退全记。`mouseEnterDelay`/`mouseLeaveDelay` 在 SFC `tipConfig` 中固定写死 `300`，不读取 `schema.*`，明确记 `NON_PROPERTY_FIELDS` 不建伪属性。面板删掉会把对象/数组字符串化或格式脆弱的 `json('items')` 与纯文本 `source`，`items`/`links`/`options` 为只读卡 + YAML 源码入口，`source` 用 `customField: input-text` 支持字符串表达式编辑、ApiObject 自动回落只读卡。
   - `dropdown-button`：经 core `dropdownButton*` helpers 与 `dropdownButtonTooltipConfig → actionTooltipConfig` 追踪出隐藏消费：`title` 在 `tooltip` 缺省时可作 tooltip 文本回退（`actionTooltipSource`），`placement` 是 `tooltipPlacement` 的别名（注意它与菜单 `align` 不同，只作用 tooltip），另有 `vendor`（`iconVendor`）、`mobileUI`（`overlayIsMobile`）、`popOverContainerSelector`（`overlayContainerFrom`）及 `disabledTip`/`tooltipTrigger`/`tooltipRootClose` 全部真实消费，均入契约。`buttons ?? body` 共享按钮列表片段，复用 `ACTION_PROPERTIES` 中 `label/level/size/icon/rightIcon/block/iconOnly` 纯函数克隆（保持 `label.accepts:[false]`、level 11 项与 size 4 项 options `value` 单一真源，映射到本组件 labelKey 并剥离 `block.defaultValue:false`）。Action 的 `actionType`/`api`/`dialog`/`drawer`/`url`/`msg`/`activeLevel` **不混入**根按钮契约（归 `buttons[i]` 子按钮 Schema）；顶层 `enterable` 等未被 `actionTooltipConfig` 默认读取的项归 `tooltip` 对象内部 owner。`closeOnClick`/`closeOnOutside` 真实点击与外侧 `mousedown` 行为在 happy-dom 与 Chromium 双重验证。
   - `nav`（按 1340 行实际 SFC 审计，旧 `V80` 行号元数据不可信）：补齐 `defaultOpenLevel`（core `navDefaultOpenLevel`）、`expandPosition`（`before/after`）、`expandIcon`（字符串图标或 Schema 对象联合）、`itemBadge`/`itemActions`、`popupClassName`、`searchConfig`、`showKey`、`overflow`（popup/swipe 配置对象）、`deferApi`（链接 `deferApi` → 顶层 `deferApi` → `source` 回退）、`saveOrderApi`、scoped 注册 `name`。严格区分**链接级**字段：脚本正则初筛看到的 `defer`（`link.defer`）、`disabledTip`（`link.schema.disabledTip`）实为 `links[i]` 内嵌字段，顶层 `schema.defer`/`schema.disabledTip` 不被读取，连同别名 `badge`（`itemBadge ?? badge` 只保留单一 `itemBadge` 编辑槽）、`activeKey`（Nav 用 `showKey` 初始化 `currentKey`）、Amis 函数回调 `onSelect`/`onOrderChange` 一并写入 `NAV_NON_PROPERTY_FIELDS` 且与 25 个属性名**零交集**。`links` 树形数组保持 `custom` 只读卡 + 源码（不用扁平 `list-items` 破坏嵌套 `children`/`label` Schema），`source` 支持字符串纯变量表达式编辑与 API 对象只读保护。
   - `anchor-nav`：`active` 为 `number|string`（甚至 `0`）联合，用 `custom` + `customField:{type:'input-text', pipeOut: numericStringOut}`，输入 `'0'` 写回数字 `0`（真实 VamisEditor 实测 `typeof === 'number'` 与 undo 恢复），非数字字符串写字符串；`body` 顶层不被 `anchorNavSections` 读取（只读 `links[i].body`），记入 `NON_PROPERTY_FIELDS`。
   - `tooltip-wrapper`：21 项全部有真实消费路径（含 `VamisTooltipLayer` 消费的 `tooltipClassName`/`tooltipArrowClassName`/`tooltipBodyClassName`/`tooltipStyle` 与 `overlayContainerFrom` 的 `popOverContainerSelector`）。`title`/`content`/`tooltip` 为 `schema/custom` + `customField input-text`（字符串可编辑，Schema 对象只读卡不字符串化）；`trigger` 为纯 `custom` 只读卡，字符串 `'hover'` 与数组 `['hover','click']` 都不经 Amis 插件式 `join(',')/split(',')` 破坏类型。
   - `popOver` 宿主契约读取层级：只有 5 个**顶层**宿主字段真正由 `core/utils/popover.ts` 顶层读取——`popOver`（boolean/string/对象联合，`popOverBodyNode`/`hasPopOverConfig` 消费）、`popOverEnable`、`popOverEnabled`、`popOverEnableOn`、`textOverflow`，进入 5 项契约属性。而 `trigger`/`showIcon`/`title`/`body`/`position`/`mode`/`offset`/`popOverClassName` 全部由 helper **只从 `popOver` 对象内部**读取（`popOverObjectClass` 读 `popOver.popOverClassName ?? popOver.className`），全部以 `popOver.<key>` owner 记入 `POP_OVER_NON_PROPERTY_FIELDS`，与 5 个属性零交集；测试与 SDK 实证顶层 `trigger:'hover'`/`showIcon:false` 不会干扰 `popOver:{trigger:'click'}` 与默认放大镜显示。`popOverOverlaySchema` 还会把 `...obj`（含 `size`/`actions`/`tpl`）展开进 dialog/drawer schema，已在 `NON_PROPERTY` owner 说明。
   - 通用 `className`/`style`/`id`/`onEvent`/`themeCss`/`wrapperCustomStyle`/`visible`/`visibleOn` owner：9 包 `NON_PROPERTY_FIELDS` 与各包 `properties` 名字零交集（逐包测试 + 纯入口测试断言）。DOM 归属精确区分：`breadcrumb` `styleToComponent:true` 使 `schema.style` 经 `rootStyle` 落**内层** `div.vamis-breadcrumb` 而外层 `nodeStyle` 不再叠加（Chromium `getComputedStyle().width` 实测），其余业务组件 `style` 与 `className` 落外层 `div.vamis-node`（`dropdown-button`/`nav`/`tooltip-wrapper`/`button-group` 内层根不绑顶层 `className`）；`custom` `wrap:false` 运行态直接在自己根标签绑 `rootClass`/`rootStyle`（含 `cssVars`），`wrapperComponent`/`inline` 按 `customWrapperTag` 决定 `span`/`div`（Amis 6.13 既有语义：不拿任意 `wrapperComponent` 字符串当标签名）。
2. **专用 list-items 与面板双路径零诊断**：`buttonsListField()` 返回 `list-items-editor`（`panelCustomControl:true`、无 `__editorContractField`、非 `contract-property`），在 `composePropertyContractPanel` 的 `isHandWrittenField` 判定中为手写专用字段，因此契约 `buttons`（`array/custom`）声明了能力元数据而自动收集自动跳过它，面板只保留 1 份列表编辑器；`rawNames` 与最终 DOM 均无重复字段名。对 `custom`/`anchor-nav`/`tooltip-wrapper` 开工先用一次性 Vitest 探针实测 `EditorManager.buildPanels()`：三者均无 `hasDedicatedPanel`，`resolveEditorProperties` 为 `none`，Manager 右栏仅调色板插件的裸 `className` + `状态` 面板（报告 `/tmp/vamis-bf01-verify/pre-manager-audit.json`），故新建专用契约面板证明其结构化分组、`customField` 与只读保护价值。`popover` 刻意**不**入 `PANEL_BUILDERS`（避免 `registerPanelOnlyPlugins` 为非 renderer 的 `popover` 创建 `PanelOnlyPlugin`、伪称可独立拖入画布），也不入 `PANEL_ALIASES`；导出的纯函数 `popOverHostPropertyPanelLayout()` 作为宿主属性边界槽位在测试与宿主插件 `pluginProperties` 配合实证。`buildPanelBody` 与 `EditorManager.buildPanels()` 双路径对 8 个专用面板全部字段每字段恰 1 个、`contract-property` 残留 0、属性/样式/事件诊断全 `[]`；`panel-coverage`/`panels`/`panel-stable-id`/`crud-appearance`/`panel-ids`/`theme-and-order`/`theme-base-builder` 守卫全过。
3. **Custom 安全边界与 D8 诊断**：`resolveCustomHook(kind, raw, env.trusted === true)` 原逻辑一字未改——函数字面值原样调用；字符串函数体仅 `env.trusted === true` 经 `new Function` 编译；`untrusted` 返回 `skipped:'untrusted'` 跳过且 `reportedSkips` 对同 `kind:raw` 只报 1 次；语法错误 `invalid` 报编译失败不崩渲染。SDK 与 Chromium 实测 untrusted 下 `onMount` 字符串未执行（`data-*` 标记为 null）且 `env.onDiagnostic` 收到精确中文 message `custom onMount 字符串函数体需要 env.trusted，已跳过`，trusted 下 `data-trusted-value` 与 `data-update-called` 正确执行。面板 textarea 只编辑字符串源码文本，**不放宽任何运行时 trusted 门**；函数值 `onMount` 当前值为 function 时自动落只读卡不转成源码字符串。按现有 D8 规范核过：`reportDiagnostic` 的钩子中文 message 属开发诊断日志（非界面固定 UI 文案），保留中文原文不盲目翻译，也不翻译 `Error.message`。`html` 为作者受信 HTML 的既有 `innerHTML` 语义，本批不改 sanitizer。

##### 4. 事件迁移、SELF_CLICK/SELF_POINTER 与 alias 回退

- 先查 `SchemaRenderer.vue` `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES` 再定契约：
  - `button-group`、`button-toolbar`、`breadcrumb`、`anchor-nav`、`tooltip-wrapper`、`dropdown-button` 均不在两个集合，SFC 也无自有 `runOnEvent`/`dispatchEvent` 专有事件，外层 `.vamis-node` `@click/@mouseenter/@mouseleave` 真实经 `rendererApi.dispatch(eventName, undefined, native)` 派发 3 宿主鼠标事件（`context.nativeEvent` 含 `{type, target:{className}}`）。Chromium `page.mouse` 实测 DropdownButton 主按钮点击冒泡触发宿主 `click` 一次且打开真实菜单；Breadcrumb 下拉箭头 `@click.stop` 只切下拉不冒泡出宿主 click。Amis DropdownButton 文档事件表列的 `mouseenter`/`mouseleave` 与宿主鼠标事件一致。
  - `custom` `wrap:false` 在运行时无外层 `.vamis-node`，由 SFC `onHostEvent`（228–233）自行 `rendererApi.dispatch` 3 事件，契约 3 事件带 `context.nativeEvent` `dataSchema`。但在**编辑器选中模式**下 SchemaRenderer 因 `editorPath != null` 仍渲染外层选中包装 `.vamis-node`：实测模拟真实浏览器指针进入路径（包装层与 Custom 根各发一次 `mouseenter`/`mouseleave` + 冒泡 `click`）在外层未豁免时 `mouseenter`/`mouseleave` 双派。按自然断言 RED（长度 2 ≠ 1）后将 `'custom'` 加入 `SELF_CLICK_TYPES` 与 `SELF_POINTER_TYPES`（Custom 根元素始终自绑这 3 个监听，外层包装豁免不影响 Custom 根自派），最终测试在临时移除豁免的 sha256 反向变异下明确得到 **6 次事件（期望 3）** 的干净 RED，恢复后 happy-dom 与 Chromium 真实 `page.mouse.click`/`page.mouse.move` 均精确各 1 次。该根因已合并进 `.cursor/rules/lessons.mdc` 既有自派事件条目。
  - `nav`：`click` 由 `emitEvent('click', { item })` 在 `onItemClick`/`onPanelItemClick`/`onExpandOverflow` 派发且 `nav` 在 `SELF_CLICK_TYPES`（`navigation` 亦在内）故外层宿主 click 被 `shouldHandleHostEvent` 跳过，不会双派（SDK 实测 `click` 监听只触发 1 次且 `event.data.item.label` 正确，`context.nativeEvent.type === 'click'`）。`change`（watch 激活项签名，`immediate` 但签名与空初值相同时不空发）携带 `value` 数组；`toggled` 在 `open` 更新与 defer 请求前携带 `item` 与布尔 `open`；`collapsed` 在 `collapsedLocal` watch（含 schema `collapsed` 外部更新与组件动作）携带布尔 `collapsed`；`loaded` 有 source 加载（`{ data: payload.value, items: next }`）与 defer 懒加载（`{ data: payload, item }`）两种真实字段形态，`dataSchema` 如实并列声明 `data`/`item`/`items` 可选项。prevented 语义逐源码与实测核清：`click` prevented 立即返回不选中不跳转不展开；`toggled` prevented 保持 `aria-expanded="false"` 且不触发 defer；defer `loaded` 先把状态置 `loaded:true` 再在 `deferChildren`/`opened` 写入前判 prevented（故 prevented 时不应用子项与展开）；source `loaded` 因 `remoteLinks`/`localLinks` 在 `await emitEvent('loaded')` 前已写入且不检查返回 event，故 preventDefault 后已加载链接仍显示——测试如实锁定该差异而不篡改运行时。`mouseenter`/`mouseleave` 不在 `SELF_POINTER_TYPES` 由外层宿主派发，故 Nav 契约共 **7** 事件（无伪造 Nav 专有 `mouseenter` 或第 3 个宿主 click）。SDK 用真实 DOM click + `ajax` action 把 `${event.data.open}`、`${event.data.value[0].label}`、`${event.data.collapsed}`、`${event.data.items}`、`${event.data.item.label}` 原类型传给 fetcher 验证字段路径与类型（`open` 为 boolean `true`），并用 `preventDefault` 动作实证上述全部 prevented 分支；另对 `onItemClick` 的 `if (clickEvent.prevented)` 做 sha256 反向变异得到跳转次数 `2 ≠ 1` 的 RED 并恢复 GREEN。
  - `popover`：`PopOverHost.vue` 自身不调用 `runOnEvent`/`dispatchEvent`，事件列表显式 `events: []`（关键：若省略 `events`，`resolveEditorEvents` 的 `Array.isArray` 判断会落 generic 兜底）。实测 `popover` 与 `popOver` 的 `resolveEditorEvents({includeGeneric:true})` 均 `source:'contract'`、`events:[]`，`eventsForType` 为 `[]`，Manager `getPluginEvents('popover')` 为 `[]`；真实宿主组件自己的 `onEvent` 仍归宿主 type 的事件契约，不伪称 popOver 独立事件。
- **alias 与宿主覆盖**：`navigation` 与 `tooltip` 均**未**写入 `scenarioTypes`（同 `pager` 策略）——`resolveEditorEvents({type:'navigation'/'tooltip', includeGeneric:true})` 为 `generic` 3 鼠标事件，`includeGeneric:false` 为 `none`（Manager `getPluginEvents` 为 `undefined`），不误继承 `nav` 的 `change/toggled/collapsed/loaded` 专有场景事件；属性侧 `resolveEditorProperties`/`resolveEditorEvents` 的 canonical 索引使 alias 属性正常拿到契约属性。`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 原本没有本批 9 个 type 的手写清单，迁入 canonical 后 `resolveEditorEvents` 直接以 `contract` 优先于 legacy/generic；宿主插件显式 `events` 数组与显式 `[]` 由 `resolveEditorEvents` 首段 `takeHost` 最高优先覆盖（平台既有逻辑回归未动），`submit`/`reset` 等 `TYPE_EVENTS` 保留未动。

##### 5. 样式契约与运行时固定文案 i18n

- **样式**：9 个 SFC（`ButtonGroup.vue`、`ButtonToolbar.vue`、`Breadcrumb.vue`、`Custom.vue`、`DropdownButton.vue`、`Nav.vue`、`AnchorNav.vue`、`TooltipWrapper.vue`、`PopOverHost.vue`）源码均无 `useCustomStyle` 调用；`button-toolbar` 内挂 G4 `FormItem` 的 `descriptionClassName` 注入属于 `FormItem` G4 共享外壳 owner，不计作 ButtonToolbar 自有区域。Amis `TooltipWrapper.tsx` 尾部 `<CustomStyle>`（`baseControlClassName`/`tooltipControlClassName`/`wrapperCustomStyle`）与 Amis `DropDownButton` 插件 `buttonStateFunc`/`theme:cssCode` 是 **Amis 有而 Vamis 未挂载**的能力差，已在 `NON_PROPERTY_FIELDS` 明确标注（不借此批扩运行时样式管道、不伪造契约样式）。9 份 `styles` 全为 `[]`，面板外观页 0 个伪造 `theme-base-fields`，保留通用 `className`/`style.*` 槽位与各组件真实消费的 `*ClassName` 字符串属性。Chromium 实测 Breadcrumb `style.width` 写 `320px` 落内层 `div.vamis-breadcrumb` 计算宽度 `320px` 并 undo 离开；TooltipWrapper 浮层 `tooltipClassName` 挂外层 `.vamis-overlay--tooltip`、`tooltipStyle` 与 dark 类挂内层 `[role=tooltip]`，补全 `themes.css` 后浅色计算前景/背景对比可读、深色浮层清晰。
- **运行时 i18n**（统一 `registerComponentRuntimeLocales` / `translateComponentRuntime` 机制，SFC setup 自注册运行时包，`extendLocale(..., false)` 不覆盖宿主预置，`env.translate` 与 `env.locale` 优先/插值回退）：
  - `PopOverHost.vue`：`aria-label="查看详情"` 改绑定 `translateComponentRuntime(env, 'PopOver.viewDetail', { fallback: '查看详情' })`（en `View details`）。同时审计出 `core/utils/popover.ts` `popOverOverlaySchema` 默认 `actions` 里硬编码 `label: '关闭'`（dialog/drawer 模式用户可见按钮）：给纯函数增加可选第 3 参 `closeLabel = '关闭'`（纯函数默认行为与原签名完全兼容，现有 `popover.test.ts` 全过；`...obj` 在默认 actions 之后展开故自定义 `popOver.actions` 始终覆盖默认），`PopOverHost` 传 `PopOver.close`（zh `关闭`/en `Close`）。SDK 实测同实例 `zh→en→zh` 按钮文案 `关闭→Close→关闭`、中文业务 `title/body` 原文不变、自定义 `popOver.actions` 的 `自有动作` 不被替换。SFC 无其它固定提示文案。
  - `Breadcrumb.vue`：无文本项下拉 caret 的兜底 `aria-label` 原为英文常量 `'dropdown'`，改接运行时键 `Breadcrumb.dropdown`（zh `下拉菜单` / en `Dropdown menu`），`BREADCRUMB_RUNTIME_LOCALES` 独立导出并注册；项文本存在时仍优先显示业务文本本身。既有 `breadcrumb-gaps-ui.test.ts` 7/7 原样通过。
  - `Nav.vue` + `nav/NavItem.vue`：固定中文 aria `清除搜索`、`取消搜索` 与两处重复 `title="拖拽排序"`、以及 `saveOrder` 无 `saveOrderApi` 时的 `env.alert('NAV saveOrderApi is required!')` 全部接 `NAV_RUNTIME_LOCALES`（4 个新键 `Nav.clearSearch`/`Nav.cancelSearch`/`Nav.dragSort`/`Nav.saveOrderApiRequired`，zh `saveOrderApiRequired` 保留原默认字符串，en 译 `saveOrderApi is required to save menu order`）；`NavItem.vue` 经 `useEnv()` + `computed` 响应式切换。以下 core 已有键**直接复用不重复打包**（测试断言 `NAV_LOCALES` 不含这些键）：搜索输入 placeholder 继续用 `placeholder.enter`（zh 请输入/en Enter，改经 `translateComponentRuntime` 确保同实例响应式）、搜索按钮 aria 用 `search`（zh 搜索/en Search）、swipe 左右箭头 aria 用 `Image.scrollPrev`/`Image.scrollNext`（zh 向左滚动/向右滚动，en Scroll left/Scroll right，与 Amis 文案一致）。加载态只有 spinner + `aria-busy="true"` 无固定文字，空 `links` 渲染空菜单无固定空态文案，API 失败走核心请求诊断而非固定 UI 文本（已在 SFC 逐项核实）。SDK 用真实 input 事件、mini 搜索点击展开、mock `ResizeObserver` 触发 swipe 度量出现左右箭头、以及真实模拟 `dragstart/dragover/drop` 数据掉落（`dataTransfer` 注入）触发 `saveOrder` → `env.alert` spy，验证上述中英切换与宿主预置/`extendLocale` 覆盖优先。
  - 其余 6 个 SFC（ButtonGroup/ButtonToolbar/DropdownButton/AnchorNav/TooltipWrapper/Custom）逐项扫描可见固定中文 UI 文案为**无**（DropdownButton 分组标题 `item.label` 与各项 `label` 为业务数据，AnchorNav 标题来自 `links` 业务数据，不翻译）。`NAV_LOCALES`/`BREADCRUMB_LOCALES`/`POP_OVER_LOCALES` 除各自运行时包同值合并外与组件编辑键同置，保证 `validateComponentContractLocales` 直接校验整个包两语言一致；运行时 SFC 只注册独立的 `*_RUNTIME_LOCALES` 小表（`BREADCRUMB_RUNTIME_LOCALES` 1 键、`POP_OVER_RUNTIME_LOCALES` 2 键、`NAV_RUNTIME_LOCALES` 4 键），词包身份去重不会与编辑器包冲突（同值 `extendLocale(..., false)`）。纯入口测试确认纯导入后 `makeTranslator('zh-CN')('Breadcrumb.dropdown')`、`makeTranslator('en-US')('PopOver.viewDetail')`、`makeTranslator('zh-CN')('Nav.clearSearch')` 等仍返回原键（未被提前注册）。

##### 6. A/B 与 B→A→B 保真（全部 9 单元完整真实 VamisEditor 三代）

共享夹具 `packages/vamis-editor/src/bf01-roundtrip-harness-fixtures.ts`（测试专用 `-fixtures.ts`，不进 i18n 扫描范围）复用 `filterBl01Contract` 过滤指定 canonical 的 `excludeProps`/`excludeEvents`/`excludeOptionValues`，`vi.doMock('@maxid-open/vamis/contracts')` 只对 `canonicalType` 匹配的查询返回变体契约，**其它所有 canonical/alias 契约与词包查询透传给真实实现**（与单契约替换 `createComponentContractQuery([one])` 不同，子按钮 `action`、G4 `formitem` 等其它契约在三代编辑器中照常工作）。每代之间先卸载上一代 app 再 `vi.resetModules()` 重新动态导入 `@maxid-open/vamis` 与 `VamisEditor.vue`，只挂同一个生产组件、同一布局与 `vamisEnv` 配置。`loadGeneration` 同时动态导入该代模块图内的 `property-contract.ts`，PopOver 的 `configureManager` 用这一代绑定 mock 契约的 `resolveEditorProperties('popover')` 作为真实 `tpl` PalettePlugin 的 `pluginProperties['tpl']` 宿主属性源（`resolvePropertiesForType` 原生支持 `plugin.properties` `HostPropertySource`），面板布局固定为生产导出的 `popOverHostPropertyPanelLayout()`，因此 PopOver 的 B/A 差异确实只来自契约变化而非测试改面板源码。

每单元三代流程全部断言：B1 属性数/字段 DOM/事件菜单精确匹配 B 契约且无诊断；B-only 控件（除 PopOver 外均选自动收集控件避免 A 缺 ref 诊断）在 B1 真实写回并 `undo`→`redo`→`undo` 精确往返；A 无 B-only 属性（含只读卡 `data-field-name`）与事件菜单项、0 属性/样式/事件诊断；A 只改一个指定字段后所有非目标顶层键与 `cleanNodeSourceValue` 业务结构（复杂树 `buttons/body/links/items/popOver`、钩子函数字符串、未知 `themeCss`/`wrapperCustomStyle`、未知 `onEvent` 键与枚举）逐键 `toEqual` 深等；A `undo` 恢复完整初始 Schema（包括被删除的新写入键）并 `redo` 回改后状态；B2 以 A 的结果 Schema 重新挂载后 B-only 控件与事件菜单全部恢复，业务值与 A 改后一致，并通过事件目标真实触发一次 `mouseenter` 得到 `BF01-MENTER|mouseenter` toast 一次且不改 Schema。PopOver B2 额外实测 `popOverEnableOn` 输入框把 A 遗留的 `'1 == 2'` 改回 `'1 == 1'` 后画布真实 `PopOverHost`（`[data-vamis-popover]`）重新出现并精确 undo/redo，点击放大镜打开嵌套 `popOver.body` 正文浮层；同时断言 `resolveRenderer('popover')`/`resolveRenderer('popOver')` 为 `null`、`RENDERER_DEFS`/`dedicatedPanelTypes`/`paletteGroups` 均无 `popover`/`popOver`。

##### 7. 逐行为 RED→GREEN 执行记录与透明偏差说明

全程逐轮只追加/修改一个公共 API 或真实用户行为测试（新测试文件首轮即 1 个 `it`），共 **46 个编号轮次（R01–R46，含 R44–R46 中的纯入口与两个补全 A/B）**，完整日志在 `/tmp/vamis-bf01-verify/rounds/`（每轮 `-red.log`/`-green.log` 或反向变异日志）与 `/tmp/vamis-bf01-verify/tdd-log.md`。所有 RED 均为 Vitest `AssertionError` 级别的断言差异，未用 TS 编译错误或模块不存在冒充 RED（首轮新契约一律通过既有公共 `getComponentContract` 查询断言 `status === 'found'` 得 `'absent'` RED，而非 import 不存在的导出）。分类如实汇报：

- **自然断言 RED → 最小实现 → GREEN 的轮次**（主要新增能力轮）：R01 button-group 契约（`absent`）、R02 button-group 面板 ref（raw 无 `btnLevel` ref）、R04 button-toolbar G4 复用契约（`absent`）、R05 button-toolbar 面板去手写（raw 无 `name` ref）、R06 button-toolbar 真实写回首轮发现测试未剥离编辑器注入 `$$id` 导致多键差异（改生产 `cleanNodeSourceValue` 断言 GREEN，另补产品反向变异 RED/GREEN）、R07/R08/R09 Breadcrumb 子集/补齐/面板三轮连续自然 RED、R10 Breadcrumb 运行时 `Breadcrumb.dropdown`（自然 RED `'dropdown'` vs `'宿主预置下拉'`）、R11 Breadcrumb A/B `popOverContainerSelector` 自动收集布局（先断言 raw 无该显式 ref 得自然 RED，再改 builder 后完整三代 GREEN）、R12–R14 AnchorNav 子集/补齐/专用面板三轮自然 RED、R17/R18/R19 TooltipWrapper 子集/补齐/专用面板三轮自然 RED、R22/R23 PopOver 公共查询与层级 owner 布局两轮自然 RED（R22 首轮即断言 `'absent'` 失败，测试无模块错误）、R24 PopOver `查看详情` aria（自然 RED `'查看详情'` vs `'宿主预置详情'`）、R25 `popOverOverlaySchema` 默认 `关闭` 文案（自然 RED `'关闭'` vs `'Close'`）、R27/R28/R29 Custom 子集/补齐/专用面板三轮自然 RED、R31 Custom 编辑器双派（先模拟真实指针祖先+目标进入路径得 `mouseenter` 长度 2 ≠ 1 的自然 RED，改 `SchemaRenderer` 集合后修复）、R33/R34/R35 DropdownButton 子集/补齐/面板三轮自然 RED（R35 中途一次 Edit `old_string` 漏一行 `sw('closeOnClick')` 未命中而并行删了 `SIZE_OPTIONS` 造成瞬时未定义，立即读取函数原文重替换修复后 GREEN，如实记录）、R38/R39/R40 Nav 子集/25P+7E/面板三轮自然 RED、R41 Nav 运行时 i18n（自然 RED `'清除搜索'` vs `'宿主预置清搜'`）。
- **覆盖已落地行为或跨轮组合的三代 A/B 验证轮**：对首轮直接跑即 GREEN 或产品代码未再改的验证测试，严格按任务规则用**字节备份 + SHA-256 校验恢复前后哈希一致**的临时反向变异补明确产品断言 RED，再恢复跑出 GREEN，绝不把首跑 GREEN 谎报成自然 RED。执行过的 sha256 反向变异共 17 组（R03 `ButtonGroup.vertical`、R06 `ButtonToolbar` required 透传、R15 `AnchorNav` `fromSelect` 保护锁、R16 `AnchorNav.meta` `direction`、R20 `TooltipWrapper` `onOutside` 忽略 `rootClose`、R21 `TooltipWrapper.meta` `mouseLeaveDelay`、R26 `PopOver.meta` `popOverEnabled`、R30 core `resolveCustomHook` `if (!trusted)` 守卫、R31 `SchemaRenderer` 移除 `custom` SELF 豁免、R32 `Custom.meta` `inline`、R36 `DropdownButton.onMenuClick` 关闭判断、R37 `DropdownButton.meta` `mobileUI`、R42 `Nav.vue` `clickEvent.prevented` 守卫、R43 `Nav.meta` `collapsed`、R44 `contracts.ts` 移除 `DEFAULT_ENTRIES` 中 `ANCHOR_NAV` 条目、R45 `ButtonGroup.meta` `disabled`、R46 `ButtonToolbar.meta` FormItem `inline` 排除），全部 `red_exit=1`（断言级 `AssertionError`）、恢复后 sha 完全一致且 `green_exit=0`。
- **过程失败全部归因且未遗留**（均为测试/夹具侧误写或需求演进，不篡改正确运行时）：① ButtonToolbar `labelRemark` 比较未剥离编辑器注入的 `$$id`；② `anchor-nav-contract` 首轮 Manager `PANELS []` 是测试漏 `registerRenderer` stub（补上即过，未改产品）；③ R20 首跑漏 import `vi`（ReferenceError，补齐后才产生真实 DOM owner 断言差异）；④ TooltipWrapper 首测把 `tooltipClassName` 断言到内层 `[role=tooltip]`，查实生产挂在外层 `.vamis-overlay--tooltip` 后修正测试 owner；⑤ R21 暴露共享夹具 `assertOnlyTargetChanged` 把目标新键也纳入键集合相等检查（B1 新增 `mouseLeaveDelay` 键被误判非目标差异），改夹具为非目标键集合比较后恢复 GREEN；⑥ TooltipWrapper 与 Custom 测试选择器曾选到内层/外层同类名节点（mouseenter 不冒泡应派给绑定宿主监听的目标元素，Custom 内外层同带 className 时须取 `:scope` 内层根），均先查 DOM 父子关系确认后修正测试；⑦ AnchorNav/PopOver `flush(rounds)` 参数、锚点 `scrollIntoView` 布尔参数联合类型与 `label` 联合 Schema 类型等 TS 标注问题只在测试文件，修正后 `typecheck` 0；⑧ `nav-events-contract` 曾误用 `scoped.updateProps({schema})` 改折叠态（`updateProps` 只管 data/locale/direction），改用公开 `mCol.updateSchema(next)` 后 5 事件全过；⑨ 临时浏览器 harness 首轮把 Breadcrumb 中间项写成 `:nth-of-type(2)`（兄弟全是 `span`，第 2 个是分隔符）、ButtonGroup 面板前用 `page.mouse.click` 点组中心选中了内层子按钮使右栏变 Button 面板、Nav 初始未写 `mode` 却期望 undo 回 `'inline'`，修正测试脚本后 34/34；⑩ 首轮浅色 Tooltip 截图因临时 harness 只引了 `styles.css` 漏引 `themes.css`（`--text-loud` 变量来源）显色偏浅，补 `themes.css` alias 并加计算前景≠背景且背景非透明断言后重跑 **35/35**，截图确认浅底深字清晰（非产品回归）。
- **既有基线测试断言零改动**：没有任何提交前已存在的测试断言被修改。仅本批自己在 R09 写下的 `breadcrumb-contract` 断言在 R11 把 `popOverContainerSelector` 由显式 ref 改为自动收集后同步了 raw ref 期望（built/Manager 每字段仍断言恰 1 个），以及本批子集测试 R12/R22/R38 由精确子集数组改为 `arrayContaining` + 长度下界以容纳下一轮扩充（均在本批同一未提交会话内）。editor 首轮全量 767 测唯一红就是 R9 这处自写断言未跟上 R11，修正后全量 767 测全绿；所有既有守卫（`panel-coverage`/`panels`/`panel-stable-id`/`crud-appearance`/`theme-and-order`/`editor-i18n-guard`/`contract-drift-guard`）零改动通过。

##### 8. 本 lane 已执行的门禁与验证结果（标准根 `pnpm test` 与 `pnpm build`/`preview:size` 按指令留主代理）

| 命令 / 门禁 | 实测结果（exit 0，除注明外） |
|---|---|
| 逐轮定向 Vitest（`packages/vamis-editor/src`、`packages/vamis-sdk/__tests__` 本批测试文件） | 46 个编号 TDD 轮次全部最终 GREEN；17 组反向变异均 `red_exit=1`（断言级）且恢复 sha256 一致后 `green_exit=0`（`rounds/*.log`、`tdd-log.md`） |
| editor 标准配置**无排除**全量 `pnpm --filter @maxid-open/vamis-editor test`（日志 `/tmp/vamis-bf01-verify/editor-full-2.log`；首轮 `editor-full-1.log` 仅本批 R9 自写断言失配 766/767，修正后全量重跑） | **225 文件 / 767 测试全部通过（exit 0）**（B-L02 基线 202 文件 / 729 测试全保留：净增 23 个测试文件 / +38 个测试，另 1 个非测试共享夹具文件；未改 `vitest.config.ts` workers/timeout） |
| Core 全量 `pnpm --filter @maxid-open/vamis-core test`（含 `package-boundary`、`mock-brand`、`popover.test.ts` 及全量 SchemaRenderer 相关回归，最终日志 `core-full-integrated.log`，较早一轮 `core-full.log` 为 158/1485） | **159 文件 / 1487 测试全部通过（exit 0）**（本 lane core 源码测试文件未新增；集成 HEAD 对比基线多出外部并行 lane 的 1 文件/2 测亦全过，`SchemaRenderer.vue` `custom` SELF 豁免与 `popOverOverlaySchema` 可选参数改动下全量无回归） |
| SDK 受影响宽口径匹配 `vitest run`（25 个现有及新增文件，覆盖 static/button/dropdown/tooltip/nav/popover/custom/breadcrumb/anchor/type-alias/overlay 等，最终集成 HEAD 复跑日志 `sdk-affected-integrated.log`，较早 `sdk-affected-wide.log` 同为 25/105；另首轮窄口径 18 文件/69 测亦全过） | **25 文件 / 105 测试全部通过（exit 0）**。其中包含本批全部 **8 个新增 SDK 测试文件**（每个 1 个综合 `it`：`anchor-nav-runtime`、`breadcrumb-runtime-locale`、`tooltip-wrapper-runtime`、`popover-contract-runtime`、`popover-dialog-drawer-locale`、`custom-contract-security`、`nav-runtime-locale`、`nav-events-contract`）与既有 `nav-ui`/`custom-ui`/`popover-host-ui`/`breadcrumb-gaps-ui`/`type-alias-registration-ui` 等回归。未跑 SDK 全量（其中含并行认证 lane 新增未跟踪测试，非本 lane 范围；标准根全量留主代理） |
| `pnpm typecheck`（根全仓 `vue-tsc --noEmit`） | **0 错误（exit 0，日志 `typecheck-2.log`）**。首轮仅报本批测试类型转换/参数标注 18 处（`typecheck-1.log`），产品源码首轮即 0 错误；未出现外部并行文件 TS 报错 |
| `editor-i18n-guard`（`editor-i18n-guard.test.ts` 与 `countEditorChineseStrings` 实测） | **9/9 测试通过**，0 违规文件/私有通道；`panel-metadata.ts` 中文硬编码计数 **754 → 725**，`test-fixtures/editor-i18n-baseline.json` 仅改一行上限 `754→725`（上限总和 **2125 → 2096**，只降不升） |
| `pnpm contract:plan` 后 `pnpm contract:plan:check`（含漂移守卫） | 通过：155 项完整；Checklist/状态一致（9 行 `进行中`，前 6 项勾 `[x]`，`gates`/`writeback` 与 9 个 `unit:` 未勾，`unitKey` 含 `contract:popover` 最终 itemId `unit:contract:popover`）；漂移守卫 **found canonical 29**（原 20 + 9）、内建专用面板类型 **32**、属性/样式/事件总累计 `501/21/95`、**运行时挂载待核 0、0 错误**（日志 `contract-plan-check-2.log`） |
| `pnpm version:check` 与 `pnpm registry:check` | 通过：`0.1.0-alpha.1` 11 份 `package.json` 一致；renderer 注册生成物 `--check` 无漂移（未改 `renderer-defs.ts`） |
| `git diff --check` 与组件 TODO 百分比核对 | 通过（见交付前最终复跑）；`2026-10-20-vamis-component-todo.md` 零改动，Amis 对齐百分比未上调 |

##### 9. 真实浏览器矩阵、双站截图与逐张查看记录（均在 `/tmp/vamis-bf01-verify/`，不进 git；未新增依赖；临时服务 `finally` 清理）

1. **Chromium 属性/事件/样式/双语/浮层安全矩阵（`harness/main.ts` + `run-browser.mjs`，临时 Vite 端口 `5241` `strictPort` 在 `finally` 关闭，`lsof` 确认无监听残留，Playwright browser 已 close）**：最终报告 `report.json` **`total: 35, passed: 35, failed: 0`，`pageErrors: []`（exit 0）**，`stats` 实测 P/E/S 汇总：`button-group` 7/3/0、`button-toolbar` 35/3/0、`breadcrumb` 12/3/0、`custom` 11/3/0、`dropdown-button` 27/3/0、`nav` 25/7/0、`anchor-nav` 5/3/0、`tooltip-wrapper` 21/3/0、`popover` 5/0/0。覆盖明细：
   - 8 个业务单元逐一在真实挂载 `VamisEditor` 右栏通过真实控件（input/textarea/switch/select option）写回驱动画布 DOM 并 `undo`/`redo` 精确恢复：ButtonGroup `tiled` 切画布 `is-tiled`；ButtonToolbar `label` 写 FormItem 标题 DOM 与 `required` 星标；Breadcrumb `separator` 改画布分隔符与 `style.width=320px` 内层根计算宽度写回/undo；Custom `html` textarea 改写画布 innerHTML；DropdownButton `label`/`hideCaret`/`btnClassName` 与菜单 `closeOnClick`/`closeOnOutside` 开关实测；Nav `mode` 切 `panel` 画布 class 与 `collapsed` 折叠 class；AnchorNav `direction` 切水平 class 与 `active` 数字 `0` 保型；TooltipWrapper `content` 写回改变真实打开浮层正文。
   - 8 个业务单元逐一在真实 DOM 事件页打开添加菜单核对 `data-event-option` 数组与契约完全一致（无重复项）；逐一在同实例切 `en-US`→`zh-CN` 断言右栏出现对应英文 label 与中文 label 且切换前后 `window.bf01.schema()` JSON **完全相等**。
   - 真实 `page.mouse` 打开 Breadcrumb caret 下拉（2 个子项 `ul.vamis-breadcrumb__dropdown` 可见）、悬停截断中间项打开含完整未截断业务名的 `.vamis-tooltip`（截图清晰显示完整文案）；真实打开 DropdownButton 菜单、点击菜单项在 `closeOnClick:true` 下关闭菜单；TooltipWrapper 悬停浮层浅色计算前景/背景不同且背景非透明、深色清晰；Custom 在编辑器画布真实 `page.mouse.click` 与 `page.mouse.move` 下 `click` 与 `mouseenter` toast 各精确 1 次。
   - Custom 在 Chromium `VamisRoot` 下 `trusted:false` 跳过字符串 `onMount` 且 `diags()` 含 `env.trusted，已跳过`，`trusted:true` 实际写入 `data-hook-ran="yes"`。
   - PopOver 在真实 `VamisRoot` 宿主 `tpl`（`type:'page'` 4 宿主）下：放大镜 `aria-label` 在 `zh-CN` 与 `en-US` 间切 `查看详情`↔`View details`；`nth(0)` 图标打开本地 `PopOver` 层（标题与正文可见，浅/深色截图后外部点击关闭）；`mode:'dialog'` 打开真实 `[data-vamis-overlay="dialog"]`（标题/正文/默认 `关闭` 按钮点击关闭）；`mode:'drawer'` 打开真实 `[data-vamis-overlay="drawer"]`（抽屉正文与 X 关闭）；`position:'fixed-center'` 打开 Teleport `.vamis-popover-fixed` 并外部 `mousedown` 关闭。Nav 运行时搜索 `input` 输入触发 clear 按钮，切 `en-US` 后实测 `clear` aria `Clear search`、搜索按钮 aria `Search`、拖拽手柄 title `Drag to sort`。
2. **双站同路径截图（`docs-shots.mjs` → `docs-screenshots.json`，严格先循环拍 Amis `http://localhost:8888/zh-CN/components/<slug>` 9 张再循环拍 Vamis `http://127.0.0.1:5173/components/<slug>` 9 张）**：两侧 8888（`amis-r` Vite，PID 30507）与 5173（本仓 `playground` Vite，PID 21595）均为会话前既有进程，本 lane **未重启、未杀也未改这两个服务**；自建临时服务已全部清理。9 个 slug 两侧全部 **HTTP 200** 且有对应组件正文 `h1`（无缺失路由需记录）：
   - `button-group` ↔ `/zh-CN/components/button-group`（Amis h1 `ButtonGroup 按钮组` / Vamis 同）：基本用法 `Button 百度一下 普通按钮` 连体横排与 `vertical:true` 三按钮纵向堆叠两侧一致（Vamis 采用项目 shadcn 皮肤与自带进度 banner，banner 仍写缺 `btnActiveLevel`，与本批运行时审计一致未调百分比）。
   - `form/button-toolbar` ↔ `/zh-CN/components/form/button-toolbar`（Amis h1 `Button-Toolbar 按钮工具栏` / Vamis h1 `ButtonToolbar 按钮工具栏`）：表单卡片内 `Text` 输入与 `按钮组` 下 `按钮 提交 重置` 横向排列结构一致。
   - `breadcrumb` ↔ `/zh-CN/components/breadcrumb`：基本用法 `首页 > 上级页面 > 当前页面`（首页图标、分隔符、末项加粗）与动态数据/分隔符章节排布一致；Vamis 额外说明 `style` 落根。
   - `custom` ↔ `/zh-CN/components/custom`：均说明 `type: custom` 与 `onMount(dom, value, onChange, props)` 安全/生命周期契约；Vamis 正文与示例编排为站点重写版（展示 `表单页面` 内可点击修改的 custom 控件，真实挂载无报错），与 Amis 首屏代码示例视图属文档编排差异而非渲染器回归。
   - `dropdown-button` ↔ `/zh-CN/components/dropdown-button`：基本用法 `下拉菜单 ⌄` 收起态按钮外观一致（两站右侧 TOC 事件表均列 `mouseenter`/`mouseleave`；Vamis 保持对齐说明菜单进出动画差异既有结论）。
   - `nav` ↔ `/zh-CN/components/nav`：基本用法 `Nav 1/2/3`（图标、首个高亮条、角标装饰、外部地址）及配置多层级展开树形在两侧结构与文案高度一致（Amis 右侧 TOC 事件表列出 loaded/collapsed/toggled/change/click，与本批 Nav 5 专有事件审计吻合）。
   - `anchor-nav` ↔ `/zh-CN/components/anchor-nav`：左侧锚点 `基本信息/工作信息`（子级 `工作信息-1` 缩进）与右侧表单内容区结构一致（激活态 Vamis 为描边框，Amis 为左侧竖线蓝字，既有皮肤差异未在本契约批改动）。
   - `tooltip` ↔ `/zh-CN/components/tooltip`（type 为 `tooltip-wrapper`）：基本配置 `hover 激活文字提示`/`click 激活文字提示`、`body` 删除图标示例一致（Vamis 说明内联 style/类名落外层宿主、浮层 Teleport 到 modal container）。
   - `popover` ↔ `/zh-CN/components/popover`（`popOver` 大写 O 文档 type）：两侧正文都明确写 **`popover 不是一个独立组件`**，CRUD `Rendering engine` 列 `Triden…`/`Gecko…` 截断文本 + 放大镜图标及底部分页条结构一致（mock 行数/分页总数来自各自示例数据）。
   - 25 张编辑器/交互截图（`screenshots/` 下 8 个单元 `editor-*-zh.png`/`editor-*-en.png` 共 16 张 + 9 张打开态/深色浮层图）连同上述 18 张双站文档图共 **43 张 PNG 已全部逐张人工查看**：英文右栏的分组标题、字段 label、选项 label、只读卡提示与 `Open source` 按钮均随语言切换，而画布业务文案/按钮文字/链接 label 保持中文不变。如实记录既有编辑器基线（非本批回归、与 B-L01/B-L02 记录一致）：公共 `状态`/`可见`/`条件` 文案、ListItems 内层 `按钮文案`/`+ 添加按钮` 与左侧物料中文名称在切 `en-US` 时仍为中文（ListItems 外层 label 已通过 `__editorLabelKey` 正确切为 `Buttons`）；部分画布顶部选中浮标轻微遮挡首行文本为编辑器既有选中 chrome。首轮局部截图因 `scrollIntoViewIfNeeded` 造成的页面上方留白在后续截图中不遮挡面板与浮层主体证据，浮层文字/菜单/弹窗/抽屉均完整可读。



**并行外部 lane 时间线说明**：本 lane 基线为 `5877d823`；执行期间外部并行 lane 在 `dev` 上陆续提交 7 笔（`605a8ccc` 至 `214ea365`，涉及 `pro` 模板及 `f7cb83e6` core 调试日志脱敏修复），当前工作区 HEAD 为 `214ea365`。本 lane 所有未提交文件均不属外部提交、也未被外部提交触碰。最终集成 HEAD 下已复跑通过 `pnpm typecheck`（0）、`contract:plan`/`plan:check`、i18n/drift/纯入口守卫 22 测、core 全量 **159/1487** 与 SDK 受影响宽口径 **25/105**；editor 无排除全量 **225/767** 完成于 00:03–00:07（早于 `f7cb83e6` core 与 `214ea365` pro 两笔外部提交，这两笔不改本批 editor 文件），集成态标准根 `pnpm test` 全量统一复核按分工留主代理。

**最终门禁与单元验收**：标准根 `pnpm test` **3740/3740** 通过（formula 185、core 1487、pro 102、editor 767、SDK 1199），`pnpm typecheck` **0**，`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。§6 九行、B-F01 八项 Checklist 与九个最终单元均已同步完成，§7.3 收口日期为 2026-12-27。下一阶段为 B-FormCore。

#### B-FormCore Form / FieldSet / Group 契约审计与验收记录（2026-12-27，已完成）

**范围与交付规模**：固定 3 个独立 canonical（CCP-028 `form`、CCP-053 `fieldset`、CCP-057 `group`），同目录（`packages/vamis/src/renderers/`）新建 `Form.meta.ts`/`Form.locale.ts`、`FieldSet.meta.ts`/`FieldSet.locale.ts`、`Group.meta.ts`/`Group.locale.ts`，全部入 `contracts.ts` `DEFAULT_ENTRIES` 并从 `@maxid-open/vamis/contracts` 纯导出；复用 G4 FormItem 纯片段工厂与 `host-mouse-events.ts` 工厂。合计 **91 属性（69 auto + 22 custom，`edit` 无 readonly 声明项，custom 复合值由通用只读卡呈现）、20 事件（14 + 3 + 3）、8 个 Form 样式区域（FieldSet/Group 为 `0`）**。`contracts-pure-entry` 同源纯入口守卫与 `b-formcore-pure-locales.test.ts` 验证纯导入零 locale 注册副作用、三包 zh/en 键集合与键序完全一致（`FORM_LOCALES` 139 键、`FIELD_SET_LOCALES` 86 键、`GROUP_LOCALES` 79 键）、自身前缀键两两零交集、`NON_PROPERTY` 与属性零交集。

**与基线计划的偏差如实记录**：计划中的 Form SFC 行数 V761 已过时，实际审计开工为 **1350 行**；`form` 未声明 alias，`fieldSet` 在 `RENDERER_DEFS`/`extras/form.ts` 为 `fieldset` 的 alias（其 `type` 在查询与事件解析中归一化为小写 `fieldset`，`getComponentContract('fieldSet')` 命中 canonical `fieldset`，`resolveEditorEvents('fieldSet')` source 为 `contract`）。`FieldSet.vue` 自身不包 `FormItem`（尽管 `renderer-defs` 标 `isFormItem: true`），故只声明 SFC 与公共状态组真实消费字段，不盲目塞入 G4 FormItem 全集；`FieldSet.vue` 的 `subFormHorizontal` 与 `Group.vue` 的 `subFormHorizontal` 源码均未读取，记 `NON_PROPERTY` 不虚报属性。

**非专用回退先测记录**：建专用 builder 前先跑真实 `EditorManager` 表征（`pre-non-dedicated-fallback.json`）：`group` 非调色板项且无插件面板，由 `FallbackMetadataPlugin` 提供按当前 schema 标量键生成的 `direction`/`gap` 基本组 + 公共状态组；`fieldset` 为调色板项，由 `PalettePlugin` 走非专用 `panelFor` 回退得到仅 `className` 的基本组 + 公共状态组 + 外观基本样式。两者 `buildPanelBody` 均 `undefined`、`hasDedicatedPanel` 均 `false`。随后按 TDD 建 `buildGroupPanel` 与 `buildFieldSetPanel` 入 `PANEL_BUILDERS`（并将 `fieldSet` 加入 `PANEL_ALIASES` 复用同一 builder，alias 的 `hasDedicatedPanel` 与 Manager 路径同样实测通过）。

**通用适配器最小平台扩展**（`property-contract.ts`）：① `customFieldControlForContract` 支持 `customField: { type: 'json' }`（custom 属性、任意 JSON 当前值），复用 `SchemaControls` 既有 `__editorJson` 管道（面板显示 JSON 文本、写回 `JSON.parse` 成对象/数组、非法 JSON 不写入，非字符串化业务 Schema），Form 仅 `rules` 与 `persistDataKeys` 各 1 个 JSON 控件。② `contract-property` ref 透传函数型 `pipeIn`/`pipeOut`，组合期仅以 `hasPipeIn` 放行 `valueType` 可表示性检查而不执行 `pipeIn`（防止字符串 key 类型的 `persistData` 被误判只读，也避免组合期预执行导致管道跑 2 次）；实测 `buildPanelData`/`convertPanelWriteValue` 各调用 1 次。

以下属性表逐字段列出（运行时读取点按函数/模板区域给出，行号因本批 locale 接线有偏移）；`labelKey` 的中文/英文文案取自组件原始词包。

**`form` 属性逐字段核对表（62 项）**

| Schema 字段 | 运行时读取点 | 运行时默认值/动态回退 | valueType / accepts / edit | 面板槽位与控件策略 | labelKey | zh-CN / en-US |
|---|---|---|---|---|---|---|
| `initApi` | Form.vue runInitApi / onMounted isEffectiveApi | undefined / not fetched | `object` / custom | properties 数据源：custom: api-config-control ref (url string or API object union kept)（custom 面板策略与 Schema 保真已核） | `Form.property.initApi` | 初始化接口 / Init API |
| `api` | Form.vue runSubmit requestApi(schema.api) | undefined (no api path emits submit only) | `object` / custom | properties 数据源：custom: api-config-control ref（custom 面板策略与 Schema 保真已核） | `Form.property.api` | 保存接口 / Submit API |
| `initAsyncApi` | Form.vue runInitApi / pollFinished(init) | undefined | `object` / custom | properties 数据源：custom: api-config-control ref（custom 面板策略与 Schema 保真已核） | `Form.property.initAsyncApi` | 初始化异步检测接口 / Init async polling API |
| `asyncApi` | Form.vue runSubmit pollFinished(submit) | undefined | `object` / custom | properties 数据源：custom: api-config-control ref（custom 面板策略与 Schema 保真已核） | `Form.property.asyncApi` | 提交异步检测接口 / Submit async polling API |
| `title` | Form.vue panelTitle computed + CardHeader v-if | false/'' -> ''; undefined -> wrapWithPanel ? env.translate('Form.title') : '' | `string` / auto accepts=[false] | properties 基本：auto string accepts [false] (pipeIn false->"")（undo/redo 实测） | `Form.property.title` | 标题 / Title |
| `name` | Form.vue hub.add name + formApi.name/id | undefined (formApi falls back id/name) | `string` / auto | properties 基本：auto string（undo/redo 实测） | `Form.property.name` | 表单名称 / Form name |
| `data` | Form.vue initFormStoreData schema.data | undefined | `object` / custom | properties 基本：custom readonly card (object not stringified)（custom 面板策略与 Schema 保真已核） | `Form.property.data` | 初始数据 / Initial data |
| `inheritData` | Form.vue initFormStoreData + watch inheritData !== false | true (unless === false) | `boolean` / auto | properties 基本：auto boolean defaultValue true panel hint only（undo/redo 实测） | `Form.property.inheritData` | 继承父级数据域 / Inherit parent data scope |
| `canAccessSuperData` | Form.vue initFormStoreData / syncInheritedParentData !== false | true (unless === false) | `boolean` / auto | properties 基本：auto boolean defaultValue true hint（undo/redo 实测） | `Form.property.canAccessSuperData` | 自动填充数据域同名变量 / Auto-fill same-name variables from data scope |
| `autoFocus` | Form.vue onMounted focusFirstField (=== true) | false | `boolean` / auto | properties 基本：auto boolean（undo/redo 实测） | `Form.property.autoFocus` | 自动聚焦 / Auto focus |
| `static` | Form.vue formApi.isStatic via formItemStatic(schema.static) | undefined (inherit formStatic) | `boolean` / auto | properties 基本：auto boolean（undo/redo 实测） | `Form.property.static` | 静态展示 / Static display |
| `staticOn` | Form.vue formApi.isStatic via formItemStatic(schema.staticOn) | undefined | `string` / auto | properties 基本：auto string expression（undo/redo 实测） | `Form.property.staticOn` | 条件静态表达式 / Static expression |
| `lazyLoad` | Form.vue lazyLoad -> LazyComponent defaultVisible | false | `boolean` / auto | properties 基本：auto boolean（undo/redo 实测） | `Form.property.lazyLoad` | 懒加载 / Lazy load |
| `debug` | Form.vue template v-if="schema.debug" | false | `boolean` / auto | properties 高级：auto boolean（undo/redo 实测） | `Form.property.debug` | 开启调试 / Enable debug |
| `debugConfig` | Form.vue debugSchema spread overrides | {} overrides | `object` / custom | properties 高级：custom readonly card（custom 面板策略与 Schema 保真已核） | `Form.property.debugConfig` | 调试面板配置 / Debug panel config |
| `submitText` | Form.vue hideDefaultSubmit / defaultSubmitLabel | undefined/false -> env.translate('Form.submit'); '' hides submit button | `string` / auto | properties 提交设置：auto string __editorKeepEmptyString (writes "")（undo/redo 实测） | `Form.property.submitText` | 提交按钮名称 / Submit button text |
| `submitOnChange` | Form.vue setValue -> formItemSubmitOnChange(form.submitOnChange) | false | `boolean` / auto | properties 提交设置：auto boolean（undo/redo 实测） | `Form.property.submitOnChange` | 修改即提交 / Submit on change |
| `submitOnInit` | Form.vue onMounted (=== true) | false | `boolean` / auto | properties 提交设置：auto boolean（undo/redo 实测） | `Form.property.submitOnInit` | 初始化后提交 / Submit on init |
| `reset` | Form.vue showReset (=== true) | false | `boolean` / auto | properties 提交设置：auto boolean（undo/redo 实测） | `Form.property.reset` | 显示重置按钮 / Show reset button |
| `resetAfterSubmit` | Form.vue runSubmit success (=== true) | false | `boolean` / auto | properties 提交设置：auto boolean（undo/redo 实测） | `Form.property.resetAfterSubmit` | 提交后重置表单 / Reset after submit |
| `preventEnterSubmit` | Form.vue onNestedEnter (=== true) | false | `boolean` / auto | properties 提交设置：auto boolean（undo/redo 实测） | `Form.property.preventEnterSubmit` | 阻止回车提交 / Prevent Enter submit |
| `closeDialogOnSubmit` | core formClosesDialogOnSubmit (closeDialogOnSubmit !== false) | true (unless false) | `boolean` / auto | properties 提交设置：auto boolean defaultValue true hint（undo/redo 实测） | `Form.property.closeDialogOnSubmit` | 提交后关闭对话框 / Close dialog after submit |
| `trimValues` | Form.vue runSubmit (trimValues === true) | false | `boolean` / auto | properties 提交设置：auto boolean（undo/redo 实测） | `Form.property.trimValues` | 提交前去除首尾空格 / Trim values before submit |
| `redirect` | Form.vue runSubmit redirect filterTpl + env.jumpTo | undefined | `string` / auto | properties 提交设置：auto string（undo/redo 实测） | `Form.property.redirect` | 提交后跳转地址 / Redirect after submit |
| `reload` | Form.vue runSubmit / no-api branch scoped.reload | undefined | `string` / auto | properties 提交设置：auto string（undo/redo 实测） | `Form.property.reload` | 提交后刷新目标 / Reload target after submit |
| `target` | Form.vue runSubmit target string trim scoped.reload | '' | `string` / auto | properties 提交设置：auto string（undo/redo 实测） | `Form.property.target` | 目标组件标识 / Target component ID |
| `promptPageLeave` | Form.vue blockRouting (if !schema.promptPageLeave) | false | `boolean` / auto | properties 提交设置：auto boolean（undo/redo 实测） | `Form.property.promptPageLeave` | 离开时提示未保存修改 / Prompt on unsaved leave |
| `promptPageLeaveMessage` | core formPromptPageLeaveMessage custom text | undefined -> core Form.promptPageLeave key | `string` / auto | properties 提交设置：auto string (business message not translated)（undo/redo 实测） | `Form.property.promptPageLeaveMessage` | 离开提示自定义文案 / Custom leave prompt message |
| `messages` | Form.vue messageOf / successMessage / runInitApi notify | undefined | `object` / custom | properties 提交设置：custom readonly card (object not stringified; values not translated)（custom 面板策略与 Schema 保真已核） | `Form.property.messages` | 表单提示文案覆盖 / Form message overrides |
| `rules` | Form.vue collectValidate asArray(schema.rules) | undefined | `array` / custom | properties 组合校验：custom json editor via customField (one control, parses to array)（custom 面板策略与 Schema 保真已核） | `Form.property.rules` | 校验规则 / Validation rules |
| `onValidate` | Form.vue runFormOnValidateHook compileFormOnValidate | undefined | `string` / custom | properties 组合校验：custom readonly card (hook string/function body not stringified by text input)（custom 面板策略与 Schema 保真已核） | `Form.property.onValidate` | 自定义校验钩子 / Custom onValidate hook |
| `validateOnChange` | core formItemValidateOnChange(form.validateOnChange === true) | false | `boolean` / auto | properties 组合校验：auto boolean（undo/redo 实测） | `Form.property.validateOnChange` | 值变化时校验 / Validate on change |
| `trackExpression` | core syncFormItemsOnTrack(formItems, trackExpression) watch | undefined | `string` / auto | properties 其他属性 (autoCollect)：auto string via autoCollect (other-properties)（undo/redo 实测） | `Form.property.trackExpression` | 父级数据跟踪表达式 / Parent track expression |
| `persistData` | Form.vue persistKey (string key) readPersisted/persistNow | '' (only string used); panel switch via pipeIn/pipeOut | `boolean` / auto | properties 基本：auto boolean ref with real persistDataPipeIn/pipeOut（undo/redo 实测） | `Form.property.persistData` | 本地缓存 / Local persistence |
| `persistDataKeys` | Form.vue readPersisted/persistNow asArray(persistDataKeys) | [] (all keys when empty) | `array` / custom | properties 基本：custom json editor customField hiddenOn !persistData（custom 面板策略与 Schema 保真已核） | `Form.property.persistDataKeys` | 保留字段集合 / Persisted field keys |
| `clearPersistDataAfterSubmit` | Form.vue runSubmit !== false clearPersisted() | true (unless false) | `boolean` / auto | properties 基本：auto boolean defaultValue true hint（undo/redo 实测） | `Form.property.clearPersistDataAfterSubmit` | 提交后清除本地缓存 / Clear persisted data after submit |
| `initFetch` | core isEffectiveApi(initFetch !== false) | true (unless false) | `boolean` / auto | properties 高级：auto boolean defaultValue true hint（undo/redo 实测） | `Form.property.initFetch` | 挂载时请求初始化接口 / Fetch init API on mount |
| `initFetchOn` | core isEffectiveApi evalExpression(initFetchOn) | undefined | `string` / auto | properties 高级：auto string expression（undo/redo 实测） | `Form.property.initFetchOn` | 初始化请求条件 / Init fetch expression |
| `interval` | Form.vue scheduleInitInterval Number(interval) >= 1000 timer | undefined (<=0 or NaN disables) | `number` / auto | properties 高级：auto number（undo/redo 实测） | `Form.property.interval` | 自动刷新间隔 (ms) / Auto refresh interval (ms) |
| `silentPolling` | Form.vue scheduleInitInterval runInitApi silent flag | false | `boolean` / auto | properties 高级：auto boolean（undo/redo 实测） | `Form.property.silentPolling` | 轮询时静默加载 / Silent polling |
| `stopAutoRefreshWhen` | Form.vue scheduleInitInterval evalExpression(stop) | undefined | `string` / auto | properties 高级：auto string expression（undo/redo 实测） | `Form.property.stopAutoRefreshWhen` | 停止自动刷新条件 / Stop auto refresh expression |
| `checkInterval` | core formCheckInterval(schema, submit) | 5000 (core default) | `number` / auto | properties 高级：auto number (no static defaultValue)（undo/redo 实测） | `Form.property.checkInterval` | 提交异步轮询间隔 (ms) / Submit polling interval (ms) |
| `initCheckInterval` | core formCheckInterval(schema, init) | 5000 (core default) | `number` / auto | properties 高级：auto number (no static defaultValue)（undo/redo 实测） | `Form.property.initCheckInterval` | 初始化异步轮询间隔 (ms) / Init polling interval (ms) |
| `finishedField` | core formFinishedField(schema, submit) | 'finished' | `string` / auto | properties 高级：auto string (no hardcoded defaultValue)（undo/redo 实测） | `Form.property.finishedField` | 提交完成标记字段 / Submit finished field |
| `initFinishedField` | core formFinishedField(schema, init) | 'finished' | `string` / auto | properties 高级：auto string (no hardcoded defaultValue)（undo/redo 实测） | `Form.property.initFinishedField` | 初始化完成标记字段 / Init finished field |
| `body` | Form.vue body asArray(schema.body \|\| schema.controls) | [] | `array` / custom | properties 基本：custom readonly card (sub-schema not stringified)（custom 面板策略与 Schema 保真已核） | `Form.property.body` | 表单子项 / Form items |
| `actions` | Form.vue actions asArray / actionsDefined | undefined (default action bar) | `array` / custom | properties 基本：custom readonly card (actions not stringified)（custom 面板策略与 Schema 保真已核） | `Form.property.actions` | 自定义操作按钮 / Custom actions |
| `wrapperComponent` | Form.vue wrapTag whitelist form\|div else parentForm?div:form | dynamic: parentForm ? div : form | `string` / auto options=[form, div] | appearance 布局：auto string enum form/div no defaultValue（undo/redo 实测） | `Form.property.wrapperComponent` | 根标签类型 / Wrapper tag |
| `mode` | Form.vue isInline/isRow + provideForm mode | 'normal' dynamic | `string` / auto options=[normal, horizontal, inline, row] | appearance 布局：auto string enum normal/horizontal/inline/row (clearable ref)（undo/redo 实测） | `Form.property.mode` | 布局 / Layout mode |
| `columnCount` | Form.vue columnCount 1..10 integer + columnPad | 0 (disabled) | `number` / auto | appearance 布局：auto number（undo/redo 实测） | `Form.property.columnCount` | 列数 / Column count |
| `wrapWithPanel` | Form.vue wrapWithPanel (schema.wrapWithPanel !== false) | true (unless false) | `boolean` / auto | appearance 布局：auto boolean defaultValue true hint（undo/redo 实测） | `Form.property.wrapWithPanel` | Panel 包裹 / Wrap with Panel |
| `affixFooter` | core panelAffixFooter Boolean(schema.affixFooter); accepts always hint | false | `boolean` / auto accepts=['always'] | appearance 布局：auto boolean accepts [always] (always -> readonly card preserving value) visibleOn wrapWithPanel（undo/redo 实测） | `Form.property.affixFooter` | 吸附操作栏 / Affix footer |
| `labelAlign` | Form.vue provideForm labelAlign + formLabelAlignOf | 'right' unless left (inherit fallback) | `string` / auto options=[left, right] | appearance 布局：auto string options left/right（undo/redo 实测） | `Form.property.labelAlign` | 标题对齐 / Label align |
| `labelWidth` | Form.vue labelWidthStyle --form-label-width + provideForm labelWidth | undefined (w == false or '' -> none) | `string` / custom accepts=[false] | appearance 布局 (hiddenOn normal/top)：custom input-text customField accepts [false] numeric pipeOut（custom 面板策略与 Schema 保真已核） | `Form.property.labelWidth` | 标题宽度 / Label width |
| `labelOverflow` | Form.vue provideForm labelOverflow -> FormItem labelEllipsis | undefined (pipeIn maps empty to display default) | `string` / auto options=[default, ellipsis] | appearance 布局：auto string options default/ellipsis ref pipeIn + button-group-select xs（undo/redo 实测） | `Form.property.labelOverflow` | 文本超出处理 / Label overflow |
| `horizontal` | core formHorizontalFromSchema(schema.horizontal) | undefined -> { leftFixed: true } | `object` / custom | appearance 布局：custom readonly card（custom 面板策略与 Schema 保真已核） | `Form.property.horizontal` | 水平排版占比配置 / Horizontal ratio config |
| `panelClassName` | Form.vue panelClass resolveClassName(schema.panelClassName) on Card | '' | `string` / auto | appearance CSS 类名 (visibleOn wrapWithPanel)：auto string author class (separate from themeCss.panelClassName)（undo/redo 实测） | `Form.property.panelClassName` | Panel 类名 / Panel class name |
| `headerClassName` | Form.vue headerClass resolveClassName(schema.headerClassName) | '' | `string` / auto | appearance CSS 类名 (visibleOn wrapWithPanel)：auto string author class（undo/redo 实测） | `Form.property.headerClassName` | 标题区类名 / Header class name |
| `titleClassName` | Form.vue titleClass resolveClassName(schema.titleClassName) | '' | `string` / auto | appearance CSS 类名：auto string author class（undo/redo 实测） | `Form.property.titleClassName` | 标题文字类名 / Title class name |
| `bodyClassName` | Form.vue bodyClass resolveClassName(schema.bodyClassName) | '' | `string` / auto | appearance CSS 类名 (visibleOn wrapWithPanel)：auto string author class（undo/redo 实测） | `Form.property.bodyClassName` | 内容区类名 / Body class name |
| `footerWrapClassName` | Form.vue footerWrapClass resolveClassName | '' | `string` / auto | appearance CSS 类名：auto string author class（undo/redo 实测） | `Form.property.footerWrapClassName` | 底部容器类名 / Footer wrapper class name |
| `actionsClassName` | Form.vue actionsClass resolveClassName | '' | `string` / auto | appearance CSS 类名 (visibleOn wrapWithPanel)：auto string author class（undo/redo 实测） | `Form.property.actionsClassName` | 操作区类名 / Actions class name |

**`form` NON_PROPERTY owner 表**（与 `62` 个属性零交集，通用漂移守卫校验）：

| 非属性/归属键 | owner | 理由 |
|---|---|---|
| `type` | SchemaRenderer / RENDERER_DEFS | 节点类型标识归 SchemaRenderer。 |
| `id` | SchemaRenderer nodeId、Form formApi id 与 useCustomStyle 样式类后缀 | 节点 id 决定 8 个 themeCss 区域类名与 wrapperCustomStyle 类名后缀，并作为 formApi 注册标识。 |
| `className` | SchemaRenderer 外层 .vamis-node nodeClass | 顶层通用 className 落在外层宿主 div.vamis-node，由外观基本样式槽位编辑。 |
| `style` | SchemaRenderer 外层 .vamis-node nodeStyle（resolveInlineStyle） | Form SFC 根只绑 labelWidthStyle，schema.style 由外层通用槽位编辑。 |
| `cssVars` | SchemaRenderer nodeStyle（resolveCssVars） | CSS 变量由 SchemaRenderer 外层 style 通道合并，不单列字符串输入。 |
| `controls` | Form.vue body \|\| props.schema.controls 回退别名 | controls 是 body 的兼容别名（body 优先），编辑收敛到 body 避免双写。 |
| `themeCss` | FORM_STYLES 8 个真实挂载区域 + contract-style 区域控件 | themeCss 嵌套区域对象由 8 个样式区域编辑，不伪造顶层字符串属性。 |
| `wrapperCustomStyle` | Form useCustomStyle wrapperClass 挂 Card panelClass（或 wrapWithPanel false 时 form 根）+ contract-style selectors | wrapperCustomStyle 由契约样式 selectors 生成 wrapperCustomStyle[...] 字段编辑；root 与真实后代选择器在浏览器实测生效。 |
| `onEvent` | 事件页 EventEditor + FORM_CONTRACT.events | 事件监听与动作链归事件页与事件契约；onEvent 对象不字符串化。 |
| `visible` | 属性页公共状态组 stateGroup + SchemaRenderer visible | 公共状态组提供 visible 开关并控制节点显隐。 |
| `visibleOn` | 属性页公共状态组 stateGroup + SchemaRenderer isVisible | 公共状态组提供 visibleOn 条件表达式。 |
| `disabled` | 属性页公共状态组 stateGroup（DISABLED_PANEL_TYPES 含 form）+ SchemaRenderer disabled 计算 | SchemaRenderer 计算 disabled 传给 Form 声明的 prop；Form.vue 不透传给内部子项但保留公共状态组开关兼容（panel-coverage 既有契约）。 |
| `formControlClassName` | FORM_STYLES formControlClassName（themeCss 区域键，customThemeClass 挂 .vamis-form 根） | Form.vue 不读取顶层 schema.formControlClassName 作者类，该键只属于 themeCss 区域。 |
| `headerControlClassName` | FORM_STYLES headerControlClassName（themeCss 区域键，customThemeClass 挂 header） | 顶层作者类为 headerClassName（已在属性中），headerControlClassName 只属 themeCss 区域。 |
| `headerTitleControlClassName` | FORM_STYLES headerTitleControlClassName（themeCss 区域键，customThemeClass 挂 title） | 顶层作者类为 titleClassName（已在属性中），headerTitleControlClassName 只属 themeCss 区域。 |
| `bodyControlClassName` | FORM_STYLES bodyControlClassName（themeCss 区域键，customThemeClass 挂 body） | 顶层作者类为 bodyClassName（已在属性中），bodyControlClassName 只属 themeCss 区域。 |
| `actionsControlClassName` | FORM_STYLES actionsControlClassName（themeCss 区域键，customThemeClass 挂 actions） | 顶层作者类为 actionsClassName（已在属性中），actionsControlClassName 只属 themeCss 区域。 |
| `itemClassName` | FORM_STYLES itemClassName（themeCss 区域键，类挂 .vamis-form 根、inner 选择器 .vamis-form-item） | itemClassName 是 themeCss 键，不是顶层作者类字符串。 |
| `itemLabelClassName` | FORM_STYLES itemLabelClassName（themeCss 区域键，类挂 .vamis-form 根、inner 选择器 .vamis-form-item__label） | itemLabelClassName 是 themeCss 键，不是顶层作者类字符串。 |

**`fieldset` 属性逐字段核对表（15 项）**

| Schema 字段 | 运行时读取点 | 运行时默认值/动态回退 | valueType / accepts / edit | 面板槽位与控件策略 | labelKey | zh-CN / en-US |
|---|---|---|---|---|---|---|
| `title` | FieldSet.vue headingSource (title ?? label when collapsed, else after collapseTitle/collapseHeader) | undefined | `string` / custom accepts=[false] | properties 基本：custom input-text customField keepEmpty + accepts [false]; object SchemaNode -> readonly card（custom 面板策略与 Schema 保真已核） | `FieldSet.property.title` | 标题 / Title |
| `collapsable` | FieldSet.vue collapsable (schema.collapsable === true) | false | `boolean` / auto | properties 基本：auto boolean（undo/redo 实测） | `FieldSet.property.collapsable` | 可折叠 / Collapsible |
| `collapsed` | FieldSet.vue local collapsed ref initial props.schema.collapsed === true (not watched later) | false initial (local toggle afterwards) | `boolean` / auto | properties 基本：auto boolean visibleOn collapsable（undo/redo 实测） | `FieldSet.property.collapsed` | 默认收起 / Collapsed by default |
| `titlePosition` | FieldSet.vue titlePosition ('bottom' else 'top') + legend/div tag + is-bottom class | 'top' dynamic | `string` / auto options=[top, bottom] | properties 基本：auto string enum top/bottom clearable（undo/redo 实测） | `FieldSet.property.titlePosition` | 标题位置 / Title position |
| `collapseTitle` | FieldSet.vue headingSource expanded preference collapseTitle | undefined | `string` / custom | properties 折叠与内容：custom input-text customField keepEmpty; object SchemaNode readonly card（custom 面板策略与 Schema 保真已核） | `FieldSet.property.collapseTitle` | 展开时标题 / Expanded title |
| `mountOnEnter` | FieldSet.vue mountOnEnter (=== true) -> collapseBodyMounted | false | `boolean` / auto | properties 折叠与内容：auto boolean（undo/redo 实测） | `FieldSet.property.mountOnEnter` | 展开时才加载内容 / Mount content on enter |
| `unmountOnExit` | FieldSet.vue unmountOnExit (=== true) -> collapseBodyMounted | false | `boolean` / auto | properties 折叠与内容：auto boolean（undo/redo 实测） | `FieldSet.property.unmountOnExit` | 收起后销毁内容 / Unmount content on exit |
| `showArrow` | FieldSet.vue showArrow (schema.showArrow !== false) | true (unless false) | `boolean` / auto | properties 折叠与内容：auto boolean defaultValue true hint（undo/redo 实测） | `FieldSet.property.showArrow` | 显示折叠箭头 / Show collapse arrow |
| `expandIcon` | FieldSet.vue expandIcon only when raw is non-null object (SchemaNode) | undefined -> VamisCaret default | `schema` / custom | properties 折叠与内容：custom readonly card (schema icon node; string ignored by runtime)（custom 面板策略与 Schema 保真已核） | `FieldSet.property.expandIcon` | 自定义展开图标 / Custom expand icon |
| `subFormMode` | FieldSet.vue mode = subFormMode \|\| mode -> provideFormLayout / provideForm | undefined (falls to mode/parent mode) | `string` / auto options=[normal, inline, horizontal] | properties 子表单布局：auto string enum normal/inline/horizontal clearable（undo/redo 实测） | `FieldSet.property.subFormMode` | 子表单项模式 / Child form mode |
| `headingClassName` | FieldSet.vue legend :class resolveClassName(schema.headingClassName) | '' | `string` / auto | properties 其他属性 (autoCollect)：auto string via autoCollect (other-properties)（undo/redo 实测） | `FieldSet.property.headingClassName` | 标题区 CSS 类名 / Heading CSS class name |
| `bodyClassName` | FieldSet.vue body div :class resolveClassName(schema.bodyClassName) | '' | `string` / auto | appearance 对应样式组：auto string（undo/redo 实测） | `FieldSet.property.bodyClassName` | 内容区 CSS 类名 / Body CSS class name |
| `body` | FieldSet.vue body asArray(schema.body \|\| schema.controls) | [] | `array` / custom | properties 折叠与内容：custom readonly card（custom 面板策略与 Schema 保真已核） | `FieldSet.property.body` | 子表单项集合 / Child form items |
| `label` | FieldSet.vue headingSource fallback label (via G4 FormItem basic fragment) | undefined | `string` / auto accepts=[false] | properties 基本：auto string accepts [false] (reused fragment)（undo/redo 实测） | `FormItem.property.label` | 标题 / Label |
| `mode` | FieldSet.vue mode fallback subFormMode \|\| mode (via G4 layout fragment) | undefined (falls parent form/layout mode) | `string` / auto options=[normal, horizontal, inline, row] | properties 子表单布局：auto string enum from G4 mode fragment clearable（undo/redo 实测） | `FormItem.property.mode` | 表单项布局模式 / Form item mode |

**`fieldset` NON_PROPERTY owner 表**（与 `15` 个属性零交集，通用漂移守卫校验）：

| 非属性/归属键 | owner | 理由 |
|---|---|---|
| `type` | SchemaRenderer / RENDERER_DEFS | 节点类型标识归 SchemaRenderer。 |
| `id` | SchemaRenderer nodeId | 节点 id 归通用节点管道。 |
| `controls` | FieldSet.vue body \|\| controls 回退别名 | controls 为 body 兼容别名，编辑收敛到 body 避免双写。 |
| `collapseHeader` | FieldSet.vue headingSource 中 collapseTitle 之后的回退别名 | 编辑统一收敛到 collapseTitle，避免两个输入框写不同优先级字段。 |
| `subFormHorizontal` | Amis 预留字段，当前 Vamis FieldSet.vue 未读取 | FieldSet.vue provideFormLayout 仅覆盖 mode 并沿用父 horizontal，未读取 subFormHorizontal，不虚报属性。 |
| `className` | SchemaRenderer 外层 .vamis-node nodeClass | FieldSet SFC 根 fieldset 不直接绑 schema.className，外层类由通用外观槽位负责。 |
| `style` | SchemaRenderer 外层 .vamis-node nodeStyle | 内联样式由通用外观槽位编辑。 |
| `themeCss` | 无（FieldSet.vue 未调用 useCustomStyle） | FieldSet 无 themeCss 区域挂载，styles 显式为空。 |
| `wrapperCustomStyle` | 无（FieldSet.vue 未调用 useCustomStyle） | FieldSet 不注入 wrapperCustomStyle 类与 CSS，不伪造样式槽位。 |
| `onEvent` | 事件页 EventEditor + FIELD_SET_CONTRACT.events | FieldSet 折叠只改本地 collapsed ref，不派发专有 change/expand/collapse 事件；事件页只列真实宿主鼠标事件。 |
| `visible` | 属性页公共状态组 stateGroup + SchemaRenderer visible | 公共状态组提供 visible 开关。 |
| `visibleOn` | 属性页公共状态组 stateGroup + SchemaRenderer isVisible | 公共状态组提供 visibleOn 条件表达式。 |
| `disabled` | 属性页公共状态组 stateGroup（DISABLED_PANEL_TYPES 含 fieldset）+ FieldSet.vue props.disabled | FieldSet.vue 消费 SchemaRenderer 传入的 disabled（fieldset[disabled]、折叠按钮禁用与子项 disabled 透传），由公共状态组单点编辑。 |

**`group` 属性逐字段核对表（14 项）**

| Schema 字段 | 运行时读取点 | 运行时默认值/动态回退 | valueType / accepts / edit | 面板槽位与控件策略 | labelKey | zh-CN / en-US |
|---|---|---|---|---|---|---|
| `body` | Group.vue body asArray(schema.body \|\| schema.controls) | [] | `array` / custom | properties 属性页：custom readonly card (child Schema edited on canvas/source)（custom 面板策略与 Schema 保真已核） | `Group.property.body` | 子表单项集合 / Child form items |
| `direction` | Group.vue vertical = schema.direction === 'vertical' -> groupClass | 'horizontal' dynamic (not vertical) | `string` / auto options=[horizontal, vertical] | properties 属性页：auto string enum horizontal/vertical clearable（undo/redo 实测） | `Group.property.direction` | 排列方向 / Direction |
| `gap` | Group.vue groupGapTier(schema.gap) core whitelist xs/sm/normal (horizontal only class) | '' (default gutter) | `string` / auto options=[xs, sm, normal] | properties 属性页：auto string enum xs/sm/normal clearable（undo/redo 实测） | `Group.property.gap` | 间隔大小 / Gap size |
| `subFormMode` | core groupFormMode subFormMode \|\| mode \|\| formMode (via groupChildSchema) | undefined (falls mode/form mode normal) | `string` / auto options=[normal, inline, horizontal] | properties 属性页：auto string enum normal/inline/horizontal clearable（undo/redo 实测） | `Group.property.subFormMode` | 子表单项模式 / Child form mode |
| `label` | Group.vue hasLabel = groupHasLabelWrapper(label !== undefined) -> FormItem container + FormItem label | undefined (no FormItem wrapper) | `string` / auto accepts=[false] | properties 属性页：auto string accepts [false] (G4 fragment; label:false still wraps container without text)（undo/redo 实测） | `FormItem.property.label` | 标题 / Label |
| `description` | FormItem.vue (container) descriptionHtml/descriptionNode | undefined | `string` / auto | properties 属性页：auto string (G4 fragment)（undo/redo 实测） | `FormItem.property.description` | 描述说明 / Description |
| `labelRemark` | FormItem.vue (container) labelRemark computed | undefined | `object` / custom | properties 属性页：custom remark-switch-control customField (G4 fragment)（custom 面板策略与 Schema 保真已核） | `FormItem.property.labelRemark` | 标题提示 / Label remark |
| `remark` | FormItem.vue (container) controlRemark computed | undefined | `object` / custom | properties 属性页：custom remark-switch-control customField (G4 fragment)（custom 面板策略与 Schema 保真已核） | `FormItem.property.remark` | 控件提示 / Control remark |
| `mode` | FormItem.vue layout = schema.mode \|\| formLayout.mode \|\| form.mode (via G4 fragment) | dynamic form/layout mode normal | `string` / auto options=[normal, horizontal, inline, row] | properties 属性页：auto string G4 mode options (normal/horizontal/inline/row)（undo/redo 实测） | `FormItem.property.mode` | 表单项布局模式 / Form item mode |
| `labelAlign` | FormItem.vue labelAlign via formLabelAlignOf (G4 fragment) | inherit from form | `string` / auto options=[inherit, left, right] | properties 属性页：auto string G4 options inherit/left/right（undo/redo 实测） | `FormItem.property.labelAlign` | 标签对齐 / Label align |
| `labelWidth` | FormItem.vue labelWidthStyle via formLabelWidthCss(schema.labelWidth) (G4 fragment) | undefined | `string` / custom | properties 属性页：custom input-text customField (G4 valueType string edit custom)（custom 面板策略与 Schema 保真已核） | `FormItem.property.labelWidth` | 标签宽度 / Label width |
| `labelOverflow` | FormItem.vue labelEllipsis (schema.labelOverflow \|\| form.labelOverflow) (G4 fragment) | undefined | `string` / auto | properties 属性页：auto string（undo/redo 实测） | `FormItem.property.labelOverflow` | 标签溢出方式 / Label overflow |
| `labelClassName` | FormItem.vue labelClass resolveClassName(schema.labelClassName) (G4 fragment) | '' | `string` / auto | properties 属性页：auto string (G4 fragment) via autoCollect (other-properties)（undo/redo 实测） | `FormItem.property.labelClassName` | 标签 CSS 类名 / Label CSS class |
| `inputClassName` | FormItem.vue inputClass resolveClassName(schema.inputClassName) on value slot wrapper (G4 fragment) | '' | `string` / auto | properties 属性页：auto string (G4 fragment)（undo/redo 实测） | `FormItem.property.inputClassName` | 控件容器 CSS 类名 / Control wrapper CSS class |

**`group` NON_PROPERTY owner 表**（与 `14` 个属性零交集，通用漂移守卫校验）：

| 非属性/归属键 | owner | 理由 |
|---|---|---|
| `type` | SchemaRenderer / RENDERER_DEFS | 节点类型标识归 SchemaRenderer。 |
| `id` | SchemaRenderer nodeId | 节点 id 归通用节点管道。 |
| `name` | FormItem(container) data-name 与错误查找兼容；Group 本身非具名取值字段 | 子列字段名归 body[i].name，避免把子列属性伪造成 Group 取值属性。 |
| `controls` | Group.vue body \|\| controls 回退别名 | controls 是 body 的兼容别名，编辑统一收敛到 body 避免双写。 |
| `className` | SchemaRenderer 外层 .vamis-node nodeClass | 通用外层类名由外观基本样式槽位编辑。 |
| `style` | SchemaRenderer 外层 .vamis-node nodeStyle | 内联样式由通用外观槽位编辑，非 themeCss 键。 |
| `themeCss` | 无（Group.vue 未调用 useCustomStyle） | Group 运行时无 themeCss 挂载，styles 显式为空，不伪造样式区域。 |
| `wrapperCustomStyle` | 无（Group.vue 未调用 useCustomStyle） | Group 不注入 wrapperCustomStyle CSS 类；不得伪造可注入假槽位。 |
| `onEvent` | 事件页 EventEditor + GROUP_CONTRACT.events | 事件监听与动作链归事件页与事件契约。 |
| `visible` | 属性页公共状态组 stateGroup + SchemaRenderer visible | 公共状态组提供 visible 开关。 |
| `visibleOn` | 属性页公共状态组 stateGroup + SchemaRenderer isVisible | 公共状态组提供 visibleOn 条件表达式。 |
| `disabled` | FormItem(container) .is-disabled 类与 SchemaRenderer disabled 计算 | Group.vue 不声明 disabled prop 且不向子项透传 disabled；不伪造顶层禁用能力。 |
| `subFormHorizontal` | Amis 预留字段，当前 Vamis Group.vue 未读取 | 源码核实 Group.vue 与 group helpers 均未读取 subFormHorizontal，不虚报属性。 |
| `columnRatio` | 子列 body[i].columnRatio（Group.vue ratioStyle） | columnRatio 是 body 子项字段而非 Group 顶层属性。 |
| `columnClassName` | 子列字段：FormRow.vue colClass（Form mode=row）读取，Group.vue 未读取 | 列 class 属子列 schema/外层通用 className，不伪造成 Group 顶层列宽配置。 |

### B-FormCore 事件与 payload / prevented 核对表

**事件与专有动作核对**：`form` 声明 **14** 事件（11 专有 + 3 宿主鼠标，无专有 `doAction` 之外的新契约 action 声明——Form 的 `submit/validate/reset/clear/clearErrors` 等仍由通用动作/公开 formApi 提供，不伪造新 actionType）。FieldSet 与 Group 各声明 **3** 个真实宿主鼠标事件（二者均不在 `SELF_CLICK_TYPES`/`SELF_POINTER_TYPES`，SFC 根不自监听鼠标 `onHostEvent` 豁免项，外层 `SchemaRenderer` `.vamis-node` 经 `rendererApi.dispatch` 真实派发并带 `context.nativeEvent`）。FieldSet 折叠按钮只翻转本地 `collapsed` ref，**不派发** `change`/`expand`/`collapse`；菜单中这三项伪事件与 `validateFail` 均为 0。

Form 专有事件 `event.data` 统一来自 `formEventCtx` 的 `{ ...store.data, ...extra }`（非 `{ data: ... }` 嵌套），`dataSchema` 根 `properties.data` 对应 `event.data` 对象；事件级公式上下文 `ctx.data` 为 `eventEvalData({ ...props.data, ...store.data }, event)` 并在 `runOnEvent` 内将 `__rendererData` 重算为 `publicScopeData(form.getData())`（即公开 `store.data` 快照，不含事件 extra 的 `result`）。下表每行事件均已通过 SDK `embed` 自定义捕获 action（直接读取 `ctx.event.data` / `Object.keys` / `ctx.data.__rendererData` / `ctx.event.context`）在 happy-dom 与 Chromium 至少真实触发一次：

| 事件标识 | labelKey zh / en | 触发位置与实测时机/次数 | event.data 增量与类型 | prevented 实测行为 | dataSchema data.properties |
|---|---|---|---|---|---|
| `inited` | `Form.event.inited` 表单初始化完成 / Form initialized | onMounted 首个 initApi 完成后一次（在初始 initApiFinished 之后）；无 initApi 也一次 | store.data + extra `{error:false}`（无 initApi/跳过）或 `{responseData, responseStatus, responseMsg, error}`（initApi 有返回且未 skipped 时，含失败 error:true） | not read (runOnEvent 后不重判) | data: error(boolean), responseData(object), responseStatus(number), responseMsg(string) |
| `change` | `Form.event.change` 数值变化 / Value change | setValue 每次写值后一次（void 异步链）；applyFormBulkValues 仅 changed 时一次 | store.data（含当前字段新值；无固定 value 键保证） | not read | data: 动态表单字段（properties 不伪造固定 value） |
| `formItemValidateSucc` | `Form.event.formItemValidateSucc` 表单项校验成功 / Form item validation succeeded | validateItem 通过或 collectValidate 每可见具名字段通过各一次 | store.data + `{__formName:string, __formValue:任意类型}` | not read | data: __formName(string), __formValue(无 type 混型) |
| `formItemValidateError` | `Form.event.formItemValidateError` 表单项校验失败 / Form item validation failed | validateItem 失败或 collectValidate 每失败字段各一次 | store.data + `{__formName:string, __formValue:任意类型, __errors:string}` | not read | data: __formName, __formValue, __errors(string) |
| `validateSucc` | `Form.event.validateSucc` 表单校验成功 / Form validation succeeded | form.validate / validateAsync（含 submit 内 validateAsync）每次整体通过一次 | store.data（validate / validateAsync 通过时） | not read | data: 动态表单字段 |
| `validateError` | `Form.event.validateError` 表单校验失败 / Form validation failed | form.validate / validateAsync 每次失败一次（静态校验失败 submit 时 1 次） | store.data（validate / validateAsync 失败时；submit 前失败也派此而不派 submit/submitFail） | not read | data: 动态表单字段 |
| `submit` | `Form.event.submit` 表单提交 / Form submit | 通过校验与远端 validateApi 后到达对应分支时一次；静态/远端校验失败或 skipped 时 0 次 | store.data（target 分支 reload 后；无 api 分支 reload/提示后关窗前；api 分支成功合并与 reload 后、submitSucc 前） | ignored by runtime（preventDefault 不阻止后续 submitSucc/toast，已实测） | data: 动态表单字段 |
| `submitSucc` | `Form.event.submitSucc` 提交成功 / Submit succeeded | api 请求成功 merge 且 emit submit 后一次；无 api 或 target 分支实测 0 次（不伪造 Amis 理想语义） | store.data + `{result: result.data}`；`__rendererData` 不含 result（已断言） | 仅抑制成功 toast（!succ.prevented）；不回滚已合并数据，不阻止后续轮询/缓存清理/redirect/关窗 | data: result（混型无强制 type，实测对象 {savedId:77}） |
| `submitFail` | `Form.event.submitFail` 提交失败 / Submit failed | 仅 catch 分支一次：HTTP 非 ok（responseStatus=payload.status，实测 500）或网络抛错（-1、result/responseData={}）实测各一次 | store.data + buildSubmitFailExtra：`error(Error实例)`、`result`、`responseData`、`responseStatus(number)`、`responseMsg(string)`、`errorInfo(object含 message)` | not read（void emitFormEvent 异步派发，submit 仍返回 false） | data: error, result, responseData, responseStatus(number), responseMsg(string), errorInfo(object) |
| `initApiFinished` | `Form.event.initApiFinished` 初始化数据接口请求完成 / Init API finished | runInitApi 后 trigger===init（含失败）或 ok reload 时一次；实测顺序 initApiFinished(init) -> inited，reload 只再派 __trigger=reload | store.data（含 initApi 合并数据）；hidden `__trigger` 不可枚举值 init\|reload（Object.keys 不含、属性/公式 event.data.__trigger 可读） | not read（emit 后 scheduleInitInterval 照常） | data: __trigger(string enum init/reload) |
| `asyncApiFinished` | `Form.event.asyncApiFinished` 远程请求轮询结束 / Async polling finished | 仅 pollFinished(submit asyncApi) 返回 true（实际跑了轮询）时一次，在 submitSucc 之后、success toast 之前；initAsyncApi 轮询 0 次、finished 已真时 0 次 | store.data（轮询 checkRemote 合并后，含 finished 与轮询字段） | not read（emit 后按 submitSucc prevented 决定是否 success toast） | data: 动态表单字段（finished 等由接口字段决定） |
| `click` | `Form.event.click` 点击 / Click | `SchemaRenderer` 外层 `.vamis-node` 真实鼠标事件一次/次（Form 不在 SELF_CLICK/SELF_POINTER，SFC 根不自派鼠标 onEvent） | 继承 `rendererApi.dispatch` payloadData（scope 数据）+ `context.nativeEvent（含 type 与 target）`（context 在 event.context，不混入 event.data） | 按宿主事实：`event.prevented` 回写 `native.preventDefault()`、`stopped` 回写 `stopPropagation()` | root `context.nativeEvent`（zh/en 标题已核） |
| `mouseenter` | `Form.event.mouseenter` 鼠标移入 / Mouse enter | `SchemaRenderer` 外层 `.vamis-node` 真实鼠标事件一次/次（Form 不在 SELF_CLICK/SELF_POINTER，SFC 根不自派鼠标 onEvent） | 继承 `rendererApi.dispatch` payloadData（scope 数据）+ `context.nativeEvent（含 type 与 target）`（context 在 event.context，不混入 event.data） | 按宿主事实：`event.prevented` 回写 `native.preventDefault()`、`stopped` 回写 `stopPropagation()` | root `context.nativeEvent`（zh/en 标题已核） |
| `mouseleave` | `Form.event.mouseleave` 鼠标移出 / Mouse leave | `SchemaRenderer` 外层 `.vamis-node` 真实鼠标事件一次/次（Form 不在 SELF_CLICK/SELF_POINTER，SFC 根不自派鼠标 onEvent） | 继承 `rendererApi.dispatch` payloadData（scope 数据）+ `context.nativeEvent（含 type 与 target）`（context 在 event.context，不混入 event.data） | 按宿主事实：`event.prevented` 回写 `native.preventDefault()`、`stopped` 回写 `stopPropagation()` | root `context.nativeEvent`（zh/en 标题已核） |

FieldSet / Group 的 3 个事件均为 `createHostMouseEvents`（`FieldSet.event.*` / `Group.event.*` 词包 key，`dataSchema` 为 `context.nativeEvent`），已分别真实触发 `click`（含真实按钮冒泡区分计数）与 Group 的宿主 click，并由漂移守卫校验 `resolveEditorEvents`/`eventsForType`/`Manager.getPluginEvents` 均为 `contract` 且 3 项无重复；`fieldSet` alias 亦解析为 `contract` 3 项。

**样式区域核对**：`FORM_STYLES` 与 `Form.vue:317` `FORM_CUSTOM_STYLE_CLASSES` 8 键一一对应；契约 `styles[].selectors` 是 **wrapperCustomStyle** 的编辑器槽位（生成 `wrapperCustomStyle[<key>]` 的 `css-code-editor` 字段），`themeCss` 区域本身由 `theme-base-fields`（states/capabilities）编辑。全组件 `root` isRoot 只声明 1 次（挂在 `panelClassName` 区域下），避免重复 `wrapperCustomStyle[root]` 字段。`fieldset`/`group` 无 `useCustomStyle`，`styles: []`，外观页 `theme-base-fields` 数实测为 0，通用 `className`/`style` 与公共 `状态` 组归 `NON_PROPERTY` owner。

| className（themeCss 键） | label zh / en | 运行时 weights / inner | 真实挂载 DOM 与类落点 | wrapperCustomStyle selector 槽位 | states | capabilities | Chromium getComputedStyle 证据 |
|---|---|---|---|---|---|---|---|
| `panelClassName` | Panel样式 / Panel style | themeStateWeights({defaultImportant:true})；suf `:focus-within`（focused）/ `.is-disabled`（disabled），inner 无 | .vamis-form-panel（Card 根） | `root` | `['default', 'hover', 'active', 'focused']` | `['font', 'background', 'border', 'radius', 'padding', 'margin']` | default #1a2b01 → rgb(26,43,1)；hover #20c864 → rgb(32,200,100)；active #c81e8c → rgb(200,30,140)；focused 聚焦 body 输入框 → rgb(48,80,224) |
| `formControlClassName` | 表单样式 / Form style | themeStateWeights({defaultImportant:false})；inner 无 | form.vamis-form（根，customThemeClass 在 rootCustomClasses） | 无（仅 theme-base-fields） | `['default', 'hover', 'active', 'focused']` | `['font', 'background', 'border', 'radius', 'padding', 'margin']` | default #1a2b02 → rgb(26,43,2)；hover/active/focused 均实测 rgb(32,200,100)/rgb(200,30,140)/rgb(48,80,224) |
| `headerControlClassName` | 标题区样式 / Header style | themeStateWeights({defaultImportant:true}) | .vamis-form-panel__header（CardHeader） | `.vamis-form-panel__header` | `['default', 'hover', 'active']` | `['font', 'background', 'border', 'padding', 'margin']` | default #1a2b03 → rgb(26,43,3)；hover/active 均生效；focused 标题区无可聚焦子节点故不匹配 :focus-within（states 不含 focused） |
| `headerTitleControlClassName` | 标题文字样式 / Header title style | themeStateWeights({defaultImportant:true}) | .vamis-form-panel [data-slot="card-title"]（CardTitle h3） | `[data-slot="card-title"]` | `['default', 'hover', 'active']` | `['font', 'background']` | default #1a2b04 → rgb(26,43,4)；hover/active 均生效；focused 因无焦点子节点不匹配（states 不含 focused） |
| `bodyControlClassName` | 内容区样式 / Body style | themeStateWeights({defaultImportant:true}) | .vamis-form-panel [data-slot="card-content"]（CardContent） | `[data-slot="card-content"]` | `['default', 'hover', 'active', 'focused']` | `['background', 'padding', 'margin']` | default #1a2b05 → rgb(26,43,5)；hover/active 生效；focused 聚焦 body 输入框 → rgb(48,80,224) |
| `actionsControlClassName` | 操作区样式 / Actions style | themeStateWeights({defaultImportant:true}) | .vamis-form-actions（CardFooter / actions） | `.vamis-form-actions` | `['default', 'hover', 'active', 'focused']` | `['background', 'padding', 'margin']` | default #1a2b06 → rgb(26,43,6)；hover/active 生效；focused 聚焦提交按钮 → rgb(48,80,224) |
| `itemClassName` | 表单项样式 / Form item style | themeStateWeights({defaultImportant:false, inner:'.vamis-form-item'})；类挂 form 根 | .vamis-form-item（inner 选择器命中 form 内表单项；themeClass 本身在 form 根） | `.vamis-form-item` | `['default', 'hover', 'active', 'focused']` | `['font', 'background', 'border', 'radius', 'padding', 'margin']` | default #1a2b07 → rgb(26,43,7)；hover/active 生效；focused 聚焦 body 输入框 → rgb(48,80,224) |
| `itemLabelClassName` | 表单项标签样式 / Form item label style | themeStateWeights({defaultImportant:false, inner:'.vamis-form-item__label'})；类挂 form 根 | .vamis-form-item__label（inner 选择器；themeClass 在 form 根） | `.vamis-form-item__label` | `['default', 'hover', 'active', 'focused']` | `['font', 'background', 'padding', 'margin']` | default #1a2b08 → rgb(26,43,8)；hover/active 生效；focused 聚焦 body 输入框 → rgb(48,80,224) |

全部 8 个区域 `states` 均不含 `disabled`：实测 Form 根及上述区域元素均无 `.is-disabled` 类（运行时 `themeStateWeights` disabled 后缀虽生成规则但无匹配目标，故不虚报可编辑 disabled 状态）。`headerControlClassName`/`headerTitleControlClassName` 的 `focused` 已从契约 `states` 排除（浏览器实测 `:focus-within` 不命中），并先经 `form-styles-contract.test.ts` 自然 RED → 最小实现 GREEN。

**运行时 i18n 与安全边界**：Form SFC 新增 `registerComponentRuntimeLocales(FORM_RUNTIME_LOCALES)` 与 `translateComponentRuntime` 接线：① `runValidateApi` 失败兜底原 ``表单项「${name}」校验失败`` → `Form.runtime.validateApiFailed`（zh `表单项「{{name}}」校验失败` / en `Form item "{{name}}" validation failed`，`data:{name}` 中 `name` 为字段名），服务端 `msg`/`errors`/`api.messages` 非空仍优先；② `collectValidate` 组合 `rules` 未写 `message` 的原硬编码 `'表单校验失败'` → `Form.runtime.ruleFailed`（zh `表单校验失败` / en `Form validation failed`）；③ 3 处经 `apiMessage` 会把空 `msg` 变成硬编码 `'请求失败'` 的路径（`checkRemote`、提交请求失败 Error、`runInitApi` 失败 notify）改用 core 纯函数 `resolveActionMessage('failed', payload, { api, fallback })` 保留 `api.messages.failed`/服务端 `msg` 并以 `env.translate('fetchFailed')` 或 `env.translate('Form.saveFailed')` 回退。`Form.submit`/`Form.submitting`/`Form.title`/`Form.validateFailed`/`Form.saveFailed`/`fetchFailed`/`Form.submitWithoutApi`/`Form.promptPageLeave` 全部保持 core 词包单源（`FORM_LOCALES` 未打包这些键，已在测试断言）。宿主 `translate` prop 与 `extendLocale` 后续覆盖优先，新实例重复注册不覆盖宿主（WeakMap 去重 + `extendLocale(..., false)`）；业务 `messages`、`submitText`、`title`、`label`、字段 label、option `value`、事件名、`Error.message` 与 D8 诊断不翻译。FieldSet/Group SFC 本身无固定运行时提示文案（title/label/description 均为业务 Schema），故不伪造运行时词包键。

**A/B 与 B→A→B（完整真实编辑器）**：三单元均用同一套生产 `VamisEditor` 与真实 SFC，经共享三代夹具（仅 mock `@maxid-open/vamis/contracts` 对目标 canonical 的契约查询过滤，不改 editor 源码/布局/宿主配置）完成 B1 → A → B2：Form B-only 包含未显式 ref 的自动收集属性 `trackExpression`、枚举差量 `mode.row`、事件 `mouseenter` 与自动收集样式区域 `itemLabelClassName`，A 均不出现且无 `Missing ref` 诊断；A 仅真实输入修改 `title` 一个字段并 undo/redo 精确，`body/actions/api/initApi(含 mockResponse 对象)/rules/messages/onValidate/data` 以及未知字段、`themeCss`、`wrapperCustomStyle`、`onEvent` 未知键经 `cleanNodeSourceValue` 深度相等；重开 B2 后恢复全部 62P/8S/14E，并在画布外层 `.vamis-node` 触发一次 `mouseenter` toast（`BF01-MENTER|mouseenter`）。FieldSet（B-only `headingClassName` 自动属性、`titlePosition.bottom`、`mouseenter`；A 改 `title`）与 Group（B-only `labelClassName` 自动属性、`gap.normal`、`mouseenter`；A 改 `label`）同路径通过，并在重开 B2 上用真实输入继续编辑验证新属性驱动画布 legend 类。另有宿主显式 `properties`/`events`/`styles`（含 `[]`）经自定义 HostPlugin 在真实 `VamisEditor` 中接管并写回 undo/redo 的测试（`formcore-host-override.test.ts`）。

**验证结果（lane 收口状态，与主代理分工边界）**：

- editor 标准无排除全量：**243 文件 / 792 测试全过**（基线 767 全部保留，新增 18 个测试文件 / 25 个测试；覆盖 InputText、G4、B-F01 与漂移守卫测试全过）。core 全量：**159 文件 / 1487 测试全过**。SDK 受影响宽口径：**29 文件 / 87 测试全过**（另 Form 运行时事件 4/4、Form i18n 2/2 定向单独全过）。
- `pnpm typecheck` **0 错误**；`pnpm version:check`、`node scripts/gen-renderer-defs.mjs --check` 通过；`pnpm contract:plan` 与 `pnpm contract:plan:check` 通过（漂移守卫 found canonical **32**、内建专用面板类型 **36**、属性/样式/事件统计 **592/29/115**、运行时样式挂载待核 **0**）。editor i18n 中文上限只降不升：`panel-metadata.ts` **725→680**、`event-actions.ts` **224→202**（`editor-i18n-baseline.json` 同步下调，未抬任何文件上限）。
- 逐行为 TDD 证据：每个新能力均先写 1 个公共 API/真实行为测试并跑出断言级 RED 再最小实现至 GREEN；对前轮最小实现已覆盖的行为验证测试首跑即 GREEN 的轮次，均按规程用 sha256 校验的临时反向变异取得明确断言 RED 后恢复（sha256 全部核验 OK），另有测试侧选择器/夹具时序修正均如实记录。逐轮日志在 `/tmp/vamis-bformcore-verify/rounds/` 与 `/tmp/vamis-bformcore-verify/tdd-log.md`。既有基线仅 6 个测试文件中的 **8 处**断言因契约迁移需求变化更新（form absent → found、11 旧事件列表 → 含 3 宿主的 14、form 事件在 en-US 下用契约英文而 crud/page 保持原中文、`mode` 增真实消费 `row` 选项、属性页多 `其他属性` 自动收集组、Form 外观不再挂外层 `style.*` 而保留通用 `className` 与契约 `theme-base-fields`、内建 form 插件不再拥有手写 `.events`、Form 内容区样式组改契约生成的 `background`+`边距`），改动前 RED 日志存 `rounds/form-old-baseline-red.log`，未排除任何测试。
- **Chromium 实测**：`/tmp/vamis-bformcore-verify/report.json` **32/32** 通过、`pageErrors: []`（harness 端口 5242 用 `finally` 关闭并确认无监听）：Form 8 区域逐一通过外观面板真实 `ThemeColorControl` 写 `themeCss.<cn>.background:default` 并 `getComputedStyle` 断言（含 8 个不同 `rgb(26,43,1..8)` 值）、undo 去类/规则且背景复原、redo 恢复、原有未知 `keepFormTheme` 保留；`wrapperCustomStyle[root]` 经真实 CSS 编辑器写 `letter-spacing:5px` 并撤销清理（保留未知 selector），7 个 selector 运行时实测 `5px–11px`；hover/active 8 区域真实鼠标全过，focused 实测纠偏契约 states；卸载后两个 `<style>` 标签及类清理。另有 Form 真实键盘 change、异步校验同步 boolean/异步 await、init/async 轮询、同实例 validateApi i18n，FieldSet 真实点击折叠 + `mountOnEnter`/`unmountOnExit` + 0 伪事件，Group 3:1 `columnRatio` 宽度比与 `label` 包装/无 label 不包装。截图在 `/tmp/vamis-bformcore-verify/screenshots/`。
- **双站视觉核对**：先 Amis `localhost:8888`（Form 正确路径 `/zh-CN/components/form/index`、FieldSet `/zh-CN/components/form/fieldset`、Group `/zh-CN/components/form/group`，均 HTTP 200）后 Vamis `127.0.0.1:5173`（`/components/form`、`/components/form/fieldset`、`/components/form/group`，均 HTTP 200），共查看 `docs/` 下 14 张双站图与 `screenshots/` 下 4 张 harness 图（全部用 ReadMediaFile 逐张查看）。Form 基本/水平模式与 FieldSet 折叠展开/默认收起/底部标题、Group 基本多列与 `columnRatio` 宽度占比的布局、标签、控件与提交钮位置一致；已知的站点壳差异为 Vamis 顶部品牌/侧栏 P0 标签/进度 banner/「编辑 Schema」按钮（Amis 为「编辑代码」），以及未改动的既有代码块懒加载占位条与 FieldSet `titlePosition:bottom` 展开箭头方向细节，本批契约迁移未改动渲染器 DOM 结构或 TODO 百分比。本轮启动的临时 Vamis 5173 服务已停止（5173 确认关闭），开工前已在运行的 Amis 8888 保留未动。

**最终门禁与单元验收**：标准根 `pnpm test` **3818/3818** 通过（formula 185、core 1489、pro 102、editor 792、SDK 1250），`pnpm typecheck` **0**，`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。§6 `CCP-028`/`CCP-053`/`CCP-057`、B-FormCore 八项 Checklist 与 `unit:form`/`unit:fieldset`/`unit:group` 均已同步完成，§7.3 收口日期为 2026-12-27。组件 TODO/Amis 对齐百分比未上调，下一阶段为 B-FormB1；`page`/`crud` 事件（CC-06 第 3/4 步）仍待实施。


#### B-FormB1 基础表单项第一批契约审计与验收记录（2026-12-27，已完成）

##### 1. 范围、canonical 与状态边界

本批严格覆盖 **9 个独立实施单元 / 9 行 CCP / 9 份 canonical**：`CCP-036` `checkbox`、`CCP-039` `input-color`、`CCP-058` `hidden`、`CCP-063` `uuid`、`CCP-066` `input-number`、`CCP-071` `radio`、`CCP-080` `switch`、`CCP-081` `static`、`CCP-085` `textarea`。九份同目录文件为 `packages/vamis/src/renderers/form/` 下的 `Checkbox.meta.ts`/`Checkbox.locale.ts`、`InputColor.meta.ts`/`InputColor.locale.ts`、`Hidden.meta.ts`/`Hidden.locale.ts`、`Uuid.meta.ts`/`Uuid.locale.ts`（`Uuid.vue` 对应 `Uuid.meta.ts`，非 `UUID.vue`）、`InputNumber.meta.ts`/`InputNumber.locale.ts`、`Radio.meta.ts`/`Radio.locale.ts`、`Switch.meta.ts`/`Switch.locale.ts`、`Static.meta.ts`/`Static.locale.ts`、`Textarea.meta.ts`/`Textarea.locale.ts`，全部加入 `packages/vamis/src/contracts.ts` `DEFAULT_ENTRIES`（各 1 次）并从 `@maxid-open/vamis/contracts` 纯导出 `*_CONTRACT`/`_*PROPERTIES`/`_*STYLES`/`_*EVENTS`/`_*EVENT`（有专有事件者）/`_*NON_PROPERTY_FIELDS`/类型与 `*_LOCALES`（InputColor 与 Textarea 另导出 `*_RUNTIME_LOCALES`）。`contracts-pure-entry.test.ts` 与 `b-formb1-pure-locales.test.ts` 证明 `contracts` 纯入口依赖图无 `.vue`/`register`/editor，纯导入零 locale 注册副作用。

**未越界项**：组件 TODO 与 Amis 对齐完成度百分比、`website` 文档正文与 TODO 状态文件均未改动；未启动 `B-FormB2`。按计划 §5.2 与主代理分工，九行 CCP 当前保持 **`进行中`**，B-FormB1 §7.4.1 前 **6** 项（`props`/`events`/`styles`/`i18n`/`upgrade`/`cleanup`）已按 lane 证据勾选，`B-FormB1:gates`/`writeback`、§7.4.2 九个 `unit:*` 最终验收均保持未勾，九行改 `已完成` 留主代理在标准根 `pnpm test` 全过后同一笔完成。计划 `rowNotes` 已为 9 行写入逐行审计备注，`BATCH_DEFS.B-FormB1.focus` 已更新为 lane 实测说明，`pnpm contract:plan` 与 `plan:check` 均通过（重生成完整保留上述勾选与 `进行中` 状态）。另 `uuid` 的 `extras/rest.ts` 注册补齐 `wrap: false`（对齐 Amis `UUID.tsx` `@FormItem({ wrap: false })`），并已运行 `pnpm registry:gen` 同步 `renderer-defs.ts`（`registry:check` 通过；只改 `wrap` 一个字段，未新增/重命名任何 type 或 lazy 入口）。

**本批对共享平台的小幅扩展（均有独立行为测试与 G1 回归）**：
- `packages/vamis-editor/src/property-contract.ts` 新增纯函数导出 `sentinelPipeIn` / `sentinelPipeOut`（同时支持 JSON 对象/数组字符串解析），以及面板内部 helper `sentinelContractPropRef`（`panel-metadata.ts`）：解决 `type:'json'` customField 对字符串值在 `buildPanelData` 不 `JSON.stringify`（显示裸字符串）却在写回时一律 `JSON.parse`（裸 `OFF` 解析失败静默拒写）的缺陷；并保证 `pipeIn`/`pipeOut` **同时放在 ref 根与 `customField`**——因为 `composePropertyContractPanel` 的 `hasPipeIn` 只读 **ref 根节点 `pipeIn`**，只放 `customField` 内部会让 `hasPipeIn` 为 false，当前值为 boolean `false` 时退回只读卡。管道仅在 `buildPanelData` 与 `convertPanelWriteValue` 各执行一次，组合期不预执行。
- `ComponentPropertyContract`（`packages/vamis/src/component-contract.ts`）新增可选 `editorPrecision?: number`：仅作面板 `auto` number 控件的小数位提示，`propertyControlForContract` 改用 `prop.editorPrecision ?? 10`（**默认 10 不变**，G1 `contract-number-property.test.ts` 原样全过），`clonePropertyContract` 透传，`validateContract` 校验其为非负整数；`length` 与 Textarea `minRows`/`maxRows`/`maxLength`/`minLength` 设 `editorPrecision: 0`，解决 auto number 默认 `precision:10` 把整数 `10` 在面板显示成 `10.0000000000` 的问题，且保持 `edit:'auto'` 可供自动收集。
- `packages/vamis/src/renderers/host-mouse-events.ts` 新增纯函数 `valueEventDataSchema(prefix, withNativeEvent)`（只生成结构，`context`/`nativeEvent` 仅在有真实原生事件时声明），不引入任何 locale 副作用。

##### 2. 九单元属性、事件、样式与面板实测统计

合计 **330 个契约属性（240 auto + 90 custom；`edit:'readonly'` 声明 0 项）**、**30 个契约事件（9 专有 + 21 宿主鼠标）**、**9 个 `styles: []`**；9 份契约 `validateComponentContractLocales` 诊断全为 `0`。面板组合后每字段只出现 1 份：`json` 编辑器全局仅 `hidden` 的 `value` 恰 1 个，`list-items-editor` 为 **0**（9 个组件均不消费多选 Options `options` 列表），`validateApi` 的 `api-config-control` 在每个 FormItem 外壳组件各恰 1 个（`hidden`/`uuid` 0 个），`static` 另有 `quickSaveItemApi` 恰 1 个 `api-config-control`，`labelRemark`/`remark` 的 `remark-switch-control` 在每个 FormItem 外壳组件各恰 1 个；其余无专用编辑器的复杂 `custom` 字段及当前值不可表示的 `auto` 联合字段渲染 `contract-property-readonly` 只读卡（含可用的 `data-source-entry="available"` 打开源码入口，不写历史）。

| canonical（contract.type） | 属性（auto + custom） | G4 FormItem 子集与自有字段来源 | 事件（contract 来源） | styles | 词包 zh/en 键数（相同且同序）/ NON_PROPERTY 键数 | 专用面板与 A/B B-only 差量（均自动收集槽） |
|---|---|---|---|---|---|---|
| `checkbox` | **46**（32 auto + 14 custom） | G4 35 项（去 `placeholder`）+ 11 自有：`option`、`trueValue`、`falseValue`、`value`、`resetValue`、`optionType`、`partial`、`checked`、`readOnly`、`readOnlyOn`、`badge` | **4**：专有 `change`（`data.value` schema，无 `context`）+ 3 宿主鼠标 | `[]` | 84 / 10 | 重写 `buildCheckboxPanel`（手写 `text/sw` 清零）；B-only 自动 `partial` + `optionType.button` + `change` |
| `input-color` | **44**（34 auto + 10 custom） | G4 36 项 + 8 自有：`format`、`allowCustomColor`、`clearable`、`presetColors`、`value`、`resetValue`、`mobileUI`、`popOverContainerSelector` | **3**：仅 3 宿主鼠标（0 专有 change/focus/blur） | `[]` | 81（含 `INPUT_COLOR_RUNTIME_LOCALES` 合并） / 7 | 非专实测后新建 `buildInputColorPanel`；B-only 自动 `popOverContainerSelector` + `format.rgba` + `mouseleave` |
| `hidden` | **5**（4 auto + 1 custom） | field owner 子集（G4 过滤 `name`/`clearValueOnHidden`/`visible`/`visibleOn` + 自有 `value` custom JSON） | **0**（`events: []`，`resolveEditorEvents` source 为 `contract` 且空数组） | `[]` | 59 / 11 | 新建最小 `buildHiddenPanel`；B-only 自动 `clearValueOnHidden`；`value` 恰 1 个 JSON 编辑器 |
| `uuid` | **4**（4 auto + 0 custom） | field owner 子集（G4 过滤 `name`/`visible`/`visibleOn` + 自有 `length` auto number `editorPrecision:0`） | **0**（`events: []`） | `[]` | 59 / 15 | 重写收敛旧 `buildUuidPanel`（手写 `name`/`length` 改 ref，`length` 自动收集）；B-only 自动 `length` |
| `input-number` | **54**（38 auto + 16 custom） | G4 36 项 + 18 自有：`value`、`big`、`min`、`max`、`step`、`precision`、`unitOptions`、`keyboard`、`kilobitSeparator`、`showAsPercent`、`displayMode`、`borderMode`、`prefix`、`suffix`、`showSteps`、`resetValue`、`clearValueOnEmpty`、`readOnly` | **6**：专有 `change`/`focus`/`blur`（`data.value` 无 `type` 限定、无 `context`）+ 3 宿主鼠标 | `[]` | 99 / 7 | 重写 `buildInputNumberPanel`；B-only 自动 `kilobitSeparator` + `displayMode.enhance` + `focus` |
| `radio` | **46**（32 auto + 14 custom） | G4 35 项（去 `placeholder`）+ 11 自有（同 Checkbox 的 11 项自有名） | **4**：专有 `change`（无 `context`）+ 3 宿主鼠标 | `[]` | 84 / 12 | 非专实测后新建 `buildRadioPanel`；B-only 自动 `partial` + `optionType.button` + `change` |
| `switch` | **47**（34 auto + 13 custom） | G4 34 项（去 `placeholder` 与 `size`）+ 13 自有：`option`、`optionAtLeft`、`onText`、`offText`、`trueValue`、`falseValue`、`value`、`resetValue`、`size`（单源 md/sm）、`readOnly`、`readOnlyOn`、`loading`、`loadingOn` | **4**：专有 `change`（无 `context`）+ 3 宿主鼠标 | `[]` | 86 / 7 | 重写 `buildSwitchPanel`（`option` 在 basic ref，`optionAtLeft` 自动收集）；B-only 自动 `optionAtLeft` + `size.sm` + `change` |
| `static` | **37**（24 auto + 13 custom） | G4 29 项（去 `static`/`staticOn`/`staticSchema`/`staticPlaceholder`/`staticClassName`/`staticLabelClassName`/`staticInputClassName`）+ 8 自有：`value`、`tpl`、`text`、`borderMode`、`quickEdit`、`quickSaveItemApi`、`popOver`、`copyable` | **3**：canonical `static` 仅 3 宿主鼠标（0 专有 `change`） | `[]` | 78 / 9 | 非专实测后新建 `buildStaticPanel`（`static-tpl`/`static-image` 保持非专）；B-only 自动 `text` + `borderMode.half` + `mouseleave` |
| `textarea` | **47**（38 auto + 9 custom） | G4 36 项 + 11 自有：`minRows`、`maxRows`、`maxLength`、`minLength`、`showCounter`、`trimContents`、`clearable`、`resetValue`、`readOnly`、`value`、`borderMode`（`minRows` 与 `maxRows` 留自动收集） | **6**：专有 `change`/`focus`/`blur`（`data.value` + `context.nativeEvent` schema）+ 3 宿主鼠标 | `[]` | 89（含 `TEXTAREA_RUNTIME_LOCALES` 合并） / 6 | 重写 `buildTextareaPanel`；B-only 自动 `minRows` + `borderMode.none` + `blur` |

`NON_PROPERTY_FIELDS` 与各自 `properties` 键零交集（`b-formb1-pure-locales.test.ts` 全量断言），九包自身前缀（`Checkbox.`、`InputColor.`、`Hidden.`、`Uuid.`、`InputNumber.`、`Radio.`、`Switch.`、`Static.`、`Textarea.`）locale 键两两零交集；`FormItem.*` 共享键复用 `FORM_ITEM_LOCALES` 原文不造第二份翻译，`hostPair` 复用 `host-mouse-events.ts` 工厂。

##### 3. 逐组件三方审计与真实边界（Vamis SFC/core/Form/Host ↔ Amis 6.13 renderer + editor plugin ↔ 契约与面板；Vamis 行号以开工基线计）

| canonical | 运行时真实读取点与默认值/动态回退（文件:行/函数） | Amis 对照与取舍 / 明确不声明字段 | 写回、事件 payload/prevented 与 doAction 实测事实 |
|---|---|---|---|
| `checkbox` | `Checkbox.vue`：`option`（L57/L156–166，`string/number` 走 `filterTpl`、对象走子 `SchemaRenderer` 或 `{type:'tpl'}` 包装）、`optionType==='button'`（L48 画 `.vamis-checkbox--button`）、`partial===true`（L47、watch L71–77 设原生 `input.indeterminate`）、`checked`（core `checkboxIsChecked`：`schema.checked !== undefined` 优先强制展示，否则 `value == trueValue` 宽松相等）、`readOnly===true`/`readOnlyOn` 表达式（L52–55，另 `props.disabled`/`isStatic` 锁定）、`trueValue`/`falseValue`（`?? true`/`?? false` nullish 回退，故 `0`/`false`/`''` 不回落、`null` 回落默认）、`resetValue`（`checkboxResetValue` L29–32 `pristine !== undefined` 优先）、`badge` 由 `BadgeHost`（L171）消费 | Amis `Checkbox.tsx` schema/plugin `trueValue`/`falseValue`/`option`/`partial`/`optionType`/`checked`/`readOnly` 对齐；`options`/`source`/`multiple` 是多选 `Checkboxes` 的 Options 字段，单 `Checkbox` 未接入 `optionsControl` 故零混入；`placeholder` SFC 未读，G4 剔除 | `change` 在 `onToggle` 先 `runOnEvent` 后 `write`，payload `{...data.value, value: next, ...(name?{[name]:next}:{})}`，`context` 为 `{}`（无 `nativeEvent`），prevented 不写 store；`label` `@click.prevent` 阻止 label 默认激活故点击一次只派 1 次 `change` 与 1 次冒泡宿主 `click`（均实测）。`doAction` `clear` 写 `''`（不是 `falseValue`）、`reset` 用 pristine ?? resetValue ?? ''、`setValue` 用 `args.value ?? value`，**三者均不派发 `change`**（与源码 L120–133 一致）。标签旁 `labelClassName` 归 G4 属性（SFC L58 同时消费为 option 文本类）。 |
| `input-color` | `InputColor.vue`：`colorFormatOf`（默认 `hex`，core `color.ts` 另把 `hls` 映射 `hsl`；`showAlpha` 对 `rgb`/`hex` 关闭）；`allowCustomColor !== false`（L46 默认 true，控 `input.readonly` 与 Sketch 面板 `v-if`）；`clearable !== false`（L47 默认 true）；`presetColors`（L57–70 缺省走 `INPUT_COLOR_PRESETS` 15 色，`[]` 空数组显示 0 个，元素支持 string 或 `{color,title}`）；`value`（L54 非空转 String）；`resetValue`（L199 `clearValue` 取 `resetValue != null ? String : ''`）；`mobileUI`/`popOverContainerSelector`（core `overlay-layer.ts` `overlayIsMobile` 与 `overlayContainerFrom`） | Amis `InputColor.tsx`/`ColorPicker.tsx`（默认 placeholder key `ColorPicker.placeholder` = `'请选择颜色'/'Select color'`）与 plugin（`format`/`presetColors`/`allowCustomColor`/`clearable`）对齐。Amis 的 `closeOnSelect` 在 Vamis `InputColor.vue`/`ColorSketch.vue` **均未读取**（`pickPreset` 不关桌面浮层），如实记入 `NON_PROPERTY` 不虚报。`popOverContainerSelector` 在 Vamis 仅传入**移动 `VamisPopUp`** `:container`（L272），桌面 `VamisOverlay`（L247–253）未传 container prop，已在审计记录该落点边界。`static`/`isStatic` 由 `FormItem.vue` 外壳处理（G4 state 字段适用） | 无 `runOnEvent`/`dispatchEvent`：**配置 `onEvent.change/focus/blur` 后真实点选/清除/聚焦失焦均派发 0 次专有事件**（SDK 与 Chromium 均断言）。桌面 `write`（L97–100）非 mobile 立即 `fieldApi.setValue`，选预设立即按 `format` 写入（如 `format:'rgba'` 预设 `'#112233'` 写 `'rgba(17, 34, 51, 1)'`）；移动 `write` 只改 `draft`（缓冲到确认），`commitMobile` 才写 store，`cancelMobile` 恢复快照；**移动清空按钮 `clearValue`（L202）不受 mobile 缓冲限制立即写 `resetValue` 并关弹层**。清除按钮 `@click.stop` 不冒泡到宿主 click（实测）。宿主 3 鼠标事件由外层 `.vamis-node` 真实派发各 1 次并带 `context.nativeEvent.type`。 |
| `hidden` | `Hidden.vue`（9 行）模板 `<span v-if="false" />` 只产注释节点，`defineProps schema` 后 **0 个 `schema.*` 字段被 SFC 自身读取**；真实值 owner 在 `Form.vue`（`formItemsFrom` → core `collectFormItems` 按 `name` 收集，`initFormStoreData`/`applyFormItemDefaults` L260–275 把 `schema.value` 播种进 store 并随 `getData`/提交带出）与 `clearHiddenFormValues`（core `form-item.ts` L332–349：`clearValueOnHidden` 且 `!isVisible(item,data)` 时 `deletePathValue`）；`register.ts` L131 与 `renderer-defs` 均 `wrap:false` | Amis `Hidden.tsx`（`render(){return null}`、`@FormItem({ wrap:false, sizeMutable:false })`）与 plugin `panelBody`（`name`/`value`）核对：只入 `name`（G4 同源）、`value`（自定义任意 JSON 值 customField `json` 编辑器）、`clearValueOnHidden` 与 `SchemaRenderer` 通用消费的 `visible`/`visibleOn`（G4 同源 labelKey），不把 `label`/`description`/`placeholder`/`mode`/`horizontal`/`required` 等 FormItem 外壳属性塞入。`value` 编辑器用平台 `json` customField 显示非字符串 JSON 文本、`convertPanelWriteValue` 解析回对象/数组/数字/布尔/null，保持类型（字符串值按 JSON 引号输入 `"Y"` 写回字符串 `'Y'`，已在编辑器测试实测 `0`→对象→`'"Y"'`→`false`） | 运行时 SDK `embed` 与 Chromium 实测：`value:42` 与数值字段进 `form.getData()`，`wrap:false` 下 form 内无 hidden 的 `.vamis-node`（两个 hidden 只贡献 0 包裹，测得基线 4 或对应数精确匹配），无 `data-name` 表单项节点、无 `<input type="hidden">`；对 `.vamis-node` 派发 click/mouseenter/mouseleave 触发 0 次 hidden `onEvent` toast；`hideIt` 置 true 后 `clearValueOnHidden:true` 的字段从 `getData()` 删除，非清理字段保留。契约 `events`/`styles` 显式 `[]`，`resolveEditorEvents`/`eventsForType`/`Manager.getPluginEvents` 均为空且来源 `contract`。 |
| `uuid` | `Uuid.vue`（48 行，文件名 `Uuid.vue`）：读 `schema.name` 与 `schema.length`（L18–19 `Number(schema.length)` 有限且 `>0` 时 `uuid.substring(0, Math.floor(length))`）；`uuidv4()` 优先 `crypto.randomUUID()` 回退 hex v4；`ensureValue`（L24–26 `if (fieldApi.getValue(name)) return` 真值保留——故已有非空值保留，空串/null/0 视为空）在 `onMounted` 写 `'init'`，`watch`（L36–42 `mounted` 后值为 falsy 再 `ensureValue`）实现清空后重生成；模板同为 `v-if="false"` 无元素节点 | Amis `UUID.tsx` 明确 `@FormItem({ type:'uuid', wrap:false, sizeMutable:false })`，plugin `panelBody` 仅静态提示「自动按 UUID v4 格式生成，无需配置」。Vamis 原 `register.ts`/`extras/rest.ts` 漏了 `wrap:false`（本批经 RED 补齐并 `registry:gen`），原 `buildUuidPanel` 只有手写 `name`/`length` 但仍由外壳给面板带来 `style.*` 等槽位。`value` 不在 SFC 直接读取（由 Form `applyFormItemDefaults` 播种）记入 `NON_PROPERTY` 避免面板覆盖生成值；`label`/`readOnly`/`placeholder` 等外壳字段不声明。`visible`/`visibleOn` 是 `SchemaRenderer` 通用可见性真实消费字段（且满足专用面板状态组统一约束） | 补 `wrap:false` 后运行时 `SchemaRenderer` 走裸渲染分支，SDK 与 Chromium 实测 `.vamis-uuid` 元素 0、隐藏输入 0、uuid 不贡献外层 `.vamis-node`（移除 `wrap:false` 反向变异立即使包裹数 +2 得 RED）；`length:8` 生成 8 位 hex 串、指定 `value:'KEEP-PRESET'` 经 Form 播种后原样保留、`setValue` 清空为 `''` 后 watcher 重新生成新 8 位串且不同；`length` 面板输入显示纯整数 `10` 并写回数字、undo/redo 精确；契约与运行时 0 专有/宿主鼠标事件（`events:[]`）。 |
| `input-number` | `InputNumber.vue`（**703 行**，非摸底 V549）：`big===true`（L67）、`step`（L68–70 `Number.isFinite(n) && n !== 0 ? n : 1` —— **`step:0` 运行回退 1**，与 `min/max/precision` 不同）、`precision`（L72–74 `normalizeNumberPrecision(filterNumberProp(precision,viewData), step)`：非负整数 `p` 与 step 小数位取 max，显式 `0` 有效，模板字符串支持经 `filterNumberProp`）、`min`/`max`（`filterNumberProp` 支持数字或 `${}` 模板字符串，`big` 时保留字符串）、`showSteps!==false`（默认 true）、`keyboard!==false`（默认 true，false 时 `onKeydown` 直接 return）、`displayMode==='enhance'`（enhance 画两侧加减钮且无右侧 `.vamis-number__handlers`）、`borderMode`（`full`/`half`/`none` 映射类）、`prefix`/`suffix`（`filterTpl` 非空串）、`kilobitSeparator===true`、`showAsPercent`（**L95 `=== true && suffix.value === '%'` 双条件**，缺 `%` 后缀时 `showAsPercent` 不生效）、`resetValue`（L96 缺省 `''`）、`clearValueOnEmpty===true`、`readOnly===true`、`unitOptions`（`numberUnitOptions`/`normalizeOptions`）。`unit` 本地 ref 由 `syncUnitFromValue`（`numberUnitFromValue` 后缀匹配或首项 value）维护，顶层 `schema.unit` 在 SFC 与 core `input-number.ts` **0 处读取**（入 `NON_PROPERTY`） | Amis `InputNumber.tsx`（703 行）与 plugin 对齐 18 种子字段；Amis `doAction`（L222–263）仅 `clear`/`reset`，Vamis 多实现 `setValue`，两者均**无 `doAction('focus')`**（Amis 文档动作表也无 focus，Textarea 才有 focus） | `change`/`focus`/`blur` 的 `emitEvent`（L171–183）调 `createVamisEvent(eventName, payload)` **不传 native**，故 `event.context` 恒 `{}`（实测 `Object.keys(context)` 为 `[]`），契约 `dataSchema` 不含 `context`、`value` 不钉 `type`（数字/带单位字符串/`undefined`）。`commit`（L210–214）无相等性判断先派 `change` 后 `write`，prevented 跳过写值；`blur` 先 `commit`（派 `change`）后派 `blur`，事件顺序实测 `change → blur`，`focus`/`blur` 不读 `emitEvent` 返回的 prevented 结果。`finalize` 经 `numberAttachUnit` 把单位写进 store 值（实测 `'10px'` 切 `%` 单位后 store 为字符串 `'10%'`、`change.data.value==='10%'`）；百分比 `showAsPercent` 在 `suffix:'%'` 下 `value:1` 显示 `'100%'`，ArrowUp step 1 后写回 `1.01`（storePrecision `precision+2`），无 `suffix` 的 `showAsPercent:true` 字段显示原值 `'0.12'`；`big:true` 输入 `'12345678901234567890'` 原精度字符串入 store。`doAction`：`clear`（`clearValueOnEmpty` 时写 `undefined` 值，Form `setValue` 用 `setPathValue` 写值而非删键，`c1` 值为 `undefined` 且 `change.data.value` 为 `undefined`；默认写 `''`）/`reset`（`pristine ?? resetValue`）均先派 `change` 可 prevent 阻断，`setValue` 直接 `write` 不派 `change`。原生 `input` 有 `@click.stop`（L568）实测点击 input 不触发外层宿主 `click`，点 `.vamis-number` 非 input 区域宿主 click 1 次。 |
| `radio` | `Radio.vue`（223 行）与 Checkbox 同源 helper（`checkboxTrueValue`/`checkboxFalseValue`/`checkboxWriteValue`/`checkboxIsChecked`/`checkboxClearValue`/`checkboxResetValue`），另消费 `useComboRadio()`（L39、L100–108 在 `emitChange` **之前**调 `combo.onChange({index, name, trueValue, falseValue})`，返回 `false` 直接 return 不派事件也不写值）、`partial`（L50 `markClass` `is-partial`）、`checked`（`checkboxIsChecked` 的 `schema.checked`）、`labelClassName`（L61 option 文案类，归 G4 属性） | Amis `Radio.tsx`（单 Radio）声明 `trueValue`/`falseValue`/`option`/`badge`/`partial`/`optionType`；Amis editor 无独立 `Radio.tsx` 插件（`Radios.tsx` 为 `radios`），Vamis 原无专用面板，本批先实测 fallback（动态标量 `name/label/option` 等）后建专用契约面板。`placeholder` 与 Options 列表字段不声明 | `emitChange` payload `{...data, value: next, [name]: next}`、`context` `{}`、prevented 不写 store（反向变异 RED 实证）。Vamis 源码 `label @click.prevent="onToggle(!checked)"`（L181/L201）：点击未选中项写 `trueValue`，已选中时再点会写 `falseValue`（按源码事实审计，不套用单选只开不关的想当然假设）。`trueValue:false` 布尔 false 哨兵、`trueValue:1`/`falseValue:0` 数字哨兵实测保型写入并触发 `change`；`doAction` `clear/reset/setValue` 不派 `change`；Combo `onChange` 返回 `false` 时实测 `comboSpy` 收参精确且 `change` 0 新增、字段值不变（反向删守卫得 change 由 0 变 1 的 RED）。 |
| `switch` | `Switch.vue`（260 行）：`valueSchema`（L49–54 传 `trueValue/falseValue/checked/resetValue` 给 checkbox helpers）；无 `name` 时 `localValue`/`hasLocal`（L41–48、L133–140 本地值与 `write` 分支）；`small = size==='sm'`（L72）；`loadingNow`（L61–66 `loading===true` 或 `loadingOn` 表达式求值，锁定并画 `.vamis-switch__spinner`）；`locked`（含 `readOnly===true`/`readOnlyOn`/`props.disabled`/`isStatic`/`loadingNow`）；`optionText`/`optionAtLeft===true`（L73–79 文案在左/右）；`resolveText`（L91–107 支持 `onText`/`offText` 为字符串/数字/数组 SchemaCollection/对象 icon 或子 Schema，业务字符串直接 `text` 节点不翻译）；`staticNodes`（L111–125 静态态无 `onText`/`offText` 时 `env.translate('Switch.on')`/`'Switch.off'`） | Amis `Switch.tsx`/`plugin/Form/Switch.tsx`：`size` 在 Switch schema 是开关尺寸 `'sm'|'md'`，在 G4 `FormItem` 又是外壳控件宽档（`FormItem.vue` `isControlSize` 同样认 md/sm）——为避免 G4 宽档 label/options（xs–full）覆盖开关语义，G4 `size` 用 `exclude:['size']` 后只保留 **1 个** `size` 属性项（labelKey `Switch.property.size`、options `md`/`sm`），`placeholder` 未消费剔除。`onText`/`offText` 用 `edit:'auto'` `valueType:'string'`：字符串值自动得 `input-text` 编辑器，对象/数组 Schema 值在当前值不可表示时自动落只读卡不字符串化（两种形态均在真实编辑器测试） | `onToggle`（L162–169）`checkboxWriteValue` 后先 `emitChange`，prevented 返回 `checked.value` 不写 store；`onNativeChange`（L171–175）把原生 `el.checked` 回写为返回的 `accepted`——prevented 时原生勾选态被真实回退（实测 `input.click()` 后 store 与 `input.checked` 均保持 false）。静态态 `Switch.on/off` 在 zh/en 与切语言下显示 `开/On`（复用 core key，反向固定英文变异得 RED），业务 `onText`/`offText` 在 en-US 下逐字不变。`doAction`（L182–196）`clear`/`reset`/`setValue` 均写值不派 `change`，无 `name` 本地开关注册 `id` scoped api 亦可 `doAction` 改写本地显示（实测 `'开文案'` 切换）。 |
| `static` | `Static.vue`（143 行）：`rawValue`（L35–42 name 时优先 `fieldApi.getValue`（Form store），再 `data[name]`，最后 `props.schema.value` —— 表单内已播种字段在 schema `value` 改动时仍显示 store 值，已在编辑器测试实证）、`subType`（L45–51 非 `static` 前缀原样；后缀去 `-` 后非空用之，否则 `schema.tpl != null ? 'tpl' : 'plain'`）、`textValue`（L54 `schema.text != null` 时 `filterTpl(text)` 优先于 value，否则对象 `JSON.stringify`/String）、`targetSchema`（L67–73 去 `quickEdit`/`copyable`/`popOver`/`text` 后铺 `rest` 并改 `type: subType, value: rawValue`）、`borderMode`（L81–84 只映射 `full`/`half` 类，`none` 或未知得 `''` 无修饰类，契约 options 含 `full`/`half`/`none` 且 panel ref `clearable:true`）、`placeholder`（L131 仅 `plain` 分支 `textValue` 空时显示 `schema.placeholder \|\| '-'`，`'-'` 是非语言符号默认）、`formItemSchema`（L85 强制 `static:false` 给 FormItem 外壳）、`onQuickChange`（L87–110 `quickEditConfig`/`getQuickEditApi`：`saveImmediately:true` 取 `schema.quickSaveItemApi`，对象 `.api` 取内嵌 api；有 api 则 `runAction` ajax，**`!ok && conf?.resetOnFailed` 时提前 return 不写表单域**；否则 `fieldApi.setValue(key, val, 'action')` 批量写入） | Amis `Static.tsx` 声明 `tpl`/`text`/`popOver`/`quickEdit`/`copyable`/`borderMode` 与 plugin 面板一致。`Static.vue` 对 FormItem 强制 `static:false` 故 G4 的 7 个 `static*` 外壳字段不适用（`static`/`staticOn` 等记 NON_PROPERTY，避免伪造静态开关）。`renderer-defs` 静态 alias 为 `['static-tpl', 'static-image']`（`test` 还匹配 `static-json` 等）：`getComponentContract('static-tpl')`/`('static-image')` 命中 canonical `static`、属性按 canonical 索引解析 37 项；契约**不声明 `scenarioTypes`**，故 `selectContractEvents` 与 `resolveEditorEvents` 在 alias 上不继承 canonical 的 3 事件，alias 事件保持原 `generic`（`includeGeneric:true`）或 `none`（`false`）回退，`hasDedicatedPanel('static-tpl'/'static-image')` 为 false（未加 `PANEL_ALIASES` 映射）。 | 无 `runOnEvent` 专有 `change`：`quickEdit` 的 Vue `@change` 只进 `onQuickChange` 写 store，即使 `onEvent.change` 配置了监听也实测 0 次触发。Chromium 与 SDK 实测：`quickEdit:true`/`{type:'text'}` 点铅笔按钮开浮层编辑确认后 store 更新；`quickEdit:{saveImmediately:true}` + `quickSaveItemApi` 调 `fetcher`（成功写回，失败且 `resetOnFailed:true` 保持旧值，反向移除守卫即写入新值得 RED）；`popOver` 点放大镜钮浮层 `getComputedStyle` 可见且业务标题/正文原样显示；`copyable:true` 画 `.vamis-field-copy-btn`（内容为空时不画按钮，`CopyableHost` 规则）。canonical `static` 宿主 click 在 `plain` 与 `tpl` 分支均 1 次不双派；`static-image` 实测点内层图片 `click` 派 **1** 次（外层 `.vamis-node` 因 `static-image` 在 `SELF_CLICK_TYPES` 跳过宿主 click，内层 `Image.vue` 经 `targetSchema` 透传的 `onEvent` 自派 1 次），对内层 `.vamis-node` 直派 `mouseenter` 捕获 1 次。 |
| `textarea` | `Textarea.vue`（331 行）：`minRows`（L55–58 有限且 `>0` 否则 **3**）、`maxRows`（L59–62 否则 **20**）、`maxLength`（L51–54 `>0` 绑原生 `maxlength` 且 `validate.ts:43` 亦生成 Form `maxLength` 校验规则）、`minLength`（SFC 不绑原生 `minlength` 属性——实测 `getAttribute('minlength')` 为 null——但 `core/validate.ts:35` `parseValidations` 对非 inputTable/combo/tree 字段生成 `minLength` 校验规则，实测 Form `validate()` 拦截过短并放行达标）、`showCounter===true`（计数文本 `len/max` 或 `len`）、`trimContents !== false`（默认 true，L159–164 在 `emitEvent('blur')` 前先 `writeValue(trimmed)`）、`clearable===true`、`resetValue`（L171 `schema.resetValue ?? ''`）、`readOnly===true`（驼峰，小写 `readonly` 未读）、`borderMode`（默认 `full`，`half`/`none` 生成 `.vamis-textarea-control--*`）、`staticSchema.limit`（静态 `multiline-text` maxRows 缺省 5，字段归 G4 `staticSchema`） | Amis `Textarea.tsx`（`maxRows`/`minRows`/`readOnly`/`borderMode`/`maxLength`/`showCounter`/`clearable`/`resetValue`）与 plugin 对齐；`minLength` 是 Form 校验真实消费字段故一并审计入契约（note 边界写明非原生属性）。`textarea` 原专用面板重写为 G4 ref + 自动收集 | `emitEvent`（L123–135）传 `native` 时 `createVamisEvent` 生成 `context.nativeEvent`，`dataSchema` 三事件均声明 `data.value` + `context.nativeEvent`：输入 `change` 实测 `context.nativeEvent.type==='input'`，`focus` 的 `value` 为聚焦时 `rawValue`，`blur` 的 `value` 为先 trim 写回后的值（实测 `'  首尾  '` → store 与 `blur.data.value` 均 `'首尾'`）。prevented：输入 `change` prevented 恢复 `el.value = displayValue.value` 且不写值（反向变异得 `'被拦截输入' vs '新输入'` RED）；`focus`/`blur` prevented 返回被忽略（blur 已 trim 不回滚）；UI 清空按钮 `clearValue`（L168–178）推 `undoStack`、派 `change`（**无 native，`context` `{}`**）成功后写 `resetValue` 并聚焦，prevented 时 `undoStack.pop()` 撤回本次入栈项且不写值；Ctrl/⌘+Z（`onKeydown` L181–197）先 `undoStack.pop()` 再派 `change` 写回，prevented 时**已弹出的栈项不恢复**（实测下一次再按 Ctrl+Z 不再产生新 change，按源码如实记录）。`doAction`（L251–266）`clear` 直接写 `''`（非 `resetValue`）不派 `change`，`reset` 用 `onMounted` 捕获的 `pristine`（`!== undefined`）否则 `resetValue`/`value`/`''`，`focus`/`setValue` 均不派 `change`（实测）。 |

##### 4. 面板清理、复用与 `Manager`/`buildPanelBody` 双路径诊断

- **G4 复用与零交集**：7 个真实挂载 `FormItem` 的组件全部用 `createFormItemProperties({ exclude })` 与 `composeContractProperties` 组装，自身 `.locale.ts` 展开 `FORM_ITEM_LOCALES` 复用原文；`hidden`/`uuid` 不挂 `FormItem`，也从 `createFormItemProperties()` 按名过滤 `name`/`visible`/`visibleOn`/`clearValueOnHidden` 单项（不手写第二份 label/type）。`labelRemark`/`remark` 通过 `formItemBasicContractRefs()` 的 `remark-switch-control` `customField` 渲染，状态组用 `formItemStateContractRefs()`（Static 因 `static`/`staticOn` 不在子集而用同 G4 项的 `visible/visibleOn/disabled/disabledOn` refs），校验组用 `formItemValidationContractRefs()`。所有组均带 `__editorContractGroup:true`（`managedContractGroup`），`withCommonPropertyGroups` 跳过旧手写 `状态`/`校验`/`required`/`remark` 注入；`Static` 和 `uuid`/`hidden` 状态组标题均为 `'状态'`（`Hidden.group.state` zh 固定 `'状态'`，`panel-coverage.test.ts` 原断言未改一字全过）。
- **专用 JSON / list / API / 只读卡计数**：全批 `json` 控件总数 **1**（`hidden.value` 的 `customField:{type:'json'}`），`list-items-editor` 总数 **0**（单值组件不声明 Options `options`；`presetColors`/`unitOptions` 走只读卡 + 源码入口），`validateApi` 每适用组件恰 1 个 `api-config-control`（`static` 另加 `quickSaveItemApi` 1 个，两者名字不重复），`remark-switch-control` 每适用组件恰 `labelRemark`/`remark` 各 1。`buildPanelBody`（默认组合与 `composeContractProperties:false/composeContractStyles:false` 原始布局）与 `new EditorManager(...).buildPanels()` 真实 `config` 面板在所有 9 类型上 `getPropertyContractDiagnostics`/`getStyleContractDiagnostics`/`getEventContractDiagnostics` 均为 `[]`、无残留 `contract-property`/`contract-style` ref、无 `theme-base-fields`、`auto` 字段与手写 name 均无重复（`contract-drift-guard.test.ts` 和 `component-contract-plan.mjs --check` 真实 SSR 校验通过）。非专 `input-color`/`radio`/`static`/`hidden` 迁移前的真实 fallback 快照存 `/tmp/vamis-bformb1-verify/pre-non-dedicated-fallback.json`（`input-color` 原只有 `className` 基本组+状态组，`radio` 原只有 `name/label/option` 等动态标量基本组）。
- **外观通用槽位与 DOM class 边界**：9 份 `styles` 均为 `[]` 但外观页保留通用 `className`/`style.width/height/background/color` 槽位（`appearanceBody()`）。落点边界记录于各 `NON_PROPERTY_FIELDS`：`className` 由 `SchemaRenderer` 外层 `.vamis-node` `nodeClass`（同时 FormItem `labelClass` 有回退）消费，内部控件主类（`.vamis-checkbox-control`、`.vamis-switch`、`.vamis-number`、`.vamis-textarea-control`、`.vamis-color-picker`、`.vamis-form-static.vamis-static`）由组件内部状态/borderMode 类驱动；`style` 落外层 `.vamis-node` `nodeStyle`；`wrap:false` 的 `hidden`/`uuid` 运行时裸渲染无 `.vamis-node` 包裹，通用 class/style 只可能落在编辑器选中包装层（Chromium 测试在编辑器画布验证通用槽位写入与 undo 清理并记录该边界，不虚报运行时内层样式区域）。

##### 5. 逐行为垂直 TDD 证据与旧基线核对

完整逐轮记录与原始日志见 `/tmp/vamis-bformb1-verify/tdd-log.md` 与 `/tmp/vamis-bformb1-verify/rounds/`（共 **183** 个日志文件，其中文件名含 `red` 的 **67** 个；区分自然断言 RED、sha256 反向变异 RED、测试侧选择器/夹具/TS 类型修正以及 1 次明确标注的「非目标变异仍通过」日志 `in04c-reverse-red.log`——当时误把变异点在 `commit` 而 `doAction('clear')` 有独立守卫，随后已在 `doAction('clear')` 独立守卫重做得到有效 RED）。

- **自然 RED 代表轮次（每轮先跑测试得断言失败再最小实现）**：9 个契约最小 found（H1/Uu1/IC1/R1/S1/C1/SW1/TA1/IN1 各自由 `absent`→`found`）、面板 ref 缺失与专用面板有无（H2/Uu2/IC3/R3/S3/C3/SW3/TA3/IN3）、H3/Uu3 `wrap:false` 包裹 DOM 计数、IC2/R2/IC/S/CB/SW/TA/IN 事件列表与来源、IC6 默认占位与 TA5 清除 aria 键的自然 RED、R05 哨兵 `input-text` 编辑器缺位、IC/Uuid/Static/Radio/Switch/Checkbox/Textarea/InputNumber 多组 A/B 在 A 代因悬空显式 ref 产生诊断的 RED（`rt-3-first.log`）、横切守卫的 2 个反向 RED（删 DEFAULT_ENTRIES 项、禁 `requestedHost` 分支）、整数面板纯数字显示的 `int02-red.log`。
- **首跑即 GREEN 的行为验证均用 sha256 反向变异补明确 RED 并恢复核验 `OK`**：涵盖 Checkbox/Radio/Switch/Textarea/InputNumber 的 `change` `prevented` 阻断写值、Textarea 输入回滚与清空 `resetValue`、Textarea `minRows` 画布 `rows` 消费、InputColor 桌面 `write` 与移动 `popOverContainerSelector`、Static `subType` 模板分流、`text` 优先与 `resetOnFailed` 提前返回、Radio Combo `blocked===false` 阻断、Switch 静态 `Switch.on` 词键与 `prevented` 原生回退、InputNumber `doAction('clear')` 守卫/`commit` 守卫/`numberAttachUnit`、Checkbox `partial` 与 Switch `size==='sm'` 及 `kilobit` 画布格式化、各 meta B-only 属性移除对 A/B 三代槽位的影响。所有反向变异均用 `cp` 备份恢复并 `shasum -a 256 -c` 验证 OK。
- **测试侧修正与一次误恢复事故（均如实记录，未隐藏）**：包括 `mouseenter` 不冒泡需直派外层 `.vamis-node`、`typeNative` `'input'` 走 `createFormItemLazyWrite` 缓冲需 `vi.waitFor`、`buildPanelData` 对 `presetColors` 对象项带内部 `$$id` 需 `cleanNodeSourceValue` 比较、清空/未配置字段 `undo` 精确回到键不存在 `undefined`、InputNumber `onMounted` 初始值按 store precision 归一化与 `Form.setValue(undefined)` 写 `undefined` 值不删键、整数哨兵管道 ref 根 `pipeIn` 修正过程（`r05-sentinel-green.log` 留 `false` 值退只读卡的中间失败）等。IC7 恢复变异时曾误用一次 `git checkout -- InputColor.vue` 回退未提交 i18n，**当场发现后立即重放原补丁并复跑 IC6 SDK 3 测与 IC7 全绿**（`ic06-regression-after-restore.log`），后续全部改用 `cp` 备份恢复；最终 `git diff` 核对 `InputColor.vue` 含全部预期 i18n 改动。
- **既有测试断言变化核对**：editor 全量无排除第 1 轮为 269 文件 833/834（`editor-full-run1.log`），唯一失败是 `panel-coverage.test.ts` 要求每个专用面板属性页存在标题 `'状态'` 且含 `visible`（label `'可见'`）/`visibleOn`（label `'条件'`）。根因是我们给 `Hidden.group.state` 写了 `'状态与显隐'` 作为标题 key 值；将该 locale 值改回 `'状态'/'State'` 对齐平台分组命名（**旧测试断言 0 修改**），同时 `panel-coverage` 的 `校验` 组、无 `validateTrigger` 等旧断言也全部原样通过（`panel-coverage.test.ts` 5/5 未改任何断言文件——`git diff` 确认测试文件零改动）。此外 `panels.test.ts`/`g4-input-text-panel.test.ts` 等原有断言全部原样通过，无需任何旧断言放宽。既有 9 个专用面板重构后 editor **837** 测 = 基线 **792** 全保留 + 新增 **45** 条测试（新增 29 个 editor 测试文件，272 - 29 = 243 个基线文件一个不少）；SDK **1272** 测 = 基线 **1250** 全保留 + 新增 **22** 条 SDK 运行时测试（新增 9 个 SDK 测试文件）；core **1489/1489** 与基线完全一致（0 改动 0 新 core 测试）。
- **editor i18n 守卫**：`panel-metadata.ts` 硬编码中文实测从基线 **680** 降到 **636**（删 5 份旧手写面板中文 label/option 远超新组标题净增量），`test-fixtures/editor-i18n-baseline.json` 上限同步 **680 → 636**（只降不升，与 B-FormCore 做法一致）；`event-actions.ts` 保持 **202** 未动，`editor-i18n-guard.test.ts` 9 测全过。

##### 6. 双语、A/B 与宿主覆盖矩阵

- **契约双语与宿主覆盖**：9 包 zh/en 键数分别为 84/81/59/59/99/84/86/78/89，键序完全一致、`validateComponentContractLocales` 全 `[]`；切语言后契约字段名/选项/事件名（label 显示）/事件说明/`dataSchema` title/组标题切换语言，`eventName`、`schema.onEvent` 键、`type`、业务 `Schema`（含 `onText`/`offText`/`option`/`placeholder`/`unitOptions.label`/`presetColors.title`）与撤销栈/未提交业务值不变（各 `*-editor.test.ts`、`switch-editor.test.ts`、Chromium 与 SDK 测试断言 `cleanNodeSourceValue` 前后深等）。
- **运行时 i18n 与宿主优先级矩阵**（SDK `embed`/`VamisRoot` happy-dom 与 Chromium `embed` 双环境）：
  - 同实例 `locale` prop / `updateProps({locale})` zh-CN→en-US→zh-CN：`Textarea` 与 `InputColor` 清除按钮 `aria-label` `'清除'↔'Clear'`、`InputColor` 无作者 placeholder 时默认占位 `'请选择颜色'↔'Select color'`、Static quickEdit 按钮 `aria-label` `'编辑'↔'Edit'`、Copyable 复制按钮 `aria-label` `'点击复制'/'Copy'`、Switch 静态兜底 `'开/关'↔'On/Off'`、InputNumber 步进按钮 `'增加/减少'↔'Increase/Decrease'`、InputColor 移动 `VamisPopUp` 按钮 `'取消/确认'↔'Cancel/Confirm'` 全部同步更新且互不串实例。
  - 宿主覆盖：`extendLocale('en-US', { 'InputText.runtime.clear': 'HOST_PRESET_CLEAR_ARIA' })` 后新挂载 Textarea 与 InputText 的清除按钮同时显示覆盖值（证明共用同一单源键且后续实例 `registerLocalePack` 不复活默认覆盖）；`extendLocale` 覆盖 `InputColor.runtime.placeholder`、`InputNumber.increase` 同样优先（InputNumber 经切语言触发响应式重渲染后实时读到新词表并新实例生效）；`VamisRoot` `translate` prop 拦截 `'InputText.runtime.clear'`/`'InputColor.runtime.placeholder'` 返回自定义文本优先于词包。业务 `onText`/`offText`/`option`/`placeholder`/`popOver.title`/`unitOptions.label`/`copyable.tooltip` 在 en-US 与宿主覆盖下逐字保留原文。
  - Hidden/Uuid 源码核实 0 固定界面文案，未伪造 `.runtime.*` 键（`b-formb1-pure-locales.test.ts` 键集合核对）。
- **A/B 与 B→A→B 三代**：全部 9 个 `*-roundtrip.test.ts` 通过真实 `VamisEditor` 三代挂载与契约 mock（`vi.doMock('@maxid-open/vamis/contracts')` 仅包装目标 canonical 的 `getComponentContract`）验证 B-only 属性/枚举选项/事件只在 B 出现且生效，A 修改 1 个指定字段（含 A 内 undo/redo 精确回到 `initialClean`）后重开 B2 恢复全量契约属性数与事件菜单，未触碰字段（含嵌套 Schema/复杂配置对象/哨兵 `0`/`false`/`''`/`null`/未知枚举串/`themeCss`/`wrapperCustomStyle`/含未知键 `onEvent`）深等保真；B1 上的 B-only 写入均验证只改目标顶层路径并精确 undo/redo。`input-color` 等 7 个可见组件另在 B2 画布真实目标 `.vamis-node` 派发 `mouseenter` 验证恰好 1 次 `BF01-MENTER|mouseenter` 回调且 Schema 不变。宿主显式 `properties`/`events`/`styles`（含 `[]`）在 `resolveEditorProperties`/`resolveEditorEvents`/`resolveEditorStyles` 与 `EditorManager.pluginProperties`/`pluginEvents`/`pluginStyles` 上全部 9 类型优先接管且诊断 0（`b-formb1-host-override.test.ts`）。

##### 7. Chromium 实测与双站视觉核对（截图逐张查看记录）

- **Chromium harness 报告**：`/tmp/vamis-bformb1-verify/report.json`（最终对应 `browser-run-8.log`）**35/35 通过、`failed: 0`、`pageErrors: []`**。独立 Vite server 固定 `127.0.0.1:5253`（strictPort），Playwright Chromium 真实渲染 `VamisEditor` 与 SDK `embed`；`finally` 关闭 browser 与 server，每次运行后外部用 `lsof -nP -iTCP:5253 -sTCP:LISTEN` 确认无监听。历史 `browser-run-1.log`–`browser-run-7.log` 全部保留（其中 run-1/2/4/5/6/7 的失败均为验证脚本断言参数/字段名/JSON 键序比较/undo 步数笔误，逐轮已在 `tdd-log.md` §11 标明；最终 run-8 35/35）。
- **Chromium 覆盖实测点**：9 单元 `managerInfo`（Manager 属性/事件/样式数、事件来源 `contract`、菜单事件集合、词包校验诊断 0、三类契约诊断 0、无残留 ref、0 `theme-base-fields`）+ 真实 DOM 外观页 0 主题控件；通用 `className`/`style.width` 槽位经面板输入写入后子节点外层 `.vamis-node` `getComputedStyle` 宽度精确 `321px` 且带目标类，undo 循环回到无 `className`/`style` 状态；`Static` `borderMode` `full`（computed border 上下 `1px`）↔ `none`（`0px`）面板 select 写回并 undo；面板 `minRows` 写 5 驱动画布 `rows="5"`、`partial` 开关驱动原生 `indeterminate=true`、Switch `size`/`onText` 写画布与对象 `onText` 只读卡、InputColor `allowCustomColor` 驱动画布 `readOnly`、InputNumber `min` 显式 `0` 与 `displayMode.enhance` 真实加减钮点击步进到 `12` 并 undo/redo 精确；运行时 Hidden/Uuid Form 初始化值与 0 DOM/0 事件、`clearValueOnHidden` 清理与 Uuid 清空重生成；InputColor 桌面预设 rgba 写入/清除/0 change/占位双语与移动 Teleport 到自定义容器、confirm/cancel 缓冲差异；Radio/Checkbox/Switch 字符串/`false` 布尔/数字 `1` 哨兵与 `prevented` 阻断；InputNumber mousedown 加减步进与单位菜单写入 `'12%'`；Textarea 真实键盘输入→清空写 `resetValue`→`Ctrl+Z` 恢复→en 清除 aria `'Clear'`；Static `quickEdit` 真实编辑写回与 `popOver` 浮层可见及 aria 双语。截图 `/tmp/vamis-bformb1-verify/screenshots/`（9 张 `ed-*.png` 面板图 + `runtime-static-popover.png`）全部用 `ReadMediaFile` 逐张查看：右栏分组、`labelRemark/remark` 开关、只读卡与「打开源码」按钮、整数面板显示 `'10'`/`'1'`/`'2'`/`'0'`、Select 显示选中项（如 `增强模式`、`完整边框`）均正常无重复项。
- **双站文档页截图（先 Amis 8888 后 Vamis 5173）**：Amis 8888 为开工前已在运行服务（保持未停）；Vamis 5173 临时启动用于截图，完成后停止并核验 `lsof -nP -iTCP:5173 -sTCP:LISTEN` 无监听。截图在 `/tmp/vamis-bformb1-verify/docs/`（每组件 `demo` 与 `props` 两张，9 组件共 36 张，全部 `ReadMediaFile` 逐张查看），HTTP 状态与 h1 记录在 `docs-shots.json`、`docs-shots-2.json`、`ic-demo-reshoot.json`（两侧全部 HTTP **200**）。
  - **路由核对**：Amis 8 个组件页位于 `/zh-CN/components/form/<slug>`；`input-color` 实测 Amis 同时存在 `/zh-CN/components/color`（h1 `Color 颜色`）与 **`/zh-CN/components/form/input-color`**（h1 `InputColor 颜色选择器`，探针记录于 `docs-shots.json`），最终成对截图使用与 Vamis `/components/form/input-color` 对应的后者。
  - **章节有无差异（如实记录）**：Amis `hidden.md`/`uuid.md`/`static.md` 源码核实无 `## 属性表` 章节（Hidden 仅 1 节基本用法、UUID 有 `## length`、Static 有 `## 快速编辑`）；成对第二截图对无 `属性表` 者按共同章节 `length`/`快速编辑` 或 Amis 文档底部取景并记录目标 heading，Vamis `hidden` 文档自带的属性表也一并截取查看。Vamis `uuid` 文档同样无 `属性表`（双侧均为 `length` 节截图）。
  - **对齐与既有差异**：Checkbox 基本/真假值/demo 面板布局与 `option` 文案一致；InputColor 默认色块输入框（含灰底预览块与 placeholder 位置）与 `hexa` 8 位输入（`#73E3EC88`）一致，属性表 5 行字段一致；Hidden 双侧均只渲染 debug JSON 树（`"id":1`）+ 姓名/邮箱输入 + 提交钮、隐藏域本身无 DOM，一致；UUID 双侧 debug JSON 内均为 UUID v4 串，`length` 示例均为 8 位短串且页面无可见输入框，一致；InputNumber 基本/精度示例（`2.99`/`3.123`）与属性表 16+ 行字段类型/默认值一致；Radio Combo 示例与 `属性表` 3 个核心行一致（Vamis 文档额外列源码已接的 `optionType`/`partial`/`checked`/`badge`）；Switch 默认/禁用轨道与滑块位置一致，属性表一致（Vamis 多一行源码已消费的 `loadingOn`）；Static `aaa` 与数据域映射 `-` 占位一致，`快速编辑` 示例中 **Amis 铅笔图标与 `aaa` 同一行内联，Vamis 铅笔图标换行落在 `aaa` 下一行**（既有 `QuickEditHost` DOM/包裹布局差异；本批仅改 `aria-label` 未动 DOM/样式，如实记录）；Textarea 基本/计数/清空框与属性表核心行一致（Amis 文档 `maxRows` 默认 `20`/`minRows` `3` 等与运行时一致；清空图标垂直位置细节为既有样式差异）。
  - **站点壳差异（既有非本批改动）**：Vamis 顶栏为品牌标识「Schema 即页面」+ 色点/紧凑/进度开关，侧栏带 P0/P1 标签与进度百分比，正文顶部有「实现进度」banner 与「和 Amis 文档的差异」节，示例右上按钮文案「编辑 Schema」（Amis 为「编辑代码」），H1 在 Vamis 页面 header 显示文档标题而 DOM 首 `<h1>` 为「Schema 即页面」（`docs-shots` 记录的 `h1` 字段因此为前者说明，页面内文档标题见图）。Vamis `input-color.md` 顶部进度 banner 文案「完整 Sketch 取色器和移动端底栏还未对齐」为既有文档摘要滞后文字，本批按「不改文档百分比/banner」范围未改 markdown。

##### 8. Lane 门禁结果与留给主代理的收口事项

**lane 已运行并通过（全部在当前含 `editorPrecision` 的最终代码上）**：
- `pnpm typecheck` → **0 错误**（`typecheck-run2.log` / `typecheck-final.log` exit 0；最终文档回写不涉及 TS）。
- `pnpm --filter @maxid-open/vamis-core test` → **160 文件 1489/1489**（`core-full.log`，与基线 1489 持平）。
- `pnpm --filter @maxid-open/vamis-sdk test`（无排除全量）→ **175 文件 1272/1272**（`sdk-full-run1.log` 与最终 `sdk-full-final.log` 两次全绿，基线 1250 + 新 22）。
- `npx vitest run --root packages/vamis-editor`（**无排除全量**）→ 最终 `editor-full-run3.log` **272 文件 837/837 通过，exit 0**（基线 243 文件 792 测全保留 + 29 新文件 45 新测；中间 `editor-full-run2.log` 在加 `editorPrecision` 前亦为 836/836）。
- `pnpm version:check`、`pnpm registry:check`、`pnpm contract:plan` + `pnpm contract:plan:check`（含漂移守卫：found canonical **41** 个、内建专用面板类型 **45** 个、运行时挂载待核 **0** 项）、`npx vitest run --root packages/vamis-editor src/contract-drift-guard.test.ts ...`（44/44，含 CLI `--check` 通过和篡改副本拒绝）与 `git diff --check` 全部通过。`plan:check` 在最终文档回写后再复跑一次确认。
- Chromium **35/35**、0 pageerror；双站 36 张文档图与 11 张 harness 图逐张查看完毕；临时 5173 与 5253 服务已停且确认无监听，Amis 8888 原服务未动。

**最终门禁与单元验收**：标准根 `pnpm test` **3885/3885** 通过（formula 185、core 1489、pro 102、editor 837、SDK 1272），`pnpm typecheck` **0**，`pnpm contract:plan:check`（含漂移守卫）与 `git diff --check` 通过；`pnpm build`（含 SDK、playground 与 preview:size 预算）通过。§6 九行、B-FormB1 八项 Checklist 与九个最终单元均已同步完成，§7.3 收口日期为 2026-12-27。组件 TODO 百分比未动，下一阶段为 B-FormB2。

#### B-FormB2 复合输入与辅助表单项契约审计与 lane 验收记录（2026-12-27，lane 已交付，待主代理根门禁收口）

##### 1. 范围、canonical 与状态边界

- 固定 10 个独立 canonical / 10 CCP 行（10 CCP 行各属独立 `unitKey`，无 alias 合并）：`input-array`（CCP-032）、`input-formula`（CCP-050）、`formula`（CCP-056）、`input-group`（CCP-060）、`input-rating`（CCP-074）、`input-range`（CCP-075）、`input-repeat`（CCP-076）、`input-sub-form`（CCP-079）、`input-signature`（CCP-098）、`input-verification-code`（CCP-099）。**不包含 `slider-verify`**（未改 `slider-verify` 面板或契约），**未启动 `B-Opt1`**。
- `formula` 与 `input-formula` 严格分开：`Formula.vue` 是自动求值写值的隐藏计算控件（仅 `schema.type === 'input-formula'` 时模板才挂 FormItem），`InputFormula.vue` 是独立的公式编辑器输入框（编辑 `value` 字符串、变量/函数面板、运行预览与语法校验），两者不共享 `formula`/`condition`/`initSet`/`autoSet` 属性，契约对象与 type 索引互不合并。
- 10 份契约/词包（`<Name>.meta.ts` / `<Name>.locale.ts`）同置并全部入 `contracts.ts` `DEFAULT_ENTRIES` 与纯命名导出（含各 `*_NON_PROPERTY_FIELDS` 及 4 组 `*_RUNTIME_LOCALES` 导出）；纯入口测试（`b-formb2-pure-locales.test.ts`）验证未调用任何编辑器 resolver 前 `makeTranslator` 对 10 个自有样本键返回裸 key（零导入期词包注册）。
- 状态纪律：开工 10 行已改为 `进行中`；完成 lane 证据后仅勾 `B-FormB2` 前六项 Checklist（`props`/`events`/`styles`/`i18n`/`upgrade`/`cleanup`，并在 `BATCH_CHECKLIST_OVERRIDES['B-FormB2']` 只写前 6 项文本），`B-FormB2:gates`/`writeback`、§6 十行改 `已完成` 与 §7.4.2 十个 `unit:*` 勾选全部保持未做，留主代理在标准根 `pnpm test` 与 `build`/`preview:size` 通过后同一笔收口。组件 TODO 与 Amis 对齐百分比未上调，`website/src/components/form/*.md` 进度 banner 未改（仅修正 `input-repeat.md` 差异节一句已过时的「LANG 硬编码」事实描述）。

##### 2. 十单元属性、事件、样式与面板实测统计（真源：`contract-stats.json`）

| canonical | 属性 P（auto+custom，G4 labelKey 数 / 自有 labelKey 数） | 面板只读节点数 | 事件 E 与事件名 | 样式 S | 关键专有/owner 要点 |
|---|---|---|---|---|---|
| `formula` | 11（10+1，5 / 6） | 0 | **0**（`events:[]`） | 0 | G4 字段子集 `name/disabled/disabledOn/visible/visibleOn` + 自有 `id/formula/value/condition/initSet/autoSet`；无 FormItem 外壳属性；`wrap:false` 后运行时零 DOM |
| `input-array` | 54（40+14，36 / 18） | 10 | **3**（`click/mouseenter/mouseleave`） | 0 | `items/item/value/scaffold` custom 只读保真；`addable/removable/addButtonText/deleteApi/deleteConfirmText/draggable/minLength/maxLength/joinValues/delimiter` 与类名归委托 `Combo`；`flat/multiple/multiLine` 被 `inputArrayComboSchema` 硬编码覆盖入 NON_PROPERTY |
| `input-group` | 38（26+12，35 / 3） | 9 | **3**（3 宿主鼠标，0 专有） | 0 | G4 去 `placeholder`；`body/controls/validationConfig` 3 自有 custom 只读；`validationConfig.errorMode/delimiter` 嵌套路径入 NON_PROPERTY 说明，顶层 `errorMode/delimiter/value/placeholder` 不读 |
| `input-repeat` | 39（29+10，36 / 3） | 6 | **4**（`change` + 3 宿主鼠标） | 0 | `value/options/resetValue` 自有（`options` string/custom 支持逗号串，数组当前值自动回退只读）；`frequency/count` 为 `value` 冒号串解析内态非顶层字段 |
| `input-rating` | 48（36+12，35 / 13） | 7 | **4**（`change` + 3 宿主鼠标） | 0 | G4 去 `placeholder`；`value/count/half/allowClear/readOnly/char/texts/colors/inactiveColor/textPosition/charClassName/textClassName/resetValue`；小写 `readonly` 别名入 NON_PROPERTY；`texts` 为对象阈值映射非数组 |
| `input-range` | 54（39+15，35 / 19） | 7 | **6**（`change/focus/blur` + 3 宿主鼠标） | 0 | G4 去 `placeholder`；`min/max/step` 支持 `${}` 文本管道；`value` 数值可编、多值结构只读回退；`parts` 数字可编/数组只读；`marks` 对象只读；`precision`（由 step 小数位派生）、`tipFormatter`（仅函数守卫）、`onAfterChange`、小写 `readonly` 入 NON_PROPERTY |
| `input-verification-code` | 41（31+10，35 / 6） | 6 | **5**（`change/finish` + 3 宿主鼠标，0 focus/blur 组件事件） | 0 | G4 去 `placeholder`；`value/length/masked/readOnly/separator/resetValue`；`gap`（种子误列）、`readonly`、`maxLength` 入 NON_PROPERTY；`separator` 表达式字符串原文 custom 输入 |
| `input-signature` | 48（39+9，35 / 13） | 6 | **4**（`change` 仅 confirm + 3 宿主鼠标） | 0 | G4 去 `placeholder`；`width/height/color/bgColor/embed/readOnly` + 6 按钮 label（含 Amis 拼写 `ebmedCancelLabel`）+ `embedBtnLabel/value`；`backgroundColor/fullScreen/uploadApi/embedCancelLabel/6 个 *Icon` 入 NON_PROPERTY |
| `input-sub-form` | 53（41+12，36 / 17） | 9 | **3**（3 宿主鼠标，0 专有事件） | 0 | G4 36（`placeholder` 由空态消费）；`form`（`valueType:'schema'`）/`value`/`resetValue` custom 只读；`multiple/addable/removable/minLength/maxLength/labelField/btnLabel/addButtonText/draggable/draggableTip/readOnly` + 3 类名；顶层 `body/controls/lazyLoad/scaffold` 与 `readonly/btnClassName` 入 NON_PROPERTY |
| `input-formula` | 46（34+12，36 / 10） | 8 | **4**（`change` + 3 宿主鼠标） | 0 | G4 36；`value/evalMode/mixedMode/inputMode/allowInput/variables/functions/btnLabel/title/level` 10 自有（`inputMode` 3 选项、`level` 8 选项）；`formula/condition/initSet/autoSet`（归 `formula` 引擎）与 Amis 未落地 `variableMode/header/icon/btnSize/borderMode/variableClassName/functionClassName/selfVariableName/inputSettings/clearable/readOnly/readonly` 入 NON_PROPERTY |

合计：**432P（325 auto + 107 custom）**（G4 FormItem `labelKey` 324 项、自有 labelKey 108 项；`edit:'readonly'` 声明 0 项，只读控制由 custom 无 customField 或当前值不可由 auto 控件安全表示时回退生成，共 **68** 个 `contract-property-readonly` 面板节点）、**36E（9 专有 + 27 宿主鼠标）**、**0S**。每个构建面板 `__editorContractField` 节点恰 1 份、无手写属性页字段、无 `themeCss.*` 属性字段，`buildPanelBody` 与 `Manager.buildPanels()` 双路径属性/样式/事件诊断全 `[]`。

##### 3. 逐组件三方审计与真实边界（Vamis SFC/core helpers ↔ Amis 6.13 renderer + editor plugin ↔ 契约/面板）

- **复用与零交集**：真实 FormItem 外壳组件均用 `createFormItemProperties` 适用子集与 `panel-metadata.ts` 既有 `formItemBasicContractRefs/formItemStateContractRefs/formItemValidationContractRefs` 组装，不复制第二份 `name/label/description/remark/校验` 清单与 options；`Formula` 仅取 5 个真实 G4 字段/状态子集。`readOnly` 不在 G4 片段内，由各控件自有属性承担；`placeholder` 只在真实读取的 `input-array`（Combo 空列表占位）、`input-repeat`、`input-sub-form`、`input-formula` 保留 G4 属性，其余 SFC 不读的一律剔除。自有 `options`（`input-repeat` 周期单位串）等虽与 Options 字段同名但 labelKey 用 `InputRepeat.property.options`，契约不使用 `Options.*` labelKey，亦不混入 `source/labelField/valueField` 等 Options 选择器字段。
- **值形状与 0/空值/默认语义**：
  - `input-array`：`inputArrayComboSchema` 展开 `...schema` 后硬编码 `type:'combo', flat:true, multiple:true, multiLine:false`，`items` 取数组首项（或单对象包装），`item` 仅在 `items === undefined` 时回退；`Combo` `joinValues` 默认 `false` 输出扁平标量数组（数组内空串 `['r0','']` 实测保留），`joinValues:true` 时按 `delimiter` 拼字符串。顶层 `schema.flat:false` 在运行时 helper 被覆盖但 A/B 往返中 Schema 原值 `false` 深等保真。
  - `input-rating`：`count` 取整 1..100（`pickNumber` 支持字符串模板），`value` 分值可含半星小数；UI 重击同值清除写数字 `0`，`doAction clear` 经 `commit('')` 写空串 `''`，`doAction setValue` clamp 到 `0..count`；`setData` 直接 `write` 不派 `change`。`texts` 与 `colors` 采用 Amis `keys.filter(< value).length` 同一阈值索引算法（与既有 `combo-input-batch-ui.test.ts` 断言一致，未误改）。
  - `input-range`：单值格式化 number 并按 step 小数位 `strip`；多值默认 `joinValues:true` 写 `min<delimiter>max` 字符串，`joinValues:false` 写 `{min, max}` 对象，`extraName` 存在时 store 拆写 `name=min`、`extraName=max` 两个数值字段，而 `emitChange` 的 `payload.value` 与 `payload[name]` 为 `[min,max]` 数组、`payload[extraName]` 为上界数（Chromium/SDK 实测）。`extraName` 模式初值分别读两个表单字段（`schema.value` 拼串不拆初值），已在 `extraName` `descriptionKey` 与 owner 说明。`delimiter:''` 在 Vamis `toFormat` 模板串中为空分隔而 Amis `.join(delimiter || ',')` 回退逗号，未擅改运行时行为、已记录差异。`clearValue` 写 min 或 `{min,max}` 而非 `undefined`。
  - `input-repeat`：值是 `'freq:count'` 字符串；周期 `<select>` 变更直接写裸周期串（如 `'weekly'`，不带 `:count` 后缀，Amis 同样 `onChange(option.value)`），次数拖动写 `${freq}:${num}`；非正整数次数显示回退 1 但不主动改写已存字符串（`'daily:0'` 挂载原样保留）。`schema.value` 数值 `0` 经表单默认写入保留 number `0`；`value:''` 因 core `applyFormItemDefaults`（`raw !== ''` 规则，对齐 Amis 空串默认不写入）不进表单 `store.data`，组件 `value` 显示回退 `''` 且 `select.value === ''`。
  - `input-verification-code`：`length` 正整数默认 6，`value` 为拼接字符串（前导 0 字符串 `'0078'` 在 Schema/面板保真；`value` 为初始默认值，对齐 Amis `Item.tsx:733` init-only：面板改 `schema.value` 不覆写已初始化表单值）。`commitText` 以 `fieldApi.setValue(name, nextText, 'input')` 走 core `createFormItemLazyWrite` 250ms trailing 防抖落 store（事件即时派发，表单提交前 `flushHooks` 统一 flush；测试用 `vi.waitFor` 等真实防抖落盘，未改共享防抖），`doAction clear/reset/setValue` 用默认 `'action'` reason 立即落 store。
  - `input-signature`：笔画只存本地 `strokes` 数组，`undo` 仅移除本地笔画不重写 store；`confirm` 调真实 canvas `toDataURL('image/png')` 先派 `change` 再写 store dataURL；`clear` 与内嵌预览删除按钮直接 `fieldApi.setValue(name, undefined)`（store 值为 `undefined` 且不派 `change`）。Amis `uploadApi` 上传远端 URL 分支与按钮 icon 覆盖在 Vamis SFC 未实现，契约不虚报，入 `NON_PROPERTY` 并原值透传。
  - `input-sub-form`：`form.body || form.controls` 是子字段源（顶层 `body/controls` SFC 不读）；弹层 `buildDialogSchema` 提取 `form` 的 title/actions/size 等弹层属性，其余进内嵌 `form` 且 `canAccessSuperData:false`、`inheritData:false`；确认时 `dialogResultValues` 只提取子字段根名并合并到当前行（编辑合并未列字段 `extra` 保留已实测），单值合并对象、多值对象数组。`btnLabel` 非空时优先作为 `filterTpl` 行标签模板（`labelField` 仅在没有非空 `btnLabel` 时用于摘要，空则回退 `SubForm.button` 文案），`labelField` 值经 `stripTag` 去 HTML。Amis `scaffold` 新增弹窗合并与顶层 `lazyLoad` 在 Vamis SFC 未读取，如实入 `NON_PROPERTY`。
  - 公式求值与异步/诊断边界：`Formula.vue` 裸表达式走 `tryEvalFormula`、含 `${` 走 `tryEvalValue`；`NaN → 0`；`initSet` 失败保留初值，`autoSet`/`doAction` 失败写 `''`（后者源码语义保留，本批未改）；`condition` 失败不应用；`env.onDiagnostic` 投递 `type:'expression'` 且 detail 含 `phase`（`parse`/`runtime`），无可见错误块（Chromium `window.b2` 捕获 `onDiagnostic` 验证）。`input-formula` 的 `variables`/`functions` 支持数组或 `'${...}'` 表达式经 `resolveValue` 从数据上下文解析，草稿/变量插入（插入原始 `item.value` 文本）/函数插入（追加 `名(` 不自动补右括号）/`parse` 校验与 `validateControl`（FormItem 校验链调用）已核；`parse` 的 `evalMode:true` 为裸表达式模式、`false` 为模板内容模式，与 SFC `validateText`/`storedValidateText` 参数分支一致。`input-formula` 未注册 `doAction`（scoped API 仅 `getValue/getData/validateControl`），未伪造动作。

##### 4. 面板清理、回退实测与双路径诊断

- **迁移前实测**：在真实 `VamisEditor` 中挂含 10 个子项的 Form 并逐一选中（快照 `/tmp/vamis-bformb2-verify/pre-fallback.json`），9 个非专组件 `hasDedicatedPanel=false`、右栏只有 `name/label` 或 `className` 加 `visible/visibleOn`，事件来源全为 `generic:click,mouseenter,mouseleave`；`input-rating` 原为手写专用面板 17 项左右但缺 G4 大部分字段、事件 generic。迁移后 10 个全部 `hasDedicatedPanel=true`（`PANEL_BUILDERS` 新增 9 个静态字面量键 + 替换 `buildInputRatingPanel`），非调色板类型经 `builtins.ts` 既有 `PanelOnlyPlugin`（`contractPanelLayout:true`）在 Manager 路径同样产出完整契约面板。
- **A 过滤无诊断规则（实测发现）**：A 代 `filter.excludeProps` 排除的 B-only 字段不能放显式 `contract-property` 引用（否则 A 代 `composePropertyContractPanel` 报 `Missing or unsupported contract property reference` 诊断，U1-R4 首轮 RED 后的 GREEN 尝试已暴露），应交给 `autoCollect`（B 代在 `其他属性` 组自动渲染 1 份，A 代干净消失且诊断 0）。本批 10 个 B-only 字段全部走此规则，B-only `level.dark`/`textPosition.left` 枚举过滤因属性本身保留故可放显式 select ref。
- **清理守卫**：raw `buildPanelBody(type, { composeContractProperties:false, composeContractStyles:false })` 属性页手写业务字段节点（排除 layout/contract-property/panelCustomControl）为 **0**；`contract-property` 显式引用无重复，自动收集字段无重复；`typeProps`/`legacyFieldsForPanel`/`fieldsForType` 键集合无重复；`TYPE_EVENTS`/`BUILTIN_PLUGIN_EVENTS` 无本批键可删且 `submit`/`crud` 回退未误删；`PANEL_ALIASES` 未添加任何本批别名。`panel-metadata.ts` 中文硬编码计数 **636→627**，基线上限同步降至 627，`editor-i18n-guard.mjs` exit 0。

##### 5. 逐行为垂直 TDD 证据与透明偏差说明（完整日志 `/tmp/vamis-bformb2-verify/rounds/`）

- **自然 RED 主链（每轮单 `it` 先跑出断言失败再最小实现到 GREEN）**：
  - 10 个契约首轮均 RED 于 `expected 'absent' to be 'found'`（`u1-r1-red` 至 `u10-r1-red`），随后建 meta/locale 并注册到 GREEN。`InputRepeat` R1 首个 GREEN 尝试暴露 `valueEventDataSchema` 需要 `event.data.data/value` 键（`u4-r1-green.log` 为 `validateComponentContractLocales` 数组非空断言 RED），补齐双语键后 `u4-r1-green2` GREEN。
  - 10 个专用面板首轮均 RED 于 `hasDedicatedPanel` false（`u*-r2-red`），最小实现 builder 后 GREEN；`input-rating` 清理手写面板 RED 为 `raw value` ref 0 条断言（`u5-r2-red`），重写 builder 后 GREEN。
  - `formula` `wrap:false` 运行时 RED：原渲染出空 `<div class="vamis-node" id="fmlWrapTarget">`（`u1-r2-red`），补 `wrap:false` + `registry:gen` 后断言通过（中间修正测试根 Form 自身也带一个 `.vamis-node` 计数后 `u1-r2-green3` GREEN，并跑通既有 `formula-ui.test.ts` 5 测）。
  - 运行时 i18n 自然 RED：Combo 新增钮英文仍 `'新增'`（`u2-r3-red`）→ 复用新增 `'Combo.add'` 键 GREEN；Repeat 默认占位英文仍 `'不重复'`（`u4-r3-red2`）→ `INPUT_REPEAT_RUNTIME_LOCALES` 注册与 `translateComponentRuntime` GREEN；Range 清空 aria 仍 `'清空'`（`u6-r3-red3`）→ 绑定 `env.translate('clear')` GREEN；Signature 工具钮英文 aria 仍 `'清空'`（`u8-r3-red`）→ 注册 `INPUT_SIGNATURE_RUNTIME_LOCALES` GREEN；Signature 预览删除 aria 仍 `'close'`（`u8-r4-red-assertion`）→ 改用 `env.translate('Dialog.close')` GREEN；SubForm 英文静态摘要仍 `'甲、乙'`（`u9-r3-red3`）→ `SubForm.staticSeparator` 词包 GREEN；InputFormula 英文面板标题仍 `'变量/函数'`（`u10-r3-red`）→ core 英文 `FormulaEditor.*`/`Condition.formula_placeholder` 补齐 + SFC 注册运行时包 GREEN；核心词包自包含 `makeTranslator('en-US')('Signature.confirm')` 仍 `'确认'`（`u-core-r1-red`）→ core `en-US` 补 `Signature.*` GREEN。
  - 面板行为真实缺口 RED：`formula` 文本在右栏被 `InputText` 默认 `trimContents:true` 裁掉首尾空格（`u1-r5-editor`）→ `formula` 改 custom `trimContents:false` customField 后原样保空格与 `''` GREEN；评分右栏默认分值 `2.0000000000` 补零（`rating-value-display-red`）→ `value` custom `input-number` 自然小数 ref GREEN。`input-formula`/`verification-code` 的 `schema.value` 含 `${}` 被 `applyFormItemDefaults` 当值表达式求值（如 `'前缀:${a}'` 变 `'前缀:2'`）经测试定位为预期表单默认值语义后修正测试夹具，未误改运行时。
  - 10 个 B-only 字段 A/B roundtrip 中 9 个为契约未含该属性的前置断言自然 RED（`u1-r4-red`、`u2-r4-red`、`u4-r4-red`、`u5-r4-red`、`u6-r4-red`、`u7-r4-red`、`u8-r5-red`、`u9-r4-red`、`u10-r5-red`），补属性后 GREEN；U1-R4 首个 GREEN 尝试同时捕获了显式 ref 在 A 代产生悬空引用诊断（`u1-r4-green.log` 为诊断数组非空 `AssertionError`），随即改为 autoCollect 后通过。
- **反向变异 RED（用于已实现或平台型行为，均临时改 1 处最小实现、跑出明确断言失败、立即恢复并复跑 GREEN）**：`input-group` `controls` 回退（移除 `|| props.schema.controls` 后 `'表单组合标题'` 不含按钮子项，`u3-r3-mutation-red`）与 A/B `body`（临时移除 meta `body` 后 B1 找不到 B-only 字段，`u3-r4-mutation-red`）；`input-rating` `prevented` 守卫（移除 `if (event.prevented) return` 后 score 变 5 而非 2.5，`u5-r3-mutation-red`）；`input-verification-code` `commitText` prevented 守卫取反（`u7-r3-mutation-red`：change 后未继续派 finish，断言数组不等）；`input-signature` 面板（临时移除 `PANEL_BUILDERS['input-signature']` 键后 `hasDedicatedPanel` false，`u8-r2-clean-mutation-red`）；`input-formula` `allowInput` 守卫（临时去掉 `!allowInput.value` 后外层 input 写入 `'hacked'`，`u10-r4-mutation-red`）。
- **首轮即通过的前序实现后验证（未伪造 RED，如实记录）**：`input-array`/`input-group`/`input-rating`/`input-range` 部分编辑器补充验证文件与批次聚合守卫（`b-formb2-pure-locales`、宿主覆盖、面板 `__editorLabelKey` 双语比对）在前序轮已实现后首轮直接通过；关键运行时语义均另以反向变异 RED 或后续 TDD 补强佐证。
- **非 RED 证据作废项如实披露**：① `u8-r4-red.log` 与 `u8-r4-red-valid.log` 是追加测试时多一个 `}` 导致的 esbuild `Transform failed` 语法错误，**不作为 RED**，随即修复括号跑出 `u8-r4-red-assertion.log` 的真实 `expected 'close' to be 'Close'` 断言 RED 再实现 GREEN；② U8-R2 曾因同一响应并行触发 RED 与实现导致同名 `u8-r2-red.log` 被后一次覆盖（首条工具返回已含 13:07:05 `hasDedicatedPanel` false 断言 RED），已补做独立命名的干净变异 RED/GREEN 日志，此后全部串行执行；③ 部分中间 GREEN 尝试失败日志来自测试自身笔误（如静态引用旧 schema 对象、选错原生 select option 值、少写 `options` 导致 select 回退空串、看错 Form `data` 引用），均在日志中保留并在本段说明，未通过删改旧断言掩盖产品问题；**未改动任何 B-FormB2 之前的既有测试断言**。

##### 6. 双语、A/B 与宿主覆盖矩阵

- **词包与宿主覆盖**：10 包 zh/en 键数与顺序完全一致且 `validateComponentContractLocales` 全 `[]`（键数：formula 65、input-array 86、input-group 69、input-repeat 83、input-rating 86、input-range 101、input-verification-code 79、input-signature 90、input-sub-form 86、input-formula 104）；`panel-metadata.ts` 中文上限 636→627。core `locale.ts` 补齐英文 `Signature.*`、`FormulaEditor.*`、`Condition.formula_placeholder` 与新增 `Combo.add`；`InputRepeat` 单位/占位/不支持、`SubForm.staticSeparator` 经运行时包注册；其余复用 core 既有 `Repeat.pre`、`SubForm.add/button/editDetail`、`placeholder.empty`、`delete`、`Dialog.close`、`clear` 键。实测宿主 `extendLocale` 预置与挂载后覆盖（`cover:false` 不复活默认值）、宿主 `VamisRoot` 顶层 `translate` prop 覆盖（core `props.translate` 优先于 `makeTranslator` 通道）与缺键回退裸 key、同实例 `updateProps({locale})` zh↔en、双实例 zh/en 共存互不干扰。业务 `label/btnLabel/title/placeholder/texts/separator/form.title/变量 label` 与 `eventName` 均不翻译。
- **A/B 与 B→A→B**：10 个 `*-roundtrip.test.ts` 全过（每文件用同一生产 `VamisEditor` 挂载 B1、A、B2 三代），B-only 属性/事件/选项仅在 B 出现并写回生效（B 写入验证仅目标路径变化且 undo/redo 精确），A 改一个保留字段并验证 undo/redo 后重开 B 恢复全量契约属性与事件菜单，复杂 `form`/`items`/`variables`/`functions`/`marks`/`texts`/数组对象值与未知字段、`themeCss`、`wrapperCustomStyle`、`onEvent` 深等保真。宿主显式 `properties/events/styles`（含 `[]`）在 `resolveEditorProperties/Events/Styles` 与 `EditorManager` 双路径全部优先接管且 0 诊断。

##### 7. Chromium 实测与双站视觉核对（全部截图逐张查看）

- **独立 harness 浏览器报告**：`/tmp/vamis-bformb2-verify/browser-report.json` 与 `browser-run4.log`：**44/44 通过、`failed: 0`、`pageErrors: []`**，exit 0；脚本内临时 Vite 服务（`127.0.0.1:5262` strictPort）在 `finally` 关闭并经 `lsof` 确认无监听。既有 Amis 8888（`amis-r` 服务）与 Vamis 5173（监听 IPv6 `localhost` 的既有 Vite）为开工前已在运行的服务，保持运行未停；文档截图使用 `http://localhost:5173` 与 `http://127.0.0.1:8888`（Vamis `127.0.0.1:5173` 在该 IPv6 监听下不可达，已实测改走 `localhost`）。harness 初次曾因只引 `vamis-ui/styles.css` 而缺少覆盖 `packages/**` 的 Tailwind `@source` 导致 `DialogContent` 的 `top-[60px]/left-[50%]/translate` 工具类未生成、弹窗 `top:auto` 落到视口外；补 harness 专用 `b2-tailwind.css` 带 `@source` 后弹窗居中且全部按钮真实可点，**未改产品 CSS**。浏览器报告脚本早期 4 处失败均为 harness `clean()` 对含循环引用 `__env` 的 `event.data` JSON 序列化失败回退成 `"[object Object]"` 及测试缺 `data`/`options` 夹具问题，修复 harness 序列化后全绿（`browser-run.log`/`browser-run2.log` 留档）。
- **Chromium 重点实测覆盖**：`formula` 零运行时 DOM、initSet/NaN→0/condition/init 错误 onDiagnostic/target 按钮 doAction 重算；`input-formula` 英文面板文案与变量插入/运行结果/确认写值及 prevented 不写值；`input-array` 增行数组与宿主 click；`input-group` 聚合校验与无子标签；`input-repeat` 周期切换写值与英文单位；`input-rating` 真实像素点击半星 `2.5` 写表单；`input-range` 单值 number 与 `focus/blur/change` 派发及双值 `joinValues:false` `{min,max}`；`input-verification-code` 键盘输入+真实 ClipboardEvent 粘贴、`change/finish`、掩码与分隔符；`input-signature` 真实 `page.mouse` 画线/撤销/确认导出真实 PNG dataURL/英文 `clear` aria/清空不派 change；`input-sub-form` 弹层新增/labelField 摘要/业务标签不翻译/英文 `New` 钮/0 专有 change。10 个单元各在真实 `VamisEditor` 完成右栏控件写回→画布 DOM 或 Schema→undo/redo、事件下拉精确匹配、英文面板标签可见且事件名不变、属性/样式/事件诊断 0 与 `styles:[]`/`theme-base-fields` 0 核对，并以 `getComputedStyle` 验证 Schema `style.color` 在外层 `.vamis-node` 计算值 `rgb(18, 52, 86)` 生效。
- **双站截图（先 Amis 8888 后 Vamis 5173）与编辑器截图逐张查看记录**：`/tmp/vamis-bformb2-verify/screenshots/docs/` 共 20 张（10 组件 × 两侧），`docs-shots.json` 记录双侧全部 HTTP **200**、`noDoc:false`，Amis H1 分别为 InputArray 数组输入框 / InputFormula 公式编辑器 / Formula 公式 / Input-Group 输入框组合 / InputRating 评分 / InputRange 滑块 / InputRepeat 重复频率选择器 / InputSubForm 子表单 / inputSignature 签名面板 / 验证码输入 InputVerificationCode；Vamis 对应文档 H1 全部匹配（Vamis DOM 首 `<h1>` 为外壳品牌「Schema 即页面」，文章标题在第二个 H1）。另 10 张 `editor-*.png`（含修复后重拍的 `editor-input-rating.png`、`editor-input-formula.png` 已复看）与运行时 `runtime-rating-half.png`（清晰可见 2 满星 + 1 半星）、`runtime-signature-inline.png`（英文 `Form`/`confirm` 按钮）全部经 `ReadMediaFile` 逐张查看。
  - **视觉一致项**：`input-array`（色块 select + × + 新增、整数集合 123/456 与 JSON 树）、`formula`（两侧均隐藏公式自身行，仅 A/B 输入与禁用结果框 0 + 说明）、`input-group`（输入组合横向拼接按钮/下拉与错误说明）、`input-rating`（默认 3 星、自定义绿 3 星、半星橙色半格位置一致）、`input-range`（单滑块 20 位置与双滑块双圆柄区间一致）、`input-repeat`（占位「不重复」框 + 属性表行）、`input-sub-form`（「设置子表单 ✎」与 `<空>`/`+ 新增一项`）、`input-signature`（灰底虚线画布 + ×/撤销/全屏三钮 + 蓝色确认钮与自定义按钮名称示例）、`input-verification-code`（6 格 35×31 输入盒与密码模式/分隔符章节）均高度接近。
  - **既有差异如实记录（本批未改布局/皮肤，不因此上调百分比）**：`input-formula` Vamis 外层输入框为纯文本 `SUM(1, user.id)` 而 Amis 有彩色 token/变量胶囊高亮，按钮模式 Vamis 多 `fx` 图标；`input-repeat` 用原生 `<select>` 下拉（Amis 为 UI Select 弹层）；`input-signature` 工具栏有一条浅底色带且「重置 × / 上一步 ↶」按钮间距与 Amis 略异；`input-sub-form` 行标签字体略粗；Vamis 页面带文档 banner/进度百分比与「和 Amis 文档的差异」节（站点壳既有差异）。另实测 Amis `input-rating`/`input-formula` 属性表右侧目录含 clear/reset/setValue 动作表等章节属文档内容差异，契约属性/事件只按运行时真实能力声明。

##### 8. Lane 门禁结果与留给主代理的收口事项

**lane 已运行并通过（最终代码复核结果）**：
- `pnpm typecheck`：本批代码自身 **0 错误**（`typecheck-green.log` exit 0；最终复跑 `typecheck-final.log` 共 9 条错误，经逐路径核对 **全部位于并行 Pro lane 未提交的 `packages/vamis-pro/__tests__/page-layout.test.ts`（4）、`packages/vamis-pro/src/layouts/admin.ts`（4）、`packages/vamis-pro/src/patterns/resource-management.ts`（1）**，系 Pro lane `ProDisplayText` 多语言对象 label 改造 WIP 引起，本批改动文件 0 条错误；按「外部红测不替外部修」规则未改这些 Pro 文件）。`pnpm version:check`（`0.1.0-alpha.1` 全 11 包一致）与 `pnpm registry:check`（164 条注册、146 文件）通过；`node scripts/editor-i18n-guard.mjs` exit 0（`panel-metadata` 627 ≤ 基线 627）；`git diff --check` exit 0。
- 测试（lane 实跑日志均在 `/tmp/vamis-bformb2-verify/`）：
  - editor 无排除全量：`editor-full-final.log` → **305 文件 / 882 测试全部通过，exit 0**（B-FormB1 基线 837 全保留 + 本批 33 个新测试文件共 45 条新测试；含 G4/B-FormCore/B-FormB1、i18n guard、面板覆盖与契约漂移守卫）。
  - core 全量：`core-full-final.log` → **164 文件 / 1506 测试全部通过，exit 0**（含本批 `b-formb2-core-locale.test.ts` 与并行 Pro 已提交 `5bf53209` 中的 core 测试）。
  - SDK：受影响非 Pro 相关 17 个测试文件在最终代码上 `sdk-affected-final.log` → **71/71 全部通过，exit 0**（本批新增 11 个运行时测试文件 13 条测试 + `formula-ui`/`input-array-ui`/`input-group-ui`/`heavy-input-batch`/`combo-input-batch`/`classname` 既有回归）。另外在并行 Pro lane 改 WIP 前跑过 SDK 全量 `sdk-full.log` → **188 文件 / 1302 测试全部通过，exit 0**（当时含 Pro lane 已引入的 SDK 测试）。
  - 计划校验：`pnpm contract:plan` 与 `pnpm contract:plan:check` 通过（含漂移守卫：found canonical **51**、内建专用面板类型 **55**、属性/样式/事件 **1354/29/181**、运行时挂载待核 **0**）；重生成后完整保留 B-FormB2 前 6 项勾选、`gates`/`writeback` 未勾、10 行 `进行中`、10 个 `unit:*` 未勾、10 条 `rowNotes` 与本 §7.3 行。
- **§7.3 实际 AI 分钟**：约 **113**（墙钟约 113，1 lane，含开工审计约 14 分钟，不含主代理根 `pnpm test`/`build` 复核；墙钟跨度另受并行 Pro lane 同时跑测试的 CPU 争用影响，editor 末次全量墙钟 414s）。

- **留给主代理的事项**：① 在干净最终工作区运行标准根 `pnpm test`（含 formula/pro 与版本/注册检查）及 `pnpm build`（`contracts.ts` 入口已新增 10 组导出，需按约定加跑 `build` 与 `preview:size`）；② 根门禁全绿后同一笔勾 `B-FormB2:gates`/`writeback`、§6 十行状态改 `已完成` 并勾 §7.4.2 十个 `unit:*`（然后跑 `contract:plan` + `plan:check`）；③ 若工作区仍存在其他并行 lane 未提交文件（本 lane 收尾时见 `InputFile.vue`、`InputTable.vue`、`2026-10-24-sdk-compare-report.md` 等外部改动，本 lane 未修改未提交），由主代理按归属保留或单独处理；本批已提交的并行 Pro commit `a31337c3` 与本 lane 无冲突，`git status` 核对以主代理最终提交为准。


---
## 14. 给编码执行者的任务模板

后续每个任务交给编码执行者时，任务单必须包含：

1. 本规格链接和当前切片编号。
2. 明确允许修改的工作目录与分支，不触碰未授权工作区；保留基线。
3. 本次唯一能力范围及明确不迁移项。
4. 公共接口和真实用户行为验收路径。
5. 逐行为 RED → GREEN 证据要求。
6. 宿主覆盖、i18n、Schema 稳定和撤销重做回归要求。
7. 测试、typecheck、必要构建和 `git diff --check` 门禁。
8. 完成后更新本文状态及 CONTEXT 一句交付、一条后续计划；不虚报未迁移范围。

本规格是后续组件契约编码的设计依据。具体实现形状与当前状态不一致时，先用测试确认需要变更的行为，再更新本规格；不得为了迎合临时实现静默改写契约边界。
