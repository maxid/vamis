# Vamis 组件缺口治理规则规格（真源、数据红线、AI 输入契约与双轨验收）

- 版本：1.0
- 日期：2026-12-30
- 模块：跨组件全局规则（`vamis-core` / `vamis` / `vamis-ui` / `vamis-pro` / `vamis-editor` 契约与注册边界）
- 状态：**规则提案，待评审与实施授权**（本轮仅交付规则规格与实施计划文档，未修改任何运行时、编辑器或编译器行为代码，未上调任何进度百分比）
- 核查基线：`dev` 分支 HEAD `a177de43`（工作区干净），Amis 对照仓 `../amis`（6.13.0 基准）
- 执行拆解计划：[组件缺口治理分批实施计划](../plans/2026-12-30-vamis-component-gap-remediation-plan.md)
- 关联上位与现行文档：
  - [AGENTS.md](../../../AGENTS.md)、`.cursor/rules/component.mdc`、`.cursor/rules/style.mdc`、`.cursor/rules/update-progress.mdc`、`.cursor/rules/packages.mdc`、`.cursor/rules/site.mdc`
  - [通用扩展点与架构完善设计规范](2026-12-28-vamis-extension-architecture-design.md)（v1.6，M1–M7、轨道 A/B 双轨验收）
  - [组件契约单一真源设计](2026-12-25-vamis-component-contract-single-source.md)（CC 主规格）
  - [组件契约的设计器配套规划](2026-12-29-vamis-designer-contract-support-plan.md)（D0–D3 门禁，状态：待评审未实施）
  - [Vamis Pro 业界共性能力提取与演进设计规划](2026-12-29-vamis-pro-industry-commonality-design.md)（v1.6，C1–C10、P-1~P-10 硬约束）
  - [组件 P0 TODO](2026-10-20-vamis-component-todo.md)（含「附录：侧栏没有、Vamis 已注册」）
  - 背景调研输入：Ant Design v6.7.5 全站 354 个 `LLMs.md` 目标文件分析、Vamis 必要组件缺口代码审计（存于 OpenViking `vamis` 项目目录）

> **适用读者**：后续实施组件缺口治理的编码者、评审者与验收者。本文只定义**不可违反的规则、边界与门禁判据**；具体批次任务、文件清单与勾选清单在配套实施计划中维护。

---

## 0. 审计复核结论与对前序口头建议的勘误（先读，防误导后续执行）

以下 4 条是对前序口头分析（组件缺口审计对话）的**正式勘误**。前序报告中的对应表述以本规格为准：

1. **`users-select` 与 `icon-picker` 并非「隐瞒假覆盖」，而是 TODO 附录已如实标注的 25%「精简」项，且不属于侧栏 155 项主表。**
   - 代码证据：`docs/superpowers/specs/2026-10-20-vamis-component-todo.md` 的 `## 附录：侧栏没有、Vamis 已注册` 明确列有 `users-select`（`精简：内置 3 个用户`，25%）与 `icon-picker / icon-select`（`精简：8 个字符图标`，25%）。它们不在 Amis 侧栏 155 项内，因此 `CONTEXT.md` 写「155 项全部 ≥80%、低于 80% 为 0」**没有口径漂移**。
   - 修正后的定性：它们是**已注册的侧栏外扩展项的能力补强**，而不是 155 项 Amis 主表未达标。实施验收走**轨道 B**（不套用 Amis 侧栏逐章节 `compare` 门禁），但 `UsersSelect.vue` 的「未传 `options` 默认填张三/李四/王五」与 `IconPicker.vue` 的「8 个 Unicode 符号冒充图标」作为**运行时质量与数据污染缺陷**仍必须消除。
2. **正式撤回前序口头建议中的「`valueType`（如 `money`/`percent`/`range`）第二套字段类型枚举」。**
   - 上位定稿依据：《Vamis Pro 业界共性能力提取与演进设计规划》v1.6 方向修订明确**废弃 Ant 式 `valueType`（`money`/`digit`/`formSet` 等）第二套字段类型枚举**，字段直接沿用 Vamis/Amis 原生控件 `type`、`options`、`validations` 词表。
   - 替代方案：扩充现有 `SAFE_COLUMN_TYPE_MAP` 白名单映射（`packages/vamis-pro/src/resource/fields.ts`）+ 编译期未知/不可安全映射 `type` 强校验（拒绝静默退纯文本）+ `display.list` / `columnProps.type` 显式逃生口 + 输入坐标回指。不新增任何 `valueType` 平行枚举。
3. **Pro-03 / Pro-04 / E-2 属未授权冻结项，本治理不得顺手解冻。**
   - 依据 `packages/vamis-pro/src/capabilities.ts` 的 `PRO_CAPABILITY_MANIFEST` 及 `CONTEXT.md` 后续计划：Pro-03（多页签隔离、LCDP `UiApplication` 清单、协同 `baseRevision` 修改）与 Pro-04（库预编译 ESM+d.ts 产物与 AI 交接评测）、E-2/Pro-02 未授权项均须用户**逐项显式授权**，未授权前保持 `planned` / `private: true` 与 `private` 边界不变。
   - 前序口头建议把「多页签 + `<KeepAlive>`」排进 Pro 近端批次，未核对 Pro-03 授权边界，现予以纠正：**本规则与计划默认不把多页签工作区/缓存列入实施范围，冻结项全部保持原状**。若未来仅需纯视图多页签而不碰 `baseRevision` 协同，也须单独立项向用户显式申请授权。
4. **关键字 grep 计数不能直接当「语义缺失清单」**，前序若干计数须按源码语义降级表述：
   - `Flex.vue` 顶层未映射 `gap`/`wrap`，但 `packages/vamis-core/src/SchemaRenderer.vue:312` 会统一应用 `schema.style`（`style: { gap, flexWrap }` 可生效）。因此 `flex` 缺的是**顶层声明式 `gap`/`wrap` 属性映射**（人体工学小缺口），不是「Flex 无法加间距/换行」。
   - `CRUD.vue` 与 `Table.vue` 的 `itemActions` 关键字计数差异（0 vs 5）不等于 Amis 语义差距：`../amis/packages/amis/src/renderers/CRUD.tsx` 中 `itemActions` 出现在 `itemBtns`（与 `selectedItems.length <= 1` 判断耦合）分支，而 Vamis `Table.vue` 的 `itemActions` 当前实现为 `v-if="hover && ..."` 悬浮浮层——**同名 prop 两边的实际语义未必一致**。同理 `affixRow`/`resizable`/`lazyRenderAfter` 在 Amis `CRUD.tsx` 直接引用为 0，需探针核实是否经 `...rest` 透传给内部 `Table`。治理前必须先做源码与浏览器探针（见 CR-21）。

---

## 1. 规则优先级与上位约束继承

当不同文档或历史口头表述发生冲突时，按以下顺序裁决；编码者不得自行放宽上位约束，遇冲突保持阻塞并提请用户拍板：

| 优先级（高→低） | 来源 | 本治理必须继承的核心结论 |
| --- | --- | --- |
| 1 | 用户当轮明确指令与授权范围 | 本轮授权范围仅「写规则和计划」；实施编码须另行授权；未要求不 `git commit` / `push` |
| 2 | 扩展架构规范 §0 上位原则与 D1–D6 定稿决策 | 后端/产品无关、高码为主模板复用设计器为辅、运行与生成解耦（纯 JSON/YAML 脱离模型与设计器可由 `VamisRoot` 与 `vamis.embed` 运行）、Amis 字段语义不改写、双轨验收、Block 参数统一在 `schema.props`、内置动作优先 + `env.actionHandlers` 兜底、模板防覆盖 |
| 3 | 本规则规格（评审通过后） | 本文件 CR-01～CR-24 的治理红线与机器门禁 |
| 4 | Pro 共性规划 v1.6（§3 P-1~P-10、§5.1、§8.2 非目标） | 废弃 Ant 式 `valueType`/`layoutType` 枚举、不引 `request` 函数 props 或 `actionRef`、不新造一批模仿竞品的运行时 `pro-*` type（纯函数预置编译为纯原生 Schema）、纯函数包根零 `.vue` 依赖 |
| 5 | CC 单一真源主规格、设计器配套规划（D0–D3 与 §6.1 DoD）、AI 前端创作设计（经 AI 负担评估定稿修正的三层阶梯与骨架托管/Eject 规则） | 组件契约与实现同置；`ComponentContract` 是能力真源；禁止 `custom` 只读降级冒充配套完成；骨架托管与显式 Eject 单向切换 |
| 6 | `AGENTS.md` 与 `.cursor/rules/*.mdc` | 包分工、样式四层 token、盒模型与组装容器 `div`、图标通道、统一 i18n、串行分批、收工三档、进度标尺 |

---

## 2. 治理规则正文（CR-01～CR-24，每条含机器门禁或核查方法）

### A 组：真源与契约同步（CR-01～CR-04）

| 编号 | 规则 | 门禁 / 核查方法 | 典型违反 |
| --- | --- | --- | --- |
| **CR-01 注册唯一真源** | Amis 兼容与内置渲染器只在 `packages/vamis/src/register.ts` 与 `extras/*.ts` 调 `registerRenderer` 声明；改后必须运行 `pnpm registry:gen` 重新生成 `renderer-defs.ts` 与 `renderer-loaders.ts`，保证全量注册（`register.ts`）与按需懒注册（`register-lazy.ts`）行为一致 | `pnpm test` 内注册表一致性守卫与 `registry:check`（若有）；`pnpm status -- --amis ../amis` 核对 type 名覆盖 | 手改 `renderer-defs.ts`；在另一个 `.ts` 文件里手写第二份 type 清单不同步 |
| **CR-02 新/改组件同步契约、词包与文档** | 新增或重做 `type` 必须同时具备：① 组件实现；② 组件旁 `ComponentContract`（`.meta.ts` 为纯 `.ts`，可经 `contracts` 纯出口供 editor 消费，不引 `.vue`）；③ 运行时词包 `.locale.ts`；④ `docs/design/component/<分类>/<type>.md` 长期设计；⑤ 组件增量规格 `docs/superpowers/specs/component/<分类>/YYYY-MM-DD-<type>-<topic>.md`（若改动 155 项侧栏进度口径才同步 TODO 主表，侧栏外附录项只改附录行） | 契约发现测试（`getComponentContract` `found`）；`contract:plan:check`（涉及已纳入 CCP 实施单元的契约时）；`spec-layout.test.ts`；设计文档索引链接检查 | 只写 `.vue` 不声明契约；设计文档与增量 spec 漏建或链接失效 |
| **CR-03 校验与补全消费真实注册表和契约，禁手写镜像表** | 运行时 type 存在性判断用 `vamis-core` 工厂已导出的 `hasRenderer(type)` / `resolveRenderer(type, schema)` / `getRenderers()` / `isFormItemType`（`packages/vamis-core/src/factory.ts`）；子节点与插槽遍历按真实 Schema 结构/契约槽位解析，禁止维护手写固定 `CHILD_SCHEMA_KEYS` 白名单数组（会漏掉 `pages`、`query`、`schema` 等嵌套槽）；Schema 合法性校验统一收口到 core `validateSchema`（`packages/vamis-core/src/schema-validate.ts`）单一引擎，禁止在 `vamis-pro` 另造第二套完整 Schema 校验器 | 针对 `pro-admin.pages[].schema`、`pro-page.query` 等嵌套位置放入非法 type 与合法 type 的正反双向单测；`grep` 确认 `validate-pro.ts` 不再持有硬编码全量 `type` 字符串数组（允许校验特定 Spec 字段语义的小枚举，但不替代组件注册表查询） | 在 `validate-pro.ts` 手写 `VAMIS_REGISTERED_TYPES` 字符串数组，新增渲染器后校验误报未知组件 |
| **CR-04 契约到设计器配套不得只读降级过关** | 本治理新增或重做的属性与动作，必须能在设计器真实面板中通过非只读控件编辑并回写 Schema（支持撤销/重做）。`custom` / `customField` 控件扩展必须对齐设计器配套规划 §4.4 的**控件适配器注册表**与契约 `editor` 字段（D1 方向），禁止在面板组装器里散落 `if (name === 'icon')` 硬编码分支 | 真实面板组装与编辑测试（含 A/B：开契约 vs 关契约、B→A→B 升级保真，复用 CC 测试夹具）；只读卡诊断中本批目标字段为 0 | 给契约写 `edit: 'custom'` 但白名单不放行，静默换成只读 JSON 卡却声称「面板已配套」 |

### B 组：诚实实现、数据与契约红线（CR-05～CR-08）

| 编号 | 规则 | 门禁 / 核查方法 | 典型违反 |
| --- | --- | --- | --- |
| **CR-05 运行包内零容忍假业务数据兜底** | 在 `packages/**` 生产源码中，任何表单/选择/数据展示控件在调用方未提供 `options`/`source`/`api` 且数据域无值时，**禁止**向表单值写入或伪造可供选择的业务记录（如默认人名、工号、手机号、组织名、金额）。允许的行为只有：① 正常空态（`placeholder.noData` 词包文案）；② 明确的「未配置数据源/选项」非侵入式提示或 `diagnostic` 上报。业务演示样例数据只允许出现在 `playground`、`website` 文档活示例和测试夹具中 | 单测断言：不传 `options`/`source` 挂载 `users-select` 等选择控件，字段 `value` 保持初始值（不被写入 `u1` 等假值），可选项列表为 0 条或显式空态；全包源码扫描生产路径无硬编码人名/业务记录兜底数组 | 漏传 `source` 时把 `{label:'张三',value:'u1'}` 作为可选项让用户选中提交到后端 |
| **CR-06 字段回写值与消费通道同源** | 控件的 `value` 格式必须是其下游消费者能直接解析的标准格式，不得为「看起来好看」造中间格式：<br>• `icon`/`rightIcon` 的值须能被 `@maxid-open/vamis-core` 的 `resolveIcon` 与 Vamis `resolveVamisIcon`（`packages/vamis/src/icon-registry.ts`）解析：Font Awesome class（遵循 `vendor`）、`registerIcon` 已注册命名图标键、图片 URL 或内联 `<svg>`；图标预览渲染必须复用 `resolveIcon`/`resolveVamisIcon`/`IconMark` 同一解析通道，与 `Icon.vue`、`Action.vue` 显示结果一致。<br>• 选择/字典值与 `options` 项的 `value` 严格同型（数字 `1` 不写成 `'1'`）。批量参数注入区分原值变量（`$ids`）与字符串插值（`'${id}'`） | 组件级 round-trip 测试：用 `icon-picker` 选出的每个图标值喂给 `type: 'icon'` 与 `action.icon`，实际渲染出非空 SVG/`<i>` 节点且 `icon` 值字符串与选项 `value` 全等；选择器提交 payload 值类型断言 | 选择器存 `★`（既不是 FA class 也不是 URL/SVG，下游 `Icon` 无法按 icon 通道正常显示） |
| **CR-07 进度、能力清单与类型声明诚实** | ① 进度百分比严格按 `update-progress.mdc` 标尺：占位 10–15%、精简 20–35%、主路径 40–70%、80% 必须整页逐章节双站核完且仅剩可数差异。侧栏外附录项进度只在 TODO 附录行维护，不混入侧栏 155 均值。② `PRO_CAPABILITY_MANIFEST` 的 `status` 与 `private` 必须与真实实现一致，未实现/未授权项保持 `planned`/`private` 原状。③ **TS 类型联合不得宽于运行时可执行集合**：如编译器只支持 `dialog`/`drawer` 就不在作者输入类型里宣称支持 `page`/`inline`。④ 文档/RAG 示例中出现的每个特性必须是**当前编译器实测可运行**的（实跑测试护航），未实现的草案特性不得进示例 | TS 类型与运行时负向测试互证（把类型允许的字面量喂编译器必须全部成功）；文档代码块实跑测试（参考 `pro-guide-code-blocks.test.ts` 机制）；`PRO_CAPABILITY_MANIFEST` 双向状态测试 | 类型声明 `'dialog' \| 'drawer' \| 'page' \| 'inline'` 导致 AI 生成 `'inline'` 后编译器抛 `UNSUPPORTED_PATTERN`；文档示例写未实现的 `when: { field, equals }` 让 AI 照抄报错 |
| **CR-08 重构不破坏公开 DOM / 样式契约锚点** | 收敛或抽取共享表格/容器内核时，必须保持既有公开根 class（`div.vamis-node` 与组件根 class）、CCP `styles` 契约声明的 selector、以及外部样式包依赖的公开 DOM 槽位稳定。若确需变更 DOM 层级或 selector，必须在增量设计文档列出「旧锚点 → 新锚点 → 契约迁移」映射，同步更新组件 `styles` 契约与样式表，并跑全量样式契约守卫与 Chromium 计算样式比对 | CCP 样式契约测试（逐 selector 在真实挂载 DOM 中命中且计算值符合）；`crud`/`table` 契约快照 diff 审查；双站验图对比 | 把 `CRUD` 的内部 `<table>` 换成另一套带新 class 的组件后，原作者的主题 CSS 和已迁移的 `styles` 契约选择器全部失效 |

### C 组：通用性、非入侵、包边界与样式/i18n（CR-09～CR-14）

| 编号 | 规则 | 门禁 / 核查方法 | 典型违反 |
| --- | --- | --- | --- |
| **CR-09 后端/业务无关与取数收口** | `packages/**` 源码保持 0 行业务系统专属接口路径、权限码、字典/组织数据源规则或客户词包（具体词包键翻译可入 locale，但数据源必须抽象通用）。渲染器只消费 `schema`/`data`/`env`，禁止组件内裸 `fetch`/`XMLHttpRequest`；所有远程请求经 `requestApi` / `env.fetcher` 收口并支持标准信封归一（`EnvelopeCodec`/`requestApi` `codeKey` 等配置） | `package-boundary` / 业务绑定扫描守卫；负向测试断言未配置 `api`/`source` 时**网络请求数为 0** | 在 `users-select` 内硬编码 `/api/system/users` 或写死「 xdmp 用户表」字段 |
| **CR-10 Schema 零函数与模板/表达式安全** | 交付与持久化的业务 Schema 为纯 JSON/YAML（无函数引用、无函数闭包、无未实例化模板占位）。交互逻辑写在渲染器源码、宿主适配器 `.tsx` 源码（可写闭包）或 `defineVamisBlock` 组件内；Schema 内事件与条件只用现有声明式表达式字符串与动作对象。字符串形式的 `editorDidMount` 等钩子仅当 `env.trusted === true` 才编译；模板默认 HTML 转义，`|raw` 等只在受信模式生效；自定义 `actionType` 遵循内置优先、未命中走实例级 `env.actionHandlers`（D2） | JSON 序列化 round-trip 测试（`JSON.parse(JSON.stringify(schema))` 深等）；非 `env.trusted` 下字符串函数字体编译拒绝测试；自定义动作分发优先级测试 | 在编译产物的 Schema 里塞 `(e) => ...` 函数导致 JSON 序列化丢逻辑 |
| **CR-11 包边界、纯函数出口与扩展机制唯一** | ① `vamis-ui` 不依赖 `vamis-core`；默认皮肤与 chrome 图标/SVG 资产归 `vamis-ui`，读 `schema`/`env` 的组件与渲染器归 `packages/vamis`；渲染器 `.vue` **不带 `<style>`**。<br>② `@maxid-open/vamis-core` 与 `@maxid-open/vamis` 对 Element Plus / antd / 外部 UI 库**零硬依赖**；外部组件库适配只做独立 workspace 包或宿主侧适配器（非入侵：不改 `node_modules`、不 patch-package、不 monkey-patch）。<br>③ 纯函数子出口（`vamis-core/template`、`schema-ops`、`envelope` 及 `vamis-pro` 包根纯函数）禁止 `import` `.vue` 或经含 `.vue` 的桶文件。<br>④ 扩展注册复用 `registerRenderer`、实例级 `:renderers`/`provideRendererScope`/`env.rendererResolver` 与 `defineVamisBlock`（C10/M1/M2），不建第二套注册表；组件解析走构建期静态 `import` 白名单 `Map`，禁止从 JSON 字符串路径动态 `import()` | `packages/vamis-core/__tests__/package-boundary.test.ts`（及包边界守卫）全过；构建产物闭包检查无越界依赖；`extension-consumer-sandbox` 或最小消费方挂载测试 | 为做图标选择器把 Font Awesome 图标库业务选择逻辑写进 `vamis-core`；纯函数 `.ts` 里 `import Foo from './Foo.vue'` |
| **CR-12 布局容器与默认自适应盒模型** | 新布局/组装容器根用 `div`（不用 landmark `header/aside/section` 当默认壳），作者 `className` 落在 `SchemaRenderer` 外层 `div.vamis-node`。默认自适应铺满容器（`width:100%; max-width:100%`），禁止写死 `max-w-3xl` 或固定 px 默认宽（仅作者显式 `size: xs\|sm\|md\|lg\|full` 或文档允许的场景才钉尺寸）。嵌套在 Form 内的表单壳降级为 `div` 且自带按钮 `type="button"`，不输出嵌套 `<form>` | 375px 移动视口与桌面视口盒模型实测不溢出；`component.mdc` 组装容器规则核对；DOM 标签断言 | `splitter` 默认给面板写死 `w-[300px]` 导致移动端溢出 |
| **CR-13 样式 token 四层引用、helper 共存与密度** | ① 严格四层单向引用：主题色阶 → 标尺 token（`--fontSize*`/`--borderRadius*`/`--text-*`/`--icon-*`/`--gap-*` 等）→ 组件 token → 选择器 `var()`。选择器只写 `var(--x)`，不写 hex、不写 px 字号、不写 `var(--x, #fff)` 兜底。<br>② 默认皮肤禁止用 Tailwind 工具类冒充组件 chrome（禁 `p-4`/`bg-card`/`rounded-md`/`text-sm` 当默认皮肤），用 token + `cva` 变体；禁运行时拼接动态 Tailwind 类名；禁 `cxd-` BEM 前缀；禁第三套视觉。<br>③ **新增 `gap`/`spacing` 属性默认值为 `undefined`（不输出 CSS）**：只在作者显式传入时才写 `:style`，防止与作者 `space-x-*`/`space-y-*` helper（Amis 盒模型 `margin-left`）叠加产生双倍间距（`style.mdc` 明令禁止同名 utility 两套叠加）。<br>④ 有固定行高/控件高/单元格 padding 的组件必须支持 `[data-density]`（紧凑/舒适）token 覆盖；作者 `size` 走 `--*-sm`/`--*-lg` 独立档位；涉及表格族时 `table`/`table2`/`crud`/`input-table` 同步支持，禁止只给一个接密度 | Chromium `getComputedStyle` 实测（浅/深主题、`[data-theme]`、`[data-density]` 切换）；`style.mdc` 标尺与皮肤守卫测试；CSS 静态检查无 hex/px 字号 | 给 `flex` 默认输出 `gap: 8px` 导致作者原有的 `space-x-4` 表单间距翻倍 |
| **CR-14 图标、i18n 与品牌规范** | ① `icon` 落到 `<i>`（Font Awesome 字形打进 `sdk.css`）/`<img>`（URL）/内联 SVG，**禁止用 CSS mask 画 `fa-*`**（`AGENTS.md` 与 `style.mdc` 明令）。<br>② i18n 统一走 core `registerLocalePack`/`makeTranslator`/`extendLocale(..., false)`（保留宿主覆盖），设计器外壳/公共控件文案用 `useEditorTranslate` 与稳定 `Editor.*` 键（`registerEditorLocales`），组件运行时文案归组件 `.locale.ts`；禁止私有翻译器、硬编码中文界面文案、初始化中文 env 覆盖宿主 locale。业务 `label`/`title`/选项 `value` 不翻译。<br>③ Mock/活示例/文档自称统一用 Vamis 品牌，禁出现 Amis 自称、`fex` 或 `amis.example` 假主机（兼容 type/事件名、入站 `/api/amis-mock/` 别名和真实图床地址可留） | 全量测试中的 `i18n` 守卫、Mock 品牌守卫全过；中英文切换（含组件运行时 `env.translate` 热切）与宿主覆盖测试；SDK `sdk.css` 构建后图标字形可用性检查 | 在组件模板写死 `'搜索图标'` 中文，英文 locale 下原样显示中文 |

### D 组：AI 输入契约与编译器规则（CR-15～CR-19）

> 背景依据：2026-12-29《Vamis / vamis-pro 对 AI 生成是否构成负担的实证评估》定稿口径（三层抽象阶梯：原生 DOM/CSS → Vamis/Amis 组件级 Schema → Pro 骨架级规格；骨架托管态与显式 Eject 单向切换；消除平行 DSL 与工程性负担）。

| 编号 | 规则 | 门禁 / 核查方法 | 典型违反 |
| --- | --- | --- | --- |
| **CR-15 禁止发明第二套 DSL、枚举与表达式语法** | ① 禁止 Ant 式 `valueType`（`money`/`digit` 等）与 `layoutType: ModalForm/DrawerForm/...` 竞品枚举。<br>② 禁止发明对象式条件语法（`when: { field, equals, and, or }`）或自造 `onSuccess: 'refreshList'` 平行动作语法；条件统一用 Amis 原生表达式字符串字段（`visibleOn`/`hiddenOn`/`disabledOn`/`requiredOn` 等）走现有 `@maxid-open/vamis-formula` 引擎。<br>③ URL 模板参数占位统一用 Amis `${id}` 语法，禁止 `${id}` 与 `{id}` 两套占位在同一包内并行（`ResourceApproveBinding.url` 的 `{id}` 须收敛对齐 `${id}`；兼容读取可平滑迁移但**AI 生成只输出 `${id}`**）。<br>④ 字段命名向 Amis 通用词对齐：标准 `page` 属性用 `subTitle`，不得把 `description` 改成唯一名再用 `rejectUnknown` 把传 `subTitle` 的用户/AI 直接拒死（兼容别名可映射，生成视图只推荐 `subTitle`） | 负向测试：`when` 对象或 `{id}` 占位在输入编译时给出精确到键路径的明确错误（提示改用原生表达式或 `${id}`）；`subTitle` 标准键可正常编译；`grep` 编译器源码无 `{id}` 专用正则残留于新生成路径 | `approve.url` 只认 `{id}` 导致 AI 写 `${id}` 报误导性的 `UNBOUND_OPERATION` |
| **CR-16 原生 `type` 分流白名单与显式展示逃生口** | 表单编辑控件 `type` 与列表只读列 `type` 继续沿用 Vamis/Amis 已注册原生 type 词表（不造新词）：<br>• 字典字段（`options`/`dict`）映射为 `mapping` 列；<br>• `SAFE_COLUMN_TYPE_MAP` 白名单把表单控件映射到对应的**已注册原生只读列 type**（现有 `input-number`→`number`、`input-color`→`color`、`input-date`/`date`/`native-date`→`date`、`input-datetime`/`datetime`→`datetime`；扩充时每个新值都必须先经 `hasRenderer` 验证为可独立只读展示的列类型）。<br>• 作者显式 `display.list` 优先；其次 `columnProps.type`（须为合法已注册列 type）。<br>• **禁止对不在白名单且无显式展示声明的非简单文本控件静默退化为「无 `type` 纯文本列」**（例如把 `switch` 静默变字符串 `true`）：要么在经审计扩充的白名单内显式映射，要么抛带输入 JSON Pointer 的编译错误并在错误说明中指引作者补 `display.list`（或显式 `columnProps.type`）。纯文本类（`input-text`/`textarea`）的纯文本列行为按 Amis `crud` 默认列规则核对后明确写死，不靠隐式 fallback | 映射表快照单测；白名单每个 value 调 `hasRenderer` 断言存在；`switch`/`select` 无 `options` 等边界输入的显式断言（按拍板结论：要么加入白名单显式映射，要么抛精确错误，绝不静默降级） | `input-selekt` 拼错后列里输出 `{"name":"status","label":"状态"}`（无 `type` 纯文本）而编译返回成功 |
| **CR-17 生成视图窄于兼容读取视图，且保留合法透传容器** | ① 运行时兼容读取（保留旧页面可用）与 AI 生成入口（严格 JSON Schema / 工具参数 / 推荐示例）分开定义：生成入口只暴露**唯一推荐写法**——消除互斥多写法（`crudSpec` 与 legacy `fields` 不同时出现；详情统一 `actions.detail`；批量删除统一固定一个词如 `batchRemove`；接口绑定固定一种结构如 `{ url, method }`；`presentation` 生成只给已支持值）。<br>② 导出供模型 Structured Output / function calling 的严格 **JSON Schema（2020-12）**：受控对象层声明 `properties`、`required`、`enum` 与 `additionalProperties: false`。<br>③ **保护设计内的开放透传容器**：`additionalProperties: false` 只加在 Spec 自身的受控键层，不能封死 `formProps`、`columnProps`、`display.list`、字典 `map` 等显式声明为 `Record` 的透传对象——这些键在 JSON Schema 中声明为 `type: 'object'`（允许额外键），同时运行时继续执行既有 `assertSafeData` 安全检查（拒绝函数、循环引用与原型污染键） | JSON Schema 元校验（Draft 2020-12 meta-schema 校验通过）；生成 Schema 驱动一轮真实编译 → 产物过 `validateSchema` 通过率测试；透传容器含合法 `label`/`className` 等键编译通过、含函数值拒绝测试 | 为追求严格把 `formProps` 也加 `additionalProperties: false` 导致所有组件特定属性透传全部失效 |
| **CR-18 编译期强校验与诊断坐标回指作者输入** | ① 输入编译入口直接校验 `field.type`、`presentation`、`url` 模板变量、互斥字段组合，拼错（如 `input-selekt`）立即抛出带稳定 `ProErrorCode` 的 `ProCompileError`，不等到产物渲染或后续手动跑 `validateProBindings` 才暴露。<br>② **诊断路径一律指向作者输入文档的 RFC 6901 JSON Pointer**（如 `/fields/2/type`、`/actions/update/presentation`、`/fields/0/formProps`），不得返回编译后展开 Schema 的坐标（如 `$.filter.body[0]`）。若复用 core `validateSchema` 检查展开后的 Schema（遵守 CR-03 单一引擎），必须通过编译器构建的**输入→输出来源映射**把展开坐标翻译回作者输入路径后再返回给调用方/AI | 精确断言错误的 `code` 与 `path` 等于预期输入 JSON Pointer 的单测；构造展开深层字段错误断言返回路径含 `/fields/i/...` 且绝不含输入中不存在的 `columns`/`filter.body` 键名 | 报错 `path: '$.columns[1].buttons[0]'` 让 AI 去输入 `ProCrudSpec` 里找根本不存在的 `columns` 键修改 |
| **CR-19 骨架托管与显式 Eject 单向真源；超纲走 Block/源码** | ① **骨架托管态**：Schema 存 `{ type: 'pro-resource', crudSpec }` 时 `crudSpec` 为唯一真源，内部展开的 `crud` 树为派生只读投影（不落库、不反推、不在设计器拆改内部节点后回写）。<br>② **显式 Eject 展开态**：需要骨架表达不了的内部结构时，一次性调用公开纯函数编译器把节点物化为普通 `{ type: 'crud', ... }` Schema 或导出源码；此后真源永久切为普通 Vamis Schema，后续修改只改普通 Schema，**禁止再拿旧 `crudSpec` 重编覆盖人工改动**（无三方合并）。<br>③ 非标准复杂交互（审批画布、拖拽看板、特殊复合联动）走 `defineVamisBlock` 源码业务 Block（参数统一 `schema.props`，窄 `propsSchema`/`events`/`actions` 契约）或宿主原生 Vue 源码薄壳，**不往 `Pro*Spec` 里持续添加条件、循环、表达式对象语法把它养成第二套 Amis** | 托管态编译纯函数确定性测试；Eject 后修改普通 Schema 不被运行时 `pro-resource` 重编覆盖的测试（若切 Eject 则节点 type 已变普通 `crud`）；Block 参数经 `schema.props` 读写测试 | 设计器手改了展开后的内部字段，第二轮 AI 拿 `crudSpec` 重跑编译把人工修改整页冲掉 |

### E 组：双轨验收、TDD 与收工纪律（CR-20～CR-24）

| 编号 | 规则 | 门禁 / 核查方法 | 典型违反 |
| --- | --- | --- | --- |
| **CR-20 轨道 A / 轨道 B 严格分流，不互相打回** | **轨道 A（Amis 兼容水位轨）**：适用于 Amis 侧栏 155 项内的 `type`（如 `crud`、`table`、`flex`）及 Amis 原生字段。字段名与语义不改写；进度、文档与 compare 遵循 `.cursor/rules/component.mdc`、`compare.mdc`、`update-progress.mdc`。触发条件满足时跑 `pnpm sdk:build` + `pnpm compare --page <type>`（窄屏加 `--mobile`），并做双站逐章节核对与 Chromium 计算样式/截图验收。<br>**轨道 B（自有扩展与侧栏外项轨）**：适用于侧栏外附录项（`users-select`、`icon-picker`/`icon-select`）、新增的自有扩展 `type`（如 `splitter`、`watermark`）、`pro-*` 自有契约及 Amis 原生不支持的扩展字段。行为可参考 Amis 非侧栏源码，但验收主线为**自身契约测试 + 交互/边界单测 + 键盘无障碍 + 桌面/375 移动/深色/密度/i18n + `VamisRoot` 与 `vamis.embed` 双入口一致运行**。凡与 Amis 水标存在偏离或 Amis 无对应项的扩展契约，在扩展架构规格 §8 豁免清单中显式登记，**不得被 `compare` 或 Amis 一致性口径反复打回**，其进度也不混入侧栏 155 统计 | 增量规格首行显式声明本批属「轨道 A」还是「轨道 B（附豁免条目说明）」；CI 中 compare 门禁用例范围不强行包含轨道 B 豁免字段；轨道 B 验收报告附双入口挂载与扩展测试命令输出 | 给新增的 `watermark` 强造一个不存在的 Amis 对照页去跑 `compare`；或拿轨道 B 豁免理由拒绝给 `crud` 原生 `itemActions` 做 Amis 对照 |
| **CR-21 探针与三方审计先行；断言级 RED→GREEN** | ① 任何涉及「名字相同但语义可能不同」或「两套实现收敛」（典型：`CRUD` 的 `itemActions` vs `Table` 的 `itemActions`、`CRUD` 透传哪些 `Table` 属性、`icon-select` 与 `icon-picker` 在 Amis 的差异）的任务，**必须先做只读探针**（精读 Amis `.tsx` 源码 + 必要时浏览器实测 Amis 行为），产出「Amis 语义 ↔ Vamis 现状 ↔ 目标契约」三方对照表写进增量设计文档，评审通过后再写实现代码。**禁止凭关键字 grep 计数直接派生施工任务**。<br>② 行为变更遵循断言级 RED → 最小实现 → GREEN：先写能真实失败在预期行为断言上的测试（不以 TS 编译失败或 import 不存在冒充行为 RED），再写最小实现转绿，最后补齐边界与负向用例 | 增量 spec 内含三方对照表与源码行号锚点；验收记录附每个行为的 RED 失败断言摘要与 GREEN 通过摘要（诚实记录偏差） | 看到 `Table.vue` 有 hover 浮层就直接把 `crud.itemActions` 也做成 hover 浮层，结果与 Amis `itemBtns` 行为不符 |
| **CR-22 串行施工粒度与并发工作区纪律** | 复杂度按 `.cursor/rules/component.mdc` 执行：XL/L 重（`crud`/`table`/`table2`/`crud2`/`form`/`chart`/`action` 及任何共享表格内核重构、大型编辑器重做）**一次严格 1 个切片串行**；M 中最多 2 个串行；S 轻 2–3 个串行。开工前 `git status` 检查工作区，存在他人/并发在途改动时不覆盖不 reset 他人文件；同一文件（如 `CRUD.vue`、`fields.ts`、`contracts.ts`）被多个任务触及则排队串行。未列入已批准计划范围的改动不擅自扩 scope | 每个批次任务卡声明切片复杂度等级与预计触及文件清单；`git diff --stat` 核对未越界改无关模块 | 同一批同时改 `CRUD.vue` 内核、重写 `users-select` 并顺便改全局主题 token |
| **CR-23 收工三档硬门禁** | **档 1（每刀必做）**：动过会被 `vue-tsc` 扫到的文件则 `pnpm typecheck` 必须为 **0**（非 0 不许声称完成、不许合入）；`CONTEXT.md` 只改「最近交付」一句与「后续计划」一条（同一事实禁止复制到多个段落）；动了可见 UI 就对本刀示例拍 Amis + Vamis（轨道 B 拍目标行为标准截图）并逐张查看。<br>**档 2（按需）**：内核纯函数/契约变更补单测；**新的**可复用根因才写 `.cursor/rules/lessons.mdc`（已有条目只追加触及处）；百分比或状态变了才改 TODO 对应行与设计文档/banner；增减 `type`/`alias` 才改「同步状态」覆盖数字。<br>**档 3（批次）**：该 `type` 告一段落、冲 80%、或改了探针能扫到的静态示例/全局 token 才 `pnpm sdk:build` + `pnpm compare --page <type>`；交互路径（悬浮操作、拖拽、保存后刷新）以双站真实交互验图为准，不拿静态 8/48 空跑充收工 | `pnpm typecheck` 退出码 0；`git diff CONTEXT.md` 审查无多段复制；证据截图/JSON 存 `/tmp/vamis-<batch>-verify/`（不进 git） | 为 10px 间距微调每刀都跑一遍全量 compare；把同一句进度同时贴进 CONTEXT 四个表格和 TODO 头部 |
| **CR-24 spec 目录布局与提交纪律** | 组件增量 spec 放 `docs/superpowers/specs/component/<分类>/`（分类仅限 `layout`/`functional`/`form`/`display`/`feedback`/`other`，命名 `YYYY-MM-DD-<type>-<topic>.md`）；`docs/superpowers/specs/` 根目录只放批准的跨组件全局规格，新增时同步把文件名按字典序加入 `packages/vamis-core/__tests__/spec-layout.test.ts` 的 `GLOBAL_SPECS`。执行计划放 `docs/superpowers/plans/`；计划中指向**尚未创建**的未来增量 spec 一律用纯文本/反引号路径注明「实施时新建」，不写成指向不存在文件的 Markdown 链接，待创建后再换真链接。若改动目录树先改 `README.md` 并核对 `AGENTS.md`（本治理不新增目录层级，不改 README 目录树）。未经用户当轮明确要求**不执行 `git commit`/`git push`**，严禁未授权云端 Agent/云端子代理 | `packages/vamis-core/__tests__/spec-layout.test.ts` 通过；新文档中所有相对 Markdown 链接指向真实存在文件（脚本自检）；回复末尾按 `<type>(<scope>): 中文说明` 给出建议 commit message 而不执行提交 | 把单个组件 spec 直接丢进 `specs/` 根目录导致 `spec-layout.test.ts` 红；在计划里写死一串不存在的 `.md` 超链接触发死链检查 |

---

## 3. 本次治理涉及对象的专项契约红线速查表

| 对象 | 轨道归属（勘误后） | 必须做到 | 严禁事项 | 核心验收锚点 |
| --- | --- | --- | --- | --- |
| `users-select`（附录项补强） | **轨道 B**（TODO 附录 25% 精简行；参考 Amis `UserSelect.tsx` 交互语义但不套侧栏 155 compare） | 去硬编码假人兜底（CR-05）；支持静态 `options` 与远程 `source`/`api`（经 `requestApi`）；值与 `options.value` 同型；受控 `name` 写回 Form 与校验、`disabled`/`readOnly`/`clearable`；无源时空态/诊断提示 | 硬编码 `/api/...` 用户接口；无源时默认填张三/李四/王五；继续只是无条件 `Select` 换壳但声称完成了「人员多栏选择」 | `VamisRoot` + `vamis.embed` 双入口挂载测试；表单提交 JSON 值断言；未配置源时网络请求 = 0、字段值无污染 |
| `icon-picker` / `icon-select` | **轨道 B**（TODO 附录 25% 行；`icon-picker` 与 `icon-select` 是否拆 canonical 由 Phase 1 前置探针按 Amis 差异拍板） | 用真实图标通道（`resolveVamisIcon`/`resolveIcon`/`IconMark`）预览与回写标准 icon 值（CR-06、CR-14）；vendor 来源用 Vamis 已打包 FA 图标与 `VAMIS_ICONS` 注册表（可扩展 `icons` 自定义项），禁运行时硬拉外部图标站字体；支持搜索、`clearable`、受控值、Form `static`/`disabled`；`icon-select` 若保留独立语义需有真实交互差异（如下拉浮层 vs 面板/弹层） | 默认 8 个 Unicode 字符 `★` 等；CSS mask 画 `fa-*`；各自拼一套 class 导致选完在 `Action` 上显示不出来 | 选中值喂 `icon` 渲染器与 `action` 按钮均真实出图；键盘方向键/Enter/Esc 可用；深浅主题与密度快照；设计器对应字段可真实编辑（CR-04） |
| 设计器 `icon` / `rightIcon` 属性字段 | 与 CC 主规格及设计器配套 D1 对齐（轨道 B 工具机制） | 优先通过契约 `editor` / 控件适配器注册表把 `icon`/`rightIcon` 映射到统一图标字段控件，使 Button/Nav/Icon/Avatar 等组件的设计器 `icon` 输入一次升级多处受益 | 在 `panelBody` / `buildPanelBody` / 面板插件里给每个组件各写一遍 `icon` 自定义面板代码 | 至少 Button(`action`)、`nav`、`icon` 三类组件面板均出现可交互图标控件且写回路径正确、支持撤销 |
| `crud` ↔ `table` 内核收敛 | **轨道 A 主体 + 探针确认的字段级划分**（Amis 原生字段走 A；Amis `crud` 不透传/不支持的扩展字段须显式声明轨道 B 或只做内部归一不对外宣称 Amis 原生字段） | 前置 Slice 0 三方探针（含 `itemActions` 的 `itemBtns` 真实语义与 DOM 位置、`affixRow`/`resizable`/`rowSpan` 是否经 `CRUD` 透传给内部 Table）；保持 CRUD 外层已有 `filterTogglable`、`columnsTogglable`/`persistKey`（存储格式 `{unToggledColumns, columnOrder}` 兼容）、`keepItemSelectionOnPageChange`、`interval`/`silentPolling` 轮询语义；遵守 CR-08 样式锚点 | 为统一而删掉 CRUD 外层能力（如跨页选中丢失、查询折叠失效）；把 `Table.vue` 的 hover 浮层直接冒充 Amis `itemActions` 语义；收敛后改变 `localStorage` 已存 key 格式导致老用户列配置失效 | `crud`/`table`/`table2`/`crud2`/`input-table` 全量单测 + 批次 `compare --page crud`（桌面/移动）；`persistKey` 旧 localStorage 数据读取兼容测试；样式契约 selector 全命中 |
| `flex` 增声明式 `gap` / `wrap` | **轨道 A 宿主组件 + 轨道 B 扩展字段**（Amis `flex` 原属性语义零改动，新增顶层字段属扩展） | `flexLayoutStyle`（`core/src/utils/flex.ts`）显式声明 `gap` 时输出 `gap`、`wrap` 映射 `flexWrap`；支持 `mobile.gap`/`mobile.wrap` 响应式覆盖（若 `mobile` 覆盖规则允许，实施时探针确认 `flexResolvedSchema` 行为）；默认 `undefined` 不输出 `gap`/`flex-wrap`（CR-13） | 默认加 `gap` 破坏既有 `space-x-*` helper 布局；改写 `direction`/`justify` 现有默认 `center` 等 Amis `defaultProps` 对齐值 | `flex` 既有测试与 `compare --page flex` 零回归；新属性单测（含数字 `8` 与字符串 `'8px'` 单位归一规则说明、未传时 style 键缺失） |
| `splitter`（新增 type） | **轨道 B 自有扩展**（分类 `layout`；注册新 `type` 后同步 `同步状态` 扩展 type 计数） | 纯容器组合子 Schema 节点（面板 `body`/`panels` 结构在增量设计中定稿并走契约 `slots`/结构描述）；Pointer Events `setPointerCapture` 拖拽 + 键盘方向键（`role="separator"` 与 `aria-*`）；尺寸百分比/像素受控与最小最大约束；移动端触控与禁用拖拽态；`vamis-ui` 皮肤 token、渲染器无 `<style>` | 写死 px 初始宽导致不自适应；拖拽时选中文本/页面横向滚动失控；建私有事件总线绕过 Form/Scope 数据域 | 键盘与鼠标双通道调尺寸单测/E2E；嵌套 Form 值不受卸载误清（设计面板显隐策略时说明）；`VamisRoot`/`vamis.embed` 一致 |
| `watermark`（新增 type） | **轨道 B 自有扩展**（分类建议 `display`，增量规格中说明理由；同步扩展 type 计数） | 容器包裹子 Schema + 绝对定位 `pointer-events: none` 水印层；文本支持模板变量（`filterTpl`）；Canvas 离屏生成平铺图，颜色/透明度走 token/变量（禁止 hex 硬编码在模板）；SSR/非浏览器环境（无 `document`/`canvas`）安全降级不抛错；文档写明 Teleport 到 `body` 的全局 Modal 层级高于页面内水印属预期语义 | 用深层 CSS 选择器污染全局或依赖宿主 `body` 背景；水印层拦截点击（`pointer-events` 未关）；在无 canvas 环境直接崩溃 | `VamisRoot` 挂载 DOM 与截图；点击穿透测试（水印下层按钮可点）；`pointer-events: none` 与 SSR 安全测试；深/浅主题截图 |
| `Skeleton` / `Empty` / `Result` / `Statistic` / `Typography` | 默认**不新增平行原子 type**（见 Phase 4 可选范围） | `Empty`/`Result`/`Statistic`/`Typography` 优先用 `vamis.template/v1` 模板与 `vamis-pro` 纯函数 preset 组合现有 `alert`/`card`/`property`/`tpl`/`words`/`sparkline` 提供；`Skeleton` 是否做独立轨道 B type 由 §5 拍板项决定 | 为对齐 antd 72 清单盲目新增 4–5 个低复用 `type` 制造维护与契约债 | 模板参数表单（第 0 档）与纯函数实例化测试；产物为普通原生 Schema 可在双入口直接渲染 |
| `vamis-pro` AI 输入契约收敛 | **轨道 B（`vamis-pro` 纯函数与编译内核）** | 落实 CR-15～CR-19；纯函数确定性、输入输出坐标回指、严格 JSON Schema（含对开放透传容器的保护）与文档示例实跑一致 | 引入 `valueType` 枚举、`when` 对象语法、`{id}` 占位；另建 `validateSchema` 平行校验引擎；把 `Pro*Spec` 扩成含循环/分支的全能 DSL | `vamis-pro` vitest 全过（含负向与坐标精确断言）；`pro` 文档代码块实跑测试全过；`PRO_CAPABILITY_MANIFEST` 守卫全过 |

---

## 4. 显式非目标与冻结清单（执行者不得擅自越界）

1. **未授权的 Pro 规划项**：Pro-03（多页签隔离、LCDP `UiApplication` 清单、协同 `baseRevision` 修改）、Pro-04（库预编译 ESM+d.ts 产物、空目录 `npm pack` tarball 消费验证与 AI 三入口交接评测）、E-2、Pro-02 未验收勾选项——**保持 `PRO_CAPABILITY_MANIFEST` 的 `planned` 与 `private` 字段原状**，除非用户当轮逐项显式授权。
2. **平行语法与竞品命名**：Ant 式 `valueType` 枚举、`ModalForm`/`DrawerForm`/`layoutType` 八形态枚举、`request` 函数 props、`actionRef`、`when`/`onSuccess` 对象式条件动作 DSL、`{id}` 占位符新写法。
3. **React 特有 API 的强行 `type` 化**：不为对齐 antd 72 名单而新建 `type: 'message'`、`type: 'notification'`、`type: 'config-provider'` 或 React 语义 `<App>` 包装节点（反馈走 `env.notify`/Action/ToastHost/ConfirmHost，配置走 `VamisRoot`/`VamisApp`）。
4. **纯装饰与低复用组件进内核**：`BorderBeam`（边框流光）等纯视觉装饰不进核心 `type`（需要时放主题 CSS）；`Mentions`、`FloatButton`/`BackTop`、`Tour`、`CountUp`、独立 `Empty`/`Result`/`Statistic`/`Typography` 默认不在本治理内新建 `type`（若未来立项按轨道 B 单独评审）。
5. **入侵与外部库耦合**：不改 `node_modules`、不打 `patch-package`、不 fork 组件库加 meta；不给 `vamis-core`/`vamis` 加 `antd`/`element-plus` 依赖。
6. **流程越权**：未授权 `git commit`/`git push`；未授权云端子代理或 Cloud Agent；未授权上调组件百分比、修改 CCP 验收勾选或 `PRO_CAPABILITY_MANIFEST` 状态。

---

## 5. 待用户评审拍板的选择题（给出推荐默认值，拍板前实施计划不启动对应子项）

| 编号 | 待拍板问题 | 推荐默认方案 | 备选方案 |
| --- | --- | --- | --- |
| Q1 | `splitter`、`watermark` 作为轨道 B 新 `type` 的名称与分类 | 直接用语义名 `splitter`（分类 `layout`）、`watermark`（分类 `display`），不加私有前缀；登记轨道 B 豁免并同步 `同步状态` 扩展 type 数 | 若担心与外部库组件名冲突，用宿主局部 `:renderers` 注册而不进全局 `register.ts`（但默认推荐进全局注册表以保 `vamis.embed` 可用） |
| Q2 | `icon-picker` 与 `icon-select` 是否拆成两个独立组件实现 | 先做 Phase 1 探针核 Amis `IconPicker.tsx` 与 `IconSelect.tsx` 差异：若只是一个弹层式/一个下拉式，则**共享一个图标选择内核组件** + 两个薄包装（各自 canonical 契约或明确共用边界），不再共用一个无条件玩具壳 | 若探针确认二者在 Amis 6.13 已高度同构，保留 `icon-select` 作为 `icon-picker` 的显式兼容别名（需同步 `同步状态` alias 口径说明） |
| Q3 | `Skeleton` 是否做独立 `skeleton` type | 本治理 Phase 4 前不做独立 type；优先用模板 + 现有 `loading`/`spinner` 覆盖。若确实需要骨架屏原语，再单独立轨道 B 轻量 `skeleton` type（`rows`/`avatar`/`title`/`loading`） | 直接在 `page`/`card`/`property` 上扩展 `skeletonLoading` 属性模式（需扩既有组件契约） |
| Q4 | `CRUD` 与 `Table` 收敛的技术形态 | **抽取共享表格内核子组件/ composable 供 `Table.vue` 与 `CRUD.vue` 共同组合**，同时保持各自公开根 class 与 CCP `styles` selector 锚点不变；分「纯抽取零行为变化 → 切 CRUD 到共享内核 → 按探针字段补齐」三小步 | 不抽新文件，仅把 `Table.vue` 已验证的列/行子渲染逻辑移植进 `CRUD.vue`（改动集中但长期仍有两份容器壳，不作为首选） |
| Q5 | 设计器 `icon` 字段控件是否依赖 D0/D1 设计器配套规划一起授权 | **推荐与 D0/D1 协同授权**：图标字段控件直接作为 D1 控件适配器注册表的一个适配器落地，最干净、不留临时面板分支 | 若 D0/D1 本轮不授权：Phase 1 只交付运行时 `icon-picker`/`icon-select` 本体与它们自身的面板契约，其他组件的 `icon` 属性换图标选择控件列入 D1 待办，不在旧面板架构里硬塞 |
