# 文档站样式进度校验（2026-12-30）

> 问题：`/style` 侧栏 / 页面 banner 的进度百分比是否符合真实情况？
> 范围：`website/src/style/**` 63 篇、`packages/vamis-ui/src/helpers*.css`、`docs/design/style/**`、`playground` 文档站。基准 Amis **6.13.0**（`../amis`）。

## 1. 结论

**文档站展示的样式进度与真实实现一致，无需下调。**

- 59 个生成 helper 页 + `responsive-design` + `state`：**61 篇 90% · 已完成**；
- `index` 50% · 进行中、`css-vars` 70% · 进行中：均有可数缺口支撑（见 §3）；
- 侧栏由 `progress-catalog` 读取 markdown banner：`开始` 75%（(50+70+90+90)/4），其余 10 组均 90%，与逐页 banner 一致。

## 2. 校验方法与结果

证据脚本 / 原始数据：`.gstack/style-progress-audit-2026-12-30/`（`table-verify.mjs` / `table-verify.json`、`smoke.mjs` / `smoke.json`、`smoke-variants.mjs`、`smoke-desktop-dark.json`、`smoke-mobile-light.json`、`probe-fonts.mjs`；不入库）。

### 2.1 类表声明 vs 浏览器计算样式（1,994 行，0 差异）

- 解析 63 篇样式文档中所有带 `Class | Properties` 表头的行（排除 2 行 `space-x/y-reverse` 描述性文案，不计无声明值的尺寸表）。
- 在真实 `/style/layout/display` 文档页 CSS 环境注入探针：探针元素只带文档类名，参考元素用文档声明作 inline style；同容器同上下文对比每个声明的 `getComputedStyle`。
- 结果：**1,994 / 1,994 行一致（0 mismatch）**。覆盖全部 3 个颜色通道表（含语义 token 与 hex 调色盘）、Layout / Flex / Grid / Box Alignment / Spacing / Sizing / Typography / Border / Effect。
- 态 / 响应式：`style-palette.test.ts` 周期色盘状态前缀 + 2026-12-29 响应式审计（4,214 个 Amis 响应式类 token 全含、5,205 对 m/pc 选择器声明一致）。

### 2.2 全页活示例运行 smoke（937 个示例 × 3 配置，0 error）

- 63 篇全部加载、逐页滚动触发全部 `.doc-play` 懒渲染：
  - 1440 浅色：937 / 937 渲染，0 console error / 0 pageerror；
  - 1440 深色（`vamis-theme=dark`）：937 / 937，0 error；
  - 375 浅色：937 / 937，0 error。
- 375 视口下全站文档壳侧栏未折叠，`doc-prose` clientWidth=21、scrollWidth 超出最多 114px；页面 `scrollWidth == innerWidth == 375`。这是全站文档壳既有布局问题，不是样式 helper 表/示例计算值错误（详见 §4）。

### 2.3 与 Amis 6.13.0 对照

- 编译 `../amis/packages/amis-ui/scss/helper.scss`（sass 1.54.9）：Vamis 覆盖 Amis 4,214 个响应式类 token（缺失 0）。
- Amis helper markdown 表类名 1,891 个；Vamis 文档表未列仅 66 个复合写法（`space-x-0.space-x-reverse` 等），Vamis 以 `space-x-reverse` 单独成行 + 说明覆盖，无真实遗漏；`display` 的 `table-caption` 与 Amis 自身文档表一致不单列（CSS 已定义）。
- 浏览器实测 Amis vs Vamis 字号 helper（`text-xs/sm/base/md/lg/xl/2xl/3xl`）：12/12/14/14/16/18/30/36px 与行高 16/20/24/28/28/32/36/40px **逐档一致**（Amis `--fontSize*` 运行态覆盖了 SCSS `$fontSizes` 默认值，文档与实现一致）。
- Vamis 与 Amis 编译结果的声明差异仅保留已知设计选择：语义色走 token、字号运行态、`min-w-0` 等价单位、`space-*-reverse` 清零项与简写格式。

### 2.4 低分页核对

| 页面 | 站点进度 | 实际支撑 | 结论 |
| --- | --- | --- | --- |
| 快速开始 `/style/` | 50% · 进行中 | 有 cssVars / className / wrapper style 3 个活示例 + 默认自适应；缺主题包活示例与失败态 demo | 50% 保守合理，可后续补 |
| CSS 变量 `/style/css-vars` | 70% · 进行中 | Amis 文档 45 个变量：页面覆盖 14 + alias 独有 7 = 21；24 个未映射（`--black`/`--white`/`--light`/`--dark`、`info/success/warning/secondary/danger` 的 `onHover`/`onActive`、字号 `--fontSizeSm/Lg/Xl/Md/Xs`、链接、动画等）；`registerTheme` 只接入口 | 70% 合理 |

## 3. 发现并修正的文档不一致（不影响站点进度数字）

1. `docs/design/style/README.md`：
   - 分组表仍写 `Typography 90（颜色 55）`、`Background 55`、`Border 90（颜色 55）`，与站点三色页 90% 不符 → 改为 90。
   - 缺口 / 验收清单仍是 4/12 旧快照（实际已勾 5 项；色盘 / 响应式已完成、每页示例未核）→ 按本次审计改为 **10 / 12**：补勾类表逐项核对、活示例运行、深 / 浅 smoke、`pnpm test`、`pnpm typecheck`；保留 CSS 变量映射（24 个未映射）与 375 文档壳挤压两项未勾。
2. 61 篇已完成设计文档：仍写 `状态：**进行中 90%**`、缺口模板「深色/375px 视觉验收未成体系」、清单 3 项已勾 / 12 模板 → 全部对齐为 `已完成 90%`、审计结论缺口、验收清单 `7 / 7`。
3. 3 篇颜色设计文档：验收清单 7 项全勾但表头仍 `3 / 12` → 改 `7 / 7`。
4. `docs/design/style/typography/font-size.md`：旧契约表仍写 SCSS 默认字号（`text-sm` 0.875rem / `text-base` 1rem / `text-md` 1.125rem / `text-lg` 1.25rem / `text-xl` 1.5rem）和「`text-md` = 18px」旧说明 → 同步为站点 / 运行态 `0.75 / 0.75 / 0.875 / 0.875 / 1 / 1.125rem` 与 12/12/14/14/16/18px 说明。
5. `index.md` / `css-vars.md` 设计文档清单表头 `3 / 12` 与实际 2 项已勾不符 → 校正 `2 / 7`。

> 站点本身（website/src/style 的 banner / 侧栏 / 表 / 示例）**没有发现需要改的进度数字**；`style.test.ts` 原有 59 生成页 90% / state 90% / index 50% 的断言保持有效。

## 4. 剩余风险与后续

- **CSS 变量映射**：24 个 Amis 文档变量未映射或未列（进度保持 70%，不进 80）。
- **快速开始**：主题包活示例 / 失败态未补（进度保持 50%）。
- **375 文档壳**：直接缩视口时侧栏挤压正文（全站壳问题，影响所有文档页）；移动预览 iframe 未逐页验收。
- **深色**：全页深色 smoke 0 error + 类表计算值一致；未对 63 页逐张深色截图做像素对比（颜色三页与状态页已有双站专项验证）。

## 5. 自动化门禁

- `pnpm --filter @maxid-open/vamis-core test`：**176 文件 / 1,607 测全过**（含新增 `style-progress.test.ts` 3 条、`spec-layout` 白名单 2 条）。
- `pnpm typecheck`：**0**；`git diff --check` 通过。

## 6. 改动文件

- `docs/design/style/README.md`
- `docs/design/style/**` 61 篇已完成页状态 / 缺口 / 清单 + `index.md` / `css-vars.md` 清单表头 + `typography/font-size.md` 字号契约
- `packages/vamis-core/__tests__/style-progress.test.ts`（新增：站点 banner / 设计文档状态 / 清单计数 / README 分组表一致性守卫）
- `packages/vamis-core/__tests__/spec-layout.test.ts`（登记本审计规格）
- `CONTEXT.md`（样式进度审计结论一句）
