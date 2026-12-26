# Types 类型文档设计

> 状态：**进行中** · 4 页主路径已核对；Definitions 已接，其余进度保持原值 · 覆盖 [website/src/types](../../../website/src/types) · 4 篇
> 盘点日期：2026-11-18。本文是站点文档域的设计，不替代各页正文。

## 0. 一页结论

Types 是作者/扩展者的**契约层**：API、ClassName、Definitions、SchemaNode。API / SchemaNode 92%，ClassName 70%；Definitions 已接浅解析、递归展开和诊断，可为 100%。文档核对不改变其它页的实现进度。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **字段名不改写**：API/ClassName/SchemaNode 字段与 Amis 同形；扩展只加新字段/IR kind。
2. **API 单一管线**：所有请求走 `requestApi`（normalize → sendOn → adaptor → cache → fetch → payload → adaptor → responseData）；渲染器禁止自己 fetch。
3. **ClassName 统一入口**：`resolveClassName` 支持字符串/对象/模板；`m:`/`pc:`/状态前缀；表单项 className 落标签。
4. **Definitions 顶级**：`definitions` 在各 Schema 顶级节点声明（Amis `App` 中当前页面 Schema 顶层定义优先于外层根定义，经 `resolveDefinitions` 链传递）；当前 Vamis 仅最外层根定义生效（`VamisRoot` 单次 `provideDefinitions`）。`$ref` 已按节点浅解析，本地字段覆盖、递归按需展开、未知引用诊断。Pro 要求的「页面级 `definitions` 就近覆盖+回退根、兄弟页不串用」尚未实现，AI/Pro 在此之前禁止生成依赖局部覆盖的页面（见 [definitions.md](definitions.md)）。
5. **SchemaNode 三态**：模板字符串 / Schema 对象 / SchemaArray；`false` 不渲染；字符串按 `tpl`。节点身份区分作者显式唯一 ID 与会话内 `$$id`（导出剥离），AI 跨保存索引与来源映射存于 Schema 之外（见 [schemanode.md](schemanode.md)）。
6. **TS 类型宽松**：`SchemaObject` 仍宽松，文档不要承诺穷尽联合类型；AI 生成视图可用 JSON Schema 约束候选输出，但生成时更严格不等于削弱运行时对旧配置的兼容读取。
7. **API 返回与缓存边界**：`data/status/msg` 与 `responseData/replaceData` 语义要写清，并说明当前 `defaultFetcher`/`normalizePayload` 不先查 HTTP 状态、不解释顶层 `code`；企业 `{code,msg,data}` 协议须经宿主 `env.fetcher` 显式声明成功码，受保护接口禁用未分区的模块级数字 `cache`（见 [api.md](api.md)）；GET initApi 不把域拼 query。

### 1.2 页面清单

| 页面 | 设计重点 | 自报 |
|---|---|---|
| [API](api.md) | 请求管线、方法、返回、适配器、GraphQL | 92% |
| [ClassName](classname.md) | resolveClassName、helper、状态/响应式前缀 | 70% |
| [Definitions](definitions.md) | 顶级 definitions、$ref、树形复用 | 100% |
| [SchemaNode](schemanode.md) | 模板/Schema/SchemaArray、false、数组展开 | 92% |

## 2. 文档契约

- 每页先给类型形状（TS/JSON Schema 片段），再给运行时行为，再给边界/未实现。
- API 页的每个阶段给一个可观察结果；不要把 Amis 源码函数名当 Vamis 实现。
- ClassName 页给“字符串/对象/模板”三例 + `m:`/`pc:` + 状态前缀；明确默认盒模型不需要 `w-full`。
- Definitions 页基本 / 递归用活示例，未知引用与无条件循环边界单独说明。
- SchemaNode 页给字符串→tpl、对象→type、数组→容器展开、false→不渲染四例。

## 3. 实现与数据流

- [requestApi](../../../packages/vamis-core/src/utils/api.ts)：API 管线与 `env.fetcher`。
- [resolveClassName](../../../packages/vamis-core/src)：class 解析；样式 helper 在 `@maxid-open-ui`。
- [SchemaRenderer](../../../packages/vamis-core/src/SchemaRenderer.vue)：SchemaNode 分派。
- [类型源](../../../website/src/types)：4 篇 + `website/nav.mjs` 的 `typeNav`。

```text
SchemaNode
  ├─ string → tpl
  ├─ object(type) → renderer
  ├─ array → container 展开
  └─ false → 不渲染
```

## 4. 当前缺口

- Definitions 已接根级 `$ref`；静态循环依赖图检测不在当前范围，递归需有停止条件；页面级 `definitions` 就近覆盖未实现（Pro §4.5 要求 AI/Pro 暂不生成依赖它的页面）。
- API 全局 `addApiRequestAdaptor`/`removeApiRequestAdaptor`/`addApiResponseAdaptor`/`removeApiResponseAdaptor` 与实例级请求/响应拦截器已落地（见 [api.md](api.md) §1 专节）；数字缓存已具备身份分区与失效清空（`ACL-01`），Blob `Content-Disposition` 文件名解析已接。剩余边界：默认 `defaultFetcher` 的 JSON/Blob 分支未先检查 HTTP 状态、`code` 业务码需显式 `createProtocolFetcher` 或宿主 fetcher 适配（默认 `defaultFetcher` 为兼容 Amis 保持原语义）。
- ClassName 其余组件 `xxxClassName` 消费点已补（2026-12-23）；hover 全矩阵仍按组件推进；样式契约区域（`themeCss` 键）与 `className` 字段的区分见 [classname.md](classname.md)。
- `SchemaObject` 类型仍宽松，无法靠 TS 穷尽校验；AI 节点持久身份索引、来源映射与局部 `definitions` 在对应提案阶段（AI-03/04、Pro-03）交付前保持未勾选门禁。

## 5. 验收清单（已核对）

- [x] website/src/types 4 篇与 typeNav 已定位
- [x] requestApi / resolveClassName / SchemaRenderer 已定位
- [x] 类型契约与运行时缺口已盘点
- [x] API 管线每阶段示例可运行
- [x] ClassName 三形态 + 前缀示例可运行
- [x] Definitions 示例标注未实现且不误导
- [x] SchemaNode 四态示例可运行
- [x] 页面活示例无 console error
- [x] 375px/深色下表格与代码块可读
- [x] `pnpm test`（API/类型相关）
- [x] `pnpm typecheck` 0（只改文档时说明未跑）
- [x] 交叉链接到 concepts/components 补齐

## 6. 后续

1. Definitions 已落地；后续新增嵌套容器时复用浅解析与行默认值，不深展开整棵递归树。
2. API P1 全局适配器仍标缺口；Blob 文件名解析已接。
3. 类型页与组件设计文档继续共享契约链接。
