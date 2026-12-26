# Extend 扩展示例文档设计

> 状态：**进行中** · 5 页主路径已核对；i18n 主路径与 RTL 单独立项已落地 · 覆盖 [website/src/extend](../../../website/src/extend) · 5 篇
> 盘点日期：2026-11-19。本文是站点文档域的设计，不替代各页正文。

## 0. 一页结论

Extend 描述 Vamis 的**扩展边界**：自定义渲染器、编辑器、国际化、RTL、调试。实现进度自定义 55%、编辑器 80%（进行中，未宣称完整复刻 Amis Editor，见下表当前值）、国际化 90%、调试 100%；RTL 为 Vamis 扩展（Amis 6.13.0 无全局 RTL），文档核对与未接能力分别记录，不把 Amis 能力当成已交付。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **渲染器扩展**：`registerRenderer({ type, test, weight, isolateScope, component })`；组件只吃 `schema` / `data` / `env`。
2. **禁止直接 fetch**：请求走 `env.fetcher` / `requestApi`，或包在 `service`。
3. **两入口同一注册表**：Vue `VamisRoot` 与 JS SDK `vamis.registerRenderer` 必须同语义；SDK 不另做一套渲染器。
4. **编辑器只写业务 Schema、组件能力走契约**：选中节点回写 Amis 字段名，不发明平行配置；页面状态真源是业务 Schema，已迁移组件的能力真源是 `@maxid-open/vamis/contracts` 的组件契约（宿主显式插件元数据优先、`[]` 显式接管、未知协议不回落造能力），未迁移能力保留插件/legacy 回退；契约迁移不上调 Amis Editor 对齐百分比（见 [组件契约规格](../../superpowers/specs/2026-12-25-vamis-component-contract-single-source.md) 与 [编辑器设计](editor.md)）。没有插件市场，不按 amis-editor 验收；AI 协同修改与 Vamis Pro 交接按 [AI 规范（提案）](../../superpowers/specs/2026-12-26-vamis-ai-frontend-authoring-design.md)、[Pro 规范](../../superpowers/specs/2026-12-26-vamis-pro-design.md) 的未交付门禁执行，不承诺云端协作。
5. **i18n 分层与双通道**：组件能力元数据文案、组件运行时内置提示、编辑器工具文案（`Editor.*`）与应用业务词包四类归属分开，业务词包不进组件默认语言包；界面文案与业务 Schema 值分开（切语言不改事件名、`onEvent` 键、选项 `value` 与用户业务值）。`locale` / `registerLocale` / `replaceText` / schema 覆盖已接；组件语言资源用纯数据 `*.locale.ts` + `extendLocale(..., false)` 显式注册并保留宿主覆盖，其余组件运行时内置文案继续按契约抽取（Button/Action 的 `Action.runtime.failed` 兜底已在工作区接入 CC-04c 运行时词包助手并通过定向测试、规格 §13 与 CONTEXT 已回写待提交；其余内置提示尚未迁移，见 [国际化设计](i18n.md)）。
6. **调试品牌**：`enableVamisDebug` / `vamisDebug=1`；`schema.debug` 只显示表单域，不开启动作日志；诊断走 `env.onDiagnostic`。
7. **扩展不等于云端**：文档不承诺云端插件、远程加载组件。

### 1.2 页面清单

| 页面 | 设计重点 | 自报 |
|---|---|---|
| [自定义组件](custom.md) | registerRenderer、test/weight/isolateScope、SDK 注册 | 55% |
| [编辑器](editor.md) | 树/画布/SchemaRenderer 自驱面板与注册式专用控件、事件与外观构建器、区域 overlay 与占位、当前节点 YAML/JSON 源码 | 80%（进行中） |
| [国际化](i18n.md) | locale、内置文案、replaceText、dayjs 区域格式化 | 90% |
| [从右到左（RTL）](rtl.md) | direction 入口、逻辑属性、Teleport 浮层、组件影响面与 Amis 差异 | 单独立项已交付 |
| [调试](debug.md) | env/全局/URL 开关、诊断对象、日志分组、可视化 Debug 面板与数据链检查器 | 100% |

## 2. 文档契约

- 每个扩展点先给最小可运行代码，再给 API 表，再给“未实现/不要依赖”的明确段。
- 自定义组件示例必须展示 `schema`/`data`/`env` 三个入参，并强调无 fetch。
- 编辑器页区分“已接：树/画布/属性/Schema/撤销栈”与“未接：插件市场/协作”。
- i18n 页给出 Vue / SDK 可运行用法，并明确内置文案覆盖范围与回退规则。
- RTL 页给出 direction 入口、逻辑语义、已知边界与 Amis 6.13.0 无全局 RTL 的源码依据。
- 调试页给出三种开关的优先级与生产环境建议。

## 3. 实现与数据流

- [核心注册表](../../../packages/vamis-core/src)：`registerRenderer` / `SchemaRenderer` / 诊断。
- [Vamis 渲染器入口](../../../packages/vamis/src/index.ts)：注册表与公共 API。
- [编辑器包](../../../packages/vamis-editor/src)：树、属性面板、Schema 面板。
- [JS SDK](../../../packages/vamis-sdk/src)：`vamis.embed` / `vamis.registerRenderer`。
- [调试文档源](debug.md)：env / window / URL 三种开关。

```text
宿主 / SDK
  → registerRenderer 注册表
  → SchemaRenderer(type → component)
  → schema/data/env

编辑器
  → 选中节点
  → 属性面板
  → 回写 schema（Amis 字段名）
```

## 4. 运行时余项（不属于文档缺口）

- i18n 主路径、共享浮层/日期/确认弹框文案与 dayjs 区域格式化已接；剩余是 InputFile / CRUD / Table / Tree 族等组件内置文案（见 [剩余硬编码清单](i18n-hardcoded-inventory.md)）。RTL 单独立项已交付，见 [RTL 设计](rtl.md)。
- 编辑器插件协议、SchemaRenderer 自驱面板与 `registerRenderer` + `ValueHost` 专用控件、撤销/重做栈、当前节点源码（默认 YAML + JSON Tab 双格式同步）、激活区域占位与独立选中 overlay、API 800px 三页签高级设置、外观/事件构建器与四类快速构建向导已接；组件契约侧已落地 Button/Action 事件（含双语）、Button 四项基础属性与 `className` 样式 pilot 的契约解析/引用/自动收集/稳定 `__editorId`（部分在 `dev` 工作区），其余属性/样式/组件事件（CC-04b/c、P-ACT、CC-06）与 AI 协同修改（AI-04）仍未完成；完整动画引擎、完整 DSBuilder 拖拽、规则构建器等高级子系统及插件市场与协作仍未接，详见 [编辑器设计](editor.md)。
- 自定义组件已有错误边界与 SDK 同注册表；远程加载 / 插件市场不在范围。
- 调试的可视化 Debug 面板 / 数据链检查器、日志脱敏与表达式安全求值已接（Amis 的 MobX 内部状态检查不复制）。

## 5. 验收清单（已核对）

- [x] website/src/extend 5 篇与 extendNav（5 项）已定位
- [x] 注册表 / 编辑器 / SDK / 诊断源码已定位
- [x] 扩展点与未实现能力已盘点
- [x] `registerRenderer` 示例在 Vue 与 SDK 双入口跑通
- [x] 自定义组件无 fetch 约束有反例
- [x] 编辑器写回字段名与 Amis 一致
- [x] i18n 四条主路径与回退规则有 core / SDK 回归
- [x] 调试三种开关与诊断对象示例可运行
- [x] 页面活示例无 console error
- [x] 375px/深色下代码块与表格可读
- [x] 编辑器包测试 333/333、core 包边界 10/10 与 SDK 运行时消费定向测试 21/21 通过（本轮对当前工作区实测）
- [x] `pnpm typecheck` 0（本轮实测通过）

## 6. 后续

1. 新增扩展点时同时更新 Vue / SDK 双入口测试和失败态。
2. 继续抽取其他组件内置文案；样式 / 运行时进度以对应验证规格为准，不回改文档边界。
3. 保持 Amis 产品专用 React / amisRequire 代码不进入 Vamis 示例。
