# JS SDK 设计

> 状态：**已完成 90%** · Amis 核对：入口主路径 + Vamis 源码 / 活示例 · 对应站点：`/start/sdk` · 源码：[website/src/start/sdk.md](../../../website/src/start/sdk.md)

## 0. 设计结论

SDK 页定义**任意 HTML 嵌入**：`sdk.js` loader + `vamis.embed('#root', schema)`，与 Vue `VamisRoot` 同内核/注册表。设计重点是构建产物、样式、API 与失败态。

## 1. 边界与优先级

1. **产物**：`pnpm --filter @maxid-open/vamis-sdk build` → `dist/sdk.js`/`sdk.css`。
2. **入口**：`vamis.embed`；`registerRenderer` 同注册表。
3. **样式**：`sdk.css` 必须加载；否则控件裸奔。
4. **作者态**：schema 可 JSON/YAML；embed 参数与 locale 目标契约。
5. **API**：doAction/getComponentByName/reload 等（以 SDK 导出为准）。
6. **安全**：不搬 amisRequire；不执行不可信 JS。

## 2. 内容契约

- 先给最小 HTML（含 css/js），再给 API 表。
- 构建前提写清；不写不存在 CDN。
- 给未加载 css/找不到 root/未注册 type 失败态。
- 与 getting-started/i18n 互链。

## 3. 实现

- [SDK src](../../../packages/vamis-sdk/src)：embed/register。
- [SDK spec](../../superpowers/specs/2026-10-21-vamis-js-sdk.md)：契约。
- [Vite SDK build](../../../packages/vamis-sdk)：产物。

## 4. 缺口与交付物边界

- npm/CDN 版本口径未稳定（除 SDK alpha 发布推进外，其余包源码入口/预编译产物仍需按 `CONTEXT.md` 与 Pro §7.2 门槛验收）。
- ~~locale 参数未注入~~（旧结论已过时）：SDK 已支持 `EmbedProps.locale`、`updateProps({ locale })`、`updateSchema(schema, { locale })`（`packages/vamis-sdk/src/embed.ts` 更新响应式 `state.locale` 而不重挂 Vue app）、`registerLocale`/`extendLocale`/`makeTranslator` 与 schema 语言覆盖（见 [国际化设计](../extend/i18n.md) §2）。
- **组件运行时内置文案的独立环境 i18n（CC-04c 通用机制与 Action 兜底已在工作区落地实测，尚未提交）**：规则是组件运行时词包在不加载 editor 的纯 SDK / 独立 Vue / lazy 路径中由组件侧显式注册（`extendLocale(..., false)` 保留宿主覆盖），不能依赖先打开编辑器事件页，也不能把全量面板语言包或 editor 拉进 lazy/SDK 入口（CC §8.2、§12.2）。当前工作区已交付通用助手 `packages/vamis/src/component-runtime-locale.ts` 并把 `Action.vue` 两处兜底改为 `translateComponentRuntime(env, 'Action.runtime.failed')`；本轮实测通过：SDK `embed` 初始英文与 `updateProps` zh→en 真实点击切换、两个并存不同语言 `embed` 实例隔离、切语言保留 `Error.message` 原文（`action-embed-runtime-i18n.test.ts` 3/3），以及 lazy chunk 只在 Action chunk 加载时注册兜底且不拉 editor / 全量 `register.ts`（`action-lazy-runtime-i18n.test.ts` 1/1），独立 Vue `VamisRoot` 与 `translateComponentRuntime` 用例 8/8 通过。剩余边界：改动未提交、全量回归待主代理确认；除 `Action.runtime.failed` 外的其余组件内置文案仍在逐步抽取（见 [i18n 硬编码清单](../extend/i18n-hardcoded-inventory.md)），不能写成所有组件内置文案均已覆盖。
- **AI / Pro 交付物的运行端独立性（AI §1 / Pro §1、§7）**：AI 或 Pro 生成后的交付物是普通 Schema（或编译后的 `app.pages`）+ 资源/词包配置，必须能在**不安装 `@maxid-open/vamis-pro`、不运行模型服务/AI 工具**的环境中直接通过 `vamis.embed` 或 Vue `VamisRoot` 运行。Pro 包当前是私有工作区生成期模块（`private: true`，源码 `./src/index.ts` 入口），外部分发要求的编译后 ESM + `.d.ts`、预编译 CSS（消费者无需配置 Tailwind 扫描）及「空 HTML 只加载 SDK 与 `sdk.css`」验收是 **Pro-04 独立门槛**，通过前不承诺 npm 安装或外部消费（Pro §7.2）。

## 5. 验收清单（已核对）

- [x] 产物/嵌入/注册边界已盘点
- [x] SDK 源码/spec 已定位
- [x] 最小 HTML 按文档跑通
- [x] 构建产物路径/说明核对
- [x] 失败态可复现
- [x] API 表与导出一致
- [x] 与 getting-started/i18n 互链
- [x] `locale` 通过 `EmbedProps.locale` 注入并经 `updateProps({ locale })` / `updateSchema(schema, { locale })` 动态切换（`embed.ts` 状态更新 + 现有 SDK `i18n.test.ts` 实证；旧缺口描述已纠正）

### 契约组件运行时词包与 AI/Pro 产物验收

- [x] CC-04c SDK/lazy 运行时词包（`Action.runtime.failed` 路径，2026-12-26 工作区已落地且本轮实测通过，尚未提交合入）：不加载 `@maxid-open/vamis-editor` 的纯 SDK `embed` 与 lazy 路径下触发失败动作，内置错误兜底按 `EmbedProps.locale` / `updateProps({ locale })` 同实例切换中英文；依赖检查证明 lazy 仅在 Action chunk 加载时注册且未拉入 editor 或全量 `register.ts`，`contracts` 纯入口不引用 `component-runtime-locale`；宿主预置 `extendLocale` 与后续覆盖不被默认包覆盖，`Error.message` 与业务字段值不改写（`action-embed-runtime-i18n` 3/3、`action-lazy-runtime-i18n` 1/1、`action-runtime-i18n` 5/5、`component-runtime-locale` 3/3、`contracts-pure-entry` 3/3 本轮实测通过）
- [ ] CC-04c 全组件收口：除 Action 兜底外其余组件内置文案抽取进运行时词包，上述工作区改动合入并通过根全量测试后，方可宣称 SDK 上所有组件运行时内置文案随 `updateProps({ locale })` 完整切换。
- [ ] AI/Pro 交付物脱离生成端验收：将 AI/Pro 产出的序列化 Schema（及分离交付的应用词包）保存为 JSON 后，在不含 `@maxid-open/vamis-pro`、不启动任何模型服务的干净页面仅用 `vamis.embed`（及单独 `VamisRoot`）加载并跑通核心查询/审核 Mock 流程（AI §9.1 第 5 步、Pro §7 Pro-04）。
- [ ] Pro-04 外部分发验收（若未来申请公开 npm 安装 Pro 或相关运行库）：在仓库外空目录安装实际打包产物、禁用 workspace 别名与源码 Tailwind 扫描，分别验证编译后 ESM + `.d.ts`、完整预编译 CSS（布局/窄屏/图标字体/主题正常、无资源 404、无意外 Monaco/ECharts 首屏加载）以及「空 HTML 仅引 SDK 与 `sdk.css`」挂载同一 JSON；任一不过则继续私有使用（Pro §7.2）。
