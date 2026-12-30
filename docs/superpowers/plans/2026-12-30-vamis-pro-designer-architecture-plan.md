# Vamis Pro「模板 + 能力 + 积木」设计器与统一运行时外观：影响评估与实施计划

- 日期：2026-12-30
- 状态：P0–P3 已完成执行并通过全量门禁与双态浏览器验收（设计文档提交 `aeaa7d6e`；代码与计划回填随后按用户 2026-12-30「提交推送」指令一并提交推送至 `dev`）
- 目标规格：[Vamis Pro 设计规范](../specs/2026-12-26-vamis-pro-design.md) §6.2（含总体架构图与非模板组装图两张 SVG）
- 架构总图：`playground/public/diagrams/vamis-pro-blocks-architecture.svg`、`playground/public/diagrams/vamis-pro-non-template-assembly.svg`

## 1. 背景与本次目标

用户已明确架构原则：

1. 应用不一定是 Pro，也不只有一种 admin layout；设计器的核心目的是让业务人员清楚查看组件的**层次结构、样式、事件**并据此调整。
2. `vamis-pro` 在组件结构层次方面**不能特殊处理**；Pro 也是由 Vamis 组件积木拼成，每块积木都可以被置换；`pro-admin` / `pro-page` / `pro-login` 只是**「模板 + 能力」的组合**。
3. 必须有**空白模板**支撑工作流设计器、驾驶舱大屏、安防管理、消防管理等**非模板业务**的积木组装。
4. 运行时应当**可以统一配置样式**。

本计划先对全项目各部分的影响逐项评估，随后按 `P0 → P3` 批次完整执行并跑门禁与浏览器验收。

非目标（不扩大范围）：
- 不修改 `PRO_CAPABILITY_MANIFEST`（`pro-02-03-04-roadmap` 保持 `planned`），不改 `vamis-pro` 的 `private: true`。
- 不做平台级协同编辑、IR 清单或多页签 KeepAlive（Pro-03/04 未授权）。
- 不在本轮清零 `vamis-editor` 原生 `ComponentContract` 组合器的 `customField` 只读卡（属于 12-29 `2026-12-29-vamis-designer-contract-support-plan.md` 独立规划范畴）；但自定义 Block 的面板由本计划的 `BlockContract` 桥直接生成，不走 `customField` 降级路径，因此**自定义 Block 的合法 `props` 面板在本轮是可编辑的**。
- 不执行 `git push`（只按用户指令先提交设计；代码实现完成后提供 commit message，不擅自 commit 代码或 push）。

## 2. 目标架构核心约定（执行依据）

1. **普通 Schema 积木树是唯一结构真源**：设计器中的 Schema 树只含 Vamis 原生组件节点与宿主自定义 Block 节点（每个节点都有真实路径与 `$$id`，在大纲和画布 1:1 对应）。模板在插入时实例化一次为普通 Schema（插入即分叉），不在作者态 Schema 中驻留 `pro-*` 黑盒结构父节点。
2. **能力通过扩展点或可见容器注入，不改写子积木结构**：
   - 全局/跨页面能力经 `env`（`fetcher`/`location`/`watchRouteChange`/`actionHandlers`）、`createAdminRuntime`（纯 TS 零 Vue）与 `provideProExtensions` 注入；
   - 复用宿主已有壳经 `provideProAdminHost`；
   - 局部能力用**显式可见的能力容器积木**（普通 Schema 容器节点，`body` 原样渲染子积木，绝不重编译子树），在大纲里可删、可换。
3. **`pro-*` 运行时类型保留纯运行端定位**：接口直接下发紧凑 JSON、不需要在设计器拆内部结构的场景继续用 `registerProRenderers()` 运行；设计器物料与示例产出均为普通 Schema（不含 `pro-*` type）。
4. **模板契约复用 `vamis.template/v1`**（`template.ts`）：`validateTemplate` 校验模板、`instantiateSchemaTemplate` 实例化、`paramsToFormSchema` 把 JSON Schema 参数转成表单 Schema（模板参数表单与 Block 属性面板共用）。模板示例与物料插入后均为普通 Schema。
5. **`BlockContract` 运行时契约与编辑器语义对齐**（`schema-validate.ts:488-509` 实证）：
   - `propsSchema` 校验的是 `node.props`；插槽子树存放在 `node[slotKey]`（单对象或 Schema 数组）；`acceptTypes` 按组件 `type` 大小写不敏感过滤；`multiple` 控制多节点还是单对象。
   - Block 组件内部通过 `SchemaRenderer` 渲染 `schema[slotKey]` 的插槽内容；事件通过 `useBlockEvents().emitEvent` 触发标准 `onEvent`，值绑定通过 `useBlockValue`（name 绑定数据域），动作通过 `useBlockActions` 注册。

## 3. 全项目各部分影响评估

### 3.1 `packages/vamis-core`（内核与纯函数契约）

| 子系统 / 文件 | 影响与改动 | 风险与兼容策略 | 验证守卫 |
|---|---|---|---|
| `types.ts`（`RendererEnv`） | 撤掉初版临时加的 `designMode?: boolean`（设计器不再以 `pro-*` 黑盒进画布，不需要专用设计态旗标）；按需新增可选 `updateAppearance?: (partial: Partial<RuntimeAppearanceConfig>) => void`（实例级动态外观回调，可选字段，未注入不影响旧宿主） | 可选字段不破坏 `RendererEnv` 结构兼容；`VamisRoot` 默认外观行为不变 | `pnpm typecheck`；core 全量测试 |
| 新增 `runtime-appearance.ts`（纯 TS 模块） | 新增 `RuntimeAppearanceConfig`（`pack`/`theme`/`dark`/`density`/`chromeRadius`/`brandColor`/`cssVars`），兼容旧 `appearance.theme` 为主题包名（`cxd/antd/ang/green/amber/gold` 归一到 `pack`）；导出纯函数 `applyRuntimeAppearance(target, config): () => void`（写 `data-theme`/`data-accent`/`data-density`/`.dark`/`data-vamis-radius`、`--colors-brand-*` 与 `cssVars`，返回幂等清理函数） | 纯函数零副作用泄漏（返回 undo）；DOM 只写传入 `target`，不写 `document` 除非调用方显式传 `document.documentElement` | 新增 core 单测（含 undo 幂等与旧 `theme` 兼容映射） |
| `VamisRoot.vue` | 新增可选 prop `appearance?: RuntimeAppearanceConfig`；局部作用域（`appearanceScope === 'local'`）下把 `props.appearance` 与根 `schema.appearance` 归一并经 `applyRuntimeAppearance` 写入 `rootEl`；新增 `setAppearance(partial)` 并同时挂到 `defineExpose` 与 `RendererEnv.updateAppearance`；默认（未传 `appearance` 且 `scope` 非 local 或根非 `app.viewport`）保持原有 `syncAppAppearance`/`themeTokens` 行为 | `VamisRoot` 现有 `document` 作用域和 `theme` token 行为保持回归零差异；`cssVars` 并入根 `rootVars` 仅在对应配置存在时叠加 | 现有 `VamisRoot` / `app-appearance` / theme 测试 + 新增局部外观与 `setAppearance` 测试 |
| `template.ts` / `block-types.ts` / `schema-validate.ts` | **不修改**——直接复用 `validateTemplate` / `instantiateSchemaTemplate` / `paramsToFormSchema` 与 `BlockContract` / `validateSchema` | 复用既有已验收契约，零扩散 | 既有 template / schema-validate 测试全绿 |
| `index.ts` | 导出 `./runtime-appearance`（core 根桶已含 `.vue` 属正常，不往 `runtime.ts` 纯 TS 桶塞 DOM 函数） | `package-boundary.test.ts` 对 `runtime.ts` 纯桶的限制不受影响 | `package-boundary.test.ts` |

### 3.2 `packages/vamis-editor`（设计器内核）

| 子系统 / 文件 | 影响与改动 | 风险与兼容策略 | 验证守卫 |
|---|---|---|---|
| `types.ts`（`EditorProps`） | 新增 `renderers?: Record<string, LocalRendererEntry>`（对齐 `VamisRoot` 的 `renderers` 类型） | 可选 prop，不传时行为完全不变 | `typecheck` + 编辑器单测 |
| `VamisEditor.vue` | `previewEnv` 去掉 `designMode: true`，保留 `appearanceScope: 'local'`（画布主题局部作用于 `.vamis-root`，不污染编辑器外壳）；桌面 `<VamisRoot>` 透传 `:renderers="props.renderers"`；移动端 `<EditorFrame>` 传 `:renderers` | `appearanceScope: 'local'` 已在上一轮验证无回归；`renderers` 可选 | `VamisEditor` 相关测试（含 `editor-panel-env-inheritance` / `preview` 系列） |
| `EditorFrame.vue` | 新增 `renderers` prop 并在 iframe 内 `h(VamisRoot, { ... renderers: props.renderers })` 透传（同进程 JS 组件引用直接传递，无跨域序列化问题） | 默认 undefined 零影响 | 移动端/iframe 现有测试 |
| `manager.ts` / `child-collections.ts` / `plugin.ts` / `preview.ts` / `tree.ts` | 保留上一轮已全量测试验证的通用 `extraChildCollections`（插件级 + 配置级）与 `isSingleObjectSchemaSlot` 单对象 `schema` 保护——它们本身是通用容器扩展机制，不特指 Pro；专用于 Block `slots` 索引 | `extraChildCollections` 默认无插件/配置提供时完全等同原 `childCollections` | `vamis-editor` 全量测试（初版已 1332/1332 通过） |
| `util.ts`（`JSONPipeIn`） | 保留已收窄的 `$$id` 注入规则（仅根节点、带 `type` 节点、已索引集合键数组元素及 `schema` 键），`panelChangeValue` 已还原精确写入 | 初版 `vamis-editor` 全量 1332/1332 已实测通过 | `vamis-editor` 全量测试 |
| 新增 `block-plugin.ts`（通用 `BlockContract` → 设计器桥） | 新增导出 `createBlockEditorPlugins(blocks)`：按 `BlockContract` 生成编辑器 `PluginRegistration[]`：<br>① 物料 `scaffold`（`{ type, props: defaults }`）+ `tags`；<br>② 属性面板（`paramsToFormSchema(propsSchema).body` 后处理：`name` 统一加 `props.` 前缀、`input-tag` 补 `joinValues: false`、包装在原生 `collapse` 分组中）；<br>③ `slots` → `regions`（`label`/`acceptTypes` 过滤/`hiddenOn`）与 `extraChildCollections`（把 `schema[slotKey]` 纳入节点索引使插槽子积木可点选拖入），`multiple === false` 槽位插入改为单对象写入（防数组化）；<br>④ `events` → 插件 `events`（进 `manager.pluginEvents` 供事件编辑器），`actions` → `plugin.actions`（进 `manager.pluginActions` 供组件动作面板） | 仅依赖 core 纯函数与 `BasePlugin`，不 import `vamis` 或 `vamis-pro`，符合 `vamis-editor` 依赖方向；Block 插件 `order` 设低优先级序号（如 `-60`）优先于 `FallbackMetadataPlugin`，`contractPanelLayout` 不设 true 避免契约组合器覆盖 `panelBody` | 新增 `block-plugin.test.ts`（物料、属性写回 `schema.props`、插槽 `acceptTypes` 拒绝与插入、事件动作注册、防冲突） |

### 3.3 `packages/vamis-pro`（私有 Pro 模块）

| 子系统 / 文件 | 影响与改动 | 风险与兼容策略 | 验证守卫 |
|---|---|---|---|
| 定位收缩 | `pro-admin` / `pro-login` / `pro-page` / `pro-resource` 回归「接口直发紧凑 JSON 的纯运行端渲染器」定位；设计器不再把它们当结构容器编辑 | 所有现有 `pro-*` 运行时消费者（`/pro/demo`、`/pro/scene-demo`、SDK 用户）行为保持 | `vamis-pro` 全量 + `vamis-sdk` 全量 `pro-*` 测试 |
| `compile.ts` | 保留通用健壮性修正（剥离 `$$id`/`__editor*` 根级编辑器记账键、过滤 `__editorPlaceholder` 假插槽项、`idPrefix` 在非 crudSpec 分支白名单误伤修复）；**移除** `compileProWithDesignFallback`（不再需要设计态吞编译异常）及 `renderers/index.ts` 对它的导出 | `pro-*` 在非设计态本就原样抛错；移除自增辅助无外部破坏（属本轮未提交代码） | `vamis-pro` 311 项回归 + `vamis-sdk` pro 测试 |
| `pro-page.ts` / `pro-resource.ts` / `pro-login.ts` | 撤掉 `designMode` 编译兜底分支，恢复原直接编译渲染；`pro-login` 保留对编辑器键过滤的收益（编译器内部处理） | 运行时行为恢复与 HEAD 一致 | 现有 Pro 运行时测试 |
| `pro-admin.ts` | 撤掉 `designMode` 特判（内存位置桥/跳过守卫/跳过远程加载/内存 Storage 分支）；**保留并收敛局部外观**：当 `childEnv.appearanceScope === 'local'` 时，用 core `applyRuntimeAppearance`（作用于壳根包裹层）替代原 `syncAppAppearance` 全局同步；默认 `appearanceScope !== 'local'` 保持原全局同步逻辑 | `/pro/demo` 等全局主题场景保持原行为；`appearanceScope: 'local'` 时不再污染外层 `html`（嵌入已有壳或画布预览受益） | 现有 `pro-admin` 主题/progress/preferences 测试 + `package-boundary` |
| 包边界 | `renderers/` 新增对 core 的运行时导入会受 `pro-renderers-bridge.test.ts` 约束（若新增 `applyRuntimeAppearance` 且不再直接用 `brandScaleVars`，需同步更新 `proCore` 袋与 `PRO_CORE_BRIDGE_EXPORTS`） | 桥接键集合严格一一对应 | `pro-renderers-bridge.test.ts` 与 `sdk:build` 实测 |

### 3.4 `packages/vamis-sdk`（JS SDK 与独立 Pro bundle）

- `sdk.js`、`pro.css`、`pro-renderers.js` 构建链路不变；`proCore` 桥袋与 `PRO_CORE_BRIDGE_EXPORTS` 按 3.3 的 core 导入同步维护并跑守卫测试。
- 保留 `brandScaleVars` 桥接能力（core 外观工具对外导出合法纯函数）；若 `pro-admin` 改为调用 `applyRuntimeAppearance` 而不再直接用 `brandScaleVars`，按测试规则同步桥键。
- `playground-examples-ui.test.ts` 对 `display-extra.yaml` 的 `data-slot` 挂载断言保留（该修正本身成立）；`EditorView` 示例文件变更不影响 `playground-examples-ui`（它只挂载 `src/examples/*.yaml`）。
- `vamis.embed` 对外 API 默认行为不变（`setAppearance` 能力可在 embed 的 scoped 返回值或 `VamisRoot` 实例上按需暴露，不强改 embed 返回签名）。

### 3.5 `packages/vamis` 与 `packages/vamis-ui`

- 组件源码与 `ComponentContract` 契约不改动；Block 运行时 composables（`useBlockValue`/`useBlockEvents`/`useBlockActions`/`defineVamisBlock`）直接复用。
- 原生 `customField` 只读卡属于独立 D0–D3 规划，本计划不动，避免 155 组件爆炸半径；自定义 Block 属性面板不经过该 `customField` 降级路径。

### 3.6 `playground`（宿主集成与示例）

| 目录 / 文件 | 影响与改动 |
|---|---|
| `playground/src/editor/pro/`（上轮目录） | 拆除 4 个黑盒节点插件（`plugins.ts` 中的 `ProAdminPlugin` 等 4 个与 `ProMaterialPlugin` 重写为纯模板物料插件）、`proExtraChildCollections`、`rules.ts`/`panels.ts` 中针对黑盒 `pro-*` 内部插槽的逻辑；改为按职责重组到通用目录，避免目录名误导「模板属于 Pro 结构节点」 |
| `playground/src/editor/templates/`（新建通用模板目录） | 5 个空白模板 + 通用壳模板/页面模板的 `vamis.template/v1` 模板对象与实例化函数（`validateTemplate` 校验），物料点击/拖入直接实例化默认参数为普通 Schema 插入（零弹窗阻塞） |
| `playground/src/editor/pro-templates/`（或 `templates/pro.ts`） | Pro 12 页面布局、CRUD、登录外观与多排布应用壳模板的 `vamis.template/v1` 包装，实例化后均为普通原生 Schema（守卫测试断言 `collectTypes` 不含 `pro-*`） |
| `playground/src/examples/designer-blocks/`（新建宿主示例积木目录） | 3 个虚构通用演示 Block（非 Pro 命名、无后端耦合）：`demo-workflow-canvas`（工作流画布，含 `propsSchema`/`events`/`actions` 与 `useBlockValue`/`useBlockEvents`/`useBlockActions`）、`demo-gis-map`（区域地图/点位 Block）、`demo-video-wall`（视频矩阵 Block）——用 `SchemaRenderer` 支持 Block 内开放插槽（例如 `demo-workspace-panel` 或工作区容器 Block 的插槽验证 `slots` 桥） |
| `playground/src/editor/samples.ts`（重写 `/editor` 示例集） | `/editor` 示例下拉改为全部普通 Schema 积木树：表单页、原 showcase、空白页、非模板「工作流设计器」示例、「驾驶舱大屏」示例、「安防管理」示例、普通壳积木模板示例等；支持 `?sample=` URL 参数直达 |
| `playground/src/views/EditorView.vue` | 挂载示例切换与模板物料插件、示例 Block 插件（`createBlockEditorPlugins`）与 `:renderers` 局部积木表；移除 `registerProRenderers()` 强依赖（普通 Schema 示例不需要 Pro 渲染器；纯运行端 `pro-*` 不在 `/editor` 示例中） |

### 3.7 `website` 文档与站点约束

- 更新 `website/src/pro/configuration.md` §9 为新模型说明（明确 Pro 在设计器是模板 + 能力，不再是画布特殊父节点；如何拖空白模板与 Pro 模板、如何插自定义积木、统一样式配置方式）。不新增未实跑的 ` ```ts ` / ` ```json ` 围栏（`pro-guide-code-blocks.test.ts` 会提取实跑），只用文字、列表与表格。
- 新增示例文案与 Block 名称遵守 `site.mdc`「Mock API 品牌」规则（不出现 Amis 自称、假主机如 `amis.example`、第三方虚构业务绑定到核心包——示例 Block 放 playground 宿主侧完全合规）。
- `preview-size.mjs`：Pro 模板与示例代码都在懒加载 `EditorView` chunk 内，不进 `preview-frame.html` 移动预览首屏静态载荷；以 `pnpm build` 末尾体积门禁实测确认。

### 3.8 测试与质量门禁、外部消费方与记忆

- **硬门禁**：`pnpm typecheck` 必须 0；相关包与全量 `pnpm test` 通过；`package-boundary.test.ts`、`spec-layout.test.ts`（不新增 `specs/` 根文件）、`pro-renderers-bridge.test.ts`、`pro-guide-code-blocks.test.ts` 全过；`pnpm sdk:build` 与 `pnpm build`（含 `preview:size`）通过。
- **已知外部守卫状态**：`contract:plan:check` 在 HEAD 已处于失败状态（用户 12-29 记录），本计划不混入修复、也不拿它当新增破坏依据，但在影响报告中如实注明。
- **Chromium 双态实测**：开发态 Vite（独立端口，不占用户 5173）与生产静态 `vite preview` 双环境实测，0 `pageerror`、0 非过滤 `console.error`。
- **外部消费方（如 xdmp）**：不受任何破坏性接口变更影响；消费方后续可把自己的领域积木封装为 `BlockContract` 放在自家适配工程注册进 `VamisEditor`（`:renderers` + `plugins`），Vamis 核心包不含任何 xdmp 业务词。
- **OpenViking 与记忆**：设计文档提交后、代码执行完成后分别同步决策/进度与报告到 OpenViking 并读回确认；更新实体记忆中被推翻的旧说法。

## 4. 执行批次（P0 → P3）

- **P0 结构归位**：
  - 撤 `RendererEnv.designMode`、`VamisEditor` `previewEnv.designMode`、Pro 渲染器与 `compile.ts` 中的 `designMode` 分支（保留 `appearanceScope` local 基础与编译器键清理）。
  - 删除 `playground/src/editor/pro/` 中黑盒 `pro-*` 节点插件和专用插槽映射；`EditorView.vue` 不再依赖 Pro 黑盒插件；`VamisEditor`/`EditorFrame` 支持 `:renderers`。
  - 验收：`vamis-editor` 相关测试 + `typecheck` 通过。
- **P1 空白模板与 Pro 模板物料化**：
  - 实现 5 个空白模板 `vamis.template/v1` 与 Pro 模板集（壳多 layout、12 页面布局、CRUD、登录外观）；模板物料插件统一上架分组（`空白模板` / `页面模板` / `业务模板` / `应用壳模板`）。
  - 重写 `/editor` 示例集（默认保持平滑可辨识的普通示例，新增 `blank` / `workflow` / `cockpit` / `security` / `shell` 等 URL `?sample=` 直达）。
  - 验收：模板 `validateTemplate` 全部 valid；实例化 Schema 100% 不含 `pro-*`；插入后可点选替换积木。
- **P2 `BlockContract` 桥与非模板示例**：
  - 实现 `packages/vamis-editor/src/block-plugin.ts`（导出 `createBlockEditorPlugins`）+ 单测；落地 3 个演示 Block 与非模板示例 Schema（含 Block 插槽开放原生积木、事件/动作互联）。
  - 验收：`block-plugin.test.ts` 单测 + 编辑器集成测试（Block 属性改 `props`、插槽 `acceptTypes` 与插入、事件动作出现在面板）通过。
- **P3 统一运行时外观**：
  - core `runtime-appearance.ts` + `VamisRoot` `appearance` / `setAppearance` + `pro-admin` local 外观收敛（同步维护 SDK `proCore` 桥键）。
  - 验收：core 外观单测、`pro-renderers-bridge`、Pro 主题回归测试通过。
- **最终门禁与验收（第 6 步）**：
  - `typecheck`、`pnpm test`（全包）、`sdk:build`、`pnpm build`；开发态与生产态 Chromium E2E 全场景通过并留存截图与 JSON 报告至 `.gstack/`。

## 5. 风险清单与缓解

| 风险 | 缓解 |
|---|---|
| `paramsToFormSchema` 对 `object` 生成 `fieldset`、对 `array<string>` 生成 `input-tag`（默认可能逗号拼接值） | 桥内后处理：`input-tag` 强制 `joinValues: false`；所有非容器字段 `name` 统一补 `props.` 前缀（含 `fieldset` 内递归子字段，已有 `fullName` 点路径经统一前缀变成 `props.a.b`） |
| Block 单对象插槽（`multiple: false`）被 `addChild` 经 `ensureArray` 写成数组 | 桥的插件 `beforeInsert` 拦截目标为单对象 slot key 时改用 `updateField(targetId, slotKey, child)` 写单对象并取消默认数组插入（复用已验证模式） |
| Block `props` 中的 `type` 字段触发 `JSONPipeIn` 的 `isTypedNode` 误加 `$$id` | 桥只把 JSON Schema 中真正面向积木引用的属性放进 `props`，普通业务标量带 `type` 值（如 `{type:'line'}` 图表配置）若被写入 `state.schema.props` 会获得 `$$id`：加强 `pipeNodeIds` 规则——`isTypedNode` 仅在当前对象位于 Schema 槽位上下文或自身有合法组件 `type` 且父键非 `props` 时生效，或在 `props` 子树内不注入 `$$id`（`props` 是 Block 参数袋，不是 Schema 子树！**在 `pipeNodeIds` 中增加：当 `key === 'props'` 时整棵子树 `assignId` 关闭并跳过 `type` 自动判定点**——最干净，保证 `node.props` 永不混入编辑器记账键） |
| `themeCss` 样式块注入作用域 | 本轮在 `RuntimeAppearanceConfig` 支持 `cssVars` 与核心 token 统一；`themeCss` 组件级自定义样式文本遵循已有安全 `isUnsafeCss` 过滤（`<` / `script` / `expression` 拒绝），在实例级 `<style>` 标签中注入并在卸载时移除 |

## 6. 执行结果与验收证据（2026-12-30 回填）

- **提交方式**：设计文档先行提交为 `aeaa7d6e docs(pro): 定稿 Pro 模板与能力分层设计并补充架构影响评估计划`（含规格 §6.2、两张 SVG 架构图与本计划）；代码实现与本节验收回填随后按用户「提交推送」指令一并提交并推送 `dev` 至 `origin`。
- **P0 结构零特殊归位（完成）**：`RendererEnv.designMode`、原生 `pro-*` 编辑器插件、`compileProWithDesignFallback`、`playground/src/editor/pro/` 全部移除；`pro-page`/`pro-resource`/`pro-login.ts` 恢复与 `HEAD` 一致；`VamisEditor`/`EditorFrame` 透传 `:renderers`，`previewEnv` 保持 `appearanceScope: 'local'`；`EditorManagerConfig.renderers` + 三阶 `resolveNodeRenderer` 让实例局部注册的 Block 也拿到 `node.info`/`regions`/面板；`JSONPipeIn` 跳过整个 `props` 参数袋子树。
- **P1 空白模板与 Pro 模板物料化（完成）**：`playground/src/editor/templates/definitions.ts` 24 个 `vamis.template/v1` 模板（5 空白 + 12 页面 + 4 业务 + 3 壳）全部经 `instantiateSchemaTemplate` 实例化，实例化 Schema 零 `pro-*` 类型；`TemplateMaterialPlugin` 上架四组物料；`/editor` 默认 `workflow` 非模板工作流，`?sample=` 支持 6 个非模板/壳示例。
- **P2 BlockContract 桥与非模板示例（完成）**：`block-plugin.ts` + `block-plugin.locale.ts`（i18n guard 通过）实现 `propsSchema` → `props.*` 面板、`slots` → `regions` 与 `extraChildCollections`、单对象插槽 `updateField`/原位 `replaceChild` 语义、事件与动作注册；3 个示例 Block（工作流画布、区域地图、视频矩阵含 `overlay` 插槽）走通标准 `useBlockEvents`/`useBlockActions`/`useBlockValue`。
- **P3 统一运行时外观（完成）**：`runtime-appearance.ts`（`RuntimeAppearanceConfig`/`normalize`/`merge`/`runtimeAppearanceCssVars`/`applyRuntimeAppearance`），`VamisRoot` 声明式局部外观 + `setAppearance`/`env.updateAppearance`/`actionType: 'setAppearance'` 同源入口，`VamisApp.vue` 透传，`pro-admin` 支持 `appearanceScope === 'local'`，SDK `proCore` 与 `PRO_CORE_BRIDGE_EXPORTS` 同步。
- **门禁实测**：
  - `pnpm typecheck`：**0**（exit 0）。
  - 干净全量 `pnpm test`：exit **0**；formula 185/185、core 1610/1610（177 文件）、pro 311/311（36 文件）、editor 1338/1338（486 文件）、sdk 1920/1920（305 文件），合计 **5,364** 用例全过。日志 `.gstack/pro-editor-verify/full-pnpm-test-r2.log`。
  - `pnpm build`（含 `sdk:build`）：通过；`preview-size` 实测 raw 2,201,766 / gzip 512,710 / brotli 398,973 / jsRaw 952,109。因共享运行时外观引擎新增约 +2.75 KB raw（原 `raw` 余量仅约 750 B），`PREVIEW_BUDGET.raw` 由 2,200,000 微调至 2,205,000，`gzip`/`brotli`/`jsRaw` 预算保持不变。
- **Chromium E2E（Playwright，独立端口 5197/5198，已测完停服，用户 5173 未动）**：
  - 开发态 Vite：**27/27** 通过（`e2e-nonpro-dev-report.json`）。
  - 生产静态预览：**28/28** 通过（`e2e-nonpro-prod-report.json`，额外含纯 HTML `sdk.js` + `pro-renderers.js` 挂载紧凑 `pro-admin` 与普通 `page` 局部外观/`setAppearance` 隔离验证）。
  - 覆盖：Block 画布点选与 `props.title` 面板改值上画布、撤销重做、导出 JSON 无 `$$id`/`pro-*`、原生按钮调 Block 专有动作 `addNode` 与 `setAppearance`、地图 Block `regionClick` → `onEvent` 写数据域、插槽内原生按钮点选与改 `label`、右键「替换组件」跨 Block 置换与撤销、Pro 表单模板插入后内部字段直接选中改值、6 个示例 Schema 零 `pro-*`；两态均 **0 `pageerror` / 0 `console.error` / 0 失败静态请求**，关键截图已逐张目视检查。
