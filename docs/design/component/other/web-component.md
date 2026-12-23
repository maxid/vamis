# WebComponent 自定义元素 · `web-component` 设计

> 状态：**进行中 80%** · 复杂度：**S 轻**
> 文档：[在线 API 手册](/components/web-component) · Amis：`/zh-CN/components/web-component`
> 盘点日期：2026-11-18；2026-12-24 补宿主 customElements 生命周期与自定义事件回写。

## 0. 一页结论

WebComponent 按 Amis 6.13.0 `WebComponent.tsx` 对齐 `tag`（默认 div）、`props` 转 attribute（字符串模板）、`body` 子 Schema；2026-12-24 补齐宿主 `customElements.define` 生命周期与自定义事件回写：属性在元素插入前通过指令写入（避开 Vue 对 `prefix` 等 Node 原属性的 property 推断），`connectedCallback` 可读到 props；卸载移除监听并触发 `disconnectedCallback`；`onEvent` 同名监听 DOM CustomEvent；`name` 绑定 `change` 回写数据域。

## 1. 边界与优先级（先读）

1. **tag**：默认 `div`；宿主自己 `customElements.define`；未注册标签仍画出标签与子节点。
2. **props**：`webComponentProps` 字符串模板（空结果回落原文）；`true` → 空 attribute，`false`/`null` 跳过；通过 `v-wc-attrs` 指令在 `created`（子节点挂载后、插入文档前）写入 attribute / 移除旧键。
3. **body**：`webComponentBody` 子节点，light DOM。
4. **生命周期**：挂载 → connectedCallback；卸载 → disconnectedCallback；`props` 更新时同步 attribute。
5. **事件**：`onEvent` 每个 key 在元素上加同名 `addEventListener`，`event.detail`（对象）合并进 `event.data`，非对象 detail 归 `event.data.value`；`name`（Vamis 扩展）额外监听 `change`，`detail.value ?? detail` 写回字段后再派发 Vamis `change`。
6. **包边界**：无 `<style>`、无 fetch；不代注册宿主元素。

### 边界用例

- 空/tag/props（字符串/true/false/对象）/body/非法 tag
- 自定义元素未注册 / 属性同名 Node 属性（prefix）
- connectedCallback 读 props / disconnectedCallback 清理
- 自定义事件 detail / 非对象 detail / name 回写 / onEvent 动作
- 窄屏/深色

## 2. 复杂度

- 等级：**S 轻**（Amis 71 行；Vamis WebComponent.vue 约 130 行）。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| tag/props/body | 元素 / 属性 / 子节点 | 已接（attribute 写入时机修正） |
| 宿主生命周期 | connected/disconnected | 已接（原生自定义元素 + 卸载清理） |
| 自定义事件 | onEvent 同名 DOM CustomEvent | 已接（Vamis 扩展） |
| name | change 回写数据域 | 已接（Vamis 扩展） |

## 4. 架构

- [`rest/WebComponent.vue`](../../../../packages/vamis/src/renderers/rest/WebComponent.vue)：tag/attrs 指令/事件桥接/body。
- [`web-component.ts`](../../../../packages/vamis-core/src/utils/web-component.ts)：tag/props/body 纯函数。
- `playground/src/docs/demo-elements.ts`：文档宿主示例元素 `vamis-doc-probe`（不属于运行时）。

## 5. 样式

- 无内建皮肤；宿主元素 / 文档宿主示例元素负责自身外观；包边界无 `<style>`。

## 6. 缺口

- 插槽映射（slot）未做（Amis 6.13.0 同样没有，非主路径）。
- `themeCss` / `wrapperCustomStyle` 归全局。

## 7. 验收

- tag/props/body/非法 tag/生命周期/事件回写/窄屏；双站浏览器证据见验证规格。

### 验收清单

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（自定义事件桥接为 Vamis 扩展，Amis 源码无）
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [ ] `pnpm compare --page web-component`（本轮以真实双站浏览器实测替代，见验证规格）
- [x] 深色 / 375px 窄屏核对

## 8. 后续

保持 attrs/body 与事件桥接；slot 映射单独立项。

---

返回 [组件设计索引](../README.md)
