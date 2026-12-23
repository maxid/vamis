# amis `origin/master` 领先 3 提交评估（2026-12-23）

> 任务：kanban `t-mxukonkd-rnwcet` · `24｜评估 amis origin/master 领先的 3 个提交是否纳入对齐`
> 基准：Amis **6.13.0**（`../amis` 本地 `master` = `43a33ee06`，2026-03-18）
> 上游：`origin/master` = `b07b9e53a`（2026-12-07，领先本地 `43a33ee06` **3 个提交**）
> Vamis 起点：`873e1abc`（`main`，本地领先 `origin/main` 22 个提交；本任务本地提交见执行报告 / 评论，未推送）
> 结论：**3 项逐项评估；纳入 1 项（公式 `9d75c38` 已回移并补回归），暂不纳入 2 项（CityArea `bfc107a`、Drawer spacer `b07b9e5`，写明前置与未实现范围）**。未合并 `../amis` 工作树、未推送远端、未改组件百分比。

## 1. 获取方式与限制

| 步骤 | 命令 / 结果 |
|------|-------------|
| 确认远端 | `git -C ../amis ls-remote origin master` → `b07b9e53a69eacb5dc179b17f28fe8b7e86092c5`（2026-12-23 复核仍为该值；`origin` = `https://github.com/baidu/amis`） |
| 本地仓库 | `../amis` 本地 `master` = `43a33ee06`（6.13.0）；对象库没有 `b07b9e53a`；工作区有原有 `.npmrc` 修改与未跟踪的 `pnpm-lock.yaml` / `pnpm-workspace.yaml`（非本任务改动） |
| 直接 fetch 限制 | 沙箱禁止写 `../amis/.git/FETCH_HEAD`：`error: cannot open '.git/FETCH_HEAD': Operation not permitted`。因此未执行 `git -C ../amis fetch`，未改 `../amis` 的分支、引用或工作树 |
| 取得 diff | 在 `/tmp/amis-upstream.git` 建临时 bare 仓：`git init --bare`，`git fetch --no-tags --depth=8 https://github.com/baidu/amis b07b9e53a69eacb5dc179b17f28fe8b7e86092c5`；`git log --oneline FETCH_HEAD -8` 确认父提交为 `43a33ee06`，再逐项 `git show` |
| 远端写入 | 无（未执行 `git push` 或任何远端写操作） |

## 2. 提交清单（`43a33ee06..b07b9e53a`，共 3 个）

| # | 提交 | 日期 | 作者 | 主题 | 改动文件 |
|---|------|------|------|------|----------|
| 1 | `9d75c38`（`9d75c384fb6c15c4633d6a457246d028673b66ea`） | 2026-11-21 | lhy-dcf | 修复 amis 表达式 CEIL/UPPERMONEY 浮点乘法导致的计算错误（Close #21533） | `packages/amis-formula/src/evalutor.ts`、同步 / 异步 `fomula.test.ts` |
| 2 | `bfc107a`（`bfc107acdb9b97bdca2eb09bb4b1bffa67057d23`） | 2026-10-07 | dvd233 | fix(CityArea): preserve direct-county values on mobile | `packages/amis-ui/src/components/CityArea.tsx`、`packages/amis/__tests__/renderers/Form/mobileCity.test.tsx` |
| 3 | `b07b9e5`（`b07b9e53a69eacb5dc179b17f28fe8b7e86092c5`） | 2026-11-29 | lanqing431 | fix: apply drawer body top padding to the spacer | `packages/amis-core/src/utils/style-helper.ts`、`packages/amis/src/renderers/Drawer.tsx`、`packages/amis/__tests__/event-action/drawer.test.tsx` |

## 3. 逐项评估

### 3.1 公式 CEIL / UPPERMONEY 浮点乘法修复（`9d75c38`）——纳入（已实现）

**上游 diff**

- `fnCEIL`：`Math.ceil(a * c) / c` → `Math.ceil(parseFloat((a * c).toFixed(10))) / c`（与 Vamis 已有 `fnFLOOR` 的写法一致）。
- `fnUPPERMONEY`：角 / 分先各自 `Math.floor(parseFloat((n * 10|100).toFixed(10))) % 10`；角为 0、分不为 0 且有整数部分时保留「零角」，让最终归一输出「元零X分」。
- 测试：同步 / 异步各补 3 条 CEIL、5 条 UPPERMONEY，并把 `UPPERMONEY(7682.01)` 的期望改为带「零」。

**Vamis 现状（改动前）**

- `packages/vamis-formula/src/evalutor.ts` 的 `fnCEIL` / `fnUPPERMONEY` 与上游 6.13.0 逐字一致，缺上述 `toFixed(10)` 尾差清理；`fnFLOOR` 已有该清理。
- Vamis 同样可复现：`CEIL(1.1, 2)` → `1.11`、`UPPERMONEY(19.99)` → `壹拾玖元玖角捌分`、`UPPERMONEY(1.05)` → `壹元伍分`。

**落点与改动**

- `packages/vamis-formula/src/evalutor.ts`：`fnCEIL`、`fnUPPERMONEY` 与上游补丁一致。
- `packages/vamis-formula/__tests__/fomula.test.ts`、`packages/vamis-formula/__tests__/async-fomula.test.ts`：同步 / 异步各补同组断言。
- `AsyncEvaluator extends Evaluator`，异步路径共用同一实现，因此两处测试都通过。

**验证**

- `pnpm --filter @vamis/formula test`：9 文件 / **185** 测试全绿（新增断言并入 `formula:math`，沿用上游写法）。
- `pnpm typecheck`：**0 错误**。
- `pnpm test`：formula 185 + core 1244 + editor 23 + sdk 739 = **2191** 全绿（exit 0）。
- 浏览器：`/docs/concepts/expression` 的「函数调用示例」活示例在 Vamis 渲染 `柒仟陆佰捌拾贰元零壹分`，与 Amis 6.13.0 文档站（`柒仟陆佰捌拾贰元壹分`）的差异是本次有意回移；其余公式项一致。证据见 §5。

**与 Amis 6.13.0 的差异（有意回移）**

| 输入 | Amis 6.13.0（`43a33ee06`） | Vamis（含 `9d75c38`） | 依据 |
|------|---------------------------|----------------------|------|
| `CEIL(1.1, 2)` | `1.11` | `1.1` | `9d75c38`；`fnFLOOR` 6.13.0 已有 `toFixed(10)` |
| `CEIL(0.07, 2)` | `0.08` | `0.07` | 同上 |
| `CEIL(1.1)` | `1.11` | `1.1` | 同上 |
| `UPPERMONEY(19.99)` | `壹拾玖元玖角捌分` | `壹拾玖元玖角玖分` | `9d75c38`；#21533 |
| `UPPERMONEY(1.13)` | `壹元壹角贰分` | `壹元壹角叁分` | 同上 |
| `UPPERMONEY(0.57)` | `伍角陆分` | `伍角柒分` | 同上 |
| `UPPERMONEY(1.05)` | `壹元伍分` | `壹元零伍分` | 同上（补「零」） |
| `UPPERMONEY(100.05)` | `壹佰元伍分` | `壹佰元零伍分` | 同上（补「零」） |
| `UPPERMONEY(7682.01)` | `柒仟陆佰捌拾贰元壹分` | `柒仟陆佰捌拾贰元零壹分` | 同上（补「零」） |

说明：验收基准仍是 Amis 6.13.0；本项是任务明确要求的「评估 `origin/master` 领先提交是否纳入」，结论为**选择性回移上游缺陷修复**。除上述边界输入外，Vamis 与 6.13.0 行为一致；回移后与 `origin/master` `b07b9e53a` 的公式行为一致。不提升任何组件百分比。

**风险**

- 下游若对 `UPPERMONEY(7682.01)` 等输出有旧快照 / 文本断言，会看到多出的「零」；这是上游修复后的期望输出（`origin/master` 测试同样改为带「零」）。仓库内除上述两处 formula 测试外无其他硬编码旧输出（`website/src/concepts/expression.md` 为活示例，无需改字面）。
- `parseFloat((x).toFixed(10))` 仅清理二进制浮点尾差，不改变 `bResult` 为 0 或负数的分支；与上游逐字一致，未额外扩大改动。

### 3.2 CityArea 移动端直辖区县值保留（`bfc107a`）——暂不纳入

**上游 diff**：`packages/amis-ui/src/components/CityArea.tsx` 的 `getPropsValue()` 中 `if (code % 100 && allowDistrict)` 改为 `&& code !== values[1]`。6 位行政区划码为「直辖区县」（如 `500101` 重庆市万州区，`code % 100` 非 0）时，该值已经占据 `values[1]`（市级列），不再错误地同时写进 `values[2]`（区级列）。测试 `mobileCity.test.tsx` 新增直辖区县回填 / 切换 / 结构化值等多组用例。

**Vamis 现状**

- 唯一对应实现 `packages/vamis/src/renderers/form/InputCity.vue` 是 **25% 精简占位**：内置 3 省示例（北京 / 上海 / 广东）硬编码，只有省 / 市两级 `Select`，无区县列、无 `allowDistrict` / `allowCity` 分支、无 `CityArea` 移动选择器、无行政区划码表。`schema-type-catalogs.ts` 只有 `allowDistrict` 的字段文案，没有消费代码。
- 该 bug 路径（`allowDistrict` + 直辖区县码 + 移动 CityArea）在 Vamis 不存在；照搬这行 `code !== values[1]` 无落点，也无法补「双站验证」。

**决定与理由**：**暂不纳入本次对齐**。不是判定该修复无价值，而是 Vamis 还没有可承载它的 `CityArea` 移动选择器 / 行政区划实现；单独搬运测试或分支没有可验证的落点。待 InputCity 从精简占位升级到含区县与 `CityArea` 移动交互时，再把此提交作为验收用例（直辖区县 `code !== values[1]` 保留、结构化值不伪造 district）。

**风险 / 未实现范围**：InputCity 仍为 25% 精简；移动端直辖区县 bug 在 Vamis 当前实现下不存在，但也意味着 Vamis 尚未支持该交互。记录为后续 InputCity 升级的前置条件。

### 3.3 Drawer body 顶距 spacer（`b07b9e5`）——暂不纳入

**上游 diff**

- `packages/amis-core/src/utils/style-helper.ts`：`formatStyle` 的 `fn(key, value)` 增加 `key = item.propertyAliases?.[key] || key`；`CustomStyleClassName` 增加 `propertyAliases?: Record<string, string>`。
- `packages/amis/src/renderers/Drawer.tsx`：`drawerBodyClassName` 的 classNames 配置加 `propertyAliases: { 'padding-top': '--drawer-content-paddingTop' }`，使 `themeCss.drawerBodyClassName['padding-and-margin'].paddingTop` 同时写入 `--drawer-content-paddingTop`，控制 `.Drawer-body::before` 的 spacer 高度（sticky 内容不被 padding 顶偏）。
- 测试：`event-action/drawer.test.tsx` 断言注入样式含 `--drawer-content-paddingTop: 0px;` 与 `padding-right: 8px;`。

**Vamis 现状**

- `OverlayHost.vue` 的 Drawer body 已有同样的 `::before` spacer（`styles.css` `.vamis-drawer-body::before { height: var(--drawer-body-padding) }`），但只有单一 `--drawer-body-padding` token，没有 `--drawer-content-paddingTop/Right/Bottom/Left` 四向 token。
- Vamis Drawer 尚未接 `themeCss` / `drawerBodyClassName` / `className` 系列（组件 TODO `drawer` 行与 CONTEXT 均写明「`className` 系列与 `themeCss` / `wrapperCustomStyle` 未接」）；`packages/vamis-core/src/custom-style.ts` 的 `CustomStyleClassName` 没有 `propertyAliases`，`formatStyle` 也没有对应分支。
- 因此单独搬运 `propertyAliases` 没有消费者（dead code），只改 token 也不会有行为变化。

**决定与理由**：**暂不纳入本次对齐**。该提交依赖 Vamis 尚未实现的 Drawer `themeCss`（`drawerBodyClassName`）管道；等 Drawer `themeCss` / `className` 系列接入时，按上游同时补 `CustomStyleClassName.propertyAliases`、四向 `--drawer-content-padding*` token 与 `drawerBodyClassName` 的 `padding-top` alias，并做双站桌面 / 375 × 浅 / 深验证。

**风险 / 未实现范围**：Drawer 仍不支持 `themeCss` / `className` 系列（现状缺口，非本提交新增）；Vamis 当前无法通过 themeCss 改 drawer body 顶距，所以 spacer 不一致的问题当前不触发。不改 Drawer 95% 进度。

## 4. 汇总

| 提交 | 结论 | Vamis 落点 | 理由 / 前置 | 验证 |
|------|------|-----------|-------------|------|
| `9d75c38` 公式 | **纳入** | `packages/vamis-formula/src/evalutor.ts` + 两份 `__tests__` | 同源移植，Vamis 存在同 bug；与 `fnFLOOR` 对齐 | formula 测试、typecheck、`pnpm test`、文档活示例浏览器核 |
| `bfc107a` CityArea | 暂不纳入 | 无（InputCity 25% 精简占位） | 无 CityArea 移动选择器 / `allowDistrict` / 区县码；待 InputCity 升级 | 源码核对 |
| `b07b9e5` Drawer spacer | 暂不纳入 | 无（Drawer 未接 themeCss） | `propertyAliases` 无消费点；待 Drawer themeCss 接入 | 源码核对 |

**未实现范围**：CityArea 移动端直辖区县修复、Drawer body themeCss 顶距 alias 均未在 Vamis 实现；本次只交付公式回移与评估记录。未改组件百分比、未合并 `../amis`、未推送远端。

## 5. 浏览器双站验证（公式活示例）

- 页面：Vamis `http://127.0.0.1:5173/docs/concepts/expression` vs Amis `http://127.0.0.1:8888/zh-CN/docs/concepts/expression`，同一个「函数调用示例」活示例：8 个 `static` 表单项的 `label` / `tpl` 字段与表达式逐项一致（Vamis 为 YAML 写法，Amis 为 JSON）；Vamis 文档示例另有 `divider` 分隔项与 `actions: []`（既有文档排版差异，非本任务改动）。
- 配置：桌面 1350×1000、375px 移动预览（Amis `amis-viewMode=mobile` / Vamis `vamis-doc-viewport=mobile`）、浅色与深色（`amis-theme=cxd|dark`、`vamis-theme=light|dark`），4 组 × 2 站 = 8 次运行；真实 Playwright 浏览器，两站 `pageErrors` 全 0。
- 证据：`.gstack/upstream3-verify-2026-12-23/shots/{config}-{site}-expression.png`（8 张）与 `metrics/expression-raw.json`（文本、bbox、计算样式）；复跑 `node .gstack/upstream3-verify-2026-12-23/verify.mjs`（`.gstack/` 已 gitignore，不入库）。
- 文本：8 个值中 7 个两站一致；唯一差异是 `UPPERMONEY(7682.01)`：Vamis `柒仟陆佰捌拾贰元零壹分` vs Amis 6.13.0 `柒仟陆佰捌拾贰元壹分` —— 即本次回移 `9d75c38` 的期望行为，依据见 §3.1 差异表。
- 盒模型 / 计算样式（`UPPERMONEY` 值）：4 配置下字号 14px / 字重 400 / 行高 21px 两站相同；文字色浅 `rgb(21, 27, 38)`、深 `rgb(247, 248, 250)` 两站相同；值盒高桌面 32 / 移动 29 两站相同。宽 / 整体高差异来自两站文档壳（预览宽 762 vs 764，表单总高 754 vs 656，移动 311 vs 333 / 694 vs 512），为既有文档宿主布局差异（见 [FormItem 双站验证](component/form/2026-12-22-formitem-dual-site-verify.md) 差异 #4 等）；本刀未改任何 UI 样式，未据此抬高任何组件百分比。

## 6. 复查命令

```bash
# 上游是否仍是 b07b9e53a（只读）
git -C ../amis ls-remote origin master

# 本地 amis 基线（未合并）
git -C ../amis log --oneline -1 master

# 沙箱不能写 ../amis/.git/FETCH_HEAD 时的临时读取方式
git init --bare /tmp/amis-upstream.git
git -C /tmp/amis-upstream.git fetch --no-tags --depth=8 https://github.com/baidu/amis b07b9e53a69eacb5dc179b17f28fe8b7e86092c5
git -C /tmp/amis-upstream.git log --oneline FETCH_HEAD -8

# 公式回归
pnpm --filter @vamis/formula test

# 仓库门禁
pnpm typecheck
pnpm test
```
