# Playground YAML 示例挂载冒烟验证

- 日期：2026-12-24
- 看板任务：`t-mxukonkp-9g3v5z`（40｜示例冒烟测试：挂载全部 YAML 样例并断言无未知类型占位）
- 结论：`@vamis/sdk` 新增 `__tests__/playground-examples-ui.test.ts`，动态发现并挂载 `playground/src/examples/*.yaml` 全部样例；逐例断言无「未知类型」占位并检查标题 / 关键文案。定向测试 **16 / 16 通过**，`pnpm typecheck` **0**；仅本地提交，未推送。

## 1. 实现

- 测试文件：`packages/vamis-sdk/__tests__/playground-examples-ui.test.ts`，随 `pnpm test` 的 `@vamis/sdk`（`vitest run`）自动执行。
- 示例发现：与 `playground/src/samples.ts` 同一加载方式，`import.meta.glob('../../../playground/src/examples/*.yaml', { eager: true, query: '?raw', import: 'default' })` 读取实际文件；**不写死数量**。任务描述落单时记录为 14 个，落地时仓库实际为 **15 个 YAML**（2026-12-23 新增 `editor-showcase.yaml`），测试按实际 glob 结果全覆盖。
- 每个样例单独一条 `it`（用例名含文件名，失败信息以 `file: reason` 开头，能直接定位到具体样例）：
  - 用 SDK `embed(host, yaml, …, { trusted: true, parseLocation: false, fetcher, notify, onDiagnostic })` 挂载，和 playground `/examples` 一样走 `parseSchemaText` → IR → `VamisRoot` 的编译路径；等待 `.vamis-root` 和标题出现后结算异步微任务。
  - 断言 DOM 无 `[data-slot="unknown-renderer"]`、`textContent` 无「未知类型」、`onDiagnostic` 无 `type: 'renderer'` 的未知类型诊断。
  - 断言至少渲染出 `.vamis-node`，且标题与每例登记的若干关键文案（标签、面板标题、初始可见结果）出现在 DOM 中。
- 另有 1 条发现守卫：至少发现 1 个 YAML；当前实际文件都必须有 `EXPECTATIONS`（新增 YAML 不补期望即失败），期望表也不能残留已删除的文件。
- 样例清理：移除 `playground/src/examples/form-page.yaml` 与 `playground/src/examples/validation-page.yaml` 末尾演示用的 `type: unknown-chart / title: 未知类型应占位` 两个非法节点（Vamis 早期「未知 type 不崩」演示遗留，Amis 无对应示例）。样例本身若要检查未知类型占位，应由单独的反向测试构造，而不是混在 playground 示例里让冒烟测试必然变红。

## 2. 稳定性与测试替身（不伪造浏览器行为）

- happy-dom 没有真实 Canvas：`widgets-page.yaml` 的 `chart` 会走真实 ECharts，因 `getContext()` 为 null 触发 zrender `clearRect` 异步异常。沿用现有 `chart-ui.test.ts` / `combo-input-batch-ui.test.ts` 的公开测试钩子 `setChartRuntimeLoader`，用最小可调用 runtime（`init` / `registerTheme` / `registerMap` + 实例空方法）隔离图表绘制；**不** mock `getContext` / 盒模型 / `getBoundingClientRect`。本测试不覆盖 Canvas 像素。
- `display-extra.yaml` 的 `iframe src=https://example.com` 在 happy-dom 会发真实网络请求；用文件级 `@vitest-environment-options {"settings":{"disableIframePageLoading":true}}` 关闭 iframe 页面加载（不加载外站页面，也不 mock 组件），并只吞掉 happy-dom 因该设置产生的固定 `Iframe page loading is disabled` 环境错误，其它 `console.error` 照常输出。
- 所有样例 API 统一走测试 `fetcher`（`env.fetcher`，`embed.test.ts` 已有能力）返回空成功 data，避免离线测试访问本机 mock 端口；因此列表 / 表格初始为「暂无数据」是预期状态。

## 3. 覆盖与未覆盖边界

覆盖（当前 15 个 YAML，均逐例挂载并检查标题 + 关键文案）：

`combo-form.yaml`、`crud-extra.yaml`、`crud-page.yaml`、`display-extra.yaml`、`editor-showcase.yaml`、`events-page.yaml`、`form-extra.yaml`、`form-page.yaml`、`layout-extra.yaml`、`pickers-page.yaml`、`validation-page.yaml`、`vamis-rest.yaml`、`vamis-semantic.yaml`、`widgets-page.yaml`、`wizard-page.yaml`。

未覆盖（明确不在本冒烟范围）：

- `playground/src/examples/vamis-form.json`：任务是 YAML 样例冒烟；JSON 示例未纳入本测试。
- 交互与动作：按钮点击、弹窗 / 抽屉打开、向导下一步、校验提交、事件动作、API 真实返回 / 分页 / 筛选均不断言。
- 按需加载内容与浮层：折叠、未激活 Tab、下拉菜单、Dialog / Drawer 内容等初始不在 DOM 的文案不在关键文案期望内。
- 视觉与主题：不比较截图 / 计算样式 / 盒模型，不测 375px / 深色 / `themeCss`；Canvas 图表绘制与跨域 iframe 加载被测试替身 / 环境设置隔离。
- 不是 Amis 示例对标：本次未改渲染器、样式、token、Amis 兼容 schema 字段或主题；删除的两个节点是 Vamis-only 的未知类型演示节点，不是 Amis 文档主路径示例。因此 Amis 6.13.0 双站浏览器、初始化后盒模型、浅 / 深主题对标对本任务不适用；也不据此调整任何组件百分比 / 80%+ 状态。

## 4. 验证记录

| 检查 | 结果 |
|------|------|
| `pnpm --filter @vamis/sdk exec vitest run __tests__/playground-examples-ui.test.ts` | **16 / 16 通过**（1 条发现守卫 + 15 个 YAML 逐例用例），无 stderr 噪声 |
| 红测定位：临时在 `form-page.yaml` 放回 `unknown-chart` 后跑同一命令 | **1 失败 / 15 通过**；失败用例 `mounts form-page.yaml without unknown placeholders and renders its key content`，断言消息 `form-page.yaml: rendered unknown renderer placeholder`；验证后已还原 |
| `pnpm test` | 既有非本任务红灯导致 exit 1：formula **185 / 185**；core **1348 / 1351**（`group.test.ts` 仍断言 Group 文档 75% 而现为 85%、`mock-brand.test.ts` 官网文案、`spec-layout.test.ts` 根目录 spec 白名单缺 `2026-12-23-amis-upstream-3-commits-eval.md`）；`&&` 在 core 停止，editor / sdk 分别单跑：editor **25 / 25**、sdk **971 / 973**（既有 `i18n.test.ts` / `input-table-highlight-ui.test.ts` 2 条失败；本任务 `playground-examples-ui.test.ts` **16 / 16** 通过） |
| `pnpm typecheck` | **0 错误**（exit 0） |
| 提交 | 已本地执行 `git commit`（只含本任务改动），**未推送远端**；提交哈希见看板执行报告 / 评论 |

全量结果（2026-12-24 本机）：上述 3 条 core 失败与 2 条 SDK 失败均为仓库既有问题（对应文件与断言不在本任务改动内）；本任务新增测试在定向与 SDK 全量里都全过。`spec-layout.test.ts` 的根目录白名单守卫要求跨组件 spec 先入白名单：本任务验证规格放在 `docs/superpowers/specs/component/other/`，不新增根目录 spec、不扩大既有白名单缺口，也不修改白名单去掩盖既有红灯。
