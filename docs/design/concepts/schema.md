# Schema 配置与组件设计

> 状态：**进行中 95%** · 仍有诊断展示 / token 余项 · 对应站点：`/concepts/schema` · 源码：[website/src/concepts/schema.md](../../../website/src/concepts/schema.md)
> 盘点日期：2026-11-18。

## 0. 设计结论

Schema 页负责建立**节点树模型**：`type` 选渲染器，其余字段是组件属性，`page` 是唯一顶级节点。设计重点不是罗列属性，而是让作者理解“字符串→tpl、对象→type、数组→容器展开”的分派规则，以及 JSON/YAML/IR 共用一条运行时。

## 1. 边界与优先级

1. **type 分派**：未知 type 走诊断/占位，不白屏；`page` 只能顶级。
2. **属性语义**：字段名与 Amis 一致；`body` 字符串按 tpl，对象按 schema，数组展开。
3. **作者态**：JSON / YAML / IR 信封同管线；不教 YAML 专属能力。
4. **懒加载**：`LazyComponent` 是运行时机制，不另造 schema 字段。
5. **错误边界**：渲染异常进诊断，不炸整页。但**「能渲染出占位页」不等于「生成/编译成功」**：`compileIrToWidget` 对未实现 kind（以及缺 `schema`/`type` 的部分 `PageDef`）会返回带「尚未实现该 kind 的编译器」文案的占位 `page`（`packages/vamis-core/src/ir.ts`），这是运行时容错预览，AI/Pro 交付前检查必须把占位渲染视为失败而非交付成功（AI §2/§6.3/§5.2）。
6. **IR kind 边界与候选应用清单（AI §5.2 / Pro §6）**：`apiVersion: lcdp.ir/v1` 信封下，`LCDP_IR_KINDS` 枚举里存在 `kind`（如 `ActionDef`、`ViewDef`、`JobDef`、`ChartDef`）**不代表已有编译器**；当前 `compileIrToWidget` 实际有编译分支的是 `UiPage`（Vamis 扩展，widget 树放 `spec`）、`FormDef`、`TableDef` 与带 `spec.schema`/`spec.type` 的部分 `PageDef`（`PageDef` 无 schema 时也只出提示占位）。多页应用候选 `UiApplication`（页面引用、资源、词包、主题、权限）**尚未加入 `lcdp.ir/v1`，不是现有运行时 API**：多页阶段先核对 LCDP `PageDef`/`BizDef` 等既有语义，仅在现有结构不足时提出扩展；编译目标是现有 App 页面结构（`app.pages`）与 widget 树，并把清单版本、契约协议版本、目标包版本、应用修订号与模式版本独立演进。交付前必须阻止项目资产之外的引用、缺文件、重复路由、循环/重定向环与无法解析的参数（AI §5.2、Pro §4.4）。

## 2. 内容契约

- 首例必须是 `page` + `body` 字符串，再给 `type` 树。
- 必须解释 `body` 的三态；HTML 字符串不是默认安全通道。
- 至少给一份 YAML 对照；IR 只给最小信封，不展开全部字段。
- “组件树/布局”图与代码一致；不把 `page` 写成普通容器。
- 未知 type、缺 page、循环引用要有失败态说明。

## 3. 实现

- [SchemaRenderer](../../../packages/vamis-core/src/SchemaRenderer.vue)：type 解析、属性透传、错误边界。
- [register.ts](../../../packages/vamis/src/register.ts)：type 注册表。
- [pages.ts](../../../playground/src/docs/pages.ts)：站点 Markdown 加载。

## 4. 缺口

- TS `SchemaObject` 仍宽松，文档只能给主路径形状；AI 生成侧的 JSON Schema（2020-12）约束与本地语义校验器（拟议 `validateApplication`）尚未实现，不能用 TS 宽松类型充当生成正确性证明。
- 未知 type 的视觉占位与诊断文案未统一成设计 token。
- **多页应用 IR 编译器未实现（AI-03 / Pro-03 提案）**：`UiApplication` 只是候选名称、未进 `lcdp.ir/v1`；当前 `ir.ts` 只有 `UiPage`/`FormDef`/`TableDef`/部分 `PageDef` 编译，其他 kind 走占位页兼容返回。因此 AI/Pro 在 AI-03 前只交付单页普通 Schema（`page`）或基于现有 App `app.pages` 组合的页面（如 Pro-00 `createAdminApp`），不宣称 `UiApplication` 可直接运行。

## 5. 验收清单（文档核对：3 / 12）

- [x] 页面与运行时入口已定位
- [x] 节点三态/唯一 page 边界已盘点（`UiPage` 编译产物对应 `page` widget 树；`app` 为独立多页容器，不由 `UiApplication` 占位冒充）
- [ ] 示例 JSON/YAML/IR 三态一致
- [ ] 未知 type/缺 page 失败态可复现
- [ ] LazyComponent 示例可运行
- [ ] 桌面/移动/深色可读
- [ ] 相关组件/类型链接补齐
- [ ] 文档/生成侧补充「IR kind 枚举存在 ≠ 有编译器、占位页 ≠ 编译成功」说明后同步 `website/src/concepts/schema.md`

### AI / Pro 应用清单目标验收（AI §5.2 / Pro §6，AI-03 前不启用多页清单生成）

- [ ] 传入 `kind: 'UiApplication'` 或未实现 kind 时，交付校验器返回明确诊断并阻止交付（或明确声明仅作占位预览），绝不把 `compileIrToWidget` 的「尚未实现该 kind 的编译器」占位页当作成功产物交付；运行时直接 `embed` 普通兼容 Schema 不受影响。
- [ ] 编译到现有 App 前完成静态校验：页面 `ref` 必须在项目资产目录内且文件存在、路由 `path` 不重复、无循环依赖/重定向环、跨页参数可解析且目标页声明了该参数、资源与词包引用完整；任一失败不交付部分结果（与 `ProCompileError` 整次编译失败不交付一致）。
