# Schema 内嵌渲染器 · `vamis`（`amis` 兼容别名）设计

> 状态：**进行中 80%** · 复杂度：**S 轻**
> 文档：[在线 API 手册](/components/amis) · Amis：`/zh-CN/components/amis`
> 盘点日期：2026-11-18；2026-12-24 补同 name 实时编辑与非法 JSON 诊断。

## 0. 一页结论

`type: vamis` 把数据/schema 字段里的一份 schema 交给 `SchemaRenderer` 内嵌渲染（Amis 对应 `type: amis`，Vamis 保留该别名）。Amis 58 行，Vamis core `utils/vamis-embed.ts` + `rest/VamisEmbed.vue`。2026-12-24 按 Amis `getPropValue(props) || schema` 对齐取值顺序（value → name → defaultValue → schema/body），支持 name 路径 / 纯变量；`form` + `editor` 同一 `name` 时随数据实时编辑；非法 JSON 调 `console.warn('amis value must be json string', e)` 并上报 `env.onDiagnostic`（renderer 级，含 path/raw/error），内层不渲染（与 Amis 一致）。

## 1. 边界与优先级（先读）

1. **内层 schema**：`resolveVamisEmbed()` → `{ inner, raw, invalid, error }`；无 inner 不渲染。
2. **取值顺序**：Amis `getPropValue`：`value` → `name`（数据域路径 / `${}`）→ `defaultValue` → falsy 回落 `schema`/`body`。
3. **props**：盖到内层对象；数组时每项合并。
4. **JSON 解析**：字符串 trim 后 `JSON.parse`；非对象 / 数组 / 解析失败 → invalid + error；`console.warn` + `reportDiagnostic(env)`（`type: 'renderer'`、path=name||'vamis'、detail.raw/name、error）。
5. **实时编辑**：不缓存内部值，直接随 `props.data` computed 重算；`editor` 通过 `useFieldValue` 250ms lazy 提交到 Form store → Form `extra-data` 更新 → 内嵌重渲染。
6. **包边界**：无 `<style>`、无 fetch；不引入外部 Amis / amisRequire。

### 边界用例

- 空 / 对象 / JSON 字符串 / 数组 / 嵌套 page/form
- value/name/defaultValue/schema 优先级
- 非法 JSON / 非对象 JSON / 空字符串
- 同 name 实时编辑 / 删除值回落 schema
- 窄屏 / 深色

## 2. 复杂度

- 等级：**S 轻**（Amis 58 行；Vamis 约 120 行）。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `schema` / `value` / `body` | 内层 schema | 已接（优先级对齐 Amis） |
| `name` | 数据域绑定（路径 / 纯变量） | 已接 |
| `defaultValue` | name 缺省回落 | 已接 |
| `props` | 向下覆盖 | 已接 |
| 非法 JSON 诊断 | console.warn + onDiagnostic | 已接（Amis 仅 warn） |
| 外部 Amis 运行时 | 不搬 amisRequire | 非目标 |

## 4. 架构

- [`rest/VamisEmbed.vue`](../../../../packages/vamis/src/renderers/rest/VamisEmbed.vue)：computed resolution + watch error（console.warn + reportDiagnostic）+ SchemaRenderer。
- [`vamis-embed.ts`](../../../../packages/vamis-core/src/utils/vamis-embed.ts)：resolveVamisEmbed（纯函数，含优先序与诊断）。
- [`Editor.vue`](../../../../packages/vamis/src/renderers/form/Editor.vue)：同 name 表单字段写入。

## 5. 样式

- 内层 schema 按自身样式渲染；外层无内建 DOM；深浅色随主题；`themeCss` 归全局。

## 6. 缺口

- 外部 Amis 运行时 / 跨版本兼容（非目标）；插槽/事件映射不适用。

## 7. 验收

- 内层 schema/优先序/空/非法 JSON/实时编辑/窄屏/深色；证据见验证规格。

### 验收清单

- [x] 上游入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（组件无对外事件/动作）
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [ ] `pnpm compare --page amis`（本轮以真实双站浏览器实测替代，见验证规格）
- [x] 深色 / 375px 窄屏核对

## 8. 后续

保持内嵌；不引入外部 Amis。

---

返回 [组件设计索引](../README.md)
