# Drawer 抽屉 · `drawer` 设计

> 状态：**进行中 95%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/drawer) · Amis：`/zh-CN/components/drawer`
> 盘点日期：2026-11-18；2026-12-22 双站核与像素收口。本文是研发设计文档；完整属性 / 事件 / 动作表以在线文档为准。

## 0. 一页结论

和 Dialog 一样，`type: drawer` 只是内嵌预览壳（34 行）；真正的抽屉由 `actionType: drawer` 打开、`OverlayHost` + `Sheet` 渲染。Drawer 的独特处是**方向/尺寸/遮罩/多级错位递减/可拖拽调整大小**；已接方向、尺寸、遮罩、开关、`close: true` / `close: name`、`actions` 与 `confirm`/`cancel` 事件；`resizable` 未接。视觉按 Amis 6.13 cxd `_drawer.scss` / `_components.scss` 对齐，浅/深 × 桌面/375 已双站核对（见验证规格）。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **打开入口**：`actionType: drawer` / `drawer` 动作打开；`type: drawer` 仅预览。
2. **方向/尺寸**：`position` 默认 right，支持 left/top/bottom；`size` 未写取 Amis UI 默认 `md`（≥576px 桌面 500px），显式 `size: ''` 落 400px 基准，xs/sm/md/lg/xl = 200/300/500/800/90%；width 仅 left/right、height 仅 top/bottom 的内联 style 生效。`<576px` 铺满视口。多级抽屉 ≥576px 从第 2 层起每层宽度/高度递减 20px（2–6 层）。
3. **遮罩/关闭**：`overlay` 默认 true；`showCloseButton` 默认 true；`closeOnEsc` / `closeOnOutside` 默认 false；点遮罩/Esc 可阻止。
4. **压栈/数据域**：与 Dialog 共用 ModalManager 语义的浮层压栈（`level = 打开时 dialogs.length + drawers.length + 1`）；全部打开的抽屉同时渲染，子层 merge 父层数据、写回各自 layer，关闭恢复上一层；顶层才响应 Esc/外点。
5. **可拖拽调整大小**：文档目标能力；当前未接，不能按属性表声称可用。
6. **移动端**：Amis `media-breakpoint-up(sm)` = `min-width: 576px` 才应用尺寸档与多级递减；`<576px` 四向抽屉宽高均为 100%（铺满视口），不要用 Dialog 的居中逻辑套抽屉。
7. **事件/动作**：`confirm` / `cancel` 派发到抽屉自身 `onEvent` 且尊重 `preventDefault`；`close: true` 关当前层、`close: "<name>"` 关指定外层；`actions` 自定义覆盖默认，`[]` 隐藏底栏。抽屉内 `form` 的 confirm 自动校验/提交仍未接。
8. **包边界**：无 `<style>`、无直接 fetch；Sheet/overlay token。

### 1.2 边界用例

- right/left/top/bottom × size 未写/显式空串/xs/sm/md/lg/xl
- width/height 自定义（只对应方向生效）、窄屏 <576px 铺满
- overlay true/false、showCloseButton false
- Esc/遮罩开/关
- 多级抽屉压栈、关闭恢复数据
- body 为 form：`mode: horizontal` / `wrapWithPanel: false` / 无默认提交（自动校验提交仍未接）
- actions 默认/自定义/[]
- 深色、长内容滚动、焦点归还
- resizable 未接的降级

### 1.3 优先级

1. 打开/关闭/压栈/数据域
2. 方向/尺寸/遮罩/关闭
3. 表单绑定与确认/取消
4. resizable / 移动端
5. 样式/深色

## 2. 复杂度

- 等级：**XL 特重**（Amis `Drawer.tsx` 1059 行；Vamis Drawer.vue 34 行 + OverlayHost/overlay）
- 依赖：`action`、`form`、`button`、`sheet`、`overlay`
- 风险：方向/尺寸组合、压栈、表单绑定跨文件

## 3. Amis 契约

### 3.1 入口

- 弹层：`actionType: drawer`（或 `drawer` 动作）
- 内嵌预览：`type: 'drawer'`
- Amis 渲染器：`packages/amis/src/renderers/Drawer.tsx`
- 在线文档：[Vamis `/components/drawer`](/components/drawer)

### 3.2 核心属性（摘要）

| 属性 | 语义 | 现状 |
|---|---|---|
| `position` | left/right/top/bottom | 已接，默认 right |
| `size` | xs/sm/md/lg/xl / 未写=md / 显式 `''`=400 | 已接（CSS 档位 + `drawerSize`/`overlayFrameStyle`） |
| `width` / `height` | 自定义尺寸 | 已接：width 只 left/right，height 只 top/bottom（内联 style，不加 max） |
| `overlay` | 遮罩 | 默认 true |
| `showCloseButton` | 关闭 X | 默认 true |
| `closeOnEsc` / `closeOnOutside` | 关闭方式 | 默认 false |
| `actions` | 底部按钮 | 默认取消(`close`)+确认(`confirm`)；自定义/`[]`/单按钮已接 |
| `data` | 抽屉数据 | merge 父层，关闭恢复 |
| `resizable` | 拖拽调整大小 | **未接**（不渲染 `.Drawer-resizeCtrl`，不可拖拽；文档明确标注） |
| `name` | 动作 close 指定外层 | 已接（`closeById` 按 id/name 关到目标层） |
| `feedback` / 表单提交 | 目标能力 | 未接（抽屉内 form 不自动提交/关闭） |

### 3.3 事件/动作

- `confirm`：派发顶层抽屉 `onEvent.confirm`（可 `preventDefault` 阻止关闭），随后关当前层；不提交 body 表单。
- `cancel` / `close`：派发 `onEvent.cancel`（可阻止），随后关当前层。
- X / Esc / 点外侧关闭同样派发 `cancel` 事件（`closeOnEsc` / `closeOnOutside` 默认 false，需显式 true）。
- 动作 `close: true` 在动作成功结束后关顶层（抽屉或对话框取栈顶 key 大者）；`close: "<name>"` 走 `closeById` 关到目标层。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`Drawer.vue`](../../../../packages/vamis/src/renderers/Drawer.vue) | 仅 `type: drawer` 内嵌预览 |
| [`OverlayHost.vue`](../../../../packages/vamis/src/OverlayHost.vue) | `v-for` 渲染全部抽屉层：Sheet、方向/尺寸/层级 data 属性、遮罩/Esc/关闭、关闭钮、SchemaRenderer |
| [`overlay.ts`](../../../../packages/vamis-core/src/overlay.ts) | 压栈/数据/关闭；layer `level`（总浮层栈计数） |
| [`actions/run.ts`](../../../../packages/vamis-core/src/actions/run.ts) | `drawer` / `closeDrawer` / `confirm` / `cancel` |
| [`drawer.ts`](../../../../packages/vamis-core/src/utils/drawer.ts) | position/size/title/body/actions 纯函数 |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | `--drawer-*` token + cxd Drawer 盒模型/像素规则（默认 md 500、四向、≥576 档位与 2–6 层每层 -20px、header 54/body ::before 24/footer 57、关闭钮 12×16） |
| [`SheetContent.vue`](../../../../packages/vamis-ui/src/ui/sheet/SheetContent.vue) | 新增 `overlayClass` 透传，供 Drawer 遮罩 0.6 收口（原语默认不变） |

### 4.2 数据流

```text
actionType: drawer
  → runAction('drawer') → overlay.openDrawer(schema, data)
  → OverlayHost: 为每个 drawer layer 渲染 Sheet；SchemaRenderer body/actions 用 layer.data；写回 setValueAt(layer.key)
  → confirm: dispatch drawer confirm 事件 → closeDrawerByKey(top.key)
  → cancel/close/X/Esc/outside: dispatch drawer cancel 事件 → closeDrawerByKey(layer.key)
```

- `openDrawer` 返回等待关闭结果的 Promise（`waitForAction` / `drawerResponse` 已接）；数据回写靠表单/动作。
- 多级抽屉全部保留在 DOM；子层叠加半透明遮罩，关闭顶层恢复父层数据与尺寸。
- 方向决定主尺寸：left/right 读 width（size 档），top/bottom 读 height；内联 width/height 仅对应方向生效。

## 5. 样式与边界

- 默认：`.vamis-drawer-panel` + `data-vamis-overlay="drawer"` / `data-vamis-drawer-side` / `-size` / `-level`；渲染器无 `<style>`。
- 盒模型对齐 Amis cxd：根 14px/21px、background `--drawer-bg`、四向定位与 120px 最小边、边框 `--colors-neutral-line-9`、阴影 10px 各向、header 16×24 内边距 + 1px line-10 底边（54px 高）、title 14/500/21、body 左右下 24 + `::before` 24 顶距、footer 12 内边距 + 1px 顶边（57px 高）+ side 特定按钮左/右间距、关闭钮 12×16 @ 12/16 偏移无 Tooltip、遮罩 rgba(0,0,0,.6) + 0.2s opacity。
- 尺寸/方向/遮罩/底栏走 token；深色使用全局 token（与 Amis dark 色阶差见验证规格差异表）。
- 窄屏 <576px 铺满视口；长内容滚动区在 body。
- 作者 `className` / `headerClassName` / `bodyClassName` / `footerClassName` 与 `themeCss` / `wrapperCustomStyle` 尚未接到浮层 Drawer（文档属性表未声称支持）。

## 6. 当前状态与缺口

- 已对齐并双站验证：position/size（含默认 md 与显式空串边界）/width/height/overlay/showCloseButton/closeOnEsc/closeOnOutside、多级错位递减、全部层同栈渲染与数据恢复、默认/自定义/空/单 `actions`、`close: true` / `close: "name"`、confirm/cancel 事件、遮罩与关闭钮像素、深色、375px。
- 缺口：`resizable` 未接（明确文档化）；抽屉内 form 的 confirm 自动校验提交 / `close: false` 未接；`className` 系列与 themeCss/wrapperCustomStyle 未接；深色/移动端字号存在全局 token 差（已列入验证规格差异表）。
- 对照：TODO 记录 drawer 主路径与 95%；验证规格 [2026-12-22-drawer-dual-site-verify.md](../../../superpowers/specs/component/feedback/2026-12-22-drawer-dual-site-verify.md)。

## 7. 验收计划与完成度

### 验收清单（文档核对：11 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] OverlayHost / overlay / drawer 工具已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（size 默认 md 500 / 显式空串 400、width/height 方向）
- [x] 事件 / 动作逐项核对（confirm/cancel 已派发且可 preventDefault；close: true / name；actions）
- [x] 边界用例逐项核对（多级、空/缺省 size、四向、无遮罩、无关闭钮、动作关闭）
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（Drawer 相关）
- [x] `pnpm typecheck` 0
- [ ] `pnpm compare --page drawer` 桌面（可选批次，见验证规格）
- [ ] `pnpm compare --page drawer --mobile`（可选批次，见验证规格）
- [x] 深色 / 375px 窄屏（双站浏览器实测）

### 验收重点

- 四个方向 × 尺寸
- 遮罩/Esc/关闭按钮
- 多级压栈与数据恢复
- body form 提交/取消
- resizable 缺口

## 8. 后续

1. 补 resizable（需定拖拽边界/最小尺寸/持久化、`.Drawer-resizeCtrl` 手柄）。
2. 抽屉内 form 确认走表单校验/提交与 `close: false` 边界（与 Dialog `submitDialogForm` 对齐）。
3. 浮层 Drawer 的 `className` / 区域类名、`themeCss` / `wrapperCustomStyle` 接入共享皮肤管道。

---

返回 [组件设计索引](../README.md)
