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

### CC-06：其余首批事件契约（待实施）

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
- `input-text`/`form`/`crud`/`crud2`/`page` 事件仍使用 editor 内清单和普通中文 label（其他组件事件迁移属 CC-06）。
- `dataSchema` 已本地化并被动作弹窗最小只读变量提示消费（G3D-c 交付：路径相对 dataSchema 根，如 `context.nativeEvent`，运行时公式经 `event.context.nativeEvent.type` 命中；函数型 `dataSchema(manager)` 无上下文时不调用不伪造，自动插入表达式未实现）。G3D 整批收口后 `G3D:*` 8 项已全部勾选（根 `pnpm test` 3140/3140 已验）。
- 组件专有 `actions` 尚未按组件契约迁移（事件空列表不影响 `actions` 或全局通用动作）。
- core 语言注册表本身不是响应式数据源，单独注册语言包不会自动重绘已挂载面板。
- 跨组件契约基线审计器与全量执行计划生成器已交付（`scripts/component-contract-plan.mjs`，覆盖 TODO 155 项）；用于自动生成编辑器面板 Schema 的文档/面板代码生成器仍无。

#### P-DIV Divider 完整契约试点审计与验收记录（2026-12-26 工作区，待主代理根 test）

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

**H. Checklist 与剩余门禁状态**：执行计划 P-DIV `props`/`events`/`styles`/`i18n`/`upgrade`/`cleanup` 六项已勾 `[x]`；`gates`、`writeback` 保持 `[ ]`；§6 `CCP-004`（#4）状态保持 `进行中`，§7.4.2 `unit:divider` 保持 `[ ]`（状态↔勾选一致性校验通过），`contract:plan` 与 `contract:plan:check`（含漂移守卫：found canonical 2、面板类型 3、属性/样式/事件 55/4/6、运行时挂载待核 0）通过；editor 无排除标准配置（maxWorkers 2 / timeout 30000）**117 文件 / 603 测试全过**，core **147 文件 / 1393 全过**，SDK 定向 **5 文件 / 28 全过**，`pnpm typecheck` **0**，`node scripts/editor-i18n-guard.mjs`（ok=true，硬编码中文 2278→2246 减少 32 处，0 新增/超基线文件）、`version:check`/`gen-renderer-defs --check` 与 `git diff --check` 通过。剩余仅由主代理跑全工作区标准根 `pnpm test` 复核 G3D/P-ACT/P-DIV 未提交改动总和；通过后主代理同一笔把 #4 改 `已完成`、勾 `unit:divider` 与 `P-DIV:gates`/`writeback`，再跑 `pnpm contract:plan` 与 `--check` 即可收口 P-DIV。P-IT 未启动。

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
