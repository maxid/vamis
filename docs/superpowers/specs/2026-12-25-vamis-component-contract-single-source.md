# 组件契约单一真源设计：运行时、编辑器与 i18n 同步

- 日期：2026-12-25
- 状态：**实验进行中**；Button/Action 事件契约与事件 i18n 已落地，属性、样式、专有动作和其他组件尚未迁移
- 实验分支：`experiment/component-contract`
- 保留基线：`main@5ebc159a`（编辑器插件事件/动作元数据协议）
- 已交付实验提交：`5faca834`（Button 事件契约）、`ca4e8533`（Button 事件契约 i18n）
- 适用范围：组件能力元数据、编辑器右侧面板、运行时事件、组件语言包
- 关联文档：[编辑器设计](../../design/extend/editor.md)、[国际化设计](../../design/extend/i18n.md)、[编辑器面板验证规格](2026-12-23-editor-panels-events-iframe-verify.md)

## 0. 设计结论

组件的**能力契约**应与组件实现同置，由 `@maxid-open/vamis` 对外提供；运行时和编辑器共同消费。编辑器继续负责面板布局、交互、插件覆盖和 Schema 回写，不迁入运行时组件包。

本设计同时保留两种“真源”，二者职责不同：

1. **业务 Schema 是页面状态真源**：面板修改、撤销重做、源码编辑和画布预览都读写 Schema。
2. **组件契约是组件能力真源**：组件有哪些属性、样式区域、事件和专有动作，由组件旁契约声明；运行时和编辑器不得各自维护互相漂移的清单。

新增组件能力时，先修改组件契约和运行时实现，编辑器通过契约获得配置能力；面板是否出现该能力，再由运行时消费测试证明，不能只验证 JSON 写回。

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
- 编辑器通过公共 `contracts` 子路径读取内建契约。
- 契约可以使用 `import type` 引用 core 类型；运行时值依赖应保持最小。
- 契约不得导入 `.vue`、editor 插件、编辑器控件或 DOM API。
- 语言包注册由消费方显式执行；内建默认语言包不得覆盖宿主预置翻译。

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
  type: string
  aliases?: readonly string[]
  properties?: Readonly<Record<string, ComponentPropertyContract>>
  styles?: Readonly<Record<string, ComponentStyleContract>>
  events?: readonly ComponentEventContract[]
  actions?: readonly ComponentActionContract[]
}

export interface ComponentPropertyContract {
  name: string
  label: string
  description?: string
  valueType: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'schema'
  control: string
  defaultValue?: unknown
  options?: readonly { label: string; value: unknown }[]
}

export interface ComponentStyleContract {
  className: string
  label: string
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
  selectors?: readonly { label: string; selector: string; isRoot?: boolean }[]
}

export interface ComponentEventContract {
  eventName: string
  eventLabel: string
  description?: string
  defaultShow?: boolean
  strongDesc?: string
  dataSchema?: unknown[]
}

export interface ComponentActionContract {
  actionType: string
  actionLabel: string
  description?: string
}
```

### 6.1 属性契约

属性契约声明运行时真实消费的 Schema 字段及其编辑器表示：

- `name` 是真实 Schema 路径，不另造 `feat`、`dsType` 等持久化假键。
- `control` 使用编辑器可解析的控件标识；具体控件实现仍在 editor。
- 默认值、枚举和选项由运行时与面板共享，避免两边各写一份。
- 面板内部状态使用 `__editor*` 前缀，并在写回前清理。
- 复杂显隐、所在 Dialog/Drawer 等路径条件和跨字段布局可以留在插件，不强行塞入通用契约。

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

约束：

1. 宿主覆盖按完整能力声明处理，不与内建列表隐式拼接，避免重复事件。
2. 未迁移组件继续走 legacy 回退，迁移过程中保持现有 UI 和 `onEvent` 行为。
3. `EditorManager` 保存原始元数据和翻译键，不保存某一语言下的解析结果。
4. `panelBodyCreator(context)` 继续负责场景布局和动态条件。
5. 面板写回仍走 `SchemaControls` / `ValueHost` / `manager.updateField` 或 `panelChangeValue`，保持撤销重做。

## 8. i18n 设计

### 8.1 翻译键与资源

Button 当前实现是后续组件的基准：

```text
Action.event.click
Action.event.click.description
Action.event.data.context
Action.event.data.nativeEvent
```

`Action.locale.ts` 同置提供 `zh-CN` 和 `en-US`。翻译键属于组件契约公共 API，应避免无兼容计划地改名。

### 8.2 注册与回退

- 契约和语言包导入本身不调用 `registerLocale`。
- 编辑器首次需要内建文案时显式注册，使用 `extendLocale(name, pack, false)` 保留宿主预置值。
- 宿主后续 `registerLocale` / `extendLocale` 可以覆盖内建值。
- 缺少翻译时沿用 core 回退链；普通中文字符串未注册为 key 时原样显示。
- `vamisEnv.locale` 优先于 `amisEnv.locale`；语言变化通过 computed translator 驱动面板重算。
- 仅调用 `extendLocale` 不会强制已挂载面板重算，这是 core 注册表当前边界；语言切换或后续解析读取最新值。

### 8.3 不翻译的内容

- `type`、`rendererName`、属性名和样式类键。
- `eventName`、`actionType` 和 `onEvent` 键。
- 业务 Schema 值、事件 payload 和接口数据。
- 用户输入的自定义普通字符串。

## 9. 新增能力时如何同步

### 9.1 新增属性

1. 在组件契约声明字段、类型、默认值、选项和翻译键。
2. 在运行时实现真实消费，必要时复用契约默认值或枚举。
3. 编辑器从契约生成或补全字段，保留场景布局。
4. 先写失败测试，再验证“修改面板 → Schema 写回 → 画布/运行时行为变化 → 撤销重做恢复”。
5. 补齐 zh-CN；有英文主路径时同步补 en-US，缺翻译必须可回退。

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

### 9.4 删除或重命名能力

- 先评估既有 Schema 兼容和迁移策略。
- 删除运行时能力时同步删除契约与面板项，并保留必要的历史 Schema 兼容测试。
- 重命名事件不能通过翻译键完成；需要显式版本或兼容映射决策。

## 10. 分阶段实施计划

### CC-01：编辑器插件协议基线（已完成）

- `main@5ebc159a` 保留 `events`/`actions` 插件协议、Manager 索引、宿主扩展和回退。
- 该基线用于对照和回退，不随实验分支后续提交移动。

### CC-02：Button 事件单一真源（已完成）

- `5faca834` 建立 `Action.meta.ts` 和 `@maxid-open/vamis/contracts`。
- 运行时 Action 与编辑器 button/action 及回退共同消费。
- 删除编辑器独立 `BUTTON_EVENTS` 真源。

### CC-03：Button 事件 i18n（已完成）

- `ca4e8533` 增加稳定翻译键、zh-CN/en-US、宿主覆盖与语言响应式切换。
- 保持 Schema、事件标识和 Manager 原始元数据不被翻译污染。

### CC-04：Button 属性契约（下一步）

按垂直切片逐项推进，不一次性搬完整个 `panelBody`：

1. 选择一个简单字段（建议 `label`），让面板从契约获得字段名、控件与文案。
2. 验证中文/英文显示、真实写回、画布 label 变化和撤销重做。
3. 再迁 `level`、`size`、`block` 等带共享枚举或默认值的字段。
4. 最后处理 tooltip、badge、二次确认等复杂面板；其场景布局可继续由编辑器拥有。
5. 每迁一组就删除对应重复元数据，不能长期保留两份可独立修改的清单。

完成标准：Button 基础属性不再分别维护“运行时默认值/枚举”和“编辑器默认值/枚举”；复杂布局仍有明确编辑器归属。

### CC-05：Button 样式契约（待实施）

- 先迁 `className` 的 `default`/`hover`/`active` 状态和字体、背景、边框、圆角、间距能力。
- 再迁根按钮、内容和图标选择器。
- 用真实 Button DOM 的计算样式与状态键验收，保持 `wrapperCustomStyle` 和 `themeCss` 形状不变。

### CC-06：其余首批事件契约（待实施）

按 `input-text` → `form` → `page` → `crud` 串行迁移，每个组件独立完成：

- 事件名称与真实派发对齐。
- 事件 payload 与 `dataSchema` 对齐。
- 文案翻译键与语言包对齐。
- 删除对应 editor 重复清单后再进入下一个组件。

### CC-07：属性/样式推广与漂移守卫（待评估）

只有在 Button 和至少一个表单组件证明契约模型后，才评估：

- 共享表单项属性契约。
- 通用样式能力复用。
- 从契约生成部分文档或面板 Schema。
- CI 中的重复清单、未翻译键和运行时消费守卫。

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

已验证：

- Button/Action 事件来自组件旁契约。
- 运行时 click/mouseenter/mouseleave 与契约标识一致。
- 编辑器 button/action 与无 Manager 回退不再持有独立 Button 事件清单。
- Button 事件文案支持 zh-CN/en-US、宿主覆盖和 locale 响应式切换。
- 根测试 2949/2949、`pnpm typecheck` 0；Button 契约切片阶段 `pnpm build` 通过。

仍未完成：

- Button 属性和样式契约未迁移。
- `input-text`/`form`/`crud`/`page` 事件仍使用 editor 内清单和普通中文 label。
- `dataSchema` 已可本地化，但事件 UI 尚未消费它做变量提示。
- 组件专有 `actions` 尚未按组件契约迁移。
- core 语言注册表本身不是响应式数据源，单独注册语言包不会自动重绘已挂载面板。
- 尚无跨组件契约审计器或文档生成器。

## 14. 给编码执行者的任务模板

后续每个任务交给编码执行者时，任务单必须包含：

1. 本规格链接和当前切片编号。
2. 工作目录与分支，明确保留基线、不得修改主仓。
3. 本次唯一能力范围及明确不迁移项。
4. 公共接口和真实用户行为验收路径。
5. 逐行为 RED → GREEN 证据要求。
6. 宿主覆盖、i18n、Schema 稳定和撤销重做回归要求。
7. 测试、typecheck、必要构建和 `git diff --check` 门禁。
8. 完成后更新本文状态及 CONTEXT 一句交付、一条后续计划；不虚报未迁移范围。

本规格是后续组件契约编码的设计依据。具体实现形状与当前状态不一致时，先用测试确认需要变更的行为，再更新本规格；不得为了迎合临时实现静默改写契约边界。
