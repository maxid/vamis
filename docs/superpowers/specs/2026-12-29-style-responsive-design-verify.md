# 样式收尾：响应式设计页 `m:` / `pc:` 全矩阵核对（2026-12-29）

> 任务：`/style/responsive-design` 45% → **90%** · 基准 Amis **6.13.0**（`../amis`）
> Vamis：`http://127.0.0.1:5173/style/responsive-design` · Amis：`http://localhost:8888/zh-CN/style/responsive-design`
> 范围：两档断点 helper 矩阵、两档语义 token 扩展、页面文档与验收证据；不改组件默认皮肤、不改断点约定。

## 1. 结论

- Amis 6.13.0 helper 全矩阵已生成 `m:` / `pc:`：编译 `../amis/packages/amis-ui/scss/helper.scss`（sass 1.54.9）后共 **4,214** 个唯一响应式类 token；Vamis helper CSS 覆盖 4,214 / 4,214，**缺失 0**。
- Vamis 两档选择器成对：`helpers*.css` 中 `m:` 选择器 **5,205** 个、`pc:` 选择器 **5,205** 个，逐对声明完全一致（含状态组合、子选择器与色盘）。
- 补齐页面文档与生成缺口：页面由 2 个示例补到 **11 个活示例**，覆盖颜色 / 间距尺寸 / 布局 / Flex / Grid / 盒对齐 / 文字 / 边框效果 / 响应式 + hover；补 Vamis 语义 token 与遗留间距 helper 的两档规则。
- 浏览器 4 组配置（桌面 / 移动 × 浅 / 深）双站实测 **82/82** 项通过、0 pageerror / 0 console error；Vamis 文档页 375px `scrollWidth == innerWidth == 375`。

## 2. 与 Amis 6.13.0 的矩阵对照

### 2.1 类覆盖

| 来源 | 结果 |
| --- | --- |
| Amis `helper.scss` 编译后响应式类 token | 4,214（`m:` / `pc:` 同名成对；来自 59 个 helper SCSS 中除 `layout/_box-sizing.scss`、`typography/_font-family.scss` 外的全部文件） |
| Vamis `helpers*.css` 响应式类 token | 4,391（4,214 Amis 类全含 + 177 Vamis 扩展：语义 token、`helpers.css` 组件密度阶、部分透明/当前色状态扩展） |
| 缺失 | **0** |

### 2.2 声明与配对守卫

新增 `packages/vamis-core/__tests__/style-responsive.test.ts`（并入 core 全量 1,602 测通过）：

- 只允许 `@media (max-width: 767px)` 与 `@media (min-width: 768px)`，并核对 `styles.css` 的 `@custom-variant m` / `pc` 同值；
- 4,684 个简单 helper 基类选择器中，除 35 个无设备前缀 / 特例类外，`m:` / `pc:` 声明与默认态完全一致（0 缺失、0 不一致）；这 35 个特例与 Amis 对齐：`box-border` / `box-content`、`font-sans` / `font-serif` / `font-mono`、`_utilities.scss` 遗留类（`Button`、`b*`、`avatar`、`thumb*`、`pull-*`、`text-muted` / `text-loud` / `text-ellipsis`、固定 `w-xxs` 等）；
- 全部 `m:` 选择器与 `pc:` 镜像成对且声明一致（含 `hover:` / `active:` / `focus:` / `disabled:` / `group-hover:` 与 `space-x` 子选择器）；
- 抽样锁值：`m:grid-cols-7` = `repeat(6, minmax(0, 1fr))`、`pc:col-span-11` = `span 11 / span 1`、`m:justify-start` = `flex-start`、`pc:content-start` = `flex-start`、`m:rounded-md` = `0.375rem`、`m:text-ellipsis` 仅 `text-overflow`。

与编译版 Amis 的声明差异仅保留已知设计选择：

| 差异 | 处置 |
| --- | --- |
| 语义色（`info` / `secondary` 等）Vamis 走 `var(--*)` token | 主题色点 / 深浅色跟随，见色盘三页差异表 |
| 字号 helper 对齐运行态 `--fontSize*`（12 / 14 / 16 / 18），非 helper SCSS 默认 | 详见 Typography 各页；两档与默认态保持同一档位 |
| 断点 1px | Amis `$devices` 是 `m: max-width: 768px` / `pc: min-width: 769px`；Vamis 与仓内表单 / `@custom-variant` 统一为 `767 / 768`；768px 处 Amis 命中 `m`、Vamis 命中 `pc`（页面差异表已写） |
| `min-w-0` 等价单位 | Vamis `0rem` vs Amis 同时产出 `0px` / `0rem`，计算值等价 |
| `space-x/y-reverse` 显式清零对侧 margin | Vamis 默认态与响应式一致附带 `margin-left: 0` / `margin-top: 0` 抵消，计算结果一致 |

### 2.3 本次补齐的缺口

1. **语义 token 缺两档**：`text-color` 页示例使用 `m:text-foreground`，但 `helpers-utility.css` 之前只有 `m:text-destructive` / `m:bg-muted`；Playground 由 Tailwind JIT 扫描文档补上，SDK 不带文档扫描会缺失。现为以下 13 个类补齐 `m:` / `pc:`：`text-foreground`、`text-muted-foreground`、`text-primary-foreground`、`text-success-foreground`、`text-warning-foreground`、`text-info-foreground`；`bg-background`、`bg-card`、`bg-primary-foreground`、`bg-destructive`；`border-border`、`border-input`、`border-destructive`（`text-destructive` / `bg-muted` 原有）。
2. **Vamis 扩展 helper 缺两档**：`grow`、`grow-0`、`shrink`、`shrink-0`、`grid-flow-dense`、`gap-xs` / `gap-sm` / `gap-md` / `gap-lg` 补 `m:` / `pc:`。
3. **组件密度阶漏项**：`helpers.css` 的 `m-l-xxl` 与 8 个负值边距 `m-l-n-xxs/xs/sm/n/md/lg/xl/xxl` 默认态存在而两档漏生成，已补齐。
4. **页面与文档**：`website/src/style/responsive-design.md` 重写为 90% 完整页；`docs/design/style/responsive-design.md` 更新 90% 与 7/7 清单；`docs/design/style/README.md` 更新开始组 90。

## 3. 双站浏览器实测

脚本与原始数据：`.gstack/responsive-design-verify-2026-12-29/`（`verify.mjs`、`metrics/result.json`、`shots/`，不入库）。Chromium headless（Playwright 1.64.1），配置 `desktop-light` / `desktop-dark`（1440×1000）、`mobile-light` / `mobile-dark`（375×812）。

### 3.1 共享 helper 17 项 + hover 1 项（Amis vs Vamis 逐项同值）

`text-blue-500 m:text-red-500`、`m:bg-gray-200 pc:bg-blue-500`、`m:p-2 pc:p-8`、`w-full m:w-16 pc:w-32`、`m:h-8 pc:h-16`、`m:hidden pc:block`、`flex m:flex-col pc:flex-row`、`grid m:grid-cols-2 pc:grid-cols-4`、`m:justify-start pc:justify-end`、`m:items-start pc:items-center`、`m:text-left pc:text-right`、`border-solid m:border-2 pc:border-4`、`border-2 m:border-dashed pc:border-solid`、`m:rounded-none pc:rounded-full`、`m:opacity-50 pc:opacity-100`、`m:shadow-none pc:shadow-lg`、`grid m:gap-2 pc:gap-6` 以及 1 项 hover 按钮：

| 配置 | 桌面值 | 移动值 |
| --- | --- | --- |
| 文本色 | `rgb(59,130,246)` | `rgb(239,68,68)` |
| p-2 / p-8 | `32px` | `8px` |
| w-16 / w-32 | `128px` | `64px` |
| flex 方向 | `row` | `column` |
| grid 列数 | `4` | `2` |
| 圆角 | `9999px` | `0px` |
| shadow | `lg` 双层阴影 | `none` |
| shadow 外其余值 | 见 `metrics/result.json` | 同 |

四组配置 Amis vs Vamis 全部一致（0 差异）；`m:hover` / `pc:hover` 按钮两站均从 `rgb(244,114,182) → rgb(236,72,153)`（桌面）和 `rgb(96,165,250) → rgb(59,130,246)`（移动）。

### 3.2 Vamis 语义 token / 扩展 / 实际页面示例

- 语义 token：桌面 `m:text-foreground pc:text-primary` = `text-primary` 计算色；移动 = `text-foreground`；`m:bg-background pc:bg-card`、`m:border-border pc:border-destructive`、`m:text-muted-foreground pc:text-foreground` 同理；浅 / 深色都与对应引用类逐值相等（深色 `border-destructive` 为 `oklch(0.65 0.19 25)` 同步）。
- 扩展：`m:m-l-n-xxl pc:m-l-xxl` = `-50px / 50px`；`m:m-t-xs pc:m-t-lg` = `4px / 20px`；`m:gap-xs pc:gap-lg` = `4px / 20px`。
- 页面 11 个 `.doc-play` 全部触底渲染完成（`renderedCount 11 / loadingCount 0`），逐例计算值：桌面 / 移动对应 `blue/red`、`p 32/8`、`display block/none`、`flex row/column`、`grid 4/2`、`text 18/12px`、`radius 9999/0`、`opacity 1/0.5`、按钮 hover 色等均符合预期。
- 边界探针：`m:bg-gray-200 pc:bg-blue-500` 在 Vamis 767 = 灰、768/769 = 蓝；Amis 767/768 = 灰、769 = 蓝（与差异表一致）。

### 3.3 截图与目检

- `shots/{config}-{site}-top.png`：4 组配置两站页面首屏；`desktop-light-vamis-example-00..10.png`：11 个活示例；`desktop-light-vamis-matrix.png` / `desktop-light-vamis-differences.png`：矩阵与差异表；`{config}-{site}-helper-board.png`：343px / 720px 两档 helper 板（Amis vs Vamis 并排目检一致，无溢出/遮挡）。
- 浅 / 深色与桌面 / 移动均逐张查看：Vamis 页面 banner 90%、侧栏 90%、11 个示例均正常渲染，0 console / pageerror。
- 已知既有文档壳现象：Playwright 375px 视口下 Vamis 文档壳（非本页 helper）仍显示左侧栏挤压正文，与 2026-12-23 样式验证一致；帮助 class 计算值与 343px helper 板均正常，文档 `scrollWidth` 未溢出；本卡不改文档壳布局。

## 4. 自动化门禁

- `pnpm --filter @maxid-open/vamis-core test`：**175 文件 / 1,602 测全过**（含新增 `style-responsive.test.ts` 6 条）。
- `pnpm --filter @maxid-open/vamis-core test -- style-palette`、`style.test.ts` 既有色盘 / 样式守卫全过。
- `pnpm typecheck`：**0**（收工复核见本轮回复）。
- `git diff --check`：通过。

## 5. 改动文件

- `packages/vamis-ui/src/helpers-utility.css`：语义 token + 扩展 helper 两档规则。
- `packages/vamis-ui/src/helpers.css`：`m-l-xxl` / 负 `m-l-*` 两档规则。
- `packages/vamis-core/__tests__/style-responsive.test.ts`：响应式矩阵 / 断点 / 文档守卫（新增）。
- `packages/vamis-core/__tests__/spec-layout.test.ts`：将本验证规格登记进根目录 `GLOBAL_SPECS` 白名单。
- `website/src/style/responsive-design.md`：页面重写至 90%（11 个活示例、全矩阵表、例外、与 Amis 差异、相关链接）。
- `docs/design/style/responsive-design.md`、`docs/design/style/README.md`：状态与缺口同步。
- `CONTEXT.md`：进度一句 + 最近交付。

## 6. 剩余风险

- 断点 768px 的 1px 边界差异是仓库既有约定（表单 / `@custom-variant` 统一 `<768` / `≥768`），本轮只记录不改，避免全仓 helper 与组件断点漂移。
- 文档壳 375px 的侧栏挤压是既有站点布局问题，不在本页范围；页面文档正文未溢出、helper 板在 343px 下无溢出。
- Amis `_utilities.scss` 遗留工具类（`b-*` / `avatar` / `thumb-*` / `pull-*` 等）按 Amis 无设备前缀；若后续要扩为全 Tailwind 设备前缀，需另开规格，不与 helper 矩阵混算。
