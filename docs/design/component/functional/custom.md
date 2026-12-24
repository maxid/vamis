# Custom 自定义 · `custom` 设计

> 状态：**进行中 90%** · 复杂度：**S 轻**
> 文档：[在线 API 手册](/components/custom) · Amis：`/zh-CN/components/custom`
> 盘点日期：2026-11-18；2026-12-24 补齐生命周期 JS 与双站验收。

## 0. 一页结论

Custom 已从「html/body 占位」升级为与 Amis 6.13.0 `Custom.tsx` 文档契约一致的 DOM / JS 逃生口：`html` 直通根节点，`onMount` / `onUpdate` / `onUnmount` 生命周期可用，`name` / `value` / `onChange` 接入表单，`props.env.notify` / `props.onAction` 走共享内核；字符串函数体只在 `env.trusted === true` 时编译。**不提供 Amis 内部 React 专用的 `props.render` / `renderChild`**，所以保持 90% · 进行中。

## 1. 边界与优先级（先读）

1. **html**：作者可信内容，`innerHTML` 直通；更新 `html` 会替换根节点内容。
2. **body**：Vamis 扩展；只在没有 `html` 时渲染子 schema，避免破坏 Amis 的 html 优先语义。
3. **信任边界**：函数值（JS 宿主直接传入）可用；字符串函数体需要 `env.trusted`；不信任的用户文本不得进入 `html`。
4. **包边界**：渲染器无 `<style>`、无 fetch；`props` 只暴露可移植字段。
5. **FormItem**：Amis Custom 不包 FormItem，`label` 不显示；Vamis 同一行为，`name` 仍可写值。

### 边界用例

- html / body / 空节点 / html 更新 / 不可信 html
- inline / wrapperComponent / className / style / id
- onMount / onUpdate / onUnmount，函数值与 trusted 字符串
- onChange 写值、表单提交、其他字段变化触发 onUpdate
- props.env.notify、props.onAction、onEvent 宿主事件
- 深色 / 375px 窄屏

## 2. 复杂度

- 等级：**S 轻**（Amis 235 行；Vamis 渲染器约 230 行 + core 钩子工具）。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| html | 根节点 innerHTML | 已接（更新会替换） |
| body | Vamis 扩展：无 html 时渲染 schema | 已接 |
| inline / wrapperComponent | 选择 span / div（Amis `wrapperComponent || inline ? 'span' : 'div'`） | 已接 |
| id / className / style | 落在根节点，不走 `.vamis-node` 包装 | 已接 |
| name / value / onChange | 表单字段读写，onChange 立即写入 | 已接 |
| onMount(dom,value,onChange,props) | 挂载后调用一次 | 已接 |
| onUpdate(dom,data,prevData,props) | 公共数据或 onUpdate 变化时调用（prevData 为快照） | 已接 |
| onUnmount(props) | 卸载前调用 | 已接 |
| props.env / props.onAction | 通知、请求、动作弹框等共享管线 | 已接 |
| props.render / renderChild | Amis React 内部渲染能力 | 非目标（未在 Amis 文档） |
| html 字符串模板 | 不按 `${}` 求值（对齐 Amis innerHTML 直通） | 保持 |

## 4. 架构

- `packages/vamis-core/src/utils/custom.ts`：`resolveCustomHook`（参数名、trusted 门、语法诊断原因）、`customWrapperTag`、`cloneCustomData`。
- `packages/vamis/src/renderers/rest/Custom.vue`：单根 `div`/`span`，通过 `:innerHTML` 绑定 html、`body` 用 `SchemaRenderer`；`useFieldValue` 读写表单；watch `[publicData, onUpdate]` 深比较触发 `onUpdate`；`useRendererApi` 处理 click/mouseenter/mouseleave。
- 注册：`registerRenderer({ type: 'custom', component: Custom, wrap: false })`，去掉 `.vamis-node` 外层以对齐 Amis 根节点结构。
- core 新增 `packages/vamis-core/__tests__/custom.test.ts` 8 条；SDK 新增 `packages/vamis-sdk/__tests__/custom-ui.test.ts` 5 条。

## 5. 安全边界

1. `html` 等价 Amis `dangerouslySetInnerHTML`，只允许可信作者内容。
2. 函数值由 JS 宿主直接传入，原样调用。
3. 字符串函数体 `new Function` 仅在 `env.trusted === true` 时编译；未受信任或语法错误跳过并 `env.onDiagnostic`；文档预览默认 trusted，SDK 默认关闭。
4. 钩子抛错隔离并写诊断，不中断渲染树。
5. 不提供 React 专用 `props.render`；`props.onAction` 只走共享 `runAction`。

## 5.1 与 Amis 源码的实测差异

- `onMount` 的 `value`：Amis `Custom.tsx:166-169` 读 `props.value`，但 Form 没给 Custom 注入；Vamis 按文档传 `name` 字段值（无 name 取 schema.value）。
- `onUpdate` 的 `dom`：Amis `Custom.tsx:146-148` 传 React ref 对象 `this.dom`（未 `.current`）；Vamis 按文档传真实 `HTMLElement`（浏览器实测 Amis 下 `dom.querySelector` 抛错）。
- `onChange`：Amis `Form.handleChange` 要求字符串 name；Vamis 省略 name 时回落到 schema.name，显式传 name 的写法一致。

## 6. 缺口

- Amis 完整 `RendererProps`（`render` / `store` / 内部事件 API）未复制，不属于文档主路径；后续若文档引入再补。
- 字符串函数体的 `trusted` 门是 Vamis 有意差异，不会移除。

## 7. 验收

- 双站浏览器实测（桌面 1440 / 375 × 浅 / 深）：见 [Custom 验证规格](../../../superpowers/specs/component/functional/2026-12-24-custom-dual-site-verify.md)。
- `pnpm typecheck` 0；相关测试通过。
- 文档属性 / 生命周期 / 安全边界 / 差异表已同步。

### 验收清单（文档核对：已完成）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page custom`
- [x] `pnpm compare --page custom --mobile`
- [x] 深色 / 375px 窄屏核对

---

返回 [组件设计索引](../README.md)
