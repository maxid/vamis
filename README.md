# Vamis

**Amis 的 Schema，原生跑在 Vue 3 上。**

Vamis 是用 Vue 3 + shadcn-vue 重实现的 **Amis 兼容** JSON/YAML 低代码运行时：同一份 Amis schema，不再套 React。作者态支持 **YAML** 与 **JSON**，信封对齐 **LCDP IR**（`apiVersion: lcdp.ir/v1`）；Vue 用 `VamisRoot`，任意 HTML 用 `vamis.embed`。

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Status](https://img.shields.io/badge/status-alpha-orange.svg)](CONTEXT.md)
[![Amis types](https://img.shields.io/badge/Amis%20types-189%2F189-brightgreen.svg)](docs/superpowers/specs/2026-10-20-amis-sync-status.md)
[![Tests](https://img.shields.io/badge/tests-2936%20passing-brightgreen.svg)](package.json)
[![Vue](https://img.shields.io/badge/Vue-3.5-42b883.svg)](https://vuejs.org/)

[在线 Demo](https://maxid.github.io/vamis/) · [组件文档](https://maxid.github.io/vamis/components) · [与 Amis 并排对照](https://maxid.github.io/vamis/sdk/compare.html) · [English](README.en.md)

![Vamis 编辑器：左侧组件树、中间实时预览、右侧属性与 YAML/JSON](assets/readme/editor.png)

> [!WARNING]
> **早期 alpha，非百度官方项目，与百度无关联。** 189 / 189 个 Amis type 名称已注册，侧栏组件语义平均 **85.5%**；适合评估、试用和参与共建，不建议直接用于关键生产。

## 为什么是 Vamis

- **Schema 是资产，运行时可以换。** 字段名与 Amis 语义不改写；同一份 schema 可以在 Amis 与 Vamis 里并排渲染、逐结点对照。
- **原生 Vue 3，不是 iframe / React 壳。** 渲染器、数据域、动作、公式都在 Vue 里；可复用 Vue 组件和 Pinia 调试链路。
- **YAML 与 JSON 平权。** `parseSchemaText` 自动识别；裸 widget 或 IR 信封都能进运行时。
- **shadcn-vue / Tailwind 设计语言。** 不搬 `cxd-` 前缀和主题 SCSS，按 token + helper 转写。
- **两条嵌入入口。** Vue `VamisRoot` 与任意 HTML `vamis.embed`，同一套内核，不搬 `amisRequire`。

![同一份 CRUD schema：Amis（左）与 Vamis（右）并排渲染](assets/readme/compare-amis.png)

## 现在能做什么

| 能力 | 状态 | 说明 |
|------|------|------|
| 表单 / FormItem | 进行中 95% / 95% | 布局、校验、联动、提交、`static`、375 窄屏 |
| CRUD / Table / Table2 | 80% / 95% / 86% | 查询、分页、批量、弹窗编辑；列语义仍在补 |
| 日期 / 选择器 | 日期 96–98% / 选择器主路径 100% | 桌面月历 + 移动端滚轮 / 月历、范围与快捷项 |
| 数据展示 | 84%（均） | Card / List / Image / Calendar / Table View 等 |
| 反馈 | 95%（均） | Alert、Dialog、Drawer、Spinner、Toast |
| 布局 / 功能 | 87% / 92%（均） | Page、Container、Tabs、Collapse、Action、Nav 等 |
| JS SDK | 90% | `vamis.embed`、`updateSchema`、`updateProps`、`doAction` |
| UI 原语 | 可独立使用 | `@maxid-open/vamis-ui` 直接提供 Vue Button / Input / Dialog 等，无 core / Pinia 依赖 |
| 可视化编辑器 | 80%（进行中） | 工作区、专用面板、事件动作、主题外观与 YAML+JSON；高级子系统仍在补 |
| 样式 | 首页 50% / CSS 变量 70% | 辅助类与色盘表 90%，支持深色与 RTL |

每个组件文档页标题下都标了真实进度；`已注册 ≠ 语义完成`。完整状态见 [CONTEXT.md](CONTEXT.md) 与 [组件 P0 TODO](docs/superpowers/specs/2026-10-20-vamis-component-todo.md)。

## 快速开始

当前从源码运行（npm 包发布准备中）。需要 Node 20+ 与 pnpm。

```bash
pnpm install
pnpm dev        # 文档 / 组件 / 示例 / 编辑器，http://127.0.0.1:5173
```

### Vue

```ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import '@maxid-open/vamis-ui/styles.css'
import '@maxid-open/vamis'

const app = createApp({
  components: { VamisRoot },
  setup() {
    const schema = {
      type: 'page',
      title: 'Hello',
      body: [
        {
          type: 'form',
          api: '/api/mock2/form/saveForm',
          body: [{ type: 'input-text', name: 'name', label: '名称', required: true }],
        },
      ],
    }
    return { schema }
  },
  template: '<VamisRoot :schema="schema" />',
})
app.use(createPinia())
app.mount('#app')
```

必须挂 Pinia：内部状态 hub 用它，不引入 MST。

### 任意 HTML（JS SDK）

```html
<link rel="stylesheet" href="./sdk.css" />
<div id="root"></div>
<script src="./sdk.js"></script>
<script>
  vamis.embed('#root', {
    type: 'page',
    title: '表单页面',
    body: {
      type: 'form',
      body: [{ type: 'input-text', name: 'name', label: '名称' }],
    },
  })
</script>
```

构建 SDK：`pnpm sdk:build` → `packages/vamis-sdk/dist/`（`sdk.js` + `sdk.esm.js` + chunks + 基础样式 `sdk.css` + Pro 后台样式 `pro.css` + Pro 渲染器 `pro-renderers.js`）。

### YAML / JSON / IR

```yaml
type: page
title: 新建用户
body:
  - type: form
    api: /api/mock2/form/saveForm
    body:
      - type: input-text
        name: name
        label: 名称
        required: true
      - type: select
        name: role
        label: 角色
        options:
          - label: 管理员
            value: admin
          - label: 编辑
            value: editor
```

```ts
import { parseSchemaText } from '@maxid-open/vamis'
const schema = parseSchemaText(text) // 以 { / [ 开头走 JSON，否则 YAML
```

也可以直接喂 IR 信封：

```yaml
apiVersion: lcdp.ir/v1
kind: UiPage          # Vamis 扩展；LCDP IR 已有 TableDef / FormDef / PageDef…
metadata:
  name: form-page
spec:
  type: page          # 仍是 Amis 兼容的 widget 树
  title: 表单页面
  body: []
```

未知 `type` / 未实现的 `kind` 显示占位，不崩。

<details>
<summary>作者态与 IR 的更多细节</summary>

- 裸 widget 或 IR 信封都可以；`jsonToIr()` 把裸树包成 `kind: UiPage`。
- 运行时 `VamisRoot` 先 normalize 成 IR，再 `compileIrToWidget()` 得到 widget 树。
- 未知 `type` / 未实现的 `kind` 显示占位，不崩。

与 LCDP IR 的对接点：

| 点 | 做法 |
|----|------|
| 信封 | 同 `apiVersion` / `kind` / `metadata` / `spec` |
| `UiPage` | Vamis 扩展 kind，承载 widget 树；将来可挂到 `PageDef.spec.schema` 或 `pageKind: SCHEMA` |
| `FormDef` / `TableDef` | 已能编译成 form / crud 预览 |
| 存储 | 不实现 `lcdp_ir_def`；宿主把 `UiPage` 注册成 `LcdpIrKind` 即可收纳 |

黄金样例（`playground/src/examples/`，共 15 个 YAML + 1 个 JSON）：`form-page.yaml`（从 Amis `examples/components/Page/Form.jsx` 转出）、`vamis-form.json`（原始 JSON）、`crud-page.yaml`（查询表 + 表格 + 弹窗编辑）。

</details>

## 和 Amis 的关系

- **不是 fork，不复制 Amis 源码。** Amis 是 Apache-2.0，Vamis 只做 schema 语义兼容；公式引擎从 MIT 的 `amis-formula@6.13.0` 移植，署名见 [NOTICE](NOTICE)。
- **不是"像素复制"。** 对齐的是盒模型、密度、交互和语义；UI 用 shadcn-vue / Tailwind 重新实现。
- **对照是工程，不是感觉。** Playwright 用同一份 schema 在 Amis 与 Vamis 两边挂 iframe，按 schema 树结点比较渲染、`value`、`getComponentByName`、动作结果；当前本机目录 **2276** 条（2026-12-22）；组件批次结果见 [CONTEXT.md](CONTEXT.md) 与对照报告，本轮状态同步未重跑对照。
- **进度公开。** 文档页显示实现进度，每刀收工回写 `CONTEXT.md` 一句交付 + 一条下一步；上游对齐 6.13.0。

type 覆盖复算：`pnpm status -- --amis ../amis`。

## 项目状态（2026-12-25）

- amis type 名称覆盖 **189 / 189（100.0%）**：Vamis 注册 type 163、别名 75、合计 238，Vamis 扩展 49；遗漏 0。
- 侧栏 155 个组件：已完成 **17**（`container` / `hidden` / `toast` / `dialog` / `spinner` / `select` / `tree-select` / `input-tree` / `transfer` / `input-number` / `static` / `mapping` / `link` / `service` / `page` / `action` / `tabs`），进行中 138，平均 **85.5%**（≥80% 137 项、≥50% 150 项）。
- kernel D1–D5 P0 已落地；D6 P0（路径值 / `validateApi` / 提交 `errors` / `autoFill` / Combo 子项 api / InputTable 行内校验与行级 API）已接；D7 注册信息与 RendererApi 注入已接；D8 诊断、渲染错误边界与可视化 Debug 面板 / 数据链检查器已接（脱敏 + 开发开关）。
- 测试：formula 185 + core 1376 + editor 354 + SDK 1021 = **2936**，全部通过；`pnpm typecheck` **0 错误**，`pnpm build`（243 条静态路由）与预览载荷预算通过（均于 2026-12-25 复核）。
- HEAD 为 `5ebc159a`（`main` 领先 `origin/main` 2 个提交，未推送；同步前主工作区干净，本轮状态文档改动未提交）。本地参照仓 amis 仍为 `43a33ee06`（6.13.0）；`origin/master` 为 `b07b9e53a`（2026-12-07，领先 3 个提交），本轮只读复核无新增，既有 3 项已评估，未合并 / 搬运。
- 链接 worktree `vamis-component-contract`（分支 `experiment/component-contract`，提交 `5faca834`，领先 `main` 1 个提交）已提交 Button 事件契约单一真源切片（该 worktree 复核根 `pnpm test` 2939/2939、`pnpm typecheck` 0，`pnpm build` 自测通过）；待评审、尚未合入，不计入主仓测试与进度。

## 开发

| 路由 | 做什么 |
|------|--------|
| `/` | 文档首页（开始 / 概念 / 类型 / 扩展） |
| `/components` | 组件文档（侧栏对齐 Amis，YAML / JSON 实时预览） |
| `/style` | 样式（CSS 变量 / 辅助类目录） |
| `/examples` | 示例：分类树 + 预览 + Schema |
| `/editor` | 可视化编辑器：组件 / 大纲 / 画布 / 插件属性面板 + YAML/JSON Schema |
| `/sdk/compare.html` | Amis / Vamis SDK 对照。`?case=<id>&vp=mobile` 定位用例 |
| `/sdk/embed-case.html` | 单引擎真机页 |

```bash
pnpm version:set 0.1.0-alpha.2  # 统一根 + 全部 workspace 的 SemVer 固定版本
pnpm version:check # 检查版本漂移；pnpm test 与 npm 发布脚本也会执行
pnpm test        # formula + core + pro + editor + sdk（先检查版本一致性）
pnpm typecheck   # vue-tsc --noEmit；必须 0 错误
pnpm sdk:build   # 打 packages/vamis-sdk/dist/sdk.js
pnpm build       # SDK + playground 生产构建
pnpm compare     # Amis / Vamis Playwright 对照；--page <type> / --mobile
pnpm preview:size    # 文档移动预览初始静态载荷预算门禁（pnpm build 末尾自动跑）
pnpm registry:gen    # 改了 register.ts / extras/*.ts 后同步按需注册生成文件
```

示例冒烟：`pnpm test` 的 `@maxid-open/vamis-sdk` 套件用 `import.meta.glob` 自动发现并挂载 `playground/src/examples/*.yaml`（当前 15 个），逐例断言无「未知类型」占位并检查标题 / 关键文案。只覆盖 YAML 初始挂载与文案，不含 `vamis-form.json`、交互、真实 Canvas / iframe 加载与双站视觉；见 [验证规格](docs/superpowers/specs/component/other/2026-12-24-playground-yaml-smoke-verify.md)。

文档移动预览的 `preview-frame.html` 是固定 375×812 的单例 iframe，入口走 `@maxid-open/vamis/lazy`（按需注册表 + 动态分块），不加载全量 `register.ts`；`preview-frame.css` 在生产构建里裁掉 `min-width>375px` 的桌面断点 / `pc:` helper。`pnpm registry:check`（`pnpm test` 开头）校验 `renderer-defs.ts` / `renderer-loaders.ts` 与全量注册表同步；`pnpm preview:size` 校验首屏静态载荷预算（raw ≤ 2.2MB、gzip ≤ 520KB、brotli ≤ 410KB、JS raw ≤ 1MB）。数字与双站证据见 [验证规格](docs/superpowers/specs/component/other/2026-12-24-doc-mobile-preview-size-verify.md)。

`pnpm build` 产出全静态目录，每个文档/组件路由都有 `index.html`；GitHub Pages 工作流见 [.github/workflows/pages.yml](.github/workflows/pages.yml)。本地按 Pages 路径预览：

```bash
VITE_BASE=/vamis/ pnpm build
VITE_BASE=/vamis/ pnpm preview   # http://127.0.0.1:4173/vamis/
```

## 包结构

```
packages/vamis-core     工厂、IR、公式封装、Pinia hub、SchemaRenderer、env、按 type 的 schema 纯函数
packages/vamis-formula  表达式 / 过滤器 / 内置函数（amis-formula 6.13.0 MIT）
packages/vamis-ui       shadcn-vue 原语（只留实际消费者在用的；Amis 渲染器走共享 Amis 配方）、chrome 图标、主题 token / helper、所有渲染器的默认皮肤（不依赖其它包）
packages/vamis          Amis type 渲染器（register.ts + extras/*.ts）、带 env 的共享浮层件、全局 Host
packages/vamis-pro      企业后台模块（私有）：Pro Schema Type 渲染器（./renderers）+ 纯 Schema 布局/模式/模板生成器
packages/vamis-editor   可视化编辑器（插件管理器 / 树 / 预览 / 属性 / YAML+JSON Schema）
packages/vamis-sdk      JS SDK（sdk.js + vamis.embed）
playground              文档 / 组件 / 样式 / 示例 / 编辑器（同一 Vite，5173；Pro 全站示例在 src/pro/，其模拟后端与 Schema 接口集中在 src/pro/server/）
website                 文档 Markdown 真源（可选 VitePress 静态导出）
docs/superpowers/       specs / plans；组件增量规格在 specs/component/<分类>/
docs/design/            组件设计文档（复杂度 / Amis 契约 / Vamis 实现）
docs/marketing/         发布材料（首发文案 / 检查清单 / 截图）
```

## 文档

- [快速开始](website/src/start/getting-started.md)
- [JS SDK](website/src/start/sdk.md)（[spec](docs/superpowers/specs/2026-10-21-vamis-js-sdk.md)）
- [运行时与 IR 设计](docs/superpowers/specs/2026-10-20-vamis-vue3-runtime-design.md)
- [运行时语义](docs/superpowers/specs/2026-10-20-vamis-runtime-semantics-design.md)（D1–D12）
- [组件开发规范](docs/superpowers/specs/2026-12-31-vamis-component-development-guide.md)（新组件三同步：本体与标准契约 + 设计器系统组件 + 文档站；持续维护）
- [组件 P0 TODO](docs/superpowers/specs/2026-10-20-vamis-component-todo.md)
- [设计文档总索引](docs/design/README.md)（组件 + 概念 / 样式 / 扩展 / 开始 / 类型）
- [组件设计文档](docs/design/component/README.md)（155 篇 · 按功能分组 · 复杂度 / 契约 / Vamis 实现）
- [Amis 同步状态](docs/superpowers/specs/2026-10-20-amis-sync-status.md)
- [主题 / 样式](docs/superpowers/specs/2026-10-21-vamis-theme-shadcn.md)
- [在线文档](docs/superpowers/specs/2026-10-21-vamis-online-docs.md)

## 参与

- 真实 Amis schema 跑不通、渲染不对、移动端有问题：开 issue，贴脱敏 schema 和期望。
- 组件 / 文档 / 样式 / 英文翻译：欢迎 PR；先看 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [AGENTS.md](AGENTS.md) 的命令和约定。
- 路线：[ROADMAP.md](ROADMAP.md)（阶段目标）与 [CONTEXT.md](CONTEXT.md)（进度真源）。
- 变更记录：[CHANGELOG.md](CHANGELOG.md)；安全问题见 [SECURITY.md](SECURITY.md)。

## 许可

Apache-2.0；公式层 `@maxid-open/vamis-formula` 为 MIT（来自 `amis-formula@6.13.0`），UI 原语来自 shadcn-vue（MIT）。Amis 概念与 schema 兼容性遵循 Apache-2.0，见 [NOTICE](NOTICE)。

**非百度官方项目，与百度无关联。** 不要在本仓库复制 Amis 源码、logo 或文档原文。
