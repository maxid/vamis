# 自定义组件设计

> 状态：**进行中 55%** · Amis 核对：custom-sdk 主路径 + Vamis 源码 / SDK 示例 · 对应站点：`/extend/custom` · 源码：[website/src/extend/custom.md](../../../website/src/extend/custom.md)

## 0. 设计结论

自定义组件页定义**注册器扩展点**：`registerRenderer({ type, test, weight, isolateScope, component })`。设计重点不是示例组件，而是注册优先级、隔离域、双入口一致性和错误边界。

## 1. 边界与优先级

1. **注册键**：`type` 精确匹配；`test` 正则/权重决定冲突优先级。
2. **隔离域**：`isolateScope` 影响数据域可见性，默认 false；不能拿它替代安全隔离。
3. **渲染器入参（非 `ComponentContract` 能力契约）**：自定义渲染器的 Vue 入参为 `props` 收 `schema` / `data`、`env` 用 `useEnv()` 注入；禁止直接 fetch，请求走统一 API 管线。注意术语区分：本节的「入参契约」是渲染器 props 约定，而 [组件契约单一真源](../../superpowers/specs/2026-12-25-vamis-component-contract-single-source.md) 的「组件能力契约」指同置 `*.meta.ts` 声明属性/样式/事件/专有动作（`@maxid-open/vamis/contracts`）的能力元数据。
   - 自定义渲染器/宿主插件与能力契约的关系（CC §4.1、AI §1.2）：自定义组件默认 `getComponentContract` 返回 `absent`（无内建契约），不报错、不冒充内建组件；其面板字段与事件由**宿主显式 `EditorPlugin` 元数据**（`panelBody`、`events`、`actions` 或动态函数）提供。带 `test` / `weight` 动态匹配或宿主重注册的 type，运行时匹配以实际 renderer 与插件声明为准，**不能因名字近似就套用内建契约**；宿主未声明某能力不等于能力存在，AI/校验器对 `absent` 的自定义组件只使用宿主显式声明的能力，未声明时给待确认或诊断，不生成猜测字段。
4. **双入口**：Vue `registerRenderer` 与 SDK `vamis.registerRenderer` 同注册表。
5. **懒加载**：重组件用 LazyComponent 包，不改变注册协议。
6. **错误**：渲染异常进诊断；插件市场/远程加载不在本期。

## 2. 内容契约

- 首例最小 `hello` 组件，必须给 schema 使用例。
- 注册表按 type/test/weight 讲冲突；给覆盖顺序。
- 明确“不要 fetch / 不要 amisRequire”。
- 表单校验扩展单独小节，不混在渲染器注册。
- 失败态：未注册 type、重复 type、组件抛错。

## 3. 实现

- [registerRenderer](../../../packages/vamis-core/src/index.ts)：注册表与类型。
- [SchemaRenderer](../../../packages/vamis-core/src/SchemaRenderer.vue)：查找/渲染/错误边界。
- [SDK index](../../../packages/vamis-sdk/src/index.ts)：`vamis.registerRenderer`。

## 4. 缺口

- 重复 type/权重冲突的提示未统一。
- 插件市场 / 远程加载不在范围；渲染错误边界与 `env.onDiagnostic` 已接。

## 5. 验收清单（已核对）

- [x] 注册协议/优先级/双入口已盘点
- [x] registerRenderer/SchemaRenderer/SDK 已定位
- [x] hello 示例在 Vue 与 SDK 双入口跑通
- [x] type/test/weight 冲突示例可复现
- [x] 无 fetch 约束与反例
- [x] 未注册/重复/抛错失败态可复现
- [x] 与 concepts/schema、start/sdk 互链
