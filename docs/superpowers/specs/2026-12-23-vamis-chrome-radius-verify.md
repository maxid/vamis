# Vamis chrome 圆角全局开关：双站与开关态实测

> 日期：2026-12-23 · 任务：`t-mxukonjm-w8vmb6`（23｜Vamis chrome 圆角：实现全局开关并移除过渡组件字段）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`）
> Vamis：`http://127.0.0.1:5173`；Amis：`http://127.0.0.1:8888`
> 证据（已 gitignore）：`.gstack/chrome-radius-verify-2026-12-23/`（`shots/` 96 张、`metrics/chrome-radius-raw.json`、`metrics/sdk-env-raw.json`）

## 1. 契约与源码依据

### 1.1 全局开关（不做组件字段）

| 入口 | 值 | 行为 |
|---|---|---|
| `env.chromeRadius`（`VamisRoot` / `vamis.embed`） | `'default' \| 'round'` | 缺省 / `'default'` 对齐 Amis；`'round'` 打开 Vamis chrome 圆角 |
| 根属性 | `data-vamis-radius="round"` | 可写 `html` / SDK 宿主 / `.vamis-root`；文档站与宿主页面也可直接切换 |
| CSS token | `--page-radius` / `--panel-radius` / `--card-radius` / `--dialog-radius` / `--drawer-radius` / `--table-heading-radius` | 一个 `[data-vamis-radius="round"]` 块统一改为 `var(--borderRadiusLg)`（8px）；嵌套 `[data-theme]` 同步覆盖，避免主题包重新求值盖回默认 |

Portal 说明：Dialog / Drawer / Confirm 走 Reka UI Teleport 到 body，`.vamis-root` 上的自定义属性不会继承；`env.chromeRadius: 'round'` 由 `chrome-radius.ts` 引用计数同步到 `documentElement`，多根卸载后恢复宿主原属性。显式写 `html[data-vamis-radius="round"]` 的路径同样覆盖 Portal。

### 1.2 作用范围与默认值

| chrome | Vamis 默认 token | 默认口径（Amis 6.13.0 源码 / 实测） | round |
|---|---|---|---|
| Page | `--page-radius: 0` | Amis `_page.scss` 根无圆角（仅 resizor 2px） | 8px 四角 + `overflow: clip` |
| Panel（含标题栏 / footer） | `--panel-radius: var(--radius)` | `_panel.scss` `border-radius: var(--Panel-borderRadius)`；`_components.scss` `--Panel-top-*-border-radius: var(--borders-radius-3)`，heading / footer 同源 | 8px |
| Form 面板 | `--panel-radius`（复用 Panel） | `_panel.scss` `.Panel--form` 继承 `--Panel-borderRadius`；移动端只去边框 / 阴影，heading `border-radius: 0`，根圆角保留 | 8px（移动端根也沿用 token） |
| Dialog（overlay / inline / Confirm / Picker 等共享 `DialogContent`） | `--dialog-radius: var(--borderRadiusMd)` = 6px | `_modal.scss` `border-radius: var(--dialog-default-border-radius)`；`--dialog-default-border-radius: var(--sizes-size-4)` = 6px | 8px |
| Drawer（overlay / inline） | `--drawer-radius: 0px` | `_components.scss` `--Drawer-content-borderRadius: 0` | 8px |
| Card（`type: card` / `.vamis-card`） | `--card-radius: var(--radius)` | `_properties.scss` `--Card-borderRadius: var(--borderRadius)` | 8px |
| CRUD / Table 标题栏（`.vamis-table__heading`，CRUD 共用） | `--table-heading-radius: 0px` | Amis `_table.scss` `.Table-heading` 无 border-radius | 顶部两角 8px |

范围外：作者 `className` helper（`rounded-md` 仍是 6px）、Button / 输入 / Tooltip / Badge 自身 Amis 圆角。窄屏 Form 保持无边框 / 无阴影 / heading 圆角 0（同 Amis），根圆角跟 token。

### 1.3 实现改动

| 文件 | 改动 |
|---|---|
| `packages/vamis-ui/src/styles.css` | 新增 `--dialog-radius` / `--table-heading-radius`；一处 `[data-vamis-radius="round"]` 改六个 chrome token；Page / Panel / Form / Dialog / Drawer / Card / 标题栏全部改吃 token；删 `is-rounded` / `.vamis-form-panel.rounded-lg` / `.vamis-node.rounded-lg > .vamis-page` 过渡钩子；移动端 Form 面板不再把 `--panel-radius` 压成 0（对齐 Amis `.Panel--form`） |
| `packages/vamis-core/src/types.ts` | `ChromeRadiusMode` + `RendererEnv.chromeRadius` |
| `packages/vamis-core/src/chrome-radius.ts` | `syncDocumentChromeRadius`：Portal 宿主同步、多根引用计数、卸载恢复 |
| `packages/vamis-core/src/VamisRoot.vue` | `:data-vamis-radius` 挂根 + 监听 `env.chromeRadius` 同步 documentElement |
| `packages/vamis/src/renderers/Page.vue` / `Form.vue` | 删除过渡 `schema.rounded` / `is-rounded` / `rounded` 类 |
| `packages/vamis/src/renderers/Dialog.vue` / `Drawer.vue` | 内联壳删 `rounded-lg`，改吃 `--dialog-radius` / `--drawer-radius`（默认 6px / 0 对齐 Amis） |
| 文档 | 主题 spec §4、样式规范 §2.4 / §9、Page / Form / 样式概念文档同步开关与差异 |
| 回归 | core `chrome-radius.test.ts` 4 条 + `style.test.ts` 更新；SDK `chrome-radius-ui.test.ts` 4 条 |

## 2. 浏览器双站对比（强制）

**方法**：Playwright Chromium headless；实际打开 Vamis 文档站与 Amis 文档站同页、同首例、同数据、同状态。

- 页面（两侧同首例「基本用法」）：`/components/page` vs `/zh-CN/components/page`；`/components/form` vs `/zh-CN/components/form/index`；`/components/panel` vs `/zh-CN/components/panel`；`/components/card` vs `/zh-CN/components/card`；`/components/table` vs `/zh-CN/components/table`；`/components/dialog` vs `/zh-CN/components/dialog`（点「点击弹框」）；`/components/drawer` vs `/zh-CN/components/drawer`（点「弹出」）。
- 4 配置：桌面 1350×1000 / 移动文档预览 375×812 × 浅色 / 深色（Amis 深色切换 `cxd`→`dark` 前缀，选择器同时匹配 `cxd/dark/antd/ang`）。
- 采集：目标 chrome 元素的 `getBoundingClientRect`、`getComputedStyle`（宽高 / padding / margin / border / 四个圆角 / 背景 / 文字 / 阴影 / overflow / display / position）与 Vamis 根 token；截图 84 张（7 例 × 4 配置 × 2 站，外加 Vamis round 态截图）。

### 2.1 默认态与 round 态圆角实测（四角 `TL/TR/BR/BL`）

| 例 | Vamis 默认（桌面 / 375 × 浅 / 深） | Amis 默认（同 4 配置） | Vamis `data-vamis-radius="round"` |
|---|---|---|---|
| Page | `0/0/0/0` | `0/0/0/0` | `8/8/8/8` |
| Form 面板 | 浅 `4/4/4/4`、深 `2/2/2/2`（桌面与 375 相同） | 浅 `4/4/4/4`、深 `2/2/2/2`（桌面与 375 相同） | `8/8/8/8` |
| Panel | 浅 `4/4/4/4`、深 `2/2/2/2` | 浅 `4/4/4/4`、深 `2/2/2/2` | `8/8/8/8` |
| Card | 浅 `4/4/4/4`、深 `2/2/2/2` | 浅 `4/4/4/4`、深 `2/2/2/2` | `8/8/8/8` |
| Table / CRUD 标题栏 | `0/0/0/0` | `0/0/0/0` | `8/8/0/0` |
| Dialog | `6/6/6/6` | `6/6/6/6` | `8/8/8/8` |
| Drawer | `0/0/0/0` | `0/0/0/0` | `8/8/8/8` |

- **默认圆角差异 0**（4 配置 × 7 例）；Vamis round 态全部命中预期 8px token（标题栏只前两角）。
- **round 态不改变盒尺寸**：默认 vs round 的 `width/height`、padding / margin / border / 背景 / 字体 / 阴影 / display / position 差异 **0**（`getBoundingClientRect` 与 20 项计算样式全等）。
- 根 token 实测（桌面浅色默认 → round）：`--page-radius: 0 → 8px`、`--panel-radius: 4px → 8px`、`--card-radius: 4px → 8px`、`--dialog-radius: 6px → 8px`、`--drawer-radius: 0px → 8px`、`--table-heading-radius: 0px → 8px`；`--borderRadiusLg` 恒 8px。
- 主题包额外抽查：antd（桌面浅色 Form）默认 Vamis `6px` = Amis `6px`，round 态 `8px`；确认 `[data-theme][data-vamis-radius="round"]` 与主题包 token 共存（证据 `metrics/theme-pack-antd.json`）。
- Panel / Form 的标题栏与 footer 子壳实测（`metrics/subchrome-raw.json`，同 4 配置两站）：默认 Panel / Form heading 顶两角与 footer 底两角：浅 `4/4`、深 `2/2`（桌面与 375 一致），375 Form heading 两站均 `0/0`；round 态全部变 `8/8`（375 Form heading 仍 `0/0`，同 Amis 移动端规则）。
- `metrics/chrome-radius-raw.json` 中两侧 **pageErrors 0**；截图见 `shots/{desktop|mobile}-{light|dark}-{vamis|amis}-{default|round?}-{page|form|panel|card|table|dialog|drawer}.png`。

### 2.2 `env.chromeRadius` 浏览器实测（SDK 构建产物）

`pnpm sdk:build` 后用临时静态页（仅 `.gstack` + `dist` 忽略目录，不入库）实际挂载 `vamis.embed(..., {}, { chromeRadius: 'round' })`：桌面 1200×900 / 375×812 × 浅 / 深 4 配置，`documentElement` 与 `.vamis-root` 均带 `data-vamis-radius="round"`，Page / Panel / Form / Card 与点开的 Dialog / Drawer 全部实测 `8/8/8/8`，`pageerrors 0`，12 张截图与 `metrics/sdk-env-raw.json` 见同一证据目录。

## 3. 回归与命令

- `pnpm typecheck` = **0**。
- `pnpm sdk:build` 通过（`sdk.css` 含新 token / 开关与修改后的 chrome 选择器）。
- 相关回归：core `chrome-radius.test.ts`（4）/ `style.test.ts`（46）；SDK `chrome-radius-ui.test.ts`（4，含默认不设属性、`env.chromeRadius` 同步 documentElement、多根引用计数与宿主属性恢复、旧 `rounded` 字段不再出 `is-rounded`）。
- 完整 `pnpm test` 结果与测试数见执行报告 / 评论。
- 本卡未重跑 `pnpm compare` 批处理（全局 token 改动已由上面的真实双站浏览器逐例实测覆盖；未改 compare cases）。

## 4. 与 Amis 的差异

| # | 差异 / 现象 | 是否本卡引入 | 依据 / 处理 |
|---|---|---|---|
| 1 | `round` 开关在 Amis 无对应 API | 本卡新增（Vamis 优化，默认关） | 开关只改 Vamis chrome 的 6 个 token；默认态逐项对齐 Amis。Amis 源码只给 `--Panel-borderRadius` / `--Card-borderRadius` / `--dialog-default-border-radius` / `--Drawer-content-borderRadius` 等默认值 |
| 2 | 375 下 Form 面板 / footer 旧实现把 `border-radius` 压成 0（Vamis 自加） | 修复 | Amis `_panel.scss` 移动端 `.Panel--form` 只 `border: none; box-shadow: none; margin...`，heading `border-radius: 0`，根与 footer 仍用 `--Panel-borderRadius` / `--Panel-footerBorderRadius`；已删除 Vamis 移动端根 / footer 的 `border-radius: 0`，四配置实测与 Amis 相同 |
| 3 | 文档宿主宽度：桌面 Vamis 预览 762 vs Amis 764；375 iframe 内容 343 vs 365 | 既有，非本卡 | 两站文档宿主自身布局宽度不同（既有验证规格已有记录）；同页同例同数据，圆角与盒模型属性除宿主宽度外本卡未新增差异 |
| 4 | 深色面板底色 / 边框色、375 字体 14 vs 16、表头字号 12 vs 14、Form `display: flex` vs `block`、Dialog `position: fixed` vs `relative` 等 | 既有，非本卡 | 全局深色 token / 移动端字号 / 原语盒模型既有差异，前序卡片（如 [Tabs 双站验证](./component/layout/2026-12-23-tabs-dual-site-verify.md)、[Panel 双站验证](./component/layout/2026-12-22-panel-dual-site-verify.md)）已记录；本卡 round 态只改圆角，未触碰这些属性（实测默认 vs round 差异 0） |
| 5 | 作者 helper `rounded-lg` 不再作为 Page / Form chrome 的过渡开关 | 本卡按 §4 删除 | 主题 spec §4「不要组件字段」；作者 helper 仍受既有 `@layer utilities` 层叠规则约束，开启整站圆角改用 `env.chromeRadius` / `data-vamis-radius="round"` |
