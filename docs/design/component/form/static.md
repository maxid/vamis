# Static 静态展示 · `static` 设计

> 状态：**已完成 100%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/static) · Amis：`/zh-CN/components/form/static`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Static 是表单里的静态值/子组件展示：name/value/text/tpl、static-xxx 泛型、popOver、copyable（共享 `CopyableHost`）、quickEdit（共享 `QuickEditHost`）。`themeCss` 是工厂级 HOC，不是本页专属缺口。

## 1. 边界与优先级（先读）

1. **取值**：form 值优先，其次 data，最后 schema.value；name 路径。
2. **子类型**：`static-xxx` → xxx；无后缀 tpl 走 tpl，否则 plain。
3. **text/tpl**：text 优先模板；tpl 走 Tpl；对象 JSON.stringify。
4. **copyable/popOver/quickEdit**：复制走共享 `CopyableHost`（Amis `HocCopyable`：`vamis-field--copyable` + `vamis-field-copy-btn`、默认 copy SVG、`Copyable.tip` 文案）；popOver 包内容；quickEdit 走共享 Host（铅笔 + PopOver，inline 直接换控件）。
5. **包边界**：无 `<style>`、无 fetch；chrome 图标走 `VamisIcon`。

### 边界用例

- 空/字符串/对象/数组/form/data/schema.value
- text/tpl/static-xxx/Schema 子组件
- copyable/popOver/quickEdit（true / `{type:number}` / inline / saveImmediately.api）
- 深色/窄屏

### 优先级

1. 取值/子类型；2. text/tpl；3. copy/popOver；4. quickEdit。

## 2. 复杂度

- 等级：**L 重**（Amis 236 行 + QuickEdit HOC）；依赖 tpl/popOver/icon/QuickEditHost。
- 风险：取值优先级/子类型映射；浮层不要套父 Form。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| name/value | 值 | 已接 |
| text/tpl | 展示 | 已接 |
| static-xxx | 子类型 | 已接 |
| copyable/popOver | 附属 | 已接 |
| quickEdit | 快速编辑 | 已接 `QuickEditHost` |

## 4. 架构

- [`form/Static.vue`](../../../../packages/vamis/src/renderers/form/Static.vue)：取值/子类型/Tpl/popOver；`QuickEditHost` 包在 PopOver 外、`CopyableHost` 包内容（Amis `@QuickEdit() @PopOver @Copyable()` 同一层顺序）。`static-xxx`（含 `static-image` / `static-date`）一律走本渲染器，子件用 `type: image` / `date` / `images`，不要再精确注册一份壳。
- [`QuickEditHost.vue`](../../../../packages/vamis/src/renderers/QuickEditHost.vue) / [`QuickEditPane.vue`](../../../../packages/vamis/src/renderers/QuickEditPane.vue)：对齐 Amis `@QuickEdit()`。Pane `provideQuickEditDraft` + 独立 ValueHost，确认才写回。
- [`CopyableHost.vue`](../../../../packages/vamis/src/renderers/CopyableHost.vue)：对齐 Amis `HocCopyable`。`copyable: true` 默认 `${name | raw}`，对象可配 `content` / `tooltip` / `icon`；内容为空时与 Amis 一样不画按钮；剪贴板统一 `copyToClipboard`。
- [`tpl`](../display/tpl.md)/[`PopOver`](../functional/popover.md)：渲染。
- [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue)：label/校验。

## 5. 样式

- static 文本/复制/图标 token（共享 `.vamis-field-copy-btn`：inline-block、margin-left 4、`--icon-color`、14/21 行盒）；quickEdit 走 `--quick-edit-*` + `--popover-layer-*`；无 `<style>`。

## 6. 缺口

无本页专属缺口。Table / CRUD 单元格已迁同一 `QuickEditHost` 与 `CopyableHost`。`themeCss` 全局。

## 7. 验收

- 取值/子类型/text/tpl/copy/popOver/quickEdit/空。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page <type>` 桌面
- [x] `pnpm compare --page <type> --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

已把 Table / CRUD 迁到同一 `QuickEditHost` 与 `CopyableHost`（2026-12-22）；后续统一走共享 Host，不再回退私有编辑器。
