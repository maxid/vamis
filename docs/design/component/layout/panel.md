# Panel 面板 · `panel` 设计

> 状态：**进行中 76%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/panel) · Amis：`/zh-CN/components/panel`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Panel 当前是**带标题/体/脚/操作的面板**：title/header、body、footer、actions、collapsible、affixFooter、区域 className、`Panel--*` 色档。themeCss / wrapperCustomStyle 经共享 CustomStyle 管道接入（2026-12-20）；移动端 Form 面板走 Form chrome。

## 1. 边界与优先级（先读）

1. **区域**：header（优先）或 title、body、footer-warp（actions+footer）、affixFooter。
2. **折叠**：collapsible 才显示箭头；折叠只隐藏 body/footer，不隐藏 header。
3. **showBody/showHeading**：schema 控制；空 body 不画空壳。
4. **title**：字符串模板或 SchemaNode；header 存在时 title 不画。
5. **区域 className**：header/body/footer/actions/footerWrap 各自作用，不互相污染。
6. **包边界**：无 `<style>`、无 fetch；panel token。

### 边界用例

- 空 title/header/body/footer/actions
- collapsible/affixFooter
- title SchemaNode/模板/空标题
- 区域 class/嵌套面板
- 窄屏/深色/`Panel--primary` 色档

### 优先级

1. 区域/折叠；2. 标题/空态；3. affix/class；4. 移动/深色。

## 2. 复杂度

- 等级：**L 重**（Amis 435 行；Vamis 130 行）；依赖 container/action/tpl。
- 风险：区域组合/折叠状态。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `title` / `header` | 标题 | 已接 |
| `body` / `footer` / `actions` | 区域 | 已接 |
| `collapsible` | 折叠 | 已接 |
| `affixFooter` | 底栏固定 | 已接 |
| 区域 className | 样式 | 已接 |
| 区域 control className | header/title/body/actions+footer | 已接 |
| `subFormMode` / `subFormHorizontal` | 当前 Panel 子项覆盖 | 已接 |
| `Panel--*` 色档 | 编辑器主题 class | 已接 |
| themeCss / wrapperCustomStyle | 根 + header/title/body/footer 区域 | 已接共享管道（2026-12-20） |

## 4. 架构

- [`Panel.vue`](../../../../packages/vamis/src/renderers/Panel.vue)：header/title/body/footer/actions/collapse。
- [`panel.ts`](../../../../packages/vamis-core/src/utils/panel.ts)：区域/显示/折叠纯函数。
- [`SchemaRenderer`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：子 schema。

## 5. 样式

- panel heading/body/footer/actions token；无 `<style>`；移动端 Form 面板已走 Form chrome。`Panel--primary` 等色档拷到内层 `[data-vamis-panel]`，选择器只 `var()`。
- themeCss / wrapperCustomStyle 由共享管道按 Amis Panel.tsx classNames 落根与各区域；header 权重后缀用 `[data-vamis-panel-heading]` 等价 Amis `.cxd-Panel-heading`。

## 6. 缺口

themeCss / wrapperCustomStyle 已接共享管道（2026-12-20）。色档与深色默认皮已核；其余章节未逐章节双站核完，保持 76%。

## 7. 验收

- 区域/折叠/affix/空态/嵌套/窄屏；未接不误标。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（Amis 本页无独立事件/动作表）
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page <type>` 桌面
- [x] `pnpm compare --page <type> --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

继续剩余章节双站核；themeCss / wrapperCustomStyle 已接共享管道（2026-12-20）。

---

返回 [组件设计索引](../README.md)
