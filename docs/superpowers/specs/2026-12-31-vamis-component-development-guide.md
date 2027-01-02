# Vamis 组件开发规范（持续完善版）

- **状态**：现行强制规范（living specification，持续增补维护，当前版本 v1.2）
- **定位总则**：**Amis 是 Vamis 启动阶段的水标原型**（用于快速建立 schema 语义与交互基线、降低存量生态迁移成本），**不是 Vamis 的长期设计上限**。Vamis 在 Amis 原型基础上持续进行底层机制完善并超越 Amis（标准契约驱动、结构透明、统一注册即设计器、模板与能力分层、统一运行时外观等）。所有架构取舍、组件契约与文档表述都须遵循这一定位（见 `P-07`）。
- **首次定稿**：2026-12-31（依据 `watermark` 生产级组件从扩充机制、设计器接入、文档站到浏览器验收全过程沉淀）
- **适用范围**：Vamis 仓库所有新增或重大改动的 Schema 组件 / 渲染器 `type`，包括：
  - 轨道 A：对齐 Amis 的同名 `type` 组件（`packages/vamis/src/register.ts` 注册的 155 项内建体系）；
  - 轨道 B：Vamis 原生扩展 / 宿主标准注册扩充的生产级组件（`packages/vamis/src/extras/*.ts` 或宿主初始化代码经 `registerRenderer` 注册）。
- **配套规则文件**：本文是跨组件组件开发的主规范；`.cursor/rules/component.mdc`、`.cursor/rules/site.mdc`、`.cursor/rules/style.mdc`、`.cursor/rules/packages.mdc`、`.cursor/rules/lessons.mdc` 中与组件开发相关的条目须与本文一致。若规则文件、历史 spec 或旧示例与本文冲突，以本文与当前代码/自动守卫测试为准，并在同一改动中回写消除冲突。

---

## 0. 维护机制与编号约定

为保证「以便后续不断进行完善」可执行而不流于口头：

1. **规则编号稳定、只增不改**：每条规则有稳定 ID（`P-xx` 架构原则、`C-xx` 组件本体、`E-xx` 事件动作、`K-xx` 契约注册、`D-xx` 设计器系统同步、`S-xx` 文档站同步、`T-xx` 测试门禁、`V-xx` 浏览器验收）。新增规则在对应章节末尾追加新编号，**不重排已有编号**；废止的规则不删除编号，改为标注 `已废止（原因与替代规则 ID）`，方便追溯历史决策。
2. **踩坑 → 守卫测试 → 规范条目的闭环**：组件开发中只要发现一类「靠人记会再犯」的问题，必须按顺序沉淀：
   - 优先补**自动化守卫测试或仓库静态守卫**（单测 / `style-system` / `mock-brand` / `spec-layout` 等已有守卫扩展），让机器先拦住；
   - 把根因与正确写法写入本文对应章节（新增编号）与 `.cursor/rules/lessons.mdc`（跨会话根因）；
   - 若涉及 `.cursor/rules/*.mdc` 的硬约束同步修订，避免两处打架。
3. **每次更新必须更新文末「变更记录」**：写明日期、修改章节与编号、触发原因（哪个组件、哪次评审或用户反馈）。
4. **分级标记**：`【强制】` 为合并/交付门槛，未满足不得宣称完成；`【推荐】` 为默认做法，偏离时需在交付说明里写清理由。

---

## 1. 核心架构原则（P）

- **`P-01`【强制】结构零特殊（One Tree）**：作者态 Schema 树 = 画布组件树 = 大纲树。任何组件都不得作为「黑盒父节点」在渲染时把子节点编译成另一棵隐藏结构供画布展示；子积木必须在原 Schema 上拥有真实键路径，能被逐个点选、改属性、拖拽、替换。
  - 同理，**不引入 `designMode` 之类的设计态专用渲染分支旗标**；运行端与画布端渲染同一结构（设计器需要的局部外观隔离用标准 `appearanceScope: 'local'`，见 `configuration.md` §9.4）。
- **`P-02`【强制】组件扩充走 Vamis 标准注册机制，禁玩具旁路**：新增组件要成为 Vamis 组件目录的一员，而不是宿主侧临时 `demo-*` 玩具组件 + 专用编辑器插件桥。组件扩充的标准形态是生产级 Vue 组件 + `ComponentContract` + 词包，经标准 `registerRenderer` / `registerComponentContract` 注册；不允许再建 `createBlockEditorPlugins` 这类平行编辑器插件桥（已于 2026-12 移除）。
- **`P-03`【强制】包边界与职责归位**：严格遵守 `.cursor/rules/packages.mdc` 依赖方向：
  - `vamis-ui`：token、主题、helper 与**所有渲染器默认皮肤 CSS**、无状态原语、chrome 图标；不依赖 `vamis-core`。
  - `vamis-core`：工厂、IR、env、动作、契约纯类型与运行时契约注册表、`SchemaRenderer`、`VamisRoot`；不依赖 `vamis`。
  - `vamis`：Amis/扩展 type 渲染器 `.vue`、`extras/*.ts` 注册、组件 meta 与词包、全局 Host；只依赖 `core` / `ui` / `formula`。
  - `vamis-editor`：设计器通用机制；**禁止反向依赖 `vamis` / `vamis-pro` 运行时代码**（经 `@maxid-open/vamis/contracts` 纯契约子路径读契约除外，且有 `contracts-pure-entry` 闭包守卫）。
  - `vamis-pro`：保持纯模板/能力包边界；`vamis-editor` 不感知 `pro-*`。
  - 受 `packages/vamis-core/__tests__/package-boundary.test.ts` 等守卫保护。
- **`P-04`【强制】轨道 A 与轨道 B 分清（兼容基线 ≠ 机制冻结）**：内建 155 项 `paletteGroups` 与 CCP 静态 `DEFAULT_ENTRIES` 是 Amis 兼容基线的治理面（服务于存量生态理解、迁移与语义对照）。轨道 A 的稳定的是**外部 Schema 兼容契约**（已对齐的字段语义不破坏），但**内部实现与工程机制应当随 Vamis 统一架构持续升级**（如契约面板驱动、统一外观、标准注册、事件动作管线等），不因为「Amis 没有这套机制」就拒绝改进；轨道 B 是 Vamis 原生/超越性扩展组件，**不得**混入 155 项 CCP 静态主表或重复上架内建物料，统一通过运行时契约注册表接入（详见 §4）。轨道 B 若需调整扩展计数台账，按 §6 `S-02` 更新扩展统计。
- **`P-05`【强制】YAML 与 JSON 一等作者态**：组件 Schema 字段命名与语义不区分 YAML/JSON；字段值、表达式遵循 YAML 1.2 Core 与 Vamis `${}` 模板规范。文档活示例只用一份 ` ```schema ` 围栏（「编辑 Schema」双 Tab 支持互切），不要为格式对照写重复孪生围栏（见 `.cursor/rules/site.mdc`）。
- **`P-06`【推荐】纯计算与绘制逻辑抽成纯 TS 模块**：组件内复杂的纯计算（平铺几何、绘制算法、格式转换、状态归一等）尽量抽到同目录纯 `.ts` 文件（例如 `renderers/display/watermark-tile.ts`），使核心算法可在不挂载 Vue 的情况下直接单测，并覆盖 SSR / 无环境降级分支。
- **`P-07`【强制】水标原型定位：对齐是起点，机制完善与超越是主线**（用户 2026-12-31 明确原则）：
  1. **正确定位关系**：Amis 是 Vamis 启动阶段的**水标原型**，作用是提供可参照的 schema 语义、交互模型与生态心智基线；Vamis 的目标不是永远做「Amis 的 Vue 复刻版」，而是在原型之上不断演进机制并形成超越。讨论新方案时，禁止把「Amis 是怎么写的 / Amis 没有这个属性」当作否定 Vamis 新机制或更优设计的理由——真正要论证的是 Vamis 的机制一致性、扩展性、长期维护成本与用户体验。
  2. **该继承什么、该超越什么**：
     - **继承原型资产**：Schema 字段名与 JSON/YAML 作者态心智（降低学习/迁移成本）、经过验证的业务交互语义（表单/CRUD/事件动作的基本心智）、开放生态对照基线。
     - **超越原型的机制（Vamis 自己的路线，主动发展而非妥协对齐）**：组件即契约（`ComponentContract` 驱动运行时校验/补全/AI 理解/设计器面板，注册即全链路同源，无需像 amis-editor 那样组件与编辑器插件两处平行维护）；作者态结构透明（组件就是积木树，设计器无黑盒渲染分支，不用 `designMode` 特判）；模板 + 能力分层（模板插入即分叉为普通积木，应用不局限于一种 admin 壳，有空白模板支撑工作流/大屏/安防等非模板业务）；统一运行时外观配置（`RuntimeAppearanceConfig` / `setAppearance` 多作用域隔离）；以及未来基于 Vue 3 原生响应式与 TypeScript 契约体系的进一步机制创新。
  3. **文档与叙述口径**：轨道 A 的「进度 / 差异」按真实语义对照客观报告（把尚未实现的原型能力诚实标为未对齐项）；Vamis 的增强与超越机制在文档「和 Amis 文档的差异」或对应专题里写成**「Vamis 机制增强 / 超越点与设计收益」**，说明对业务与开发者的价值，不写成「Vamis 偏离 Amis 的缺陷」。对外迁移口号（如「Amis 的 Schema，原生跑在 Vue 3 上」）用于降低用户进入门槛，与内部「水标原型 → 超越」演进路线不冲突，互不替代。

---

## 2. 组件本体开发规范（C）

### 2.1 文件与目录落点（`C-01`【强制】）

内置组件（含轨道 B 内建扩展）统一放在 `packages/vamis/src/renderers/<分类>/<Name>`：

| 文件 | 职责 | 示例（watermark） |
| --- | --- | --- |
| `<Name>.vue` | 视图渲染与交互、scoped 动作/数据注册 | `renderers/display/Watermark.vue` |
| `<Name>.meta.ts` | 导出 `ComponentContract`（纯数据，供契约注册与测试引用） | `Watermark.meta.ts` 的 `WATERMARK_CONTRACT` |
| `<Name>.locale.ts` | 契约词包与组件运行时词包（`zh-CN` / `en-US`） | `WATERMARK_LOCALES` / `WATERMARK_RUNTIME_LOCALES` |
| `<slug>-<helper>.ts`（按需） | 纯函数计算/绘制模块，零 Vue 依赖 | `watermark-tile.ts` |

- `packages/vamis/src/extras/*.ts`（如 `extras/display.ts`）里完成标准注册；内建 `type` 还必须跑 `pnpm registry:gen` 更新 `renderer-defs.ts` 与 `renderer-loaders.ts` 懒加载分块表。
- 只有单个渲染器使用的子件放 `renderers/<type>/` 子目录；多个渲染器共用的浮层件放 `packages/vamis/src/overlay/`；样式文件一律不放 `vamis` 包内。

### 2.2 渲染器基本结构（`C-02`【强制】）

- 组件 props 为 `{ schema: SchemaObject; data: Record<string, any> }`；通过 `useEnv()`、`useScoped()`、`useData()`、`useForm()` 等组合式 API 获取上下文，不在组件里直接 `fetch`（请求走 `env` 统一请求管线或 `service` / `api` 字段）。
- 所有 DOM 结构与样式遵守 `component.mdc` 与 `packages.mdc`：
  - 组装容器默认用 `<div>`，不滥用 `header`/`aside`/`section` 等地标标签（避免宿主全局样式渗入）。
  - **作者 `className` 由 `SchemaRenderer` 外层 `div.vamis-node` 统一经 `resolveClassName` 承载**（已支持模板表达式）；组件内层根节点**禁止**再绑 `:class="schema?.className"`（会重复输出且绕过表达式解析）。组件内层根节点只放组件固定类名（如 `vamis-watermark`）。
  - `id` / 节点定位：`SchemaRenderer` 外层已处理 `id`，组件内按需用 `ref` 读容器 DOM（如取计算样式令牌），不重复挂 `schema.id` 造成重复 DOM id。

### 2.3 插槽与子 Schema 渲染（`C-03`【强制】）

- 插槽键名与契约 `slots` 声明一致（容器通常是 `body`；特殊结构按语义命名如 `overlay`、`aside`）。
- **多值插槽（`multiple !== false`）**：读出来统一 `asArray(schema[slotKey])` 后用 `v-for` **逐项渲染单个 `<SchemaRenderer :schema="child" />`**。严禁把整个数组传给单个 `<SchemaRenderer :schema="array">`——`SchemaRenderer` 只取单节点的 `schema.type`，传数组会导致插槽内容渲染失败。
- **单对象插槽（`multiple: false`）**：Schema 上存的是单个对象而非数组；组件按单对象处理，数组化交给契约 `maxItems` / 设计器保护（见 `D-03`）。
- 插槽子节点是**普通组件节点**，不要在渲染前改写它们的 `type` 或隐藏属性；需要给子节点传数据时通过数据域/`extraData` 等标准机制传递。

### 2.4 样式标尺与皮肤（`C-04`【强制】）

由 `packages/vamis-core/__tests__/style-system.test.ts` 强制守卫：

1. **默认皮肤 = class + token**：默认布局、定位、层级外观类、`pointer-events: none`、圆角、字号、默认颜色全部写在 `packages/vamis-ui/src/styles.css` 的组件 class 规则里（如 `.vamis-watermark__layer` 含 `position: absolute; inset: 0; pointer-events: none; user-select: none; background-repeat: repeat;`）。
2. **色值用 token，不写 hex 字面量**：颜色使用 `var(--muted-foreground)`、`var(--primary)`、`var(--border)` 等 CSS 变量；允许组件定义自己的变量别名并给 token 回退（如 `--watermark-color: var(--muted-foreground)`）。绘制 Canvas 时通过 `getComputedStyle(el).getPropertyValue('--watermark-color')` 读取运行时计算后的色值（保证换肤/暗色自适应）。
3. **`:style` 只放 Schema 值与运行时动态结果**：例如运行时生成的 `backgroundImage: url(...)`、`backgroundSize`、用户 `resolveInlineStyle(schema.style, data)`、运行时 `zIndex`。不要把固定 `inset: 0` / `pointer-events` 塞内联 `:style`。
4. **避开 `STYLE_CONSTANT` 文本正则误配**：守卫用正则匹配 `fontSize|fontWeight|color|background|...` 后跟字符串或数字的文本模式。写三元兜底时避免变量名紧贴冒号形成匹配（例如把局部变量起名 `fontSize` 写 `fontSize ? fontSize : 14` 会被误匹配，改用 `fontSizeVal` 或先 `Number.isFinite` 归一到描述性变量名）。改完先单独跑 `pnpm --filter @maxid-open/vamis-core exec vitest run __tests__/style-system.test.ts`。

### 2.5 生命周期、异步与环境安全（`C-05`【强制】）

- **资源清理**：定时器、监听器、`scoped.register` 注册项、订阅、动画帧都必须在 `onBeforeUnmount` 中清理（scoped 注销用 `scoped?.unregister(api)`）。
- **异步竞态保护**：绘制、图片加载等异步任务用递增 `generation` 序号或取消标记防止旧请求覆盖新状态（参考 `Watermark.vue` `const current = ++generation`）。
- **SSR 与能力降级安全**：无 `document` / `window`、Canvas `getContext('2d')` 返回 `null`、图片加载失败、`toDataURL` 抛 SecurityError 受限（跨域未开 CORS 污染画布）时，**必须 try/catch 安全降级返回空结果且不抛异常**，不能白屏或冒泡成 `pageerror`（参考 `buildWatermarkTileDataUrl`）。

### 2.6 容器型插槽与工具栏皮肤（`C-06`【强制】）

把任意子组件交给 `<SchemaRenderer>` 渲染的插槽（如 `toolbar`、操作区、扩展区），不能假设子项自己会横排、自己会紧凑：

1. **子项包装层是块级 `.vamis-node`**：`v-for` 逐项渲染 `<SchemaRenderer>` 后，每个子项外层是块级 `div.vamis-node`；若插槽容器只有 `flex: none` 之类的盒属性而没有 `display: flex`，多个工具子项会上下竖排堆叠。工具栏类插槽默认皮肤（写在 `vamis-ui/styles.css`）必须显式声明横向 `display: flex`、`flex-wrap: wrap`（窄屏换行不硬挤）、`align-items: center` 与 token 间距 `gap`。
2. **表单项默认带表单网格间距、伪元素分隔线与标签列**：插槽内放 `input-date-range` / `button-group-select` 等表单控件时，`FormItem` 默认带 `margin-bottom: var(--form-item-gap)`，移动端/窄屏下 `.vamis-form-item::after` 还会画一条 `scaleY(0.5)` 的底部伪元素分隔线，且控件继承外层 `form` 的 `horizontal`（28% 标签列）或 `normal`（标签在上）排版。工具栏皮肤必须覆盖插槽内 `.vamis-form-item` 为行内 flex、清除 `margin-bottom`、加 `.vamis-form-item::after { content: none }` 去掉分隔伪元素、约束 label/value 子节点宽度。像日期范围这种内部隔 `.vamis-control--fluid` 且双输入框为 `<input size=20>` 的控件，**只给内层设百分比宽度不够**——flex 容器计算外层 `.vamis-node`（`width: auto`）的 max-content flex-basis 时会忽略子树百分比宽度，回落到两个原生 input 的 `size=20` 固有宽度之和（实测 484px）把假想宽度撑大导致提前换行；必须在插槽直接子项 `.vamis-node:has(.vamis-date-range)` 上显式给 `width: 236px`（`max-width: 100%`）作为 flex-basis，内部表单项 `width: 100%` 填满。选择器优先级注意盖过移动端 media query 里的 `.vamis-form-item.vamis-form-item--horizontal...` 规则。
3. **靠右、窄屏换行与多模式落点**：标签栏右侧工具栏应放在标签滚动容器之外（不是塞进可滚动的标签 `<ul>` 里跟着滚走），容器 `flex: 1 1 auto; min-width: 0` 占满剩余空间，工具栏 `margin-inline-start: auto` 靠右。横向工具栏导航容器要开 `flex-wrap: wrap`（`nav.is-toolbar`）且工具栏自身 `max-width: 100%`：如果让工具栏 `flex: 0 0 auto` 不换行，窄屏下不可收缩的工具栏会把 `links-wrap` 压到 `0` 宽，误触 `measureAutoOverflow` 渲染出「更多」按钮，反过来把工具栏挤出标签栏右边界。改成 `nav.is-toolbar { flex-wrap: wrap }` 后，宽屏时工具栏与标签同一行靠右、标签区占满剩余空间；窄屏时整组工具栏落到标签下一行内部右对齐排布，`links-wrap` 在第一行恢复满宽不会误触「更多」。`vertical` / `sidebar` 竖向模式保持 `flex-wrap: nowrap` 并给工具栏全宽对齐规则。横向工具栏内需要「一排文字点选钮 + 当前项文字高亮」（如「今日/本周/本月/本年」快捷区间）时，**优先扩展并复用 `button-group-select` 的 `appearance` 外观枚举**（Vamis 扩展：`default` 连体默认 / `separated` 分开排布的边框按钮组 / `text` 文字点选按钮组），配 `name` 绑定值与 `onEvent.change`（`setValue` 条件 `expression` 或联动字段）实现零 `className` 组合，不要拆成多个 `button` 手写 `className` 三元拼高亮，也不要把 `ghost` 塞进 `btnLevel` 或为此改 `levelToVariant` / `buttonVariants.ghost`（`ghost` 是按钮自身专门调配的 variant，不属于 Amis level，原有按钮样式映射与 CSS 必须保持原样）。

**文字点选选中态的零位移纪律（盒模型守恒）**：`text` 外观下所有选项使用同一个恒定壳（`border-0`、背景恒 `transparent`、字重恒定 `font-weight`、`font-size` 与 `padding` 完全一致），选中态仅通过 `.ButtonGroup-button--active` 改 `color: var(--primary)`（未选中 `var(--text-color)`、hover 仅改 `color`）。严禁在选中态引入边框（0px ↔ 1px 会让 `box-border` 按钮宽度跳变 2px）、改 `padding`、改背景块或加粗字体（`font-weight` 变大同样加宽文字把相邻项挤移位）—— 切换 variant 引入边框差导致位移是 `ghost`/`light`/`primary` 互切时的典型坑（`light`/`default` 有 `border` 1px 而 `ghost` 边框 0px，实测切换时相邻按钮左移 2px），验收必须用浏览器逐按钮测 `left/width` 与文本范围 `getBoundingClientRect()` 在切换前后差值 `≈ 0`。

同时注意：`button-group-select` 属于 `SchemaRenderer` `fillsLayoutSlot` 类型，外层 `.vamis-node` 会被注入 Tailwind `w-full`（`width: 100%`）——工具栏皮肤若不给 `.vamis-tabs__toolbar > .vamis-node` 显式 `width: auto`，该项会独占整行把后面的日期范围挤到第二行；显式写 `width: auto`（作者内联 `style.width` 可覆盖）才能让包装层按内容收缩。不要在 `tabs` 示例上为了装饰卡片去加 `className: 'rounded-lg border border-border bg-card px-4'` 这类包装样式（外框卡片属于外层容器职责，`tabs` 保持原生简洁外观即可）。

分段选择器滑块外观（`appearance: 'segmented'`）规范：浅灰轨道 `var(--bgs-segmented-track-bg)`（`:root` 取 `--muted`）+ 浮起选中块 `var(--bgs-segmented-thumb-bg)`（`:root` 取 `--card`、`.dark` 在 token 区覆盖为更亮的 `--colors-neutral-fill-9`，**禁止写 `.dark` 组件选择器或硬编码 hex**，否则深色下滑块比轨道暗反而陷进去）；轨道圆角 `calc(var(--radius) + 2px)`、内滑块圆角 `var(--radius)`、`padding: 4px`。滑块是容器首位子元素 `<div class="vamis-button-group__thumb" aria-hidden="true">`（`position: absolute; pointer-events: none; z-index: 0`，按钮项 `z-index: 1`），定位逻辑与 `Tabs.vue` 的 `placeInk` 同源：首帧 `transition: none` 直接就位后 `requestAnimationFrame` 置 `thumbReady`（CSS `.is-ready` 挂 `transform` / `width` / `height` 过渡，时长与缓动**直接复用 `--tabs-ink-duration` 与 `--tabs-ink-ease` 不另立曲线**），切换、外部数据值变更、`ResizeObserver` 重定位都走统一 `placeThumb`，无激活项时 `opacity: 0` 隐藏，`prefers-reduced-motion: reduce` 同时由 CSS 媒体查询与 JS `matchMedia` 双重降级为无动画。按钮本身位置在切换中不得变化（滑块承担唯一视觉反馈）。

---

## 3. 事件、动作与数据链规范（E）

### 3.1 宿主鼠标事件：由 `SchemaRenderer` 单一派发（`E-01`【强制】）

这是 `watermark` 实测踩过的真实缺陷（一次点击弹两条相同 toast），必须严格遵守：

1. `packages/vamis-core/src/SchemaRenderer.vue` 已经在每个组件外层包裹 `div.vamis-node` 上绑定了 `@click` / `@mouseenter` / `@mouseleave` → `onHostEvent` → `rendererApi.dispatch` → `runOnEvent`，并统一处理 `event.prevented`（`native.preventDefault()`）与 `event.stopped`（`native.stopPropagation()`）。
2. `SchemaRenderer` 里有两个豁免集合：
   - `SELF_CLICK_TYPES`（如 `action`、`button`、`submit`、`reset`、`nav`、`input-text` 等自己管理点击语义的类型）；
   - `SELF_POINTER_TYPES`（如 `action`、`button`、`tag`、`custom` 等自己管理指针事件的类型）。
3. **不在上述豁免集合中的组件**（包括容器类组件如 `watermark`、`panel`、`icon` 等）：`onEvent.click` / `mouseenter` / `mouseleave` **自动由 `SchemaRenderer` 外层包装派发**，组件内**绝对禁止**再写 `@click` / `@mouseenter` / `@mouseleave` 去调 `runOnEvent` 或 `dispatch`（DOM 冒泡会让内外各执行一次）。组件内也**不需要**为声明宿主鼠标事件做任何额外 JS 代码。
4. **只有确实需要自定义载荷或处于豁免白名单的组件**才自行派发，且必须同步把 `type` 加进对应 `SELF_*` 集合并统一走 `rendererApi.dispatch(eventName, payload, native)`。
5. **测试必须断言精确次数为 1**：事件测试禁止只写 `expect(messages).toContain('...')`；必须断言总条数与目标文案条数 `toHaveLength(1)`，并在浏览器里统计真实 toast DOM 元素个数（见 `V-02`）。

### 3.2 自定义组件事件（`E-02`【强制】）

- 非 DOM 原生语义的组件事件（如业务完成、选中项变化），通过 `rendererApi.dispatch(eventName, payload, native?)` 或 `useBlockEvents` 标准通道派发（走 `runOnEvent` 统一管线），保证 `onEvent`、广播、事件变量、`preventDefault` 等能力一致。
- 契约 `events` 的 `dataSchema` 字段必须如实描述 `event.data` / 事件载荷形状；`dataSchema` 中的 `title` 使用词包 key 并纳入词包。

### 3.3 专有组件动作与目标关联（`E-03`【强制】）

1. **动作关联一律用 `componentId`（对应目标组件 `schema.id`）**，对齐 Amis 与 Vamis 核心约定（`types.ts`：`componentId` 优先，其次 `componentName`，最后 `target`）：
   - `run.ts` 中给了 `componentId` 走 `scoped.getComponentById`：在**全树共享注册表按 `id` 跨数据域查找**（外层按钮可以定位到 form / 嵌套容器里的水印），且 `componentId` 支持 `${}` 模板表达式求值（`resolveActionTargets`）。
   - `componentName` / `target` / `name` 仅作为 core 兼容回退（走父链查找），**文档、示例、测试、默认生成的配置一律写 `componentId`，不写 `target` 关联**。
2. **scoped 注册标准写法**（对齐 `Carousel.vue`）：

   ```ts
   const api = {
     get name() {
       return String(props.schema?.id || props.schema?.name || '')
     },
     get id() {
       return props.schema?.id != null ? String(props.schema.id) : undefined
     },
     getData: () => ({ /* 需要暴露给外部的只读数据，可选 */ }),
     doAction: (action: Record<string, any>, ctxData?: Record<string, any>) => {
       // 处理专有 actionType；参数做模板求值
     },
   }
   scoped?.register(api as never)
   onBeforeUnmount(() => scoped?.unregister(api as never))
   ```

   - `name` 优先取 `schema.id`（与标准内置组件一致），避免业务 `name`（如表单项数据键名）抢占动作目标查找；同时保留 `id` 字段供 `getComponentById` 精确匹配。
3. **动作命名与实现**：
   - `actionType` 用驼峰命名（如 `updateWatermark`、`refreshWatermark`），先查 core `packages/vamis-core/src/actions/run.ts` 已注册的 `registerAction('...')` 确保**不与内置动作冲突**（冲突时会优先走内置 handler 而不是你的组件 `doAction`）。
   - `doAction(action, ctxData)` 内对 `action.args` 中的字符串模板做 `filterTpl(v, data)` 求值（支持 `${}` 引用当前数据域）。
   - **运行时动作不改写 Schema**：动作造成的是运行时状态覆盖/重绘，外部重新下发或修改 Schema 对应字段时按明确规则复位（例如 `watermark` 的 Schema `content` 字段变化时清除 `content` 动作覆盖）。文档必须把复位语义写清楚，不夸大未实现的联动。

---

## 4. 标准契约与注册规范（K）

### 4.1 `ComponentContract` 字段与词包卫生（`K-01`【强制】）

契约是纯数据 `protocol: 1` 对象（定义于 `packages/vamis-core/src/component-contract.ts`）。**最容易踩坑的是「词包 key 字段」命名各数组段不同，它们都必须填词包 key 而不是字面量中文**，因为 `collectContractLocaleKeys` 会统一收去做双语校验：

| 契约段 | 标签 key 字段 | 描述 key 字段 | 备注 |
| --- | --- | --- | --- |
| 根 `ComponentContract` | `labelKey` | `descriptionKey` | 另有 `category`（分类名或词包 key）、`scaffold`（纯 JSON Schema 片段） |
| `properties[]` | `labelKey` | `descriptionKey` | 可加 `options[].labelKey`（选项 label 也用 `labelKey`） |
| `events[]` | `eventLabel` | `description` | `dataSchema` 中所有 `title` 也算词包 key；注意字段名就是 `eventLabel`/`description` |
| `styles[]` | `labelKey` | — | `selectors[].labelKey`；不伪造 `themeCss` 等未实现样式区域 |
| `actions[]` | `actionLabel` | `description` | 注意 `actionLabel` 这里也是词包 key！`fields[].labelKey` / `placeholderKey` / `descriptionKey` 同样是词包 key |
| `slots[]` | `labelKey`（或字面 `label`） | — | `labelKey` 推荐，跟随多语言切换 |

**验收**：
- 契约注册时必须把 `zh-CN` 与 `en-US` 词包一起注册，`validateComponentContractLocales(contract, locales)` 返回 `[]`（保证每个 key 在两种语言都存在、非空，且 `name !== labelKey` 等卫生断言通过）。
- `getComponentContract(type).status === 'found'`（返回 `unsupported` 表示契约结构非法，`diagnostics` 会指出具体路径，例如 `bindPath` 非法、`slots` 非法、属性类型不匹配等）。

### 4.2 属性声明 `properties` 与 `bindPath`（`K-02`【强制】）

- `edit: 'auto'` **仅支持顶层标量**（`valueType` 为 `'string'` / `'number'` / `'boolean'`），这是 CCP 契约的硬约定（由 `property-contract.test.ts` 锁定）。数组/对象参数若需进面板，按 CCP 规范走 `custom` / `customField`（限定允许控件）或后续扩展，不要擅改 `auto` 语义。
- **落点路径**：
  - 默认写回 Schema 节点顶层同名字段（`schema[prop.name]`）。此时 `prop.name` 不能含点号（含点字段不会被 `autoCollect` 自动收进面板）。
  - 若属性值放在参数袋（如 `schema.props.threshold`），在属性上声明显式 **`bindPath: 'props.threshold'`**：设计器 `autoCollect` 会按 `bindPath` 路径读写，`EditorManager` 面板写回，`TypeCatalog` 补全也以此路径为键。
- 数值属性按需给 `defaultValue`（有限标量）与 `editorPrecision`；布尔属性 `defaultValue` 为布尔；字符串下拉 `options` 用 `{ labelKey, value }`，`value` 为有限标量且不重复。

### 4.3 插槽契约 `slots`（`K-03`【强制】）

- 结构：`{ key: 'body', labelKey: '...', multiple: true, acceptTypes?: [...], minItems?: number, maxItems?: number }`。
- 与运行时、校验、设计器三方一致：
  - `validateSchema` 自动识别 `ComponentContract.slots`（数组形态）：检查 `minItems`/`maxItems`/`acceptTypes`（`type` 大小写不敏感），且 `multiple: false` 自动强制 `maxItems = 1`。
  - `validateSchema` 在不传 `context.contracts` / `customActionTypes` 时会自动回退查运行时契约注册表，同时接管事件名（区分 `events === undefined` 回退宿主默认与 `events: []` 显式空接管）与专有 `actionType` 合法集。

### 4.4 专有动作契约 `actions` 与 `fields`（`K-04`【强制】）

- 每个 `actionType` 声明 `{ actionType, actionLabel, description, fields?, targetable? }`。
- **`targetable`（默认 `true`）**：设计器事件动作弹窗会为该动作自动生成标准 **`componentId`（目标组件）** 字段（词包走 `Editor.actionField.targetComponent.label` / `placeholder.componentId`）。若动作是全局动作不需要定位组件，设 `targetable: false`。
- **`fields`**：纯数据 `ComponentActionFieldContract` 数组，声明参数控件（不含函数，保证契约可序列化）：
  - `key` 通常写 `'args.<字段>'`（如 `'args.content'`、`'args.opacity'`），弹窗表单写入 `action.args.<字段>`。
  - `control` 支持 `'text' | 'textarea' | 'number' | 'boolean' | 'json' | 'select'`，可给 `min`/`max`、`placeholderKey`、`options`、`defaultValue`、`descriptionKey`。
- **契约动作跨组件可用性**：所有运行时契约注册组件的 `actions` 会经 `manager.getComponentContractActions()` 汇总进任意节点（含按钮）的事件动作弹窗（「组件」分组，自动去重内置动作与当前组件同名动作），`changeActionType` 保留已填 `componentId`，保存到 Schema 的形态为：

  ```json
  {
    "actionType": "updateWatermark",
    "componentId": "targetWatermarkId",
    "args": { "content": "新水印" }
  }
  ```

- `fields` 里的 `labelKey`/`placeholderKey`/`descriptionKey` 已纳入 `collectContractLocaleKeys` 双语检查，不要漏配英文。

### 4.5 i18n 统一规范（`K-05`【强制】）

- 运行时/组件文案通过 core 的 `registerLocalePack`（契约词包）与 `registerComponentRuntimeLocales`（组件运行时内部文案，用 `translateComponentRuntime(env, key)` 读取）注册；所有用户可见默认文案走词包 key，不写死中文。
- **编辑器生产文件 i18n 守卫（`editor-i18n-guard.test.ts`）**：
  - `packages/vamis-editor` 新生产 `.ts`/`.vue` 文件硬编码中文字符数不得超基线（新文件必须为 **0**；注释除外按扫描规则，字符串字面量含中文即计入）。面板 label/placeholder 用 `manager.config.translate` 包词包 key，或复用已有 key（如 `'目标组件'` 对应的 `Editor.actionField.targetComponent.label`）。
  - 编辑器词包放 `editor-i18n.ts`（zh/en 对称添加）或 `*.locale.ts` 经 `registerLocalePack` 注册；禁止在非白名单文件调用 `makeTranslator` / `extendLocale`。

### 4.6 标准注册方式（`K-06`【强制】）

**内置轨道 B 扩展组件**（在 `packages/vamis/src/extras/<group>.ts` 中，随全量 `import '@maxid-open/vamis'` 注册并进入懒加载分块）：

```ts
import { registerComponentContract, registerRenderer } from '@maxid-open/vamis-core'
import Watermark from '../renderers/display/Watermark.vue'
import { WATERMARK_CONTRACT } from '../renderers/display/Watermark.meta'
import { WATERMARK_LOCALES } from '../renderers/display/Watermark.locale'

registerRenderer({ type: 'watermark', component: Watermark })
registerComponentContract(WATERMARK_CONTRACT, { locales: WATERMARK_LOCALES })
```

**宿主自己的生产级组件**（宿主初始化模块中一次性执行，把 `contract` / `contractLocales` 直接传给 `registerRenderer` 即可一次完成全部登记）：

```ts
import { registerRenderer } from '@maxid-open/vamis-core'

registerRenderer({
  type: 'acme-card',
  component: AcmeCardVue,
  contract: ACME_CARD_CONTRACT, // protocol: 1, type: 'acme-card', ...
  contractLocales: ACME_CARD_LOCALES, // { 'zh-CN': {...}, 'en-US': {...} }
})
```

- 注册后自动进入：`getComponentContract` 运行时优先查询（再回退静态 `DEFAULT_ENTRIES`）、`TypeCatalog` 补全与代码提示、`validateSchema` 默认契约源、设计器物料与面板体系。
- **纯入口纪律**：`packages/vamis/src/contracts.ts` 是零副作用纯查询入口（有 `contracts-pure-entry.test.ts` / `input-text-locale-pure.test.ts` 闭包守卫），只能从 `@maxid-open/vamis-core/contract-registry` 这种**零 `.vue`、零 `./actions/run` 副作用**的子出口导入运行时契约查询；绝不能从 `vamis-core/schema-ops` 值导入（它会拉入 `schema-validate → ./actions/run` 副作用链）。也不要在纯契约文件里调用 `registerLocale` / `extendLocale`（词包经 `registerLocalePack`）。

---

## 5. 设计器（编辑器系统组件）同步规范（强制）（D）

> 用户明确要求（2026-12-31）：新增组件必须同步更新**设计器系统组件**。仅仅能在画布里把组件画出来**不算完成**；组件必须完整进入设计器的物料、属性面板、插槽/大纲、事件动作这套系统。优先通过 §4 标准契约注册让 `<VamisEditor>` **不传任何组件专用插件、不传 `:renderers`** 就能完整编辑。

### 5.1 设计器同步的五项硬指标

- **`D-01`【强制】物料系统上架**
  - 组件自动出现在左侧「自定义组件」页签对应的分类分组（分类名由契约 `category` 经词包翻译得到，如 `'展示组件'` / `'Display'`），带契约图标/名称（`labelKey`）与可直接插入的 `scaffold`。
  - `scaffold` 插入后立即可正常渲染（不含未替换占位导致报错），默认预览内部若含中文固定示例文案应纳入设计或明确属于业务示例文本（生产 scafffold 文案尽量中性、走品牌 Vamis）。
  - 去重：不重复上架同一类型；不抢占已被专属插件、`PanelOnlyPlugin`（如 `input-email`）认领的类型；内建 155 项 `paletteGroups` 行为完全不变。

- **`D-02`【强制】属性 / 外观 / 事件三页签面板可用**
  - 属性页签走标准契约面板（`contractPanelLayout` + `contract-property` 引用），`contract.properties` 中声明可编辑的项必须生成真实可交互控件（不是只读文本卡），改值后实时上画布并写入正确 Schema 路径（顶层或 `bindPath`）。
  - 外观页签与事件页签正常出现（由 `RegisteredComponentsPlugin` 通用生成基础样式与 `event-editor`），样式字段遵守 style 契约，不污染 `style`/`appearance` 严格白名单校验。

- **`D-03`【强制】插槽区域、大纲树与画布路径透明**
  - 契约 `slots` 自动转换为 `regions`（携带 `acceptTypes` 类型过滤与 `maxItems` 数量限制）与 `extraChildCollections`，驱动 `EditorManager.refreshNodes` 节点索引、`child-collections.ts` 的预览 `__editorPath` 标注与大纲树（`buildSchemaTree`）。
  - 插槽里的任意原生组件或子组件**在画布与大纲中都拥有真实 `__editorPath` 与 `$$id`**，可单独点选打开自己的属性面板、修改属性、撤销重做、拖拽或右键替换。
  - **单对象插槽（`multiple: false`）保护**：在 Schema 上始终以单个对象存储；拖入时原位写入/替换，支持 `replaceChild` 原位替换，禁止被当作数组删除、移动或 `ensureArray` 预改污染撤销栈。
  - **`$$id` 边界**：`JSONPipeIn` 只在根节点、带非空 `type` 的 Schema 节点与已索引集合元素上分配 `$$id`；**整个 `props` 参数袋子树跳过（`inPropsBag`）**——`props` 里含 `type: 'line'` 的普通业务配置对象绝不能被塞 `$$id`，`appearance`/`style` 等配置袋也不能混入 `$$id` 触发 `INVALID_FIELDS` 校验失败；`panelChangeValue` 保持原样精确提交不额外注入 `$$id`。导出的 `manager.value` / 源码面板 Schema 零 `$$id`、零内部 `__editor*` 字段。

- **`D-04`【强制】事件与专有动作系统全链路可用**
  - 契约 `events` 出现在「事件」页签事件候选列表与 `event-editor` 中；选择后在运行时真实触发（遵守 `E-01` 单次派发）。
  - 契约 `actions`（专有 `actionType`）出现在事件动作弹窗候选（含其他节点如按钮的事件弹窗），带 `componentId` 与契约 `args.*` 参数字段；填入保存后 Schema 为 `componentId` 关联（无 `target`），事件列表显示契约翻译后的中文动作名，且运行时按钮点击能真实调到组件 scoped `doAction`。
  - 组件若需在画布设计态直接预览专有动作效果（如按钮点击改变水印文字），需确认设计态点击是执行动作还是选中节点：默认画布 `@click.capture` 负责选中，运行态/预览态负责业务动作执行，测试时不要在设计画布点击后直接断言业务动作已触发而不区分 `isPreview`。

- **`D-05`【强制】Manager 节点索引与局部 `:renderers` 解析兼容**
  - `EditorManager` 解析渲染器的顺序为：`lookupLocalRendererMap(config.renderers)`（实例 `:renderers`）→ 全局 `resolveRenderer` → 非兜底插件 `rendererName` 匹配兜底。
  - 这意味着即使宿主通过 `<VamisEditor :renderers="...">` 局部提供渲染器而未全局 `registerRenderer`，`refreshNodes` 依然能拿到 `node.info`、`regions` 和右侧属性面板。但**生产级内置/扩充组件默认推荐走全局 `registerRenderer` 标准注册**，使所有 `<VamisEditor>` 实例零配置识别。

### 5.2 插槽字段必须入 `slots` 与子集合索引（`D-06`【强制】）

一个字段只要能放任意 Schema 子组件（`SchemaNode` 或 `SchemaNode[]`），就**必须同时声明进契约 `slots`** 并能被 `manager.resolveChildCollections` 返回；**禁止只在 `properties` 里声明 `valueType: 'array'/'object'` + `edit: 'custom'` 就当作完成**（`tabs.toolbar` 2027-01-01 实测踩坑）。

- **踩坑现象**：
  - 契约 `properties` 写了 `toolbar`（`edit: 'custom'`），但 `panel-metadata.ts` 里 `contractPropRef('toolbar')` 未给 `customField` 时，`customFieldControlForContract` 返回 `null`，面板退化成只读卡 `contract-property-readonly`。
  - core `CHILD_COLLECTION_KEYS` 只有 `body/columns/tabs/steps/items/actions/controls/buttons/links`（加 `filter`），不含 `toolbar`；若契约 `slots` 也没声明 `toolbar`（且组件不是走 `RegisteredComponentsPlugin.extraChildCollections` 的轨道 B 组件），`resolveChildCollections` 就不会返回 `toolbar` 集合：
    - 工具栏子项拿不到 `EditorNode`（`getNodeById` 查不到、`getNodeByPath` 抛 `missing node at ...`）；
    - `annotateEditorChildPaths` 走 `resolveChildCollections`，预览克隆体上工具栏子项**没有 `__editorPath`**，画布点击无法映射回 Schema 选中；
    - 大纲树（`buildOutlineNodes` 基于 `node.children`）看不到工具栏子项；
    - `addChild(tabsId, 'toolbar', child)` 虽然把节点写进了 `schema.toolbar` 数组，但 `commit → refreshNodes` 没索引它，`getNodeById(childId)` 为 `undefined`，**返回 `null`**，随后 `setActiveId` 也选不中。
- **标准做法与落地机制**：
  1. 契约声明 `slots: [{ key: 'toolbar', labelKey: 'Tabs.slot.toolbar', multiple: true }]`，词包补齐 `zh-CN` / `en-US`（`slots[].labelKey` 参与 `collectContractLocaleKeys` 双语检查）。`properties` 与 `slots` 同名不冲突（契约校验只禁止 `__` 前缀、`props`、`onEvent` 等保留键与重复 `slot.key`）。
  2. `EditorManager.resolveChildCollections` 已统一通过 `slotsChildCollections(schema, lookup.contract.slots)`（`packages/vamis-editor/src/child-collections.ts`）合并 `getComponentContract(schema.type)` 的 `slots`（`getComponentContract` 运行时契约与轨道 A 静态 `DEFAULT_ENTRIES` 都查，不依赖 `RegisteredComponentsPlugin` 是否认领该内建类型）。数组保留原始下标；多值插槽允许写**单对象**时，包装成 `[raw]` 供 `refreshNodes` / `annotateEditorChildPaths` 按 `key.0` 索引与标注，而 core `getNodeAt` 用 `asArray(current[key])[index]` 能精确还原 `key.0` 路径；`del` 清空最后一项时 `removeAt` 会删掉该键，`replaceChild` 对非数组值原位替换保持单对象形态（不会意外数组化）。
  3. 属性面板给该插槽配 `contractPropRef('toolbar', { customField: { type: 'json' } })`（走 `panel-data.ts` 的 `__editorJson` 序列化/`JSON.parse` 写回通道，非法 JSON 返回 `{ ok: false }` 拦截），画布拖拽/点选/大纲负责结构化增删改，JSON 面板负责批量粘贴。
  4. **遵守 `D-03` `$$id` 边界**：`panelChangeValue` 保持原样精确提交、**不额外注入 `$$id`**，因此经面板 JSON 直接写入的全新子节点此刻无 `$$id`（不会被 `refreshNodes` 索引，这是规则使然而非 bug）；经 `addChild` 插入的节点会走 `JSONPipeIn` 立即获得 `$$id` 与索引；经 JSON 面板写入的树在重新载入（`setSchema`）时经 `JSONPipeIn` 补齐 `$$id` 并完整索引。测试断言不要期待 `panelChangeValue` 注入 `$$id`。
  5. 契约 `slots` 或面板可编辑项数量变化会改变契约执行计划对应行摘要（例如 `面P21(专)` → `面P22(专)`），必须运行官方 `pnpm contract:plan` 重新生成 `docs/superpowers/plans/2026-12-26-vamis-component-contract-execution-plan.md` 并核对 diff 只落在对应组件行，过 `contract-drift-guard.test.ts`。

---

## 6. 文档站同步规范（强制）（S）

> 用户明确要求（2026-12-30 起两次确认）：**新增了组件要同步添加到文档站**。组件代码合并时必须连同文档站页面一起交付，不允许「代码先进库，文档以后补」。

### 6.1 文档站四步必做（`S-01`【强制】）

1. **新建手写文档页 `website/src/components/<slug>.md`**（有分组目录的放对应子目录，如 `form/xxx.md`），结构必须完整且顺序符合 `.cursor/rules/site.mdc`：
   - Frontmatter：`title: Xxx 中文名`、`outline: deep`。
   - 一级标题 `# Xxx 中文名` **正下方紧跟进度 banner**，格式 `::: <callout> 实现进度 <N>% · <状态>` + 一两句原因（Playground 侧栏 `progress-catalog` 靠正则 `/^::: (?:tip|info|warning|danger) 实现进度 (\d+)\s*%/m` 提取侧栏百分比，缺 banner 侧栏不显示进度数字）：
     - `已完成` 用 `::: tip`，`进行中` 且 ≥80 用 `::: info`、≥40 用 `::: warning`，`未开始` 用 `::: danger`。
     - 轨道 B 无 Amis 同名的成熟扩展组件若全部声明功能均已实现并有测试，可标 `100% · 已完成` 并在首句注明「Vamis 扩展组件（Amis 无同名 type）」；否则按真实缺口标百分比与状态，遵守「已注册 ≠ 已完成」原则。
   - 正文导语：说明组件定位、插槽与交互特征、作者态 YAML 与 JSON 同等有效、所属侧栏分类。
   - 至少 **1 个（建议覆盖主路径 3–5 个）` ```schema ` 活示例围栏**（可用 `scope="body"` 包裹片段，或写完整 `type: page`）：
     - 每个围栏都能经 `parseSchemaText` + `applySchemaScope` 解析后通过 `validateSchema`（0 条 `severity === 'error'`）并在 `<VamisRoot>` 真实挂载无 `.vamis-renderer-error`。
     - 示例文案、假数据、URL 一律用 **Vamis** 品牌（严禁围栏内出现任何大小写的 `amis` / `fex` / `aisuda` 产品自称，受 `mock-brand.test.ts` 正则拦截；入站 `/api/amis-mock/` 与图床白名单除外）。示例业务文案用真实感中文（如「工单标题」「优先级」），不用「甲、乙、丙」制造无意义对照。
     - 如果参数会遮挡整个文档视口（如 `fullPage: true` 全屏 fixed 水印），**只写进属性表和正文说明，不放内联活围栏**，避免遮挡读者阅读全文。
     - 示例里写的每个按钮文字、动作参数、事件表达式都必须真实存在并实测过（`watermark` 文档曾因文字提到不存在的「恢复默认水印」按钮而被人工复核修正，严禁文案与示例脱节）。
   - 表格区与末节顺序严格为：**示例章节们 → `## 属性表` → `## 事件表` → `## 动作表`（无对应项的表可省略该空表标题，但差异节必须最后）→ `## 和 Amis 文档的差异`（最后一节）**。
     - 属性表/事件表/动作表**禁止带「版本」列**、禁止出现 Amis 产品版本号；「和 Amis 文档的差异」节按 `P-07` 口径书写：轨道 A 尚未补齐的原型能力如实写为待对齐缺口；Vamis 特有扩展属性、机制增强与超越点写成**机制优势与设计收益**（轨道 B 可注明 Amis 原型无同名 type，链接到本仓相关指南而非 Amis 外链）。
     - 事件表里写的公式路径必须经真实运行验证（例如 `${event.context.nativeEvent.type}`，见 `registered-component-docs.test.ts` 的断言）。

2. **侧栏注册 `website/nav.mjs` 的 `componentNav`**：在对应分类分组（如 `数据展示`）items 中加入 `{ text: 'Watermark 水印', link: '/components/watermark', type: 'watermark' }`。
   - Playground `DocView`（`/components/<slug>`）与 VitePress（`/components/<slug>.html`）**共用同一份 `nav.mjs` 和 `website/src/**/*.md`**（Playground 用 `import.meta.glob('../../../website/src/**/*.md', { query: '?raw' })` 懒加载页面），所以**不需要手动改路由文件**，也不要重复写两份文档。

3. **生成器防覆盖登记 `HANDWRITTEN`**：在 `website/scripts/gen-component-pages.mjs` 的 `HANDWRITTEN` Set 中加入该页面的 `link`（如 `'/components/watermark'`）。
   - 原因：`gen`（`pnpm docs:build` / `website` 的 `build` 都会先跑它）对不在 `HANDWRITTEN` 里的 `componentNav` 项会直接用 Amis 文档模板 `writeFileSync` 覆盖你的 md 文件！
   - Amis 完全没有的轨道 B 类型也可配合 `rewrite-amis-doc.mjs` 的 `SKIP_TYPES`，但优先 `HANDWRITTEN` 保证手写内容原样保留。
   - **清理 `gen` 附带改动**：本机有 `../amis` 源码仓时，跑 `gen` 可能会因 Amis 版本差异顺带重写几十个无关对照页。提交前检查 `git status`：若这些无关页面在运行 `gen` 前是干净的、且确认是本次 `gen` 产生，执行 `git checkout -- website/src/components`（只还原受控文件，不影响未跟踪的新页面 `watermark.md`）恢复干净，**严禁把几十个无关页面 diff 混进提交**；操作前务必先记录基线 `git status`，不得误还原并行会话的改动。

### 6.2 扩展统计与交叉索引（`S-02`【强制】 / `S-03`【推荐】）

- **`S-02`【强制】扩展计数台账同步**：新增轨道 B `type` 后运行 `pnpm status`（`node scripts/amis-parity.mjs`，只读输出），按真实输出更新 `docs/superpowers/specs/2026-10-20-amis-sync-status.md` 中的：
  - 「Vamis 注册 type」数、「Vamis 合计」数、「Vamis 扩展」数与 §3.2 标题里的扩展数（如 163/238/49 → 165/240/51），并在差异说明里点出新扩展 type（如 `watermark`）。
  - 若契约审计计数生成物漂移（编辑器 `contract-drift-guard.test.ts` 报 2 行计数不一致），运行官方 `pnpm contract:plan` 重新生成 `docs/superpowers/plans/2026-12-26-vamis-component-contract-execution-plan.md`，并确认 diff **只有** `RENDERER_DEFS` 注册数与 `.vue` 扫描数两行计数变化、155 行 CCP 主表未被改动。
- **`S-03`【推荐】交叉索引**：在相关扩展文档（如 `website/src/extend/custom.md` 的契约注册指南）、`AGENTS.md` 或专题页自然链接到新组件页 `/components/<slug>`；如果是面向 Pro 场景的重要组件，可在 `/pro` 宣传页加说明入口，但**不要擅改 `/pro/demo` 的菜单权限树**。

---

## 7. 测试与质量门禁规范（T）

### 7.1 必写测试矩阵与落点（`T-01`【强制】）

| 测试层级 | 落点目录 | 必测内容 | 参考样板 |
| --- | --- | --- | --- |
| 纯逻辑单测 | `packages/vamis-core/__tests__/` 或纯函数所属包测试目录（无 `.vue` 依赖） | 纯计算/绘制几何、SSR/无 context 降级、契约注册表增删查与补全派生 | `core/__tests__/component-contract-registry.test.ts` |
| 契约与词包卫生 | `packages/vamis-sdk/__tests__/`（或直接测试 meta） | `getComponentContract(type).status === 'found'`、`validateComponentContractLocales(contract, locales)` 为空、字段默认值符合真实实现 | `sdk/__tests__/watermark-component.test.ts` |
| 运行时渲染与交互 | `packages/vamis-sdk/__tests__/`（带 Vue 插件 + happy-dom） | 真实 `VamisRoot` 挂载无错误块；插槽内子组件正常渲染与点击穿透；按钮顶层 `actionType`+`componentId` 与 `onEvent` 动作调到 scoped `doAction`；跨数据域/嵌套作用域 `componentId` 定位与动态 `${}` 表达式；动作覆盖与外部 Schema 变化复位；**事件精确触发次数为 1** | `watermark-component.test.ts` |
| 文档站同步守卫 | `packages/vamis-sdk/__tests__/registered-component-docs.test.ts` | 自动遍历 `listRuntimeComponentContracts()`，强制检查 `componentNav` 条目、md 文件、`HANDWRITTEN`、进度 banner、全部 `schema` 围栏 `validateSchema` 通过并可挂载；新组件建议再补自己的页面专属断言 | `registered-component-docs.test.ts` |
| 设计器集成测试 | `packages/vamis-sdk/__tests__/pro-editor-integration.test.ts` 或新增独立集成文件 | `<VamisEditor>` 不传专用插件即可：物料上架到正确分组、契约面板可写回 `props`/`顶层` 且无 `$$id`、插槽子节点有真实路径可选中改值、专有动作带 `componentId` 字段且可跨组件配置、`changeActionType` 保留 `componentId` | `pro-editor-integration.test.ts` |

**测试运行环境注意事项（踩过的坑）**：
- `packages/vamis-pro` 默认 vitest 配置**不带 Vue 插件**，不能 import 含 `.vue` 的 core 根 SFC；带 Vue/happy-dom 的渲染器或编辑器 UI 测试统一放 `packages/vamis-sdk/__tests__/`。
- `vamis-sdk` 的 vitest 跑在 Vite 浏览器兼容环境，`node:fs` 与 `node:path` 会被外置报 `resolve is not a function`；读仓库里的 markdown / 源码文本必须用 **`import ... from '...?raw'` 或 `import.meta.glob(..., { query: '?raw', import: 'default' })`**，不要在测试里用 `fs.readFileSync`。
- happy-dom 没有真实 Canvas 2D 与布局尺寸，Canvas 绘制测试用受控 mock（如 spy `document.createElement` 对 `'canvas'` 返回带 `getContext`/`fillText` spy 和固定 `toDataURL` 的对象），并在 `afterEach` 用 `vi.restoreAllMocks()` 完整还原，不能污染同进程其他测试。

### 7.2 仓库自动守卫与全量门禁（`T-02`【强制】）

交付前必须通过（全部不跳检查、不跳 hooks）：

1. **静态与边界守卫**：
   - `pnpm typecheck` 退出码 **0**（直接看退出码，不要被 `| tail` / `| head` 管道的退出码掩盖）。
   - `pnpm registry:check` 与 `pnpm version:check`（`pnpm test` 前置会自动跑 `version:check` 和 `gen-renderer-defs --check`）。
   - 核心守卫测试：`package-boundary.test.ts`（包边界）、`style-system.test.ts`（样式标尺）、`mock-brand.test.ts`（品牌）、`spec-layout.test.ts`（规格目录与白名单——本文档已登记 `GLOBAL_SPECS`）、`contracts-pure-entry.test.ts` 与 `input-text-locale-pure.test.ts`（纯入口闭包）、`editor-i18n-guard.test.ts`（编辑器 i18n）。
   - 若改动了 core 公共导出并被 Pro 运行时/渲染器消费：必须同步 `packages/vamis-sdk/src/index.ts` 的 `proCore` 袋与 `packages/vamis-sdk/build-pro-renderers.mjs` 的 `PRO_CORE_BRIDGE_EXPORTS`（顺序/键一致），过 `pro-renderers-bridge.test.ts`，并在浏览器用纯 HTML `<script src="sdk.js">` + `<script src="pro-renderers.js">` 实测可运行。
2. **构建与体积预算**：
   - `pnpm build`（含 `sdk:build` 与 playground 生产构建 + `node scripts/preview-size.mjs` 首屏静态载荷预算）。
   - **体积预算纪律**：优先通过懒加载分块、tree-shaking、精简重复代码降低首屏载荷；只有当新增的是合理公共引擎且实测超原预算时，才按最小幅度微调对应维度预算并在 `preview-size.mjs` 注释中写明增量来源与日期，其他维度预算不动。
   - VitePress 文档站构建验证：`pnpm --filter @maxid-open/vamis-docs exec vitepress build`（跳过前置 `gen` 避免无关重写；若跑 `pnpm docs:build` 则按 `S-01` 第 3 步还原无关生成页）。当前全站 bundle 在默认 4GB Node 堆下会 OOM（既有体量），用单次环境变量 `NODE_OPTIONS=--max-old-space-size=8192 pnpm --filter @maxid-open/vamis-docs exec vitepress build` 验证。
3. **全量测试与干净跑法**：
   - 提交前跑一次**干净的全量 `pnpm test`**（退出码 0），且运行期间**不要中途改代码或测试文件**（否则结果对应的是中间状态而非最终代码）。
   - **并行会话同工作区隔离**：当工作区可能有其他并行会话/Agent 同时改文件时：
     - 绝不使用 `git add -A` / `git add .`；只按**本任务文件白名单** `git add <path...>`，提交前用 `git diff --cached --stat` 与 `git status --short` 复核。
     - 遇到非自己改动的文件报错，先用 `git status` 与文件修改时间确认归属，**不擅自修改或删除对方文件让门禁变绿**；区分归属后如实汇报，并可在最终代码上重跑全量验证双方兼容。
     - 共享 barrel 文件（如 `core/index.ts`、`schema-ops.ts`）只追加自己的导出行，不覆盖他人刚加的导出；`CONTEXT.md` 只改自己条目。

---

## 8. 浏览器 E2E 与视觉复核规范（V）

### 8.1 真实浏览器验收必查项（`V-01`【强制】）

单测全过不等于交互无缺陷（toast 双弹就是单测全绿、浏览器一眼看穿的例子）。涉及画布交互、事件弹窗、Canvas、文档活示例的改动，必须用 Playwright Chromium 实测：

1. **双环境**：开发态 Vite 与生产构建产物（`vite preview` 或 VitePress `vitepress preview`）至少各跑一轮关键路径；若涉及 SDK 桥接或 `vamis.embed`，加纯 HTML 页面实测。
2. **端口隔离与清理**：起测试服务器用独立空闲端口（如 5197/5198），**绝不杀用户正在用的 5173 服务**；测试结束立即 `TaskStop` 停掉自己启动的后台服务器并确认端口释放。
3. **错误零基线**：收集并断言 **0 `pageerror`、0 `console.error`（除明确的 favicon/404 噪音过滤外）、0 失败静态资源请求**。

### 8.2 E2E 实操避坑清单（`V-02`【强制】）

| 场景 | 正确做法（实测结论） |
| --- | --- |
| 断言 toast / 事件触发次数 | **数 DOM 实体个数**：如 `document.querySelectorAll('[data-vamis-toast="host"] .vamis-toast-wrap > *')` 的长度和各自文案计数，不用 `body.innerText.includes(...)`（包含断言对双弹完全无感） |
| 连续填写两个表单输入框 | 用 Playwright 真实 `.fill()` 并分开 tick（中间 `waitForTimeout`），不要在一个 `page.evaluate` 里同步改两个 DOM input 再 `dispatchEvent`——`EventSchemaForm` 第二次 `setValue` 会读未刷新的旧 `props.modelValue` 把第一次写入覆盖掉 |
| 点击折叠/展开按钮 | 先读 `aria-expanded` 再决定是否点击；列表为空时 `<ul>` 本来就不渲染，不要把「列表为空」误判为「被折叠」而去点一下 toggle（会把默认展开的组收起） |
| Playground 文档页懒加载预览 | 滚动容器是内部 `<article class="overflow-auto">` 而非 `window`；需同时滚 `<article>` 才能触发下方 `LazyComponent` 的 `IntersectionObserver` 挂载 |
| Playground 文档页标题选择 | 页头顶部有个固定 `<h1>Schema 即页面</h1>`，`document.querySelector('h1')` 取不到文章标题；用 `h1` 列表里包含组件标题的那一项判断 |
| 源码面板读取整树 / 节点 | `EditorSourcePanel` 绑定的是**当前选中节点**的局部 Schema；源码编辑器是 Monaco，macOS 下全选复制用 **`Meta+A` / `Meta+C`**（`Control+C` 不触发复制），context 需授权 `clipboard-read`/`clipboard-write` |
| 生产构建 Vue 内部字段 | 生产包不挂 `__vueParentComponent` / `__vue_app__` 等 dev-only 字段，E2E 不要依赖这些内部属性，走公开 UI 流程（点选 → 源码面板读取，或画布交互） |
| 画布点击选中 | 设计画布在 `.vamis-editor-stage` / `VamisEditor` 上以 `@click.capture` 选中节点，子按钮 `stopPropagation` 不影响选中；按钮在 `button-toolbar` 等容器内时先核源码确认选中的是目标 `button` 本身 |

### 8.3 截图必须目视检查（`V-03`【强制】）

自动化断言为真不代表页面好看或没有遮挡。每次 E2E 后必须保存关键状态截图（页面顶部、核心交互后、弹窗打开态、文档组件页）并用图像查看工具（`ViewImage`）**逐张目视检查**：
- 组件是否真实渲染出预期视觉效果（如斜向平铺水印、图片水印、无布局重叠、无红色错误块）；
- 弹窗字段标签、placeholder、分组是否符合业务直觉（中文/英文词包是否正确翻译，没有漏 key 显示成 `Xxx.yyy`）；
- toast 数量与位置是否符合预期；
- 有无意外遮挡文档正文、遮挡画布或溢出容器。

---

## 9. 新组件交付 Checklist（可复制模板）

新增组件提交前，将下面清单复制到工作记录 / PR 描述并逐项勾选：

### 9.1 组件本体与契约
- [ ] 文件落点正确（`.vue` / `.meta.ts` / `.locale.ts` / 按需纯函数模块），默认皮肤在 `vamis-ui/styles.css` 且全走 token 无 hex，`:style` 只放动态值
- [ ] `className` 未在内层根节点重复绑定，容器默认 `div`，无组件内直接 `fetch`
- [ ] 插槽多值用 `v-for` 逐项 `<SchemaRenderer>`，`multiple: false` 单对象处理正确，与契约 `slots` 一致
- [ ] 事件处理遵守 `E-01`（非 `SELF_*` 类型组件内无重复鼠标监听），异步/监听器有清理与 SSR/Canvas 降级保护
- [ ] 专有动作关联与 scoped 注册按 `E-03`（`id` / `name` 优先取 `schema.id`，示例默认用 `componentId`），`actionType` 不与内置动作冲突
- [ ] 契约 `properties` `auto` 仅标量，参数袋字段用显式 `bindPath`；词包 key 按 `K-01` 表格对应字段名填写，`validateComponentContractLocales` 返回 `[]`
- [ ] 已在 `extras/*.ts` 标准 `registerRenderer` + `registerComponentContract` 注册，`pnpm registry:gen` 已同步生成文件

### 9.2 设计器系统组件同步（强制）
- [ ] `D-01` 物料架对应分类分组自动上架，带可插入默认 `scaffold`，无重复物料
- [ ] `D-02` 属性/外观/事件三页签面板正常，契约属性生成可编辑控件并实时回写画布与正确 Schema 路径
- [ ] `D-03` 插槽生成 `regions` 与索引/`__editorPath`，插槽子组件在画布和大纲可直接点选改值撤销；`multiple:false` 单对象插槽不被数组化；`props` 无 `$$id` 污染，导出 Schema 零 `$$id`
- [ ] `D-04` 契约事件与专有动作进事件编辑器与动作弹窗（含按钮跨组件调用），动作弹窗含 `componentId` 与 `args.*` 字段，保存后 Schema 为 `componentId` 关联且无 `target`，运行时按钮动作真实生效
- [ ] `D-06` 可放 Schema 子节点的插槽字段已声明进契约 `slots` 并经 `resolveChildCollections` 索引（子节点有 `EditorNode`、预览 `__editorPath`、大纲分组，`addChild` 返回真实节点并选中），属性面板有 `customField` 可编辑控件而非只读卡
- [ ] 无需给 `<VamisEditor>` 传组件专用插件或局部 `:renderers`（内建扩展组件）

### 9.3 文档站同步（强制）
- [ ] `website/src/components/<slug>.md` 完整（frontmatter、标题下进度 banner、`schema` 活示例、三表无版本列、最后一节差异说明、Vamis 品牌）
- [ ] `website/nav.mjs` `componentNav` 对应分组已加 `{ text, link, type }`，文档页明确说明 YAML/JSON 同等有效
- [ ] 已加入 `gen-component-pages.mjs` `HANDWRITTEN`；跑过 `gen` 确认本页 SHA 未变且无关生成页改动已还原
- [ ] `amis-sync-status.md` 扩展计数已按 `pnpm status` 更新，`contract:plan` 若有计数漂移已重新生成且 diff 干净
- [ ] `registered-component-docs.test.ts` 自动守卫通过

### 9.4 测试、门禁与浏览器复核
- [ ] 纯函数 / 契约卫生 / 运行时交互（含事件精确次数=1）/ 设计器集成测试已写并通过
- [ ] `pnpm typecheck` 退出码 0，`style-system`/`mock-brand`/`package-boundary`/`spec-layout`/`editor-i18n-guard` 等相关守卫全过
- [ ] 干净全量 `pnpm test` 退出码 0（运行中未改文件）；`pnpm build` 通过且 `preview-size` 在预算内；VitePress 构建通过
- [ ] Chromium dev（及必要的 prod）实测关键路径通过，0 pageerror / 0 console.error；toast/事件等按 DOM 实体计数验证
- [ ] 关键截图已用图像工具逐张目视检查；临时测试服务器已停止，用户 5173 未动；并行会话文件零混入（白名单 stage）

---

## 10. 关键源码与工具索引

| 用途 | 路径 |
| --- | --- |
| 组件契约纯类型与字段定义 | `packages/vamis-core/src/component-contract.ts` |
| 运行时契约注册表与补全派生 | `packages/vamis-core/src/component-contract-registry.ts`（纯子出口 `@maxid-open/vamis-core/contract-registry`） |
| 组件契约查询（运行时优先，回退静态）与词包校验 | `packages/vamis/src/contracts.ts`（`getComponentContract`、`getComponentContractLocales`、`validateComponentContractLocales`） |
| Schema 静态校验（自动接管运行时契约事件/插槽/专有动作） | `packages/vamis-core/src/schema-validate.ts` |
| `registerRenderer`（支持 `contract`/`contractLocales`） | `packages/vamis-core/src/factory.ts`、`packages/vamis-core/src/types.ts` |
| 宿主鼠标事件统一派发与 `SELF_*` 白名单 | `packages/vamis-core/src/SchemaRenderer.vue`（`onHostEvent`、`shouldHandleHostEvent`） |
| `componentId` 目标解析与 `doAction` 分发 | `packages/vamis-core/src/actions/run.ts`（`runComponentAction`、`findTargetComponent`、`resolveActionTargets`） |
| scoped 注册表（`getComponentById` / `getComponentByName`） | `packages/vamis-core/src/scoped.ts` |
| 设计器标准契约通用插件（扩充组件自动上架/面板/插槽） | `packages/vamis-editor/src/registered-components-plugin.ts`（`RegisteredComponentsPlugin`，`order = 90000`） |
| 设计器契约动作字段与跨组件动作汇总 | `packages/vamis-editor/src/manager.ts`（`contractActionsToPluginActions`、`getComponentContractActions`）、`EventEditorRenderer.vue`、`event-actions.ts` |
| 设计器子集合与 `__editorPath` 标注、`$$id` 注入收窄 | `packages/vamis-editor/src/child-collections.ts`、`manager.ts`、`util.ts` |
| 文档站侧栏与页面源 | `website/nav.mjs`、`website/src/components/`、`website/scripts/gen-component-pages.mjs`（`HANDWRITTEN`） |
| 文档站生成与构建 | `website/package.json`（`gen`、`build`）、`website/.vitepress/` |
| Playground 文档视图（与 VitePress 共用 md 和 nav） | `playground/src/views/DocView.vue`、`playground/src/docs/pages.ts`、`progress-catalog.ts`、`sidebar.ts` |
| 参考标杆组件 `watermark` | `packages/vamis/src/renderers/display/Watermark.vue`、`Watermark.meta.ts`、`Watermark.locale.ts`、`watermark-tile.ts`；文档 `website/src/components/watermark.md` |
| 守卫测试 | `packages/vamis-core/__tests__/spec-layout.test.ts`、`style-system.test.ts`、`mock-brand.test.ts`、`package-boundary.test.ts`；`packages/vamis-editor/src/editor-i18n-guard.test.ts`；`packages/vamis-sdk/__tests__/registered-component-docs.test.ts`、`watermark-component.test.ts`、`pro-editor-integration.test.ts`、`pro-renderers-bridge.test.ts` |

---

## 11. 变更记录

| 日期 | 版本 | 变更内容 | 触发依据 |
| --- | --- | --- | --- |
| 2026-12-31 | v1.0 | 首次定稿组件开发规范（`P-01`–`P-06`、`C-01`–`C-05`、`E-01`–`E-03`、`K-01`–`K-06`、`D-01`–`D-05`、`S-01`–`S-03`、`T-01`–`T-02`、`V-01`–`V-03`），明确「同步文档站」与「同步设计器系统组件」为强制交付项，并挂接自动守卫与规则文件 | `watermark` 组件开发全流程复盘与用户连续评审意见（标准注册扩充、禁 Block 旁路、`componentId` 动作关联、同步文档站、一次点击双 toast 修复） |
| 2026-12-31 | v1.1 | 新增定位总则与 `P-07`「水标原型定位：对齐是起点，机制完善与超越是主线」；修订 `P-04`（明确轨道 A 稳定的是外部 Schema 兼容基线而非内部机制冻结，内部机制随 Vamis 统一架构持续升级）与 `S-01`（差异节对增强/超越项按机制优势口径书写）；顺手修正 `P-04` 原引用的错误编号 `S-04`→`S-02`；同步更新 `AGENTS.md` 项目概述定位表述（既有规则编号零重排） | 用户 2026-12-31 明确战略定位：「amis 是 vamis 启动阶段的水标原型，vamis 在此基础上不断进行机制完善和超越」 |
| 2027-01-01 | v1.2 | 新增 `C-06`（容器型插槽/工具栏皮肤须处理 `.vamis-node` 块包装、FormItem 底间距与标签列、内部分宽控件默认宽度及靠右/竖向落点）与 `D-06`（可放 Schema 子节点的插槽字段必须入契约 `slots` 与 `resolveChildCollections`，禁止仅 `properties` `custom` 只读卡；含单对象 `key.0` 索引路径、`customField: json` 兜底、`panelChangeValue` 不注 `$$id` 边界与 `pnpm contract:plan` 同步）；§9.2 Checklist 增补 `D-06` 勾选项；同步 `component.mdc` 与 `lessons.mdc`（既有编号零重排） | `tabs` `toolbar` 支持「今日/本周/本月/本年」快捷区间 + 日期范围看板工具栏（用户 2027-01-01 提供 Ant Design Pro 看板截图需求）：复现确认 `toolbar` 只声明 `properties.custom` 导致只读卡、子节点零 `EditorNode`、无 `__editorPath`、大纲缺失、`addChild` 写入后返回 `null`，以及工具栏多项竖排堆叠和表单项底间距错位 |
