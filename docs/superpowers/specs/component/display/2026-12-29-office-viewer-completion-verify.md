# OfficeViewer（Word + Excel）完成验证（2026-12-29）

> 组件：`office-viewer`（#126 Word / #127 Excel，共享唯一 canonical）
> 状态：**进行中 80%**（10% → 80%）
> 依据：Amis 6.13.0 `OfficeViewer.tsx` + `office-viewer@0.3.14`（与 Amis 同源依赖）；文档 `../amis/docs/zh-CN/components/office-viewer.md`（9 示例）、`office-viewer-excel.md`（2 示例）
> 证据：`.gstack/office-viewer-completion-verify-2026-12-29/`（`report.json`、双站浅/深/移动截图、compare 日志、门禁日志）

## 1. 目标与范围

- 将 `office-viewer` 从 ViewerStub 占位（10%）推进到真实 Word/Excel 文档预览 80%，同时保持 Word/Excel 两行共用同一 canonical / 同一实现（不建 `office-viewer-excel` 契约键）。
- 对齐 Amis `OfficeViewer.tsx` 主路径：`src` 读取（`env.fetcher` arraybuffer）、`name` 表单文件、动态 import `office-viewer`、`Word`/`Excel` 分支、`wordOptions`/`excelOptions` 透传、`display:false` 仍可下载/打印、`loading` 遮罩、`saveAs`/`print` 组件动作、变量替换与 `trackExpression`。
- 不引入新运行时类型；改契约属性、locale、编辑器面板、文档、compare 探针与测试。

## 2. 实现

| 项 | 内容 |
|---|---|
| 依赖 | `packages/vamis` 新增 `office-viewer@0.3.14`（同时更新 `pnpm-lock.yaml`）；`office-viewer/dist/office.css` 复制为 `packages/vamis/src/renderers/display/office-viewer-host.css` 随动态 chunk 加载 |
| 动态加载 | `office-preview.ts`：`loadOfficeViewer()` 单例动态 `import('office-viewer')`，失败清空可重试；side-effect 引入 `office-viewer-host.css` |
| 渲染器 | `OfficeViewer.vue`：`resolveSourceBinding`（`${}`/模板/`{value,name}`/数值），`name`（`getByPath`，支持表达式字段名）→ File/Blob/ArrayBuffer/字符串 URL；`env.fetcher({url,method:'get',responseType:'arraybuffer'}, data, {signal}?)`；`toArrayBuffer`（ArrayBuffer/view/Blob.arrayBuffer/FileReader）；`createOfficeViewer(buffer, {}, fileName)`；`instanceof ns.Word/Excel` 分支 `updateOptions({...options, data, evalVar})`、Excel `await loadExcel()`；`display:false` 跳过 `render` 并清空根；`loading:true` 遮罩（wrapper `is-loading` min-height 80）；错误文案存 `errorUrl` 实时经 `env.translate('loadingFailed')` 重译；`display`/`wordOptions`/`excelOptions`/`enableVar`/`trackExpression`/data watcher；`sanitizeValue` 跳过 `__scoped`/`__env` 循环引用并归一 Blob，修复 `JSON.stringify` 恒 `[object Object]` 导致 `updateVariable` 不触发；`refreshVariables` 在 trackExpression 值变化时重建文档、否则 `updateVariable()`；`saveAs`/`print` 经 scoped API（id 与 name 双寻址）注册/卸载；换源/卸载 aborted fetch、office.destroy、竞态序号 |
| 空/错误态 | 空 `src`/`name` 显示 100px 高 CSS 占位块 `.vamis-office-viewer__empty`（「office viewer」，`rgb(247,247,249)` / 等宽 18px，与 Amis SVG 同尺寸/配色，改 CSS 块过样式守卫）；`name` 有值字段空保持空容器；错误态 `.vamis-office-viewer__error` 文本 `<loadingFailed> url:<source>` 并清除旧渲染 |
| 契约 | `display`/`loading`/`enableVar`/`trackExpression` 新增属性（`OFFICE_VIEWER_PROPERTIES` 5→9：auto 1→5、custom 4），`display` 从 NON_PROPERTY 移除；事件仍 3 宿主鼠标；styles 显式 []；locale 17→21；编辑器 `buildOfficeViewerPanel` basic 加 display/loading，scenario 加 enableVar/trackExpression |
| 样式 | `packages/vamis-ui/src/styles.css`：`.vamis-office-viewer-wrapper`、`__empty`、`__error`、`__loading`、`__spinner`、`.is-loading`（无 hex，全部 rgb()/变量 token） |
| 文档 | `website/src/components/office-viewer.md`（对齐 Amis 章节 + 9 活示例：基本、分页、变量、无变量、表格行循环、图片变量、不渲染/下载、打印、上传）、`office-viewer-excel.md`（2 活示例）；设计文档 `docs/design/component/display/office-viewer*.md` |
| 示例资产 | `playground/public/examples/static/{simple,page,info,table-list,image-alt-var}.docx`、`all.xlsx`、`word-alt.png`（与 Amis 文档同名） |
| compare | `embed-case.html` 增 `office-viewer` 渲染检测（`.cxd-OfficeViewer, .office-viewer`）与 `schemaValue` 值读取；`harvest.mjs` 从 SKIP_TYPES 移除 `office-viewer` / `office-viewer-excel` |
| 测试 | 新增 `packages/vamis-sdk/__tests__/office-viewer-ui.test.ts` 9 条（mock `office-preview`）；更新 `b-dispmedia-runtime-contract` / `-i18n` 为真实预览与 `loadingFailed` 宿主覆盖/切换；编辑器 b-dispmedia 7 文件同步（契约 112 属性、locale 21、面板字段、writeback 9 字段、roundtrip） |

## 3. 验证

### 3.1 桌面双站 / 深色 / 375 移动（Chromium）

- **脚本**：`.gstack/office-viewer-completion-verify-2026-12-29/office-verify.mjs`；**报告**：同目录 `report.json`；双站截图 `amis-*` / `vamis-*`（light/dark/mobile）。
- **桌面浅色 Word（Vamis 9 例）**：全部渲染 `.office-viewer` 非空，0 pageerror、0 console error。尺寸：simple 762×264.5（Amis x323 764×264.5，Vamis x318 762×264.5）；page 分页 601.3 高、背景 `rgb(236,236,236)`；info 变量 313 高默认数据文本含 `vamis` / 日期 `2026-12-29`；无变量例原样显示 `{{name}} {{phone}} {{email}}`；table-list 两实例 137.1+211.2；image-alt 148.3；display:false 两例高 0 仅按钮；upload 待上传高 0。
- **桌面交互（Vamis）**：变量示例 `input-text` 填 `vamis-edited` 后文档变量文本实时更新（不再停留在 `vamis`）；table-loop service mirror 显示 `u1 10 u2 11` + 下载文档按钮；下载示例点击「下载文档」捕获下载 `simple.docx`（display:false 实例仍可用）；上传 `simple.docx` 后预览高 440.5 且文本更新。Amis 文档页 Word 只有 1 个 `.Playgroud--mini`（其 9 例由 compare 在 SDK embed 页逐一测），截图与 Vamis 首例一致。
- **桌面浅色 Excel（2 例）**：Vamis/Amis 均渲染画布（Vamis 762×434 / Amis 764×434；示例 2 隐藏工具条 canvas 500 高）；Vamis 点击 `style` sheet 后 active tab 切换且 canvas 重绘（dataURL 长度 86438→81686）；示例 2 `showSheetTabBar:false`/`showFormulaBar:false` 无工具条/sheet 栏。
- **深色**：Vamis/Amis Word + Excel 各例 0 pageerror；Vamis 深色截图与 Amis 深色一致（Word 外框/页背景/文字色、Excel 画布/工具条一致）。
- **375 移动**：Vamis 文档移动 iframe 9 Word + 2 Excel 全部渲染，`innerWidth=375`、`scrollWidth=375` 无横向溢出；Word wrapper x32 宽 311，Excel canvas 311×434 / 311×500，截图 `vamis-mobile-*`。Amis 移动文档 iframe 仅首个 Word 示例（scrollWidth 810，库固定宽度），Excel 2 例同样渲染。

### 3.2 SDK compare

```text
pnpm sdk:build
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" pnpm compare --page office-viewer          # 9/9 pass 0 fail 0 P0
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" pnpm compare --page office-viewer --mobile # 9/9 pass 0 fail 0 P0
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" pnpm compare --page office-viewer-excel    # 2/2 pass 0 fail 0 P0
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" pnpm compare --page office-viewer-excel --mobile # 2/2 pass 0 fail 0 P0
```

- 自动报告记录全局字号 16px / 行高 24px（Amis）vs 14px / 21px（Vamis）字体差，不挡 pass；compare 探针仅登记渲染与值，不用 DOM 文本对比文档内容（文档渲染结果按页面截图核对）。

### 3.3 自动化 / 门禁

- `pnpm typecheck`：**0**。
- SDK 定向：`office-viewer-ui.test.ts` 9 条 + `b-dispmedia-runtime-contract.test.ts` 6 条 + `b-dispmedia-runtime-i18n.test.ts` 5 条 → **20/20**。
- 编辑器：`src/b-dispmedia` 7 文件 **24/24**（含 contracts 112 属性 / locale 21 / writeback 9 字段 / roundtrip）。
- `pnpm contract:plan` + `pnpm contract:plan:check`：通过；found canonical 152、内建专用面板 162、属性/样式/事件 **4873 / 54 / 671**、运行时挂载待核 0；计划内 B-DispMedia 描述同步（112P、office PDF 真实预览、词包 21/17）。
- `node scripts/editor-i18n-guard.mjs`：0（无新增中文硬编码）。
- `pnpm sdk:build`：通过（新增 office-viewer 动态 chunk 加载，不进入首屏）。

## 4. 剩余差异（可数）

1. Word 渲染不保证与本地 Microsoft Word 像素一致（字体/单元格宽度，Amis 同库同限制）。
2. 空占位为 CSS 块而非 SVG（同尺寸/配色；样式守卫禁止 renderer 内联 `<style>`/静态 style）。
3. 错误态用同级 `.vamis-office-viewer__error` 块，而非 Amis 写入 `.office-viewer` innerHTML。
4. Word 内部 `<style>` 由 office-viewer 运行时注入；Excel 默认皮肤随动态 chunk CSS；`themeCss`/`wrapperCustomStyle` 未接（styles=[]）。
5. 顶层 `enableVar` 是 Vamis 兼容别名（Amis 文档属性表列顶层，实际源码读 `wordOptions.enableVar`；Vamis 两者都支持）。
6. `name` 额外支持 Blob/ArrayBuffer/字符串 URL（Amis 源码只处理 File）；`src` 支持 `url` 别名/`{value,name}`。
7. 字体依赖宿主环境，`fontURL` 需宿主提供字体文件（不内置商用字体）。
8. compare 全局字号/行高 16/24 vs 14/21、宿主宽 762 vs 764；Amis 移动文档 iframe 仅加载首个 Word 示例且内容宽溢出。

## 5. 结论

`office-viewer` Word (#126) 与 Excel (#127) 两行共享同一 canonical 达到 **80%**：真实 `office-viewer@0.3.14` 解析渲染、契约 9 属性、locale 21、编辑器面板/测试、文档 9+2 活示例、compare 桌面/移动 9/9 + 2/2、深色与 375 移动核对完成；剩余为上述可数差异，不虚标 100%。
