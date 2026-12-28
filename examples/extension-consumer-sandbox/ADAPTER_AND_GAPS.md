# 宿主适配代码原型说明与 Vamis 通用扩展点缺口清单

配套沙箱代码与 `README.md` 阅读。本文件把「沙箱里已经跑通的宿主适配模式」整理为正式宿主可参照的原型，并如实记录 E1–E4c 实现与端到端实测中发现的 Vamis 通用扩展点剩余缺口、非阻塞边界与后续建议（不含任何特定产品硬编码到 Vamis 内核的要求）。

## 1. 宿主正式接入的适配原型（各层职责与代码落点）

### 1.1 取数与后端协议适配（归宿主 `env` 出口，不进 Vamis 内核）

- **HTTP 响应归一（M3.2）**：业务自定义信封（字符串业务码、`records`/`totalCount` 分页键等）在宿主 `env.fetcher` 出口统一归一成 Vamis 标准结构 `{ status: number, msg?: string, data }`（列表分页 `data: { items, total }`），不要在 Schema 中写 `responseAdaptor` 字符串脚本。原型见 `src/host-env.ts` 的 `toVamisStandardPayload` 与 `createGhHostEnv`（注意保持 `fetcher` 函数签名三参以便 `requestApi` 传递 `AbortSignal`）。
- **远程选项 `operation`（M3.1）**：用 `env.operations` 注册业务操作（handler 签名 `(data, { signal? }) => Promise<{ status: number, data: unknown, msg?: string }>`，**必须返回含数字 `status` 与 `data` 键的信封**，不经 `normalizePayload` 的 `errorCode`/`errno` 兼容映射）。未注册操作会被严格拒绝且不回落网络，错误经 `env.notify` 提示。
- **缓存精确失效（M3.3）**：基础数据变更后先调 `env.invalidateApiCache?.({ operation: ['demo.list'], urlPrefix: ['/api/options'] })`，再触发组件 `reload`；该调用只影响当前实例缓存分区，`operation` 与 `urlPrefix` 组合为 OR，路径按段边界匹配不误伤相邻前缀。
- **非 HTTP 长连接（MQTT/STOMP/SockJS）**：经 `env.wsFetcher` 适配（`WsObject` 支持透传宿主连接参数），Vamis 侧不需要引入特定协议客户端。
- **权限 / 租户 / 用户上下文**：权限码数组或角色字段通过 `<VamisRoot :data="...">` 注入并在 Schema `visibleOn` 中消费（沙箱 `HostShell.vue` 已验证）；宿主已有 Vuex（非 Pinia）可并存，Vamis 内部 Pinia hub 独立工作。

### 1.2 外层壳与路由（C 类归宿主）

- 宿主保留自有 Vue 外壳、登录守卫与路由（或 `env.jumpTo`/`env.updateLocation` 适配宿主路由）；Vamis 只挂载页面内容 Schema。嵌入宿主页面时可用 `appearanceScope="local"` 把局部主题/外观限定在 Vamis 根容器内，避免污染宿主全局样式。原型见 `src/HostShell.vue`。

### 1.3 Block 封装（B 类归宿主）

- 用 `defineVamisBlock({ type, component, contract })`（`@maxid-open/vamis/blocks`）定义 `BlockContract`（`propsSchema` 描述 `schema.props` 子对象，`events`/`actions` 声明事件与专有动作，`requiredEnvCapabilities` 声明依赖的宿主能力）。
- 组件内部用 `resolveBlockProps(schema, useData().value)` 读取 `schema.props`（支持 `${}` 运行时数据绑定与 `dataMapping` 插值）、`useBlockValue`（表单值 Block）/`useBlockEvents`（`emitEvent`）/`useBlockActions`（专有动作）。
- 局部挂载：`VamisRoot :renderers="blockRenderers"`（或实例级 `provideRendererScope`），同时把 `renderers` 字符串 `type` 与 `contracts` 传给 `validateSchema` 的 `SchemaValidationContext`。
- 局部微调 `schema.props` 参数：`<VamisNodeInspector target-path="/body/1" props-namespace="props" :properties="blockTopProps" />`（`properties` 的 `name` 写参数名本身如 `'title'`，不写 `'props.title'`——`property-contract` 的 `isTopLevelPropertyName` 要求顶层标识符）。

### 1.4 作者态信封个性化（归宿主注册 `EnvelopeCodec`）

- 在宿主侧创建 `createEnvelopeRegistry()` 并 `registry.register(codec)`（实例级，不污染全局）；`lossless` 用 `schemaPointer` 声明 Schema 在信封中的 JSON Pointer（或直接提供 `fromSchema`），`subtree` 限制只改子树，`projected` 只投影预览 + `mapPatch`/`editableBindings`。
- 远端接口下发产品信封时，宿主在 `env.fetcher` 响应出口、`hooks.transformSchema` 或组件外调用 `registry.resolveToSchema(input)` 转成普通 Schema 再交给 `VamisRoot`/`vamis.embed`（运行时本身不猜测信封格式）。
- 三档工具传入同一 `envelopeRegistry`（`TemplateParamsPanel` 操作模板与 `envelope` 无直接关系；`VamisNodeInspector` / `VamisLazyEditor` / `VamisEditor` 均支持 prop 或 `provideEnvelopeRegistry` 注入）。`EnvelopeRegistry` 可用 `provideEnvelopeRegistry(registry)` 统一在宿主根注入，无需每层手动传 prop。

### 1.5 高码与低码资产状态机（宿主控制面职责）

宿主为每个页面资产保存三类字段（Vamis 只提供纯函数，不接管存储）：

1. `params` + `templateRef`（若源自模板）：用于第 0 档参数面板回显与改参重实例化；
2. `baseSchemaHash`：上次实例化输出的 `computeSchemaHash`（也可直接用 `TemplateParamsPanel` 的 `apply` 载荷 `payload.hash` / `payload.baseSchemaHash`）；
3. 当前页面普通 Schema 真源（以及产品信封外层字段）：改参前调 `evaluateTemplateUpdate(currentSchema, baseSchemaHash, nextSchema)`，仅当 `canApply`（未手改或用户显式确认 `forceReset`）才覆盖真源并更新 `baseSchemaHash`。

## 2. 本阶段已顺手补齐的协同缺口

- **Block `schema.props` 参数与第 1 档 Inspector 的字段命名空间**（E4c 补齐，不再列为开放缺口）：此前 `VamisNodeInspector` 只写节点顶层字段，而 Block 参数按 M2 放在 `schema.props` 子对象内。E4c 在 `VamisNodeInspector` 新增可选 `propsNamespace`（如 `"props"`），面板 `:value` 自动绑定子对象、`patch` 的 JSON Pointer 指向嵌套路径（如 `/body/1/props/title`），仍兼容 `property-contract` 的顶层 `name` 规则。已在 `extension-node-inspector.test.ts` 与沙箱 E2E 用例 7 测试锁定。

## 3. 剩余开放缺口与非阻塞边界（按优先级排序）

### G1（P0 发布形态，阻塞 npm 外部正式消费，非本沙箱源码阻塞）

- **现象**：`vamis-core` 的 `./template`、`./envelope`、`./schema-ops` 子出口以及 `vamis` 的 `./blocks`、`./template-panel`、`vamis-editor` 的 `./inspector`、`./lazy` 目前 `exports` 均指向 `./src/*.ts`（或 `.vue`）源码；`@maxid-open/vamis-sdk` 的 `exports["."]` 指向 `./dist/sdk.js`（需先 `pnpm sdk:build`）。外部宿主（非本仓库 workspace、无 TS 源码编译链或直接使用 Node 服务端运行纯函数）安装 npm 包后无法稳定直接消费 `./src/*.ts` 与 `.vue` SFC。
- **影响**：高码/模板工具链在纯 Node 服务端（无 Vite）运行时，以及消费方通过 npm 正式依赖而非 workspace 源码引用时的可用性。
- **建议（独立发布前置项，与 `CONTEXT.md`「npm 构建产物与 consumer 验收」合并推进）**：按主规格 §7「产物构建要求」为上述纯函数子出口与工具子出口补**预编译 ESM `.js` + `.d.ts`**（纯函数子出口不得携带 CSS/Vue 运行时副作用），`vamis-editor/inspector` 与 `lazy` 提供预编译 SFC 产物及样式出口，并用空目录 `npm pack` / tarball 安装做消费验收。本仓库内 workspace 源码消费（含本沙箱）不受影响。

### G2（P1 `projected` 在完整三栏 `VamisEditor` 画布内的交互提示）

- **现象**：`VamisEditor.vue` 对 `projected` codec 已在 `serialize` 层硬保护（绝不调用 `fromSchema` 覆盖原信封，只输出原信封），但画布与属性面板上的节点编辑仍可操作，修改会反映在画布预览和 `change` 事件里，却不会写回输出的信封字符串。在 `VamisNodeInspector`（`ProjectedEnvelopePanel`）中已有完整的 `mapPatch`/`editableBindings` 受控 UI，但在完整三栏编辑器内用户可能误以为画布修改已保存进原信封。
- **建议**：为 `VamisEditor` 增加一个轻量 computed（检测到 `envelopeContext.codec.roundTrip === 'projected'` 时显示一条 `Editor.*` 词包提示横幅或默认进入 `preview` 预览态，交互用真实文案走 `EditorTranslateKey`）；或宿主在第 2 档入口处直接用 `ProjectedEnvelopePanel` 替代拖拽编辑器编辑 `projected` 资产（当前即可通过沙箱/公开子出口实现）。

### G3（P1 `SchemaControls` 顶层静态引入 `panel-special-controls` 带来的模块与样式负载）

- **现象**：第 1 档 `VamisNodeInspector` 复用 `SchemaControls.vue`，其顶层 `import './panel-special-controls'` 会同步拉入 `CssCodeEditor`、`ApiConfigControl`、`KvDataEditor`、`Theme*` 等 13 个专用面板控件 SFC 及其 CSS（实测 `inspector` 静态闭包共 43 个文件，其中含 17 个 `.vue` 文件，14 个来自 `panel-special-controls` 链路（其余为 `SchemaControls.vue` 与本目录 2 个组件））。虽然已经不包含 `manager.ts`、拖拽交互与画布外壳（AST 闭包测试锁定），但对「只改几个简单属性」的轻量 Inspector 场景仍偏重，并引入了 `monaco-host.css` 等非必需样式依赖。
- **建议**：将 `panel-special-controls` 从 `SchemaControls` 顶层副作用改为可注册的插件表（保留 `VamisEditor` 默认注册兼容，Inspector 可只注册基础子集），或给 `SchemaControls` 增加 `lite?: boolean` / 显式控件映射参数；与 G1 的预编译拆包一起做收益最大。

### G4（P2 `paramsToFormSchema` 对 `array of object` 参数的 `input-array` 行呈现限制）

- **现象**：M4 `paramsToFormSchema` 把对象数组参数（如 `columns` 列配置 `[{name,label}]`）映射为 `type: 'input-array'`，`items` 为子字段数组。但现有 `input-array` 桥接函数 `inputArrayComboSchema`（`core/src/form-extra.ts`）对数组形式的 `items` 只取首项（`list.slice(0, 1)`）作为单值行模板——因此行内只会渲染第一个字段，其余子字段不会同时出现在行内（E3/E4 测试中对象数组主要使用参数默认值）。
- **影响**：低码用户在第 0 档手改对象数组参数（如多列配置）时行内编辑不完整；标量/字符串/枚举/布尔/数字参数与对象 `fieldset` 不受影响。
- **规避与建议**：模板作者对 `columns` 等复杂数组参数提供合理 `default`（沙箱即采用默认列，低码开箱可用）；宿主可通过 `TemplateParamsPanel` 的扩展插槽或直接传 `modelValue` 用自定义选择器写回。后续在 `paramsToFormSchema` 为对象数组参数提供映射选项（如 `type: 'input-table'` 或 `items: { type: 'group', body: [...] }` 单组合模板，并同步修订 M4.3 映射表），不在本阶段擅自改动已验收的 E3 契约。

### G5（P2 槽位内容（`slotValues`）的可视编排不在第 0 档内置）

- **现象**：`instantiateSchemaTemplate` 与 `TemplateParamsPanel` 已支持 `slotValues`（参数表单之外的显式槽位值输入），但第 0 档面板本身只渲染 `params` 字段表单，没有「往槽位里挑选/拖拽子组件」的内置子面板；结构槽位若只通过 `params` 同名参数给值，则其 JSON Schema 约束已生效，但手编复杂子树 JSON 仍偏开发者向。
- **定位说明（非缺陷）**：这符合产品分层定位——槽位结构编排属于布局级修改（第 2 档完整编辑器或模板作者预置槽位默认值），第 0 档聚焦「填参数不改结构」。宿主如需给低码用户挑选预置子区块填入槽位，可用宿主 Vue 选择器写回 `slotValues`/`modelValue`（原型接口已支持）。

## 4. 沙箱未模拟真实外部后端与浏览器矩阵的边界说明

- 本沙箱验证全部基于 Vitest + happy-dom 的真实 Vue 组件挂载与运行时事件/动作分发；模拟后端 `transport` 为进程内 Promise 函数（记录调用、按路由返回信封），未启动真实 HTTP 服务器或对接任何外部现网服务。
- 未在此沙箱内运行 Playwright 双站视觉对照（扩展机制按主规格 §8 轨道 B 显式豁免 `pnpm compare`，不以 Amis 对照百分比验收）。若宿主后续对自研辅助面板有像素级 UI 要求，可在宿主工程内单独走浏览器 E2E 验收。
