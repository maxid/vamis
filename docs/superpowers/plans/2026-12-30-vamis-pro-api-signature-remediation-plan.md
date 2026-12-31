# vamis-pro API 签名与命名规范收敛整改计划（先规则后实施）

- 版本：1.0
- 日期：2026-12-30
- 模块：`packages/vamis-pro`（公开导出与签名）、`packages/vamis-sdk`（`__tests__` 文档实跑与集成回归，不改 SDK 产品代码）、`packages/vamis-core`（仅测试复用 `evalExpression` 验证公式，不改 core 代码）、`website/src/pro`（对应指南示例同步）、`packages/vamis-pro/README.md`
- 状态：**部分实施（仅 `SIG-04` 已于 2026-12-30 经用户授权随 CodeGen 私有产品地基 F2a 落地）；其余批次计划待评审、未授权编码实施**（除 Checklist 中已标注完成的 `SIG-04` 项外，其余批次均为未勾选的 `planned` 项；不上调任何进度百分比、不动 `PRO_CAPABILITY_MANIFEST`）
- 实施基线：分支 `dev`，核查 HEAD `0e2f694f`（已含并行提交 `0301e9d8`/`bd29b3c4` 与 `670f7ac6` 详情承载方式改动）
- 上位关联：[Vamis Pro 设计规范](../specs/2026-12-26-vamis-pro-design.md)、[Vamis Pro 业界共性能力设计](../specs/2026-12-29-vamis-pro-industry-commonality-design.md)、[Vamis Pro 执行计划](2026-12-26-vamis-pro-execution-plan.md)、[包分工规则](../../../.cursor/rules/packages.mdc)、[收工三档规则](../../../.cursor/rules/update-progress.mdc)

> **编号约定（避免与既有计划撞号）**：Pro 共性规划的 `G-A～G-E`/`D-B*`、组件缺口治理的 `M*`/`CR-*`、设计器配套的 `D0–D3`、契约执行的 `CC-*` 均已在各自文档占用编号。本计划使用独立的 **`SIG-01`～`SIG-16`** 作为整改事项编号、**`SIG-R0`～`SIG-R4`** 作为执行批次编号；引用其它文档编号时一律带文档名前缀。

---

## 1. 本轮已执行范围与后续实施授权边界

### 1.1 本轮已完成（纯计划文档落盘，零代码改动）

- 新建本整改计划 `docs/superpowers/plans/2026-12-30-vamis-pro-api-signature-remediation-plan.md`。
- 放在 `docs/superpowers/plans/` 目录，**不**新增 `docs/superpowers/specs/` 根目录文件，因此不需要改动 `packages/vamis-core/__tests__/spec-layout.test.ts` 的 `GLOBAL_SPECS` 白名单。
- 在 `CONTEXT.md` 按收工档 1 只加「最近交付」一句与「后续计划」一条（待评审/未授权编码指针），不改组件进度数字与状态表。
- 未执行 `git commit` / `git push`（按 `AGENTS.md` 在回复末尾提供建议 commit message）。

### 1.2 后续实施授权规则

1. `SIG-R1`～`SIG-R4` 各批次**可单独授权，也可组合授权**；`SIG-R0` 是与各批次同跑的前置检查（不落行为改动）。用户未明确授权的批次一律不启动、Checklist 保持未勾选，且不得移入 `done`。
2. **冻结边界（任何批次默认均不动）**：
   - `PRO_CAPABILITY_MANIFEST`（`packages/vamis-pro/src/capabilities.ts`）全部 `status`（含 `planned` 项）与 `package.json` 的 `"private": true` 保持原状；本整改**不等于**批准 Pro-03 / Pro-04 / E-2 或 npm 公开发布。
   - Amis 兼容 Schema 外部字段与值不改名：`type`、`schemaUrl`、`pages`、`api`、`label`、`visible`、`schemaApi`、`hideInMenu`、`actionType`（含 `proReloadMenus` / `proLogout` 两个动作名值）全部冻结。`pro-admin` 的 `access` / `menuApi` / `menuOptions` / `menuTransition` / `apiEnvelope` 等自有 JSON 字段名与默认值在第一批至第三批保持兼容，不做破坏性重命名。
   - 不以「统一签名」为名改变纯函数运行时输出语义：旧签名调用返回的 JSON 结构必须保持不变；签名收窄只收窄**运行时本来就会抛错拒绝**的输入（`SIG-04` 已逐项核实）。
   - 不删除任何现有导出符号（包括 `buildAccessExpr` 等重复项），只做新增导出、类型标注精确化、重载与 `@deprecated` 标记；物理删除旧导出留待后续单独授权的 alpha 清理任务。
   - 不跑 `compare`、不跑 `pnpm sdk:build`（除非某批实际改动了对照探针能扫到的静态 schema 或全局 token，经核实本计划纯函数签名/类型整改不命中该条件；`schema-meta.ts` 文案改动只跑 `pro-schema-meta` 等元数据测试）。不改可见渲染器 UI，故不做双站组件视觉对照。
   - 当前 `dev` 常有并行任务推进：每个批次开工前先核对 `git status` 与目标文件是否被并行占用；提交（仅在用户当轮明确要求时）一律精确 `git add -- <files>` 或补丁拣选共有文件（如 `CONTEXT.md`），**禁止 `git add -A` / `git add .`**。

---

## 2. 背景与客观基线盘点

### 2.1 评审依据

2026-12-30 使用 TypeScript Compiler API（`createProgram` + `getExportsOfModule` + 别名解引用）实测了 `@maxid-open/vamis-pro` 的三个代码入口全部导出符号与函数签名，并在 `/tmp` 干跑了 `declaration` 发射：

- 包 `exports` 只开放 4 个入口：`"."`（`src/index.ts`）、`"./runtime"`（`src/runtime.ts`）、`"./renderers"`（`src/renderers/index.ts`）、`"./styles.css"`。**深路径源码导入被 `exports` 封装屏蔽**。
- 导出规模（符号数，含跨入口少量重复 re-export）：
  - 包根 `.`：**176 个**（68 个值导出、108 个类型导出）——单入口偏宽。
  - `./renderers`：**57 个**（40 个值导出、17 个类型导出）。
  - `./runtime`：**19 个**（6 个值导出、13 个类型导出）。
  - 三入口合计 252 个导出项、去重后 **243 个独立符号**。
- `tsc --declaration` 干跑结果：**0 个 TS4023/4025「私有名不能发射声明」错误**（TypeScript 会把非导出本地类型别名内联或局部声明到 `.d.ts`；干跑中出现的 `.vue` TS2307 仅因临时脚本未配 Vue shim，与签名无关）。
  - 因此 P0 问题的准确定性是：**外部 TS 调用方无法从包公开入口按名字 `import type` 参数类型，或公开类型表达式引用了私有实现符号名**，而不是「包发不出声明文件」。整改方案据此设计，避免为不存在的编译阻断做破坏性大改。

### 2.2 已核实的关键源码事实（实施时按当前 HEAD 再复核一次）

- `layouts/admin.ts` 的 `legacyApp(...)` 最后一行是 `return putDisplay(app, 'brandName', brandName) satisfies SchemaObject`，而 `putDisplay` 的声明返回类型就是 `SchemaObject`——故 `ReturnType<typeof legacyApp>` 与 `SchemaObject` **完全等价**，直接改写为 `SchemaObject` 零类型语义变化。
- `layouts/admin-menu.ts` 中 `type RouteLike = Record<string, unknown>`（未 `export`）——`mergeMixedAdminPages` 返回 `RouteLike[]` 直接写成 `Array<Record<string, unknown>>` **完全等价**。
- `presets/auth-login.ts` 中 `type CredentialFormOptions` 与 `type CredentialRequest` **未加 `export`**，但被包根导出的 `createCredentialForm(options, request)` 作为参数类型。
- `must-change-password.ts` 的 `export interface MustChangePasswordControllerOptions` 与 `renderers/routes.ts` 的 `export interface NormalizePageOptions` 在源文件已导出，但未从 `./renderers` re-export；后者被 `Omit<NormalizePageOptions, 'routeUrl'>` 用于公开参数类型。
- `resource/compile-crud.ts` 中 `ProResourceActionBinding.presentation?: ProOverlayPresentation | 'page' | 'inline'`（约第 31 行），而同文件 `ProCrudSpec.presentation?: ProOverlayPresentation`（`'dialog' | 'drawer'`）。运行时 `create`/`update` 对 `'page' | 'inline'` 一律抛 `UNSUPPORTED_PATTERN`，`remove`/`batchRemove` 硬编码确认 `dialog`，详情用 `ProOverlayPresentation`——**没有任何动作接受 `'page' | 'inline'`**（类型签名说谎的实例）。
- `context.ts` 已实现并导出了 `useProExtensions`，但 `renderers/index.ts` 只 re-export 了 `provideProExtensions`，漏了 `useProExtensions`（`useProAccess`/`useProProgress` 均成对导出）。
- `crudSpec` 权限规则编译（`resource/fields.ts` 的 `compileProAccessRuleExpr`）与 `ProAccess` 规则编译（`access/rule.ts` 的 `compileAccessExpr`/`buildAccessExpr`）在**字符串 `access` 语义**（前者恒为表达式、后者先查 `rules` 表）、**token 字符集**（`CODE_RE` 不含 `/`、`ACCESS_TOKEN_RE` 含 `/`）上存在设计差异，在 `{all,any}` 与空数组处理上存在非必要差异。前者不可盲目改成先查 `rules` 表（会改变存量字符串规则语义），后者可做向后兼容扩展（`SIG-13`）。

---

## 3. 整改目标与非目标

### 3.1 目标

1. **类型可导入闭环**：包所有公开入口导出的函数/类型，其参数与返回类型引用的本包具名类型都能从公开入口 `import type` 获得；公开签名不再出现 `ReturnType<typeof 私有函数>` 或未导出类型别名。
2. **参数形态统一**：新推荐签名统一为「主数据参数 + 可选单一 options 对象」（位置参数总数 ≤ 3，推荐 1–2 个）；消除必填裸 `boolean` 位置参数与内部错误定位 `path` 必填参数外泄。
3. **类型诚实**：TS 签名声明的取值范围与运行时真实接受的取值一致，不用类型暗示运行时必拒的枚举值。
4. **去重与职责清晰**：`buildAccessExpr` / `compileAccessExpr` 单一内部实现、明确主次；`crudSpec` 与 `ProAccess` 两套权限编译在共同规则子集上真值一致、各自特有边界写进 JSDoc。
5. **导出配对与包面受控**：`provide*` 与对应 `use*` 成对导出；公开导出名单与签名类型可见性由自动化测试锁定，防止后续继续长出异形签名。

### 3.2 非目标（本计划明确不做）

- 不合并 `crudSpec` 的字符串 `access` 语义到 `rules` 查表语义（会改变存量行为）。
- 不删除旧位置参数重载或任何现有导出函数/类型（仅标 `@deprecated`；删除另开授权）。
- 不批量重命名现有导出函数/类型/Schema 字段（如不强改 `compileProDict` 加/去 `Pro`、`putDisplay` 改名），只对新增 API 执行统一命名规范，并对冗余旧导出加 `@deprecated` 提示。
- 不改 `package.json` `private`、不发 npm、不动 `PRO_CAPABILITY_MANIFEST`、不改渲染器 UI 行为。

---

## 4. 通用整改规则（所有批次共同遵守）

| 规则编号 | 规则 | 具体要求与反例 |
| --- | --- | --- |
| **GR-01** | 单一内部真源 + `@deprecated` 委托 | 任何兼容重载/别名内部必须调用同一个未导出的核心实现函数，**禁止**复制两份业务逻辑；旧签名 JSDoc 写 `@deprecated 请改用 ... 的 options 形式（保留至下一 alpha 清理窗口）`。 |
| **GR-02** | options 对象参数形态 | 推荐签名形如 `fn(mainInput, options?: FnOptions)`。禁止新增必填裸 `boolean` 位置参数（用 `{ enabled?: boolean }` 或语义明确的字段名）；禁止把内部报错定位 `path` 作为必填位置参数暴露（放 `options.path` 并给默认值，如 `'api'` / `'access'`）。 |
| **GR-03** | 公开类型可导入 | 本包自有类型出现在公开签名里时，该类型名必须可从引用它的公开入口导出（外部依赖类型如 `SchemaObject`、`ApiObject`、`ApiEnvelopeConfig`、`ThemeChrome` 来自 `@maxid-open/vamis-core`，不要求从 Pro 重复导出，但必须在源文件正常 `import type`）。公开签名禁止出现 `ReturnType<typeof 私有标识符>`、`Omit<未导出接口, ...>`。 |
| **GR-04** | 类型与运行时不撒谎 | 类型联合不得包含运行时对所有分支都会拒绝的取值。若类型收窄会使原本运行时抛错的输入在编译期也报错，属于**安全收窄**（如 `SIG-04`），但必须保留运行时抛错校验供纯 JS 调用方使用。 |
| **GR-05** | 动词与后缀约定（约束新增 API） | `create*`：构造实例、控制器或新 Schema 模板；`compile*`：把结构化元数据编译为 Vamis Schema / 表达式；`normalize*`：配置输入校验并归一化为 `Normalized*` 形态；`evaluate*`：执行求值返回布尔/结果；`resolve*`：由当前状态/路径派生派生状态；`project*`：纯只读结构投影/映射（新的纯数组映射优先用 `project*` 或 `transform*`，不再新增纯函数 `apply*` 动词）；`merge*`：纯数据合并；`pick*`：白名单挑选；`assert*`：失败抛错；`validate*`：返回诊断列表；谓词函数/钩子用 `is*` / `should*`。配置类型后缀：可选参数包 `*Options`、结构配置 `*Config`、仅 `UiTemplate` 参数用 `*Params`。本包自有领域核心类型用 `Pro` 或明确领域前缀（新导出避免裸通用名如 `putXxx`）。 |
| **GR-06** | 纯函数不变性 | `compile*` / `normalize*` / `project*` / `merge*` 纯函数不得修改入参对象，返回值不得与入参共享可变嵌套引用（沿用 `clonePlainData` / 深拷贝惯例）；验收测试用深冻结 `Object.freeze` 递归夹具实跑。 |
| **GR-07** | 测试锁签名而非只锁运行时 | 类型改动必须靠 `vue-tsc` 与编译期类型断言验证（含 `@ts-expect-error` 负向断言），不能只靠运行期 `vitest`（Vitest 经 esbuild 编译不做类型检查，`@ts-expect-error` 无效时只有 `pnpm typecheck` 能抓到）。 |

---

## 5. 逐项整改明细（`SIG-01`～`SIG-16`）

> 下表所有「目标签名」中的新增类型（如 `CompileProApiBindingOptions`）也必须同步从**所在公开入口**导出并遵守 GR-03。

### 5.1 P0：类型可导入与类型诚实性（`SIG-R1`）

#### SIG-01：导出 `CredentialFormOptions` 与 `CredentialRequest`

- 位置：`packages/vamis-pro/src/presets/auth-login.ts`（`type CredentialFormOptions` 约 189 行、`type CredentialRequest` 约 219 行）、`packages/vamis-pro/src/index.ts`。
- 现状：两个类型未 `export`，但被包根导出的 `createCredentialForm(options: CredentialFormOptions, request: CredentialRequest): SchemaObject` 引用。
- 目标改法：
  - `auth-login.ts` 中改为 `export type CredentialFormOptions = ...`、`export type CredentialRequest = ...`（类型名不变，零破坏）。
  - `src/index.ts` 从 `./presets/auth-login` 的 `export type { ... }` 列表中追加 `CredentialFormOptions`、`CredentialRequest`（保持字母序或邻近分组一致）。
- 验收断言：
  - `import type { CredentialFormOptions, CredentialRequest, createCredentialForm }` 在类型测试中可用。
  - 类型级相等：`Equal<Parameters<typeof createCredentialForm>[0], CredentialFormOptions>` 与 `Equal<Parameters<typeof createCredentialForm>[1], CredentialRequest>` 成立。

#### SIG-02：`./renderers` 补齐 `MustChangePasswordControllerOptions` 与 `NormalizePageOptions` 类型导出

- 位置：`packages/vamis-pro/src/renderers/index.ts`（源类型分别在 `../must-change-password` 与 `./routes`）。
- 目标改法：
  - `MustChangePasswordConfig, MustChangePasswordController` 同组追加 `type MustChangePasswordControllerOptions`。
  - `./routes` re-export 组追加 `type NormalizePageOptions`。
  - **不改** `Omit<NormalizePageOptions, 'routeUrl'>` 参数表达式本身（避免参数可选/必填结构变动；`NormalizePageOptions` 可导入后该 `Omit` 类型也随之对调用方可引用）。
- 验收断言：从 `@maxid-open/vamis-pro/renderers`（测试内相对路径 `../../vamis-pro/src/renderers/index`）`import type` 两个类型成功；`Equal<NonNullable<Parameters<typeof createMustChangePasswordController>[0]>, MustChangePasswordControllerOptions>` 成立。

#### SIG-03：公开返回类型去除私有符号引用（完全等价替换）

- 位置：`packages/vamis-pro/src/layouts/admin.ts`（`createAdminApp` 重载）、`packages/vamis-pro/src/layouts/admin-menu.ts`（`mergeMixedAdminPages`）。
- 目标改法：
  - `createAdminApp(brandName: ProDisplayText, pages: readonly AdminPage[]): ReturnType<typeof legacyApp>` 改为显式返回 `: SchemaObject`（§2.2 已核实完全等价；不动另外两个 config 重载）。
  - `mergeMixedAdminPages(...): RouteLike[]` 改为显式返回 `: Array<Record<string, unknown>>`（`RouteLike` 即 `Record<string, unknown>` 别名，展开等价；函数体内 `RouteLike` 局部类型别名可保留供内部使用）。
- 验收断言：类型 `Equal` 检查返回值与 `SchemaObject` / `Array<Record<string, unknown>>` 一致；公开签名守卫（`SIG-16`）不再报 `typeof legacyApp`；`createAdminApp` 既有全部测试零改动通过。

#### SIG-04：`ProResourceActionBinding.presentation` 类型与运行时可接受值对齐

- 位置：`packages/vamis-pro/src/resource/compile-crud.ts`（`ProResourceActionBinding.presentation`）。
- 现状：`presentation?: ProOverlayPresentation | 'page' | 'inline'`，但 `'page' | 'inline'` 在运行时任何动作都不被接受（`create`/`update` 抛 `UNSUPPORTED_PATTERN`，`detail` 只取 `ProOverlayPresentation`，`remove`/`batchRemove` 固定确认弹窗）。同时 `ProCrudSpec.presentation` 与 `actions.detail.presentation` 已经使用 `ProOverlayPresentation`。
- 目标改法：
  - 把 `ProResourceActionBinding.presentation?: ProOverlayPresentation`（`'dialog' | 'drawer'`）。
  - `validateActionShape` 中 `'page' | 'inline'` 的运行时分支与 `buildWriteForm` 里的 `UNSUPPORTED_PATTERN` 抛错**保留不删**（纯 JS 未走 TS 编译的调用方仍有运行时保护，行为契约不变；若希望统一报错文案保持不变，就不动 `validateActionShape` 里允许字符串形状后由下层抛 `UNSUPPORTED_PATTERN` 的既有流程——只改 TS 类型注解即可，零运行时代码改动）。
- 验收断言：
  - 在 `vamis-pro` 测试或专用 `.ts` 类型测试文件写 `const p1: ProOverlayPresentation = 'drawer'` 正常，写 `// @ts-expect-error page presentation unsupported` + `const p2: ProResourceActionBinding = { url: '/x', presentation: 'page' }` 通过 `pnpm typecheck`。
  - 既有测试 `resource-compile-crud.test.ts` 中传 `'page'`/`'inline'` 测运行时抛 `UNSUPPORTED_PATTERN` 的用例如使用了 TS 字面量触发类型报错，用 `as never` 或显式类型转换保留原运行时测试意图（只调整测试夹具类型标注，不删除运行时断言，也不改报错码）。

#### SIG-05：`./renderers` 补齐 `useProExtensions` 导出

- 位置：`packages/vamis-pro/src/renderers/index.ts` 的 `./context` re-export 列表。
- 目标改法：在 `useProAccess, useProProgress, useProSession` 处按字母序插入 `useProExtensions`（`context.ts` 中已有现成导出函数 `export function useProExtensions(): ProExtensionOptions`）。
- 验收断言：值导入 `useProExtensions` 存在且 `typeof useProExtensions === 'function'`；`ExportSnapshot`（`SIG-16`）更新包含 `useProExtensions`。

### 5.2 P1：参数 options 化与兼容重载（`SIG-R2`）

> 每个函数统一采用「双/三重载声明 + 单一实现签名」。实现签名参数宽类型只出现在实现上，对外只暴露重载声明；**新推荐重载写在最前**（TypeScript 按声明顺序匹配首个兼容重载）。

#### SIG-06：`compileProApiBinding` 收敛 options 并兼容旧位置参数

- 位置：`packages/vamis-pro/src/resource/dict.ts`。
- 新增公共类型（从包根导出）：
  ```ts
  export interface CompileProApiBindingOptions {
    /** 报错定位路径（仅用于 ProCompileError.path），默认 `'api'`。 */
    path?: string
    /** 默认方法，缺省 `'get'`。 */
    defaultMethod?: ProApiMethod
  }
  ```
- 重载声明：
  - 新推荐：`compileProApiBinding(binding: ProApiBinding | string | undefined, options?: CompileProApiBindingOptions): SchemaObject`
  - 旧兼容（标 `@deprecated`）：`compileProApiBinding(binding: ProApiBinding | string | undefined, path?: string, defaultMethod?: ProApiMethod): SchemaObject`
- 实现与判别规则：实现签名 `(binding, optionsOrPath?: CompileProApiBindingOptions | string, legacyDefaultMethod?: ProApiMethod)`：
  - `typeof optionsOrPath === 'string'` → `{ path: optionsOrPath, defaultMethod: legacyDefaultMethod ?? 'get' }`（注意旧签名省略第 2 参时 `optionsOrPath` 为 `undefined` → 默认 `path = 'api'`、`defaultMethod = legacyDefaultMethod ?? 'get'`，完全等价旧行为 `path` 必传场景）。
  - 对象或 `undefined` → `path = optionsOrPath?.path ?? 'api'`、`defaultMethod = optionsOrPath?.defaultMethod ?? 'get'`。
  - 函数体后续逻辑共用同一份代码（把原函数体抽成局部变量或直接复用同一实现块，不复制）。
- 内部调用方（`compile-crud.ts`、`compile-pro`/`dict.ts` 内部、`renderers/compile.ts`、`runtime.ts`）可继续传字符串（旧重载兼容），也可顺手改为 options 对象；`packages/vamis-pro/__tests__` 原有传 `'actions.create'` 的测试保持原样运行即验证了旧兼容分支。
- 验收断言：旧写法 `compileProApiBinding({ url: '/api/x', method: 'POST' }, 'actions.create', 'post')` 与新写法 `compileProApiBinding({ url: '/api/x', method: 'POST' }, { path: 'actions.create', defaultMethod: 'post' })` 输出 `toEqual`；错误分支 `ProCompileError.path` 在两种写法下也严格相等；`compileProApiBinding({ url: '/api/x' })` 单参调用合法。

#### SIG-07：`compileProAccessRuleExpr` 的 `path` 改为可选 options/字符串兼容

- 位置：`packages/vamis-pro/src/resource/fields.ts`（包根已导出该函数）。
- 目标签名：
  - 新推荐：`compileProAccessRuleExpr(rule: ProAccessRule | string, options?: { path?: string }): string`
  - 旧兼容（`@deprecated` 可写）：`compileProAccessRuleExpr(rule: ProAccessRule | string, path?: string): string`
  - 默认 `path`：`'access'`（旧必填时传什么就得到什么 path；缺省从原来的运行时 undefined 兜底变成明确 `'access'`——由于 `path` 只进错误 `.path`，成功路径行为完全不变）。
- 验收断言：`{ codes: ['order:approve'] }` 在新旧两参/单参下返回公式字符串完全一致；错误输入的 `.code === 'INVALID_ACCESS_RULE'` 与 `.path` 一致。

#### SIG-08：`normalizeProMenuSource` 消除必填裸 `boolean` 位置参数

- 位置：`packages/vamis-pro/src/transition/menu-transition.ts`。
- 目标签名：
  - 新推荐：`normalizeProMenuSource(input: ProMenuSourceOptions | undefined, options?: { transitionEnabled?: boolean; path?: string }): NormalizedProMenuSource`
  - 旧兼容（`@deprecated`）：`normalizeProMenuSource(input: ProMenuSourceOptions | undefined, transitionEnabled?: boolean, path?: string): NormalizedProMenuSource`
  - 判别：`typeof optionsOrBool === 'boolean'` 走旧参数映射（`transitionEnabled = optionsOrBool`、`path = legacyPath ?? 'menuOptions'`）；否则从 options 读（`transitionEnabled = optionsOrBool?.transitionEnabled ?? false`、`path = optionsOrBool?.path ?? 'menuOptions'`）。注意默认 `transitionEnabled = false` 与 `pro-admin` 在未开 `menuTransition` 时传 `false` 的行为一致；`pro-admin` 内 `menuSourceNorm` 调用建议改为新 options 写法 `{ transitionEnabled, path: 'menuOptions' }` 作为示范。
- 验收断言：`normalizeProMenuSource(input, true)` 与 `normalizeProMenuSource(input, { transitionEnabled: true })` 输出 `toEqual`；单参 `normalizeProMenuSource(undefined)` 返回 `transitionEnabled=false` 对应的归一默认值；非法 `format` 抛 `INVALID_SHELL_CONFIG` 且 `.path` 符合参数来源。

#### SIG-09：`projectAccessOnNode` 推荐单 options 签名，旧多态位置参数降级 `@deprecated`

- 位置：`packages/vamis-pro/src/access/rule.ts`。
- 目标重载：
  - 第一重载（推荐）：`projectAccessOnNode(node: Record<string, unknown>, options?: ProjectAccessOnNodeOptions): Record<string, unknown> | Array<Record<string, unknown>>`
  - 第二重载（标 `@deprecated 请把 access/onDeny/fallback 全部放进第二参 options 对象`）：保留现有 `(node, optionsOrAccess?: ProjectAccessOnNodeOptions | ProAccessRule | string, onDeny?: ProAccessOnDeny, fallback?: Record<string, unknown>)`。
- 实现要求：函数体与 `normalizeNodeOptions` **保持一份不改语义**（旧重载原本就走 `normalizeNodeOptions`），只调整重载声明列表，实现签名不变。本批**不删除** `normalizeNodeOptions` 猜测逻辑，因为存量调用仍在用旧形态；但在 JSDoc 与指南中把「`options` 单对象」标为唯一推荐写法。
- 验收断言：同一 `(node, { access, onDeny, fallback })` 与旧写法 `(node, access, onDeny, fallback)` 输出 `toEqual`；四态 `onDeny` 与 `position: 'menu'`/`'node'` 全组合矩阵新旧等价；`pro-access.test.ts` 与 `pro-access-edge-regressions.test.ts` 原样通过。

#### SIG-10：`resolveMenuTransition` 收敛为 options 对象调用（单参数包形态）

- 位置：`packages/vamis-pro/src/transition/menu-transition.ts`。
- 设计选型：首参为单个对象包（含 `index` 字段），与旧首参 `index: BusinessMenuIndex`（结构必含 `entries`、`orderedKeys`、`rootKeys` 数组）通过 `'entries' in first && 'orderedKeys' in first && 'rootKeys' in first` 判别，不会与 `query`/`options` 混淆。
- 新增公共类型（包根导出 `type ResolveMenuTransitionInput`）：
  ```ts
  export interface ResolveMenuTransitionInput {
    index: BusinessMenuIndex
    currentPath: string
    query?: Record<string, unknown>
    data?: Record<string, unknown>
    config: NormalizedProMenuTransition
    helpers?: ProMenuRuntimeHelpers
    fallbackBackPath?: string
    contextCache?: Map<string, Record<string, string>>
  }
  ```
- 重载声明：
  - 新推荐：`resolveMenuTransition(input: ResolveMenuTransitionInput): ProMenuTransitionState`
  - 旧兼容（`@deprecated`）：保留现有 `(index, currentPath, query, data, config, helpers?, fallbackBackPath?, contextCache?)` 声明（把 `query`/`data` 改为可选 `query?: ... , data?: ...` 并给实现默认值 `?? {}` 也可以，但必须保证 TS 重载顺序新重载在前；若改可选导致与旧调用 `undefined` 冲突，保持原参数类型不变最稳——计划采用**保持旧参数类型原样不变**）。
- 实现要求：抽出内部 `resolveMenuTransitionCore(input: NormalizedResolveInput): ProMenuTransitionState` 承载原函数全部逻辑；新旧两个公共入口都只做参数映射后调用 `resolveMenuTransitionCore`。默认 `query ?? {}`、`data ?? {}`、`helpers ?? {}`、`fallbackBackPath ?? '/'`、`contextCache` 透传与现函数内行为逐项核对一致。
- 验收断言：构造多层转场 + 深链参数匹配 + `titleExpr` + `contextCache` 缓存场景，`oldResolve(...)` 与 `newResolve({ ... })` 返回 `toEqual` 且 `contextCache` 的读写副作用一致；`pro-menu-transition-async-ui.test.ts` 与 `menu-transition.test.ts` 原样通过。

#### SIG-11：`compileBusinessMenuTree` 的 `helpers` 收入 `options.helpers`

- 位置：`packages/vamis-pro/src/transition/menu-transition.ts`。
- 目标：扩展内联 options 类型（建议同时抽出导出 `CompileBusinessMenuTreeOptions` 类型满足 GR-03）增加 `helpers?: ProMenuRuntimeHelpers`；第三位置参数 `legacyHelpers?: ProMenuRuntimeHelpers` 标 `@deprecated` 兼容。取值优先级：两者同时传时以 `options.helpers` 优先（或逐字段合并 `{ ...legacyHelpers, ...options.helpers }`——选逐字段合并 `{ ...legacyHelpers, ...options.helpers }` 并在 JSDoc 写明，`undefined` 键不覆盖可用 `options.helpers` 明确值展开，简单写法 `helpers = options?.helpers ?? legacyHelpers`，文档与测试按所选策略锁定）。
- 验收断言：`compileBusinessMenuTree(tree, { menu, transition, helpers })` 与 `compileBusinessMenuTree(tree, { menu, transition }, helpers)` 输出 `toEqual`（含自定义 `evaluateExpression`/`renderTemplate` 被调用的次数一致）。

### 5.3 P1/P2：去重、权限规则收敛与文档/元数据（`SIG-R3` / `SIG-R4`）

#### SIG-12：`buildAccessExpr` / `compileAccessExpr` 合并单一实现并支持 options.subjectVar

- 位置：`packages/vamis-pro/src/access/rule.ts`、`packages/vamis-pro/src/index.ts`。
- 现状：`buildAccessExpr(access, options)` 与 `compileAccessExpr(rule, subjectVar = 'accessSubject', options)` 并存，后者只是前者的参数转发包装；`compileAccessExpr` 的 `subjectVar` 在位置参数上而 `options` 里不能放 `subjectVar`（类型未声明）。
- 目标改法：
  - 抽出导出类型 `CompileAccessExprOptions`（`rules?`、`subjectVar?`、`accessExpr?`、`path?`）并从包根导出。
  - `compileAccessExpr` 增加推荐第一重载：`compileAccessExpr(rule: ProAccessRuleInput, options?: CompileAccessExprOptions): string`；旧重载 `compileAccessExpr(rule: ProAccessRuleInput, subjectVar?: string, options?: Omit<CompileAccessExprOptions, 'subjectVar'>): string`（或保留原内联类型避免变化）标 `@deprecated` 或并列保留（位置参为字符串、新形态为对象，`typeof arg2 === 'string'` 天然无歧义判别）。
  - 冲突规则写清并测试：若第 2 参为字符串 `subjectVar` 且第 3 参 `options` 也带 `subjectVar`（旧类型不含该键但运行时可传入），以**显式位置参数优先**；新 options 形式读 `options.subjectVar ?? 'accessSubject'`。
  - `buildAccessExpr` 的 JSDoc 标 `@deprecated 与 compileAccessExpr 同源；请优先使用 compileAccessExpr`，内部直接调用 `compileAccessExpr` 底层统一实现 `buildAccessExprCore`（`compileAccessExpr` 与 `buildAccessExpr` 都委托 `buildAccessExprCore`，注意 `buildAccessExpr` 允许 `access: undefined` 在提供 `options.accessExpr` 时编译，核心函数必须保留这一行为不收紧！）。
- 验收断言：
  - `compileAccessExpr(rule, { rules, subjectVar: 'mySubj' })` 与 `compileAccessExpr(rule, 'mySubj', { rules })` 输出字符串完全一致。
  - `buildAccessExpr(rule, { rules })` 与 `compileAccessExpr(rule, { rules })` 完全一致；`buildAccessExpr(undefined, { accessExpr: 'a == 1' })` 仍合法输出 `'a == 1'` 不抛错。

#### SIG-13：`compileProAccessRuleExpr` 与 `ProAccess` 规则的非必要差异收敛（保留必要差异）

- 位置：`packages/vamis-pro/src/resource/fields.ts`。
- 做（向后兼容扩展）：让 `compileProAccessRuleExpr` 的对象规则支持 `codes` / `roles` 的 `{ all?: string[], any?: string[] }` 形式与 `ProAccess` 的 `buildAccessExpr` 子集真值一致：
  - 数组简写等价 `{ any: [...] }`；
  - `all` 生成 `ARRAYINCLUDES(...) && ARRAYINCLUDES(...)`，`any` 生成 `||`；
  - `mode` 语义与 `ProAccess` 对齐（注意核实当前 `compileProAccessRuleExpr` 在 `codes` 和 `roles` 同给且 `mode: 'any'` 时组间连接符与 `buildAccessExpr` 是否完全一致，若发现 `mode: 'all'`/`'any'` 括号分组差异用共同子集真值表测试锁定 `evalExpression` 求值等价，而不是只比字符串字面量）。
- **不做（保留设计差异并写入 JSDoc）**：字符串 `access` 仍恒当 `accessExpr`（不查 `rules` 表）；`CODE_RE` 保持不含 `/`（除非执行前 `grep` 确认没有测试锁定 `'a/b'` 抛错——默认保留更严校验不动，JSDoc 明确写「`crudSpec` 权限码字符集 `[A-Za-z0-9_.:-]`」）；空 `codes: []` 保持报错或按测试锁定行为不变。
- 验收断言：
  - 用 core `evalExpression` 对共同规则集（`string[]` 的 `codes`/`roles` 组合 + `mode: 'all'/'any'` + 新增 `{all,any}`）在 ≥ 16 组主体（roles/codes 各种交集）下对比 `compileProAccessRuleExpr` 与 `compileAccessExpr` 求值结果**布尔值 100% 相等**（括号差异不影响公式求值）。
  - 字符串 `access` 非表达式路径（如 `access: 'userAdd'` 不含 `rules`）仍按表达式输出原字符串。

#### SIG-14：命名规范与旧通用命名 `@deprecated` 提示（仅注释与文档，不改名）

- 位置：`packages/vamis-pro/src/index.ts` 及相关 JSDoc、`packages/vamis-pro/README.md`。
- 目标：
  - 将 §4 `GR-05` 的动词与后缀规范整理进 `packages/vamis-pro/README.md` 新增「新增公共 API 命名与签名约定」小节（供后续维护者与 AI 共同遵守）。
  - 不修改任何现有导出名；仅对重复冗余入口 `buildAccessExpr`（见 `SIG-12`）和纯映射用 `apply*` 的 `applyMenuTransitionToPages`（JSDoc 注明纯函数不修改入参，返回新数组）补充说明性 JSDoc（`applyMenuTransitionToPages` 不加误导性 `@deprecated`，它是主函数，只澄清纯函数语义）。
  - `putDisplay`（`locale.ts`）作为历史导出不改名，JSDoc 注明用途边界（向 Schema 节点写入展示文案字段，处理词包 key 与字面量），避免调用方误解为通用 setter。

#### SIG-15：`menuOptions` / `menuTransition` 双配置位在元数据与指南中明确单一推荐位置（不改字段兼容）

- 位置：`packages/vamis-pro/src/renderers/schema-meta.ts`（`pro-admin` 的 `menuOptions` / `menuTransition` 描述）、`website/src/pro/menu-transition.md`、`website/src/pro/access-control.md`（如有交叉表述）。
- 目标改法：
  - 不改 `pro-admin` 运行时合并优先级代码，不改任何 Schema 字段名。
  - 在 `schema-meta.ts` 的 `menuTransition` `description` 与 `menu-transition.md` 字段表开头明确统一口径：**「字段映射（`childrenField`/`metaField`/`labelField`/`urlField`/`visibleField`/`iconField`/`iconMap`）与 `pageSchemaApi` 推荐统一配置在 `menuOptions`；`menuTransition` 内的同名字段仅作为未配置 `menuOptions` 对应项时的回退便捷入口（同时配置时 `menuOptions` 优先）。」**（与 `compileBusinessMenuTree` 第 409–415 行实际优先级逐字段核对后落笔，确保每个字段优先级都写对，不写笼统口号。）
- 验收断言：跑 `pro-schema-meta.test.ts` 及引用 `PRO_RENDERER_META` 的测试，若断言了被改写的旧 `description` 字符串则同步最小更新断言（不放宽断言意图）；文档代码块实跑测试全部通过。

#### SIG-16：公开 API 面自动化守卫测试（随 `SIG-R1` 起步、`SIG-R4` 全量收口）

- 位置：新增 `packages/vamis-pro/__tests__/api-signature-contract.test.ts`。
- 测试内容与实现要点（`packages/vamis-pro` 的 `devDependencies` 已含 `"typescript": "^5.9.3"`，可直接 `import ts from 'typescript'`，**零新增依赖**）：
  1. **类型可导入与精确相等断言（编译期）**：
     - 定义类型工具 `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false`，并用 `const _assert: true = ...` 或 Vitest `expectTypeOf`（Vitest 自带 `expectTypeOf` 且由 `vue-tsc` 检查类型）断言 `SIG-01`/`SIG-02` 参数类型相等。
  2. **全入口签名引用类型可见性扫描（运行期执行 TS Compiler API，带循环保护）**：
     - 用 `ts.createProgram` 加载三个入口文件（`compilerOptions` 复用仓库 `tsconfig` 的 `moduleResolution` / `paths` 或 `moduleResolution: ts.ModuleResolutionKind.Bundler` + `skipLibCheck: true`；注意 `.vue` 模块声明：在测试同目录放或复用已有 `*.d.ts` 环境声明——`vamis-pro` 测试目录跑 TS 编译器 API 时若遇 `.vue` 解析失败，给 `program` 根文件追加一个内联模块声明文件或沿用 `packages/vamis-pro/src` 已有的 env 声明文件，先确保符号表能完整解析，不可因解析失败静默跳过）。
     - 对每个入口 `checker.getExportsOfModule` 的符号解引用 Alias 后：凡导出符号是函数（含 `const fn = ...` 箭头/变量声明类型为函数类型）或 interface/type alias（公开方法签名），取 `checker.getTypeAtLocation(decl)` 递归收集其参数类型与返回类型中的类型引用符号与 `typeof` 查询符号。
     - 递归规则：对函数类型遍历 call signatures 的参数与返回类型；对引用类型/对象类型只遍历**函数类型与对象类型的属性中的函数类型签名**，并记录 `visited: Set<ts.Type>` 与 `depth < 8` 上限防循环类型死循环，不展开普通数据接口全字段（避免把整个 `SchemaObject` 字典扫爆）。
     - 判定规则：若引用符号的声明文件位于 `packages/vamis-pro/src/`（本包内非 `.d.ts` 环境声明）且非全局内建类型（白名单：`Record`/`Array`/`ReadonlyArray`/`Map`/`Set`/`Omit`/`Pick`/`Partial`/`Required`/`Exclude`/`Extract`/`NonNullable`/`ReturnType`/`Promise` 等 TS 内建工具类型），则要求：
       - 该类型名可从**当前被扫描的这个入口**导出（`expSet.has(name)`）；或属于类型参数（`typeParameter` 的 symbol 无源码 `interface/type alias` 声明或在函数泛型声明上，豁免）。
       - 若类型来自 `@maxid-open/vamis-core` 或 `vue`（外部依赖包），放行。
     - 同时单独断言公开重载的参数/返回类型 AST 中**不含指向未导出本地函数的 `TypeQueryNode`**（捕获 `ReturnType<typeof legacyApp>` 类问题）。
     - 注意 `SIG-16` 全量严格规则应在 `SIG-R1`（`SIG-01`～`SIG-05` 完成）后即可全部转绿——若扫描器在首跑发现评审漏掉的额外私有类型引用点，按 GR-03 用同样「导出类型或等价展开」的最小零破坏方式一并修掉并记入本计划执行记录，不许为让测试过而放宽扫描器白名单。
  3. **导出名单快照（防包面继续膨胀）**：
     - 对三个入口的导出键排序数组分别断言（推荐直接内联排序字符串数组或 `.toMatchInlineSnapshot` 前先核对数量——内联快照写入测试文件，review diff 一目了然，无需生成额外 `.snap` 文件）。
     - 初始快照以 `SIG-R1` 完成后的真实导出为准（包含新增的 `CredentialFormOptions` 等类型）；后续任何批次新增公共导出必须在提交说明里写明原因并同步更新该断言。
  4. **纯函数不变性与新旧等价矩阵**：`deepFreeze` 入参后跑 `SIG-06`～`SIG-13` 的新旧调用等价断言（可放在本文件或各模块对应测试文件，本文件至少汇总覆盖一遍冒烟矩阵）。

---

## 6. 分批执行计划与 Checklist（全部未授权、`planned`）

> 每批 Checklist 只有在对应批次被用户明确授权并完成验收后才可勾选；本计划编写轮保持全部 `[ ]`。

### SIG-R0：开工前置基线与调用点核对（随任一授权批次开工时先执行）

- [ ] 记录开工时 `git rev-parse --short HEAD` 与 `git status --short`，识别并行任务 WIP 文件；若本计划目标文件正被并行任务修改（如 `compile-crud.ts`、`fields.ts`、`index.ts`、`CONTEXT.md`），先暂停重叠批次并告知用户，不强行覆盖并行改动。
- [ ] 运行基线门禁并记录真实数字：`pnpm --filter @maxid-open/vamis-pro test`、`pnpm typecheck`（预期基线 `typecheck` 为 0；若基线有并行遗留失败，先记录归属，不以本任务改动掩盖也不替并行修无关项）。
- [ ] 运行只读调用点扫描（`grep -rn "<fnName>(" packages/ playground/src`），列出 `SIG-06`～`SIG-12` 涉及的函数在包内外部的全部调用点清单，确认旧兼容重载设计能覆盖所有调用形态。

### SIG-R1：P0 类型可导入与类型诚实性（对应 `SIG-01`～`SIG-05` + `SIG-16` 类型守卫部分）

- [ ] 完成 `SIG-01`（导出 `CredentialFormOptions` / `CredentialRequest`）。
- [ ] 完成 `SIG-02`（`/renderers` 导出 `MustChangePasswordControllerOptions` / `NormalizePageOptions`）。
- [ ] 完成 `SIG-03`（`createAdminApp` 旧重载返回 `SchemaObject`、`mergeMixedAdminPages` 返回 `Array<Record<string, unknown>>`）。
- [x] 完成 `SIG-04`（`ProResourceActionBinding.presentation` 类型收窄为 `ProOverlayPresentation`；保留全部运行时抛错校验）——2026-12-30 经用户授权随 CodeGen 私有产品地基 F2a 先行落地（类型 `@ts-expect-error` 断言与运行时保护回归见 `packages/vamis-pro/__tests__/presentation-type-contract.test.ts`）。
- [ ] 完成 `SIG-05`（`/renderers` 导出 `useProExtensions`）。
- [ ] 新增 `packages/vamis-pro/__tests__/api-signature-contract.test.ts` 的编译期 `import type`/`Equal` 断言与 TS Compiler API 签名类型可见性扫描（若首跑暴露评审漏项，按 GR-03 最小等价方式补齐并记入执行记录）。
- [ ] 门禁：`pnpm --filter @maxid-open/vamis-pro test`、`pnpm typecheck`（必须为 0）、`git diff --check`。

### SIG-R2：P1 参数 options 化与兼容重载（对应 `SIG-06`～`SIG-11`）

- [ ] 完成 `SIG-06`（`compileProApiBinding` options + 旧 `path` 字符串重载兼容）。
- [ ] 完成 `SIG-07`（`compileProAccessRuleExpr` options/默认 `path`）。
- [ ] 完成 `SIG-08`（`normalizeProMenuSource` options/布尔兼容，去必填布尔）。
- [ ] 完成 `SIG-09`（`projectAccessOnNode` 单 options 重载置首，旧多态重载保留 `@deprecated`）。
- [ ] 完成 `SIG-10`（`resolveMenuTransition` 单参数对象包 `ResolveMenuTransitionInput` + 旧 8 位置参 `@deprecated` 重载共用 `resolveMenuTransitionCore`）。
- [ ] 完成 `SIG-11`（`compileBusinessMenuTree` 的 `helpers` 收入 `options.helpers` 并导出 `CompileBusinessMenuTreeOptions`）。
- [ ] 补齐新旧签名深冻结等价测试矩阵（含错误分支 `.code`/`.path` 等价），并把包内推荐示范调用（如 `pro-admin` 内 `normalizeProMenuSource` 调用）切到新写法；测试中原有旧写法用例保留一部分以持续覆盖旧兼容分支。
- [ ] 同步 `packages/vamis-pro/README.md` 涉及 `compileProApiBinding` 等示例写法为新推荐写法（如 README 中有），跑相关文档实跑测试。
- [ ] 门禁：`pnpm --filter @maxid-open/vamis-pro test`、`pnpm typecheck`（0）、SDK 定向回归（见 §7 命令清单）、`git diff --check`。

### SIG-R3：去重与权限规则子集对齐（对应 `SIG-12`、`SIG-13`）

- [ ] 完成 `SIG-12`（抽出 `CompileAccessExprOptions`、`compileAccessExpr` 支持 options.subjectVar、`buildAccessExpr` 标 `@deprecated` 并与 `compileAccessExpr` 共用 `buildAccessExprCore`，保留 `undefined` + `accessExpr` 兼容）。
- [ ] 完成 `SIG-13`（`compileProAccessRuleExpr` 支持 `{all,any}` 且与 `ProAccess` 共同规则集公式真值对齐；字符串语义与 token 字符集差异保留并写入 JSDoc）。
- [ ] 补齐 16+ 组主体真值表 `evalExpression` 等价测试与 `buildAccessExpr(undefined, { accessExpr })` 回归测试。
- [ ] 若权限指南（`website/src/pro/access-control.md`）中「`crudSpec` 不支持 `{all,any}`」差异表条目因 `SIG-13` 而失效，同步最小更新该表格与对应 `pro-guide-code-blocks.test.ts` 断言，保持 Markdown 原样实跑一致。
- [ ] 门禁：`pnpm --filter @maxid-open/vamis-pro test`、SDK `pro-guide-code-blocks`/`pro-access-ui` 测试、`pnpm typecheck`（0）、`git diff --check`。

### SIG-R4：命名规范、元数据描述与全量守卫收口（对应 `SIG-14`、`SIG-15`、`SIG-16` 全量）

- [ ] 完成 `SIG-14`（包 README 新增「新增公共 API 命名与签名约定」小节 + `putDisplay` 等说明性 JSDoc）。
- [ ] 完成 `SIG-15`（`schema-meta.ts` 的 `menuOptions`/`menuTransition` 描述明确推荐单一配置位与逐字段优先级 + 对应指南同步；核对逐字段优先级与 `compileBusinessMenuTree` 源码一致）。
- [ ] 完成 `SIG-16` 全量三项守卫（签名类型可见性全绿、三入口导出名单内联快照锁定、新旧签名等价矩阵齐全）；导出快照包含 `SIG-R2`/`SIG-R3` 新增的全部公共 options 类型。
- [ ] 回写本计划状态行（只有实际完成对应批次才勾对应 Checklist；未授权/未做的批次保持未勾选与 `planned`）、`packages/vamis-pro/README.md`（如导出清单说明受影响）、`CONTEXT.md`（按收工档 1 只更新最近交付一句与后续计划一条；若有并行改动，用补丁拣选只暂存本任务 hunk）。
- [ ] 收口门禁：根 `pnpm typecheck` 0、根 `pnpm test`（对照 `SIG-R0` 基线新增失败必须为 0；若根全量受未相关并行失败影响，列出具体失败文件与 HEAD 归属证据）、`git diff --check`；涉及文档示例时跑 `pro-getting-started-doc-ui` 与 `mock-brand` 确认全过。

---

## 7. 标准验收命令清单

每批按涉及范围执行以下命令（包管理器 pnpm，仓库根执行）：

```bash
# 必跑（所有改 TS/测试的批次）
pnpm --filter @maxid-open/vamis-pro test
pnpm typecheck
git diff --check

# 涉及文档示例、schema-meta、权限规则或导出的批次加跑
pnpm --filter @maxid-open/vamis-pro exec vitest run __tests__/pro-schema-meta.test.ts
pnpm --filter @maxid-open/vamis-core exec vitest run __tests__/mock-brand.test.ts __tests__/spec-layout.test.ts
pnpm --filter @maxid-open/vamis-sdk exec vitest run \
  __tests__/pro-guide-code-blocks.test.ts \
  __tests__/pro-guide-sidebar-ui.test.ts \
  __tests__/pro-getting-started-doc-ui.test.ts \
  __tests__/pro-access-ui.test.ts \
  __tests__/pro-menu-transition-async-ui.test.ts \
  __tests__/pro-scene-demo-rbac-transition-ui.test.ts

# SIG-R4 最终收口（或改动导出/跨包引用较多时）
pnpm test
```

> 说明：`vitest` 默认由 esbuild 转译 TS、**不做类型检查**，因此 `SIG-04` 的 `@ts-expect-error` 和 `SIG-16` 的类型 `Equal` 断言**只有 `pnpm typecheck` 才能验证**。不得以「`vitest` 全绿」代替 `pnpm typecheck` 0 而声称类型验收完成。

---

## 8. 风险与实施陷阱备忘

1. **TS 重载顺序陷阱**：TypeScript 用第一个匹配的重载推断返回值与参数。新的 `options` 重载必须放在 `@deprecated` 旧重载**前面**，且实现签名本身不会被外部看见。若旧重载参数更宽（如 `string | Options`），顺序写反会让新对象调用匹配到旧返回类型（本计划各函数返回类型相同，风险主要在参数推断与文档提示）。
2. **Compiler API 扫描循环类型与性能**：`packages/vamis-pro` 单个 `ts.createProgram` 在测试中创建耗时约 1–3 秒（评审实测约 1 秒），放进一个测试文件跑一次即可（所有断言共享同一个 `program`/`checker`，不要每个 `it` 重新 `createProgram`，避免 Vitest 超时）。递归遍历类型时必须带 `visited` 集合与深度上限，遇到 `any`/`unknown`/`never` 直接跳过。
3. **`.vue` 导入解析**：`@maxid-open/vamis-core` 源码含 `.vue` 导入，`ts.createProgram` 默认不认识 `.vue` 文件扩展名会报 TS2307（评审干跑即遇到 5 个此类错误），但只要设置 `skipLibCheck: true` 或使用项目内 Vue shim `.d.ts`（查 `packages/vamis-pro` 或根 `env.d.ts`/`shims-vue.d.ts` 位置并加入 `rootNames`），符号类型仍可正常解析；写扫描器时对解析失败的类型节点用显式断言失败报告，不要静默 `continue` 掩盖漏检。
4. **`ProCompileError.path` 断言精度**：`SIG-06`/`SIG-07`/`SIG-08` 引入默认 `path` 后，旧调用未传 `path` 时若走新默认值，报错 `.path` 从旧字符串变为默认值属于旧调用场景改善；但所有**显式传了旧 `path` 字符串**的调用，错误 `.path` 必须保持逐字相等——测试要覆盖错误分支而不只测成功分支。
5. **`SIG-13` 权限真值等价只看公式求值而非字符串**：`buildAccessExpr` 有 `groupExpr` 括号包装策略（避免 amis-formula 把裸 `(标识符)` 误判为参数列表，见 `rule.ts` 注释），`compileProAccessRuleExpr` 原有拼接也有括号——因此共同子集对齐必须断言**编译后公式经 `evalExpression` 求值布尔值相等**，并在含复杂括号场景下把 `compileProAccessRuleExpr` 输出也用 `evalExpression` 实跑验证不误判语法（尤其是 `!(...)` 与裸标识符括号）。
6. **不改 Amis 兼容行为**：`SIG-04` 的 `presentation` 是 `vamis-pro` 自有 `ProCrudSpec` 字段而非 Amis 原生 schema 字段，收窄 TS 类型不违反 Amis 兼容红线；`ProCrudSpec` 中直接透传给原生 CRUD 的字段（如 `syncLocation`）不在收窄范围。
