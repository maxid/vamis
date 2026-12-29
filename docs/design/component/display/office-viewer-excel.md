# OfficeViewer Excel · `office-viewer-excel` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/office-viewer-excel) · Amis：`/zh-CN/components/office-viewer-excel`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档。

## 0. 一页结论

`office-viewer-excel` 是 Amis 文档页名，实际 schema `type` 仍为 `office-viewer`（同一 canonical / 同一实现单元，不建第二契约键）。共享 [OfficeViewer Word](./office-viewer) 的 `src`/`url`/`name`/`display`/`loading`/`enableVar`/`trackExpression` 与 `env.fetcher` arraybuffer / 销毁逻辑；`office-viewer@0.3.14` 按文件扩展名（`.xlsx`/`.csv`/`.tsv`）自动创建 `Excel` 实例，`excelOptions` 整体透传（`height` 默认 500、`showFormulaBar`、`showSheetTabBar`、`fontURL`、`showRowColHeaders` 等），随后 `await loadExcel()` 并渲染画布/公式栏/sheet 栏；桌面 2 示例 + 深色 + 375 移动与 compare 桌面/移动 **2/2** 已核。

## 1. 边界与优先级（先读）

1. **与 Word 同实现**：复用 `OfficeViewer.vue` / `office-preview.ts`，不复制第二套渲染器；type 仍 `office-viewer`。
2. **识别**：文件名/URL 扩展名交给 `office-viewer` 的 `createOfficeViewer` 自动判断 Word/Excel/CSV/TSV；`fileName` 来自 `src` 末段或 `{value,name}.name` 或 `name` 字段 File.name。
3. **Excel 配置**：`excelOptions` 作为 JSON 整体传入 `updateOptions({...excelOptions, data, evalVar})`；随后 `loadExcel()` 再 `render`；`display:false` 仍 `loadExcel()` 但不 `render`，保证下载/打印可用。
4. **样式**：`office-viewer/dist/office.css` 复制为 `office-viewer-host.css` 随动态 chunk 加载，承载 Excel 工具/公式栏/sheet 栏默认样式；SFC 无 `<style>`。
5. **包边界**：同 Word，无直接 fetch，不消费 `className/style`；`themeCss`/`wrapperCustomStyle` 未接（styles=[]）。

### 边界用例

- 空/`name` 空/`all.xlsx`/CSV/TSV 后缀识别
- 多 sheet 切换（`style` ↔ `condition_format`）
- `showSheetTabBar:false` / `showFormulaBar:false` 隐藏工具条
- 深色 / 375px 窄屏 / 字体映射 `fontURL`（宿主提供）

## 2. 复杂度

- 等级：**M 中**（Amis `office-viewer-excel` 文档 2 示例 + 库内置 Excel；Vamis 与 Word 共享 `OfficeViewer.vue` 491 行）。Amis 入口 `OfficeViewer.tsx` 396 行同源。

## 3. 契约

| 属性 / 能力 | 语义 | 现状 |
|---|---|---|
| `src` / `url` / `name` | 同 Word（xlsx/csv/tsv） | 已接 |
| `excelOptions` | Excel 渲染配置整体 JSON（height 默认 500、showFormulaBar/showSheetTabBar/fontURL/...） | 已接 |
| `display` / `loading` / `enableVar` / `trackExpression` | 同 Word 共享属性 | 已接 |
| 表格渲染 / 多 sheet | `office-viewer` Excel 画布、sheet 栏切换、公式栏 | 已接（库能力） |
| 动作 | `saveAs` / `print` 与 Word 共享 | 已接 |
| `scenarioType` / `value` / `data` / `defaultValue` | 非文档配置字段 | 不消费（NON_PROPERTY 记录） |

契约与 Word 共用 `OFFICE_VIEWER_PROPERTIES` **9** 项；locale **21** 键；`office-viewer-excel` 在契约入口保持 `absent`（仅文档页名）。

## 4. 架构

- 同 [OfficeViewer Word §4](./office-viewer#_4-架构)：`OfficeViewer.vue` 的 `Excel` 分支 `updateOptions(excelOptions...)` → `loadExcel()` → `render`。
- `office-viewer-host.css`：`office-viewer/dist/office.css` 原样；Vite 动态 chunk 引入。

## 5. 样式 / 盒模型

- `.ov-excel` 库皮肤：工具栏/公式栏/sheet 栏；`excelOptions.height` 默认 500（示例 1：wrapper/根 500，公式栏 34，canvas 434；示例 2 隐藏工具条时 canvas 500）。
- 深色模式沿用库输出与 `.vamis` 深色主题（截图与 Amis 一致）。
- 移动窄屏 canvas 按容器宽缩放为 311×434（示例 1）/311×500（示例 2），无横向溢出。

## 6. 当前状态与差异

- **已验证**：桌面浅色 2 示例 Vamis/Amis 均渲染：示例 1 sheet 栏含 `style condition_format table sparkline chart freeze image merge textbox`、工具条 `- 100% +`、canvas 762×434（Amis 764×434，宿主宽差 2px）；示例 2 `showSheetTabBar:false` `showFormulaBar:false` 无工具条/sheet 栏，canvas 500 高；点击 `style` sheet 后 active 切换、canvas 重绘（dataURL 长度 86438→81686）。
- **深色**：两站 0 pageerror，Excel 截图核对一致。
- **375 移动**：Vamis 2 例均渲染、无溢出（wrapper 311、canvas 311×434 / 311×500）；Amis 移动文档 1 例。
- **自动化**：SDK `office-viewer-ui.test.ts`（Excel `loadExcel`/`excelOptions` 断言）；编辑器 B-DispMedia 24 条通过；compare `--page office-viewer-excel` 桌面 **2/2**、移动 **2/2**。
- **可数差异**：① `office-viewer-excel` 不是独立 type（与 Amis 一致，仅文档别名）；② 字体不内置，缺字体通过 `fontURL` 宿主提供；③ `themeCss`/`wrapperCustomStyle` 未接；④ CSV/TSV 仅按文件名后缀识别（无内容嗅探）；⑤ 深色/字号差同 Word（compare 全局 16/24 vs 14/21、宿主宽 762 vs 764）。
- 对照：TODO **80%**（与 #126 同单元 Word/Excel 两行）；见 [完成验证规格](../../../superpowers/specs/component/display/2026-12-29-office-viewer-completion-verify.md)；证据 `.gstack/office-viewer-completion-verify-2026-12-29/`。

## 7. 验收

- 同 Word + Excel 专属：xlsx 识别、`loadExcel`、excelOptions 透传、sheet 切换、隐藏工具栏、移动窄屏。桌面 2 示例双站、深色、375 移动、compare 桌面/移动 2/2。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（office-viewer-excel 2 示例）
- [x] Vamis 共享 OfficeViewer / 编辑器面板 / 示例 xlsx 资产已定位
- [x] 复杂度、依赖、集成面已盘点（office-viewer 0.3.14）
- [x] schema 属性 / 默认值逐项核对（共享 9 属性）
- [x] 事件 / 动作逐项核对（shared saveAs/print）
- [x] 边界用例逐项核对（xlsx/隐藏工具条/sheet 切换/深色/375）
- [x] 组件页活示例运行、无 console error（浅/深/375，2 示例）
- [x] `pnpm test`（新增 SDK Excel 用例 + 相关 19 条 + 编辑器 24 条通过；全量见验证规格）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page office-viewer-excel` 桌面 2/2
- [x] `pnpm compare --page office-viewer-excel --mobile` 移动 2/2
- [x] 深色 / 375px 窄屏核对

## 8. 后续

- 可选：`themeCss`/`wrapperCustomStyle`、字体预置与 `fontURL` 校验提示、更多 CSV 编码/分隔符选项。

---

返回 [组件设计索引](../README.md)

> 2026-12-29 收口 10%→80%：同一 `office-viewer` canonical 借助 `office-viewer@0.3.14` 自动识别 xlsx/csv/tsv 渲染 Excel 画布/公式栏/sheet 切换，`excelOptions` 整体透传与 `loadExcel()`；桌面 2 示例/深色/375 移动双站核对，compare 桌面/移动 2/2；见 [完成验证规格](../../../superpowers/specs/component/display/2026-12-29-office-viewer-completion-verify.md)。
