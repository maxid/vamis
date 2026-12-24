# Panel 面板 · `panel` 设计

> 状态：**进行中 80%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/panel) · Amis：`/zh-CN/components/panel`
> 盘点日期：2026-11-18；2026-12-22 逐章节双站核并收口。
> 验证规格：[Panel 逐章节双站核](../../../../docs/superpowers/specs/component/layout/2026-12-22-panel-dual-site-verify.md)

## 0. 一页结论

Panel 是**带标题/体/脚/操作的面板**，对齐 Amis 6.13.0 `Panel.tsx` / `_panel.scss` / `panel.md`：`title` / `header`（header 优先）、`body`、`footer`、`actions`、`affixFooter`、`collapsible`、`Panel--*` 色档、区域 `*ClassName`（替换默认皮肤类）、控制区类名、`subFormMode` / `subFormHorizontal`、`themeCss` / `wrapperCustomStyle`。2026-12-22 完成文档章节 + 源码字段的双站逐章核（桌面 / 375px × 浅 / 深色），剩余为可数的基础皮肤 / 全局 token 差异，见验证规格与 §6。

## 1. 边界与优先级（先读）

1. **区域**：header（优先）或 title、body、footer-wrap（actions + footer）、affixFooter。
2. **真假值**：对齐 Amis JSX 条件——`header` / `title` / `footer` / `affixFooter` 按 truthy 判定（空数组 truthy，`false` / `''` / `0` / `null` 不算）；`header` 存在时 title 不渲染、heading 不加 `is-collapsible`。
3. **body**：未折叠时**始终渲染** `Panel-body` 区域盒（无 body schema 也会有空盒，与 Amis 一致）；折叠只隐藏 body 与底栏。
4. **折叠**：`collapsible: true` 才显示箭头；箭头走 `VamisIcon down-arrow-bold`（inline SVG，基线 + `top: 0.125em` 对齐 Amis `svg.icon`）；`mobileUI && collapsible` 初始收起（Amis 构造函数）。
5. **底栏**：`actions` 按 `action.type || 'button'` 渲染；`actionsClassName` 替换默认底栏类；footer 同；`footerControlClassName` 在 footerWrap；`affixFooter` truthy 时 footerWrap sticky。
6. **子表单模式**：`subFormMode` / `subFormHorizontal` 经局部表单上下文覆盖 Panel 子树（无祖先 Form 也生效）；Amis 源码只传 body 子项，Vamis 局部上下文作用于整个 Panel 子树。
7. **包边界**：无 `<style>`、无 fetch；样式在 `@maxid-open/vamis-ui` 的 `styles.css`，皮肤走共享 CustomStyle 管道。

### 优先级

1. 区域/折叠/真假值；2. 标题/空态/箭头；3. 底栏/间距/affix/区域类；4. 子表单/色档/themeCss/深色/移动。

## 2. 复杂度

- 等级：**L 重**（Amis `Panel.tsx` 435 行；Vamis `Panel.vue` ~210 行 + core 纯函数 ~80 行）；依赖 `container` / `action` / `tpl`，表单子项走 FormItem。
- 风险：区域组合、真假值边界、默认类替换与 themeCss 权重、折叠图标行盒、移动端 `mobileUI` 初始态。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `title` / `header` | 标题 / 头部容器（header 优先） | 已接；truthy 判定 + header 不参与 collapsible |
| `body` | 内容容器（展开时始终有 body 盒） | 已接 |
| `footer` / `actions` | 底部容器 / 按钮区域（缺 type 按 button） | 已接；`footer: []` 也渲染 |
| `affixFooter` | 底栏 sticky（truthy） | 已接；`true` / `'always'` / truthy |
| `collapsible` | 标题栏折叠箭头 | 已接；Amis 源码有、文档表未列 |
| 区域 `*ClassName` | header/body/footer/actions 替换默认皮肤类；footerWrap 追加 | 已接（默认类 `.vamis-panel-*`） |
| 控制区类名 | `headerControlClassName` / `headerTitleControlClassName` / `bodyControlClassName` / `actionsControlClassName` | 已接；actions 控制类同落 footer |
| `subFormMode` / `subFormHorizontal` | 当前 Panel 子项布局 | 已接；独立 Panel 与 Form 内都生效 |
| `Panel--*` 色档 | primary / success / info / warning / danger / default | 已接；深浅色走语义 token |
| `themeCss` / `wrapperCustomStyle` | 根 + header/title/body/footerWrap | 已接共享 CustomStyle 管道（2026-12-20） |
| 移动端 Form 面板 | 走 Form chrome（`--panel-*` token） | 已接 |

## 4. 架构

- [`Panel.vue`](../../../../packages/vamis/src/renderers/Panel.vue)：区域渲染、折叠、上下文、CustomStyle 映射。
- [`panel.ts`](../../../../packages/vamis-core/src/utils/panel.ts)：`panelHeader` / `panelTitle` / `panelShowHeading` / `panelBody` / `panelFooter` / `panelFooterPresent` / `panelActions` / `panelAffixFooter` / `panelCollapsible` / `panelThemeClass`。
- [`formContext.ts`](../../../../packages/vamis/src/formContext.ts)：`FormLayoutKey` / `provideFormLayout` / `useFormLayout`，供 Panel / FieldSet / `ColumnFormScope` 局部布局覆盖。
- [`SchemaRenderer`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：子 schema 与 `.vamis-node` 包装；`className` 落包装层。

## 5. 样式

- `styles.css` Panel 段：`.vamis-panel-heading` / `.vamis-panel-body` / `.vamis-panel-footer` 默认皮肤类（作者 `*ClassName` 为空时使用，写了则替换）；`[data-vamis-panel*]` 只做定位与 actions / arrow 行为。
- `[data-vamis-panel]`：token 走 `--panel-*`、`--card`、`--border`、`--radius`、`--panel-shadow`；无 `<style>`。
- `[data-vamis-panel-arrow]`：`display: inline; vertical-align: baseline; position: relative; top: 0.125em; height: 1rem`，对齐 Amis `svg.icon`（`base/_normalize.scss`）与 `Panel-arrow` 旋转过渡；折叠时 `data-collapsed` 回正。
- actions 内所有按钮间距 `--panel-footer-button-gap`（对应 Amis `.Panel-btnToolbar .Button`）；footer 内相邻 `.vamis-node` 从第二个按钮起加间距（对应 Amis `.Panel-footer .Button + .Button`）。
- Panel body 内最后一个表单项去 `margin-bottom`（对齐 Amis `.Form-item:last-child`，Vamis 包装层特化）；默认字体 / 边线 / 深色 token 差异见验证规格 §5。

## 6. 与 Amis 的差异（完整表见验证规格）

- `className` 落 `.vamis-node` 包装层，`Panel--*` 色档拷到内层 `[data-vamis-panel]`；Amis 直接落 Panel 根。
- 深色全局 token：Vamis `--primary` 保留品牌色 `#2468f2`（Amis dark `#1677ff`），暗底画布 / 卡片面 / 边框 / 文字色阶均走 Vamis 既有深色档（`#182230` / `#202b3a` / `#46536a` / `#edf1f7` vs Amis `#070d14` / `#151c26` / `#5c6066` / `#f2f3f5`）。
- 375px 全局移动字号：Amis `16px / 24px` vs Vamis `14px / 21px`（移动端文本行高随之 +3px）；移动预览 iframe 内边距差导致 Panel 宽 333 vs 311（宿主）。
- 按钮默认皮肤由 `button` / `action` 组件提供：padding / box-shadow / gap / transition / vertical-align 与 Amis 6.13 cxd Button 存在既有差异（Panel 槽位与间距已对齐）。
- 计算样式零宽边框 / outline 颜色与 `align-items`、表单项 label 盒实现差异（无可见影响）。
- 子表单：Vamis 用局部上下文作用于整个 Panel 子树；Amis 只传 body 子项；水平表单项用 CSS grid vs Amis flex（label 盒高度为 flex stretch 差异）。

## 7. 验收

- [x] 标题/头部/body/footer/actions/折叠/affix/真假值边界
- [x] 区域类名替换默认皮肤类；控制区类名落点
- [x] `Panel--primary` 等五档色档浅 / 深色
- [x] `subFormMode` / `subFormHorizontal`（独立 Panel 与 Form 内）
- [x] `themeCss` / `wrapperCustomStyle` 根与区域（桌面 / 375px × 浅 / 深）
- [x] `pnpm typecheck` = 0；`pnpm test` 全量通过（core 12 条 Panel 纯函数、SDK 10 条 Panel DOM / 主题回归）
- [x] `pnpm compare --page panel` 桌面 / 移动 **8/8**（P0 0）
- [x] 真实双站浏览器：Amis 8888 与 Vamis 5173 文档页，同页 / 同 schema / 同状态，桌面 1350×1000 与各站移动预览（Amis `mobile.html` 375×500 / Vamis `preview-frame.html` 375×812），浅 / 深色；截图 + 计算样式证据在验证规格

## 8. 后续

剩余为已验证的可数差异（深色全局 token、Button 默认皮肤、375px 全局字号、移动预览宿主内边距、FormItem label 盒实现），不在 Panel 任务内改全局 token。后续如果推进 Panel 100%：先统一深色色阶 / Button 皮肤（跨组件，另开任务）；Panel 自身无未接 schema 字段。下一刀转看板下一项（Table `quickSaveApi` / `persistKey` 等）。

## 9. 验证规格路径

- [验证规格](../../../../docs/superpowers/specs/component/layout/2026-12-22-panel-dual-site-verify.md)

---

返回 [组件设计索引](../README.md)
