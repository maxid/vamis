# Alert 提示 · `alert` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/alert) · Amis：`/zh-CN/components/alert`
> 盘点日期：2026-11-18；2026-12-24 补齐关闭事件并按 Amis 6.13.0 双站复核。

## 0. 一页结论

Alert 是级别提示条：`level` info/success/warning/danger、`title` / `body`、`actions`、`showIcon`、`showCloseButton`；视觉（12/400、22/20 行高、4×16 / 16 padding、四档 fill-10、neutral-text-2、关闭钮）对齐 Amis/cxd。关闭按钮点击先走共享事件管线派发 `close`，`preventDefault` 可阻止隐藏；不拦截时本地隐藏。

## 1. 边界与优先级（先读）

1. **level**：info/success/warning/danger；表达式；未知回落 info。
2. **内容**：title 字符串/Schema；body 节点；actions。
3. **图标**：showIcon 默认 false；icon 先 VAMIS 内置 SVG → URL → resolveIcon class；未写 icon 用 levelToFeedbackIcon。
4. **关闭**：showCloseButton；dispatch `close`（event.data 为当前数据域）→ `preventDefault` 则保持；否则 `open=false` 隐藏；不卸载整页。
5. **包边界**：无 `<style>`、无 fetch；图标链复用共享 VamisIcon/IconMark。

### 边界用例

- 四级别/表达式/未知
- title 字符串/Schema/空；body/actions
- showIcon/iconSrc/close（含 preventDefault）
- 窄屏 / 深色 / Font Awesome / URL icon

### 优先级

1. level/内容；2. 图标/关闭；3. 关闭事件；4. 深色/像素。

## 2. 复杂度

- 等级：**M 中**（Amis 109 行；Vamis Alert.vue 109 行）。依赖 alert/icon。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| level/title/body | 内容 | 已接（表达式/模板；title Schema） |
| showIcon/icon/iconClassName | 图标 | 已接；内置 SVG / URL / FA class |
| showCloseButton/closeButtonClassName | 关闭 | 已接；派发 `close` 事件 |
| actions | 操作 | 已接（数组/单 schema） |
| className | 根类名 | 已接（与 Amis 一致落 Alert 根） |

### 事件

| 事件 | 参数 | 语义 |
|---|---|---|
| close | 当前数据域 | 点击关闭按钮时派发；`preventDefault` 阻止隐藏（Vamis 扩展，Amis 源码只调 `onClose` prop） |

## 4. 架构

- [`Alert.vue`](../../../../packages/vamis/src/renderers/Alert.vue)：level/title/body/icon/close；`useRendererApi().dispatch('close')`。
- [`alert.ts`](../../../../packages/vamis-core/src/utils/alert.ts)：level/title/body/icon/actions 纯函数。

## 5. 样式

- 根字号 12 / 400；无标题 title/desc 24px 行高，有标题 title 22px / desc 20px。无标题 padding `4×16`，有标题 `16`，默认 margin-bottom `16`，radius `4`。文档示例按 Amis 补 `className: mb-1` / `mb-3`，实际边距 4 / 12。
- 四档背景使用 brand/success/warning/error fill-10，文字统一 neutral-text-2。图标槽 `16×24` flex 居中，16px SVG 上下各余 4px、右缝 8；关闭钮黑字 opacity 0.2 / hover 0.5。
- 深浅色沿用全局 token；`themeCss` / `wrapperCustomStyle` 走全局 CustomStyle 管道。

## 6. 缺口

- `themeCss` / `wrapperCustomStyle` 归全局皮肤管道（不单列组件缺口）。
- 深色全局色阶误差按验证规格差异表记录。

## 7. 验收

- level/内容/图标/关闭/close 事件/actions/窄屏/深色；真实双站对比证据见 `docs/superpowers/specs/component/other/2026-12-24-feedback-misc-verify.md`。

### 验收清单

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（close 走共享管线）
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [ ] `pnpm compare --page alert` 桌面 / 移动（本轮以真实双站浏览器实测替代，见验证规格）
- [x] 深色 / 375px 窄屏核对

## 8. 后续

`themeCss` 归全局任务；无其它功能缺口。

---

返回 [组件设计索引](../README.md)
