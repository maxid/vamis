# AGENTS.md

本文件为 **AI 编码助手的唯一工作指引**（Cursor / Claude Code 等）。读者默认对项目一无所知。不要在 `CLAUDE.md` 复制本节内容；`CLAUDE.md` 只指向本文件。

文档分工：

- [README.md](README.md) — 怎么跑、包结构（改结构先改它）
- [CONTEXT.md](CONTEXT.md) — 术语、模块层次、**当前进度与后续计划**
- [历史教训](.cursor/rules/lessons.mdc) — 稳定开发经验；**新的可复用根因**才写
- 本文件 — 命令、约定、提交、收工三档
- `docs/superpowers/` — 规格 / 计划正文

## 项目概述

**Vamis** 是用 Vue 3 实现的低代码运行时与组件体系。**Amis 是 Vamis 启动阶段的水标原型**：启动期以 Amis 的 **组件 type / schema 语义** 建立兼容与对照基线（降低生态迁移成本），在此基础上**不断进行底层机制完善并超越 Amis**（组件即契约与标准注册同源、设计器结构零特殊、模板与能力分层、统一运行时外观等），不以 Amis 的既有实现为设计上限。作者态同时支持 **YAML 1.2 Core** 与 **JSON**（不强制 YAML）；信封对齐 LCDP IR（`apiVersion: lcdp.ir/v1`）；UI 原语是 **shadcn-vue**（reka-ui + CSS 变量 + Tailwind）。**不搬 `cxd-` 前缀和主题 SCSS**；cxd 的盒子、密度、helper、交互可借鉴并转写到这套设计语言，但机制设计以 Vamis 长期架构为准（组件开发总规范见 `docs/superpowers/specs/2026-12-31-vamis-component-development-guide.md`）。

**技术栈**：Vue 3.5 + TypeScript + Vite + pnpm workspace + Pinia + Tailwind + shadcn-vue + `@maxid-open/vamis-formula`（从 `amis-formula@6.13.0` 搬运）。

## 项目结构

```
packages/vamis-core     工厂、IR、公式封装、Pinia hub、SchemaRenderer、env、按 type 的 schema 纯函数
packages/vamis-formula  表达式 / 过滤器 / 内置函数（从 amis-formula 6.13.0 搬运）
packages/vamis-ui       shadcn-vue 原语、chrome 图标、主题 token / helper、所有渲染器的默认皮肤（不依赖其它包）
packages/vamis          Amis type 渲染器（register.ts + extras/*.ts）、带 env 的共享浮层件、全局 Host
packages/vamis-pro      私有企业后台模块：./renderers 提供 pro-* Schema Type 与扩展 API，包根输出纯 Schema
packages/vamis-editor   可视化编辑器（树 / 预览 / 属性 / Schema）
packages/vamis-sdk      JS SDK（sdk.js + vamis.embed）
playground              文档（`/`）+ 组件 + 样式 + 示例 + 编辑器 + 对照（同一 Vite，5173）
website                 文档 Markdown 真源（可选 VitePress 静态导出）
docs/superpowers/       specs / plans；组件增量规格在 specs/component/<分类>/
docs/design/            组件设计文档（复杂度 / 契约 / Vamis 实现）
docs/marketing/         发布材料（首发文案 / 检查清单 / 截图；非运行时）
```

改目录树先改 README，再核对本文件。每个包放什么、依赖方向、组件 CSS 与图标归哪见 `.cursor/rules/packages.mdc`。

## 常用命令

```bash
pnpm install
pnpm version:set 0.1.0-alpha.2  # SemVer fixed versioning：统一根 + 全部 workspace
pnpm version:check              # 校验根 SemVer 与所有 workspace 版本一致
pnpm dev          # 文档（首页）/ 组件 / 示例，默认 http://127.0.0.1:5173
pnpm dev -- --host  # 监听所有网卡；手机用终端 Network 地址（同 Wi-Fi）
pnpm docs         # 同上（文档不另起端口）
pnpm test         # formula + core + pro + crypto + editor + sdk vitest（CI 走矩阵分片并行）
pnpm test:related # 本地增量影响面选测：只跑变更组件/模块相关测试 + 样式/品牌/边界守卫（秒级~半分钟；日常迭代与推送本地用这条）
pnpm compare:p0   # Amis vs Vamis SDK 盒模型对照（Playwright；失败 exit 1）
pnpm compare      # 对照 + 文档 schema 收割；用例按 Amis 侧栏 文档/组件/样式
                  # 全局修完必须全量重跑；组件修完只跑自身：`--page button`
                  # `--bucket 组件 --section 功能` 切一组；`--id` 单条
                  # `--mobile` / `pnpm compare:mobile` 按 375px 跑 Amis 窄屏表单
pnpm sdk:build    # 打 JS SDK：packages/vamis-sdk/dist/sdk.js（并产 pro.css / pro-renderers.js）
pnpm build        # SDK + playground 生产构建（GitHub Pages：VITE_BASE=/<repo>/）
pnpm typecheck    # 根 tsconfig.json 全仓 vue-tsc --noEmit（包、测试、playground、website）；必须 0 错误，CI 门禁
pnpm status -- --amis ../amis   # 复算 type 覆盖（默认对照仓是同级 ../amis）
pnpm preview:size # 文档移动预览首屏静态载荷预算门禁（pnpm build 末尾自动跑）
pnpm registry:gen # 改 register.ts / extras/*.ts 后同步按需注册生成文件（pnpm test 校验）
pnpm contract:plan # 重算 155 项组件契约审计并生成执行计划，保留 Checklist 与验收记录
pnpm contract:plan:check # 校验计划完整性、Checklist/状态一致性及已迁契约漂移
```

对照源码：默认 `../amis`（6.13.0）。怎么查文档 / 样式 / 核心 / 组件见 `.cursor/rules/amis-lookup.mdc`。组件进度见 [组件 P0 TODO](docs/superpowers/specs/2026-10-20-vamis-component-todo.md)。

## 架构约定

- Schema 字段名与 Amis 语义不改写；扩展只加新字段或新 IR `kind`。
- 包分工对齐 Amis 三层（core / ui / 渲染器）：`@maxid-open/vamis-ui` 不依赖 `@maxid-open/vamis-core`；渲染器默认皮肤和 chrome 图标归 `@maxid-open/vamis-ui`，读 schema / env 的子件留在 `packages/vamis`。渲染器不带 `<style>`。规则：`.cursor/rules/packages.mdc`，`pnpm test` 里的 `package-boundary.test.ts` 守着。
- 渲染器只消费 `schema` / `data` / `env`；禁止组件内直接 `fetch`。
- 状态用 Pinia hub，不引入 MST。
- **i18n 统一标准（含设计器）**：core 运行时、组件契约与 editor 外壳/共享控件/嵌套 SchemaRenderer 共用 core 注册与回退（`registerLocalePack` / `makeTranslator`，`extendLocale(..., false)` 保留宿主覆盖）。公共外壳/公共控件文案用稳定 `Editor.*` 键归 editor 词包（`registerEditorLocales`），组件能力与运行时文案键归组件契约/运行时词包；业务 Schema 值、业务 `label`/`title`、事件名/属性名/选项 `value` 不翻译。所有新设计器代码必须使用统一机制（`useEditorTranslate` / `EditorTranslateKey` / 继承 `env.translate`），禁止私有翻译器、初始化中文 env 覆盖宿主环境或新增硬编码界面文案；展示副本与业务 Schema、稳定 ID 分离（细则主规格 §8.4）。
- 嵌入必须两条入口：Vue `VamisRoot` 和 JS SDK `vamis.embed`。SDK 不另做渲染器，不搬 `amisRequire`。 `pnpm --filter @maxid-open/vamis-sdk build` 打 `sdk.js`。
- 对照是**批次档**，不是每刀必跑：`compare-cases.js` 是 `/sdk/compare.html` 的生成运行资产，不进 git。该 type 告一段落、冲 80%、或改了探针能扫到的静态 schema / 全局 token 才 `pnpm sdk:build` + `pnpm compare --page <type>`；窄屏再 `--mobile`。单刀交互 / 盒模型以双站验图为准。规则：`.cursor/rules/compare.mdc`。
- 组件同步按复杂度串行分批：轻 2–3、中 2、重（`action` 行为枢纽、`table` / `table2` / `crud` / `form` / `chart`）1 个切片。对照跟 type 告一段落 / 冲 80%，不要每刀对照。口径见 `.cursor/rules/component.mdc`「串行分批」。依赖顺序按解锁分 U + 综合分，见组件 TODO「依赖与优先级」。
- 图标对齐 Amis：`icon` 落到 `<i>` / `<img>` / SVG，字形走 Font Awesome（打进 `sdk.css`），不要用 CSS mask 画 `fa-*`。规则：`.cursor/rules/style.mdc`「图标」。
- **`pnpm typecheck` 必须保持 0。** 检查覆盖 `packages/` 源码与测试、`playground/`、文档站 `website/.vitepress` 的配置与主题源码（点目录要逐条列入 include）。改 TS / Vue / 测试 / playground / 文档站收工前再跑；非 0 不许声称完成、不许合入。规则：`.cursor/rules/typecheck.mdc`。
- Mock / schema / 用户可见示例文案用 Vamis 品牌，不要出现 Amis 自称、`fex` 或 `amis.example` 假主机；守卫覆盖 Playground、公式手册、website 正文与宿主全局名。入站 `/api/amis-mock/` 别名、兼容 type / 事件和真 CDN 图床可留。规则：`.cursor/rules/site.mdc`「Mock API 品牌」。
- 宿主 API / env / 全局变量 / URL 开关与函数签名默认用 Vamis 品牌（如 `enableVamisDebug`、`vamisDebug=1`）；Amis schema 兼容字段不改名。规则：`.cursor/rules/site.mdc`「宿主 API 品牌」。
- 站点 / 样式 / 组件 / 对照约定见项目规则：`.cursor/rules/site.mdc`、`style.mdc`、`component.mdc`、`compare.mdc`。Amis 对照仓位置与查阅见 `amis-lookup.mdc`。可见 UI 必须用 Amis 对应页截图或录像自检，见 `amis-visual-verify.mdc`。包分工见 `packages.mdc`。日期/日历复用链与浮层 z-index 见 `reuse-overlay.mdc`。收工按三档，见 `update-progress.mdc`。可复用根因才写 `lessons.mdc`，不要每刀流水账。

## 关键文档

| 文档 | 用途 |
|------|------|
| [CONTEXT.md](CONTEXT.md) | 术语 + **进度 / 后续计划**（每刀一句交付 + 一条下一步） |
| [组件开发规范](docs/superpowers/specs/2026-12-31-vamis-component-development-guide.md) | **新组件开发主规范**（本体/契约/事件动作 + **强制同步文档站与设计器系统组件** + 门禁与可复制 Checklist）；按规则编号持续增补维护，新组件必读 |
| [发布材料](docs/marketing/README.md) | 首发文案 / 检查清单 / 截图 / npm 清单（推广用，非运行时） |
| [组件 P0 TODO](docs/superpowers/specs/2026-10-20-vamis-component-todo.md) | 155 项侧栏组件状态、百分比与实现复杂度表 |
| [设计文档总索引](docs/design/README.md) | 组件 + 概念 / 样式 / 扩展 / 开始 / 类型六个文档域 |
| [组件设计文档](docs/design/component/README.md) | 155 篇逐组件设计，按 layout / functional / form / display / feedback / other 分目录 |
| [运行时语义](docs/superpowers/specs/2026-10-20-vamis-runtime-semantics-design.md) | D1–D12 kernel 决策 |
| [同步状态](docs/superpowers/specs/2026-10-20-amis-sync-status.md) | type 覆盖率（与语义进度分开） |
| [主题 / 样式](docs/superpowers/specs/2026-10-21-vamis-theme-shadcn.md) | Amis 水标 × shadcn token |
| [样式规范](docs/superpowers/specs/2026-11-15-vamis-style-standard.md) | 标尺（字号 / 色号 / 圆角）、图标通道、`:style`、原语配方、守卫上限；写组件样式照它做 |
| [在线文档](docs/superpowers/specs/2026-10-21-vamis-online-docs.md) | 与 Playground 同端口的文档结构 |
| [JS SDK](docs/superpowers/specs/2026-10-21-vamis-js-sdk.md) | 任意 HTML `vamis.embed`；与 `VamisRoot` 同一内核 |
| [历史教训](.cursor/rules/lessons.mdc) | 稳定开发经验；**新的可复用根因**才写 |

## 任务开始与结束（强制）

**开始**：先读 `CONTEXT.md` 的「当前进度 / 后续计划」、[历史教训](.cursor/rules/lessons.mdc) 和相关 spec 状态行，对照代码。范围以文档为准，未列入的不擅自扩大。

**结束（三档，不要每刀全套；细则 `.cursor/rules/update-progress.mdc`）**：

1. **档 1 必做**：动过会被 `vue-tsc` 扫到的文件 → `pnpm typecheck` 必须为 **0**。CONTEXT「最近交付」一句 + 「后续计划」一条（不要把同一句复制进多段）。动了可见 UI → 对本刀示例拍 Amis + Vamis（见 `amis-visual-verify.mdc`）。
2. **档 2 按需**：内核契约变了才补单测；**新的**可复用根因才写 `lessons.mdc`；百分比或状态变了才改 TODO / banner。
3. **档 3 批次**：该 type 告一段落、冲 80%、或改了探针能扫到的静态 schema / 全局 token 才 `pnpm sdk:build` + `pnpm compare --page <type>`。不要因为重组件「一批 1 刀」就每刀对照。见 `.cursor/rules/compare.mdc`。

未合入的项保持原状态并注明阻塞。不要 git commit / push，除非用户当轮明确要求。未经当轮明确批准，禁止执行云端任务（Cloud Agent / 云端子代理）；规则见 `.cursor/rules/cloud-approval.mdc`。

## 本地测试门禁（日常迭代/推送不要默认全跑根 `pnpm test`）

- 根 `pnpm test` 用 `&&` 把 6 个包在本地串行跑全量（5,400+ 用例），只适合**核心枢纽变更、发版前验收或用户明确点名**时在本地跑。
- **日常迭代与本地提交/推送前默认跑 `pnpm test:related`**（脚本 `scripts/test-related.mjs`）：
  - 默认取工作区+暂存相对 `HEAD` 的改动与未跟踪新文件；推送前要看相对远端整批提交的影响面用 `pnpm test:related -- --base origin/dev`；只看已暂存用 `-- --cached`；先看计划不执行用 `-- --dry-run`。
  - 组件改动按 `type` 精确选相关测试并附样式标尺/品牌/包边界/spec 布局守卫；纯 Markdown/规则改动直接跳过 vitest；`manager.ts` / `SchemaRenderer.vue` / `register.ts` / 根 `package.json` / 锁文件等枢纽改动会自动回退对应包全量或根全量 `pnpm test`（安全兜底）。
- **全量测试门禁由 CI 矩阵兜底**：`.github/workflows/ci.yml` 在 `pull_request` 与合入 `main`（经 `pages.yml` `workflow_call`）把全量拆成 15 个分片在不同 runner 并行跑，分支保护门禁 `check` 全绿才可合入。本地收工档 1 仍以 `pnpm typecheck` 0 为必做。

## 提交说明

本轮改过文件时，在回复末尾提供 commit message，未要求提交则不要执行 `git commit`。标题：`<type>(<scope>): <说明>`（`feat` / `fix` / `docs` / `test` / `refactor` / `chore` / `style`）。**说明优先中文**，与现有 `git log` 一致。正文 1–2 句写为什么改；禁止 Co-authored-by。

## 安全

- 不要提交密钥、`.env`、内网地址。
- 模板默认转义；`|raw` / 字符串函数只在受信任模式。
- 不要把 Amis 源码整仓复制进本仓库。
- **禁止未经用户当轮明确批准执行云端任务**（Cursor Cloud Agent、云端子代理、best-of-n 云端）。本机命令不受限。见 `.cursor/rules/cloud-approval.mdc`。
