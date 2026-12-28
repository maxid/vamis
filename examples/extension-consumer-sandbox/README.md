# 通用扩展消费方沙箱（虚构温室业务）

本目录是 `docs/superpowers/specs/2026-12-28-vamis-extension-architecture-design.md` §9 阶段 E4c 的独立消费方样板工程，验证「高码产普通 Schema → 沉淀模板 → 低码填参 → 局部微调 → 自定义信封存储」闭环在三档辅助工具与宿主封装下的真实可用性。

## 定位与硬约束（测试锁定）

- **位置独立**：位于顶层 `examples/extension-consumer-sandbox/`，不在 `packages/*/src` 内，也不是任何真实产品现网仓。
- **通用性**：沙箱虚构「绿源温室（Greenhouse Console）」业务域与信封协议（`gh.page/v1`、`gh.wall/v1`、业务码 `code: '0'`），源码与测试不含任何真实消费方/客户标识（`sandbox-guards.test.ts` 静态扫描）。
- **只用公开包出口**：沙箱所有 `.ts`/`.vue` 源码与测试的 `import` 只指向各包 `package.json` `exports` 中声明的公开子路径（`@maxid-open/vamis-core`、`@maxid-open/vamis-core/template`、`@maxid-open/vamis-core/envelope`、`@maxid-open/vamis-core/schema-ops`、`@maxid-open/vamis/blocks`、`@maxid-open/vamis/template-panel`、`@maxid-open/vamis-editor/inspector`、`@maxid-open/vamis-editor/lazy`、`@maxid-open/vamis-sdk` 等）或沙箱目录内部相对路径；禁止 `../../packages/...` 跨目录深路径私货 import（`sandbox-guards.test.ts` 用路径解析断言锁死）。

## 如何运行

在仓库根目录执行（无需 `pnpm install`、无需改动 `pnpm-lock.yaml`）：

```bash
# 1. 运行沙箱独立 vitest（自带 vitest.config.mts，从各包 package.json exports 生成公开出口 alias）
pnpm exec vitest run --config examples/extension-consumer-sandbox/vitest.config.mts

# 2. 根全仓 typecheck（根 tsconfig.typecheck.json 的 include 已纳入本沙箱目录）
pnpm typecheck
```

> `vitest.config.mts` 对公开包名按 `package.json` `exports` 建立开发态源码 alias，其中 `@maxid-open/vamis-sdk` 根名映射到其 `src/embed.ts`（正式 npm 安装消费对应包根产物 `dist/sdk.js` 的 `vamis.embed`；源码入口 `src/index.ts` 亦导出同一 `embed`），并固定 `vue`/`pinia` 到工作区唯一 ESM 实例，避免跨目录多实例。沙箱测试已纳入根 `pnpm typecheck`（`tsconfig.typecheck.json` `include` 覆盖本目录，`paths` 提供公开子路径映射）。

## A/B/C 三类业务承载映射（对应主规格 §1）

| 承载类 | 主规格定义 | 本沙箱对应物 | 关键文件 |
|---|---|---|---|
| **A 类：标准 CRUD / 表单 / 详情页** | 普通 Schema 或布局模板实例化承载 | 温室分区监测页模板 `greenhouseMonitorTemplate`、AI 高码示例 `sourceAiHighCodeSchema` → `createTemplateDraft` 草稿 → 第 0 档 `TemplateParamsPanel` 填参 → `instantiateSchemaTemplate` 产出普通 Schema 真源 → `validateSchema` 门禁 → 双入口运行 | `src/templates.ts`、`__tests__/sandbox-e2e.test.ts` 用例 1 |
| **B 类：领域复合区块（Block）** | 复杂领域组件由宿主 Vue 封装成一个 `type`，经 `schema.props` 传参与事件/动作编排 | `EnvMatrixBlock.vue`（多指标阈值矩阵）经 `defineVamisBlock` 封装成 `type: 'gh-env-matrix'`，暴露 `propsSchema`/`events`/`requiredEnvCapabilities`；`schema.props` 参数由 Inspector `propsNamespace="props"` 局部微调 | `src/blocks/EnvMatrixBlock.vue`、`src/blocks.ts`、用例 2 与用例 7 |
| **C 类：外层壳与专属大屏** | 登录壳、租户导航壳、专属壳归宿主 Vue 应用，Vamis 只渲染页面内容 | `HostShell.vue`（宿主顶栏、侧边菜单、原生 Vue 台账页切换、权限 `role` 注入与 `appearance-scope="local"`），内部用 `VamisRoot` 只渲染内容 Schema | `src/HostShell.vue`、用例 5 |

## 三档辅助工具在第 6 节闭环流程中的位置

1. **高码生成**：LLM 产出普通 Schema（或宿主 Block 组合 Schema）→ 宿主 `validateSchema` 严格门禁（传 `availableTypes`、`contracts: blockContracts(envMatrixBlock)`、`availableOperations`、`customActionTypes`、`availableEnvCapabilities`）→ 沙箱双入口预览 → 宿主审批保存（原生 Schema 或经 `EnvelopeCodec` 包成 `gh.page/v1` 信封）。
2. **沉淀模板**：`createTemplateDraft` 圈选参数生成 `vamis.template/v1` 草稿（默认实例化产物与原 Schema 深度相等，`validateTemplate` 校验通过）。
3. **低码复用（第 0 档，默认）**：`TemplateParamsPanel`（`@maxid-open/vamis/template-panel`）填参 → 校验失败拦截并给诊断 → `apply` 事件给新普通 Schema 与 `hash`（记录为下次 `baseSchemaHash`）。**不加载 `@maxid-open/vamis-editor`**。
4. **低频微调**：
   - **第 1 档 `VamisNodeInspector`**（`@maxid-open/vamis-editor/inspector`）：改普通节点/子节点属性（`targetPath`），或传 `propsNamespace="props"` 改 Block `schema.props` 内参数；`lossless` 信封经 `applyEnvelopeSchema` 写回并保留 `meta`/`acl`/`customExt`；`projected` 信封自动切换 `ProjectedEnvelopePanel`（`mapPatch` 差异/unsupported 展示与确认/放弃/候选提案导出、`editableBindings` 原子参数直改）。
   - **第 2 档 `VamisLazyEditor`**（`@maxid-open/vamis-editor/lazy`）：低频结构重排时异步加载完整 `VamisEditor`，支持 `provideEnvelopeRegistry` 或 prop 传注册表处理自定义信封。
5. **防覆盖与数据源**：实例化产物为页面真源，改参重实例化前用 `computeSchemaHash` + `evaluateTemplateUpdate` 比对 `baseSchemaHash`：被手工/Inspector 改过时默认保留人工 Schema（`TemplateParamsPanel` 亦内置该提示与「从模板重置」按钮）。后端响应在宿主 `fetcher` 出口经 `toVamisStandardPayload` 归一（M3.2），远程选项 `operation` 经 `env.operations` 注册、未注册拒绝且不回落网络（M3.1），基础数据变更后用 `env.invalidateApiCache` 精确失效对应 `operation` 或 URL 前缀缓存（M3.3）。

## 目录说明

- `src/host-env.ts`：宿主 `fetcher` 出口信封归一、`env.operations`/`env.actionHandlers` 装配、模拟后端 transport。
- `src/envelopes.ts`：宿主自定义 `EnvelopeCodec`（lossless `gh.page/v1`、projected `gh.wall/v1`）与实例级注册表工厂。
- `src/templates.ts`：A 类模板、`sourceAiHighCodeSchema` 高码样例、宿主校验上下文工厂。
- `src/blocks/`、`src/blocks.ts`：B 类领域复合 Block 组件、`defineVamisBlock` 定义与局部 `renderers` 映射。
- `src/HostShell.vue`：C 类宿主外壳样例。
- `src/index.ts`：宿主适配原型统一导出面。
- `ADAPTER_AND_GAPS.md`：宿主正式接入时的适配代码原型说明与 Vamis 通用扩展点缺口清单。
