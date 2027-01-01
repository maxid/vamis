# Vamis

**Amis 的 Schema，原生跑在 Vue 3 上。**

Vamis 是用 Vue 3 + shadcn-vue 原生实现的 **Amis Schema 兼容**低代码运行时与组件体系：保留 Amis 的 schema 配置资产，去掉 React 运行时。作者态支持 **YAML** 与 **JSON**（信封对齐 **LCDP IR** `apiVersion: lcdp.ir/v1`），支持 Vue `VamisRoot`、纯 HTML `vamis.embed` 与可视化设计器 `/editor` 三条使用路径。

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Status](https://img.shields.io/badge/status-alpha-orange.svg)](CONTEXT.md)
[![Amis types](https://img.shields.io/badge/Amis%20types-189%2F189-brightgreen.svg)](docs/superpowers/specs/2026-10-20-amis-sync-status.md)
[![Tests](https://img.shields.io/badge/tests-5395%20passing-brightgreen.svg)](CONTEXT.md)
[![Vue](https://img.shields.io/badge/Vue-3.5-42b883.svg)](https://vuejs.org/)

[在线 Demo](https://maxid.github.io/vamis/) · [组件文档](https://maxid.github.io/vamis/components) · [与 Amis 并排对照](https://maxid.github.io/vamis/sdk/compare.html) · [English](README.en.md)

![Vamis 可视化编辑器：左侧空白与页面模板物料、中间水印组件画布、右侧标准契约属性面板](assets/readme/editor.png)

> [!WARNING]
> **早期 alpha，非百度官方实现（未获百度背书）。** Vamis 的 Schema 语义、组件文档与大量示例借鉴并改编自 Amis（Apache-2.0），感谢 Amis 团队与社区的开源贡献。npm 包尚未正式发布（当前从源码或 workspace 引用运行），**不建议直接用于关键生产**；适合评估、试用与参与共建。

## 为什么是 Vamis

- **立足兼容基线，持续打磨。** Amis 的 Schema 语义与交互是 Vamis 早期的重要参照和兼容基线；Vamis 在外部 Schema 上保持兼容，内部实现结合 Vue 3 技术栈与自身架构逐步完善。
- **组件即契约，标准注册一次全链路同源。** 生产级组件携带 `ComponentContract` 与双语词包，经 `registerRenderer` 注册一次，即同时进入运行时渲染、`validateSchema` 校验、YAML/JSON 补全和设计器的物料、属性面板、插槽与事件动作——不需要专用编辑器插件。
- **设计器结构零特殊，Pro 只是模板与能力。** 作者态 Schema 树 = 画布组件树 = 大纲树；`vamis-pro` 的布局、CRUD、登录与壳以「模板 + 能力」提供，插入即实例化为普通原生积木（插入即分叉），内置空白模板可组装工作流、驾驶舱大屏、安防等非模板业务。
- **原生 Vue 3 与 token 化 UI。** 渲染器、Scope 数据链、动作与公式都在 Vue 内运行（Pinia 状态枢纽，无 React / MST / iframe 壳）；UI 采用 shadcn-vue / Tailwind token 皮肤，不搬 `cxd-` 前缀与主题 SCSS。
- **统一运行时外观，多实例互不污染。** `RuntimeAppearanceConfig` 统一描述主题包、暗色、密度、圆角与品牌色；支持根节点 `appearance` 配 `appearanceScope: 'local'`、运行时 `setAppearance` 和 Schema 动作 `actionType: 'setAppearance'`，同页多实例各自换肤不改全局 `document`。

![同一份 CRUD schema：Amis（左）与 Vamis（右）并排渲染](assets/readme/compare-amis.png)

## 现在能做什么

| 能力 | 状态 | 说明 |
|------|------|------|
| type 覆盖与扩展 | Amis **189 / 189（100%）**，遗漏 0；Vamis 扩展 **51** | Vamis 注册 type **165** + 独有别名 **75** = **240**（含轨道 B 标准注册生产级扩展示例 `watermark` 水印容器） |
| 侧栏 155 组件语义 | 平均 **88.5%**（已完成 **17**、进行中 138、未开始 0） | ≥80% **155** 项；分类均值：布局 87%、功能 92%、数据输入 88%、数据展示 89%、反馈 95%、其他 84%。`form` 95%、`crud` 80%、`table` 95%、`table2` 86% |
| 内核与通用扩展架构 | Kernel D1–D8 P0 已落地；扩展架构 M1–M7 / E1–E4 **已完成并验收**（规格 v1.6） | 数据链、公式、API 管线与校验、事件动作、RendererApi 与 Debug 检查器；实例 `:renderers` / `rendererResolver`、运行时契约注册表、`vamis.template/v1` 与 `EnvelopeCodec` 三级保真、Inspector 与独立消费方沙箱闭环 |
| 可视化编辑器 `/editor` | 主路径可用（持续完善） | 模板物料（空白 / 页面布局 / CRUD·登录 / 原生 `app` 壳）插入即普通 Schema；标准契约注册组件自动上架物料、出契约面板与插槽区域并索引真实路径；专有动作在事件弹窗中按标准 `componentId` 配置 |
| Vamis Pro（私有包） | 已支持项可用；规划项如实标 `planned` | 紧凑 `pro-*` 运行端 Schema Type（`./renderers`）+ 纯函数模板与编译（`createAdminApp`、`compilePageLayout`、`compileResourceCrud`、`compileLoginPage`、`compileProNode`）+ `validateProCrudSpec` + `./runtime` 纯 TS 会话/路由；`pro-02-03-04-roadmap` 等未授权项保持 `planned`（真源：`PRO_CAPABILITY_MANIFEST`） |
| JS SDK、UI 原语与密码积木 | 已可用 | `vamis.embed`、`updateSchema` / `updateProps`、`doAction`、`getComponentByName` / `getComponentById`、主题与 i18n（dayjs 内联，Monaco / ECharts 按需）；`@maxid-open/vamis-ui` 原语与皮肤可独立使用；私有 `@maxid-open/vamis-crypto` 提供纯 SM2/SM3/SM4 积木（零 I/O 副作用） |

每个组件文档页标题下都标了真实进度，`已注册 ≠ 语义完成`；逐项状态见 [组件 P0 TODO](docs/superpowers/specs/2026-10-20-vamis-component-todo.md)。

**质量门禁（2026-12-31 实测）**：干净全量 `pnpm test` **5,395 用例 / 1,021 个测试文件全部通过**（formula 185 + core 1,616 + pro 328 + editor 1,332 + SDK 1,934），`pnpm typecheck` **0 错误**，`pnpm build` 产出 **252 条静态路由**（另含 `404.html`）并通过移动预览载荷预算门禁。主要长尾缺口在重型组件深层行为、部分 `themeCss` 区域细分与 `planned` 规划阶段。

## 快速开始

当前从源码运行。要求 **Node >= 20**、**pnpm 10.33.3**（`packageManager` 已锁定，先执行 `corepack enable` 即可）。

```bash
pnpm install
pnpm dev        # 文档 / 组件 / 样式 / 示例 / 设计器 / Pro 演示，http://127.0.0.1:5173
```

### Vue

```ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis' // 入口已内含 register 副作用
import '@maxid-open/vamis-ui/styles.css'

const app = createApp({
  components: { VamisRoot },
  setup() {
    const schema = {
      type: 'page',
      title: 'Hello Vamis',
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
app.use(createPinia()) // 必须挂 Pinia（内部状态枢纽）
app.mount('#app')
```

示例中的 `/api/mock2/...` 是文档站内置 Mock 接口；独立业务项目请替换为自己的接口地址或通过 `env.fetcher` 接入。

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

先执行 `pnpm sdk:build` 生成 `packages/vamis-sdk/dist/`：`sdk.js`（loader，全局 `vamis`）、`sdk.esm.js`、按需 chunks 与 `sdk.css`；运行端紧凑 `pro-*` 页面额外加载 `pro-renderers.js` 与 `pro.css`。

### YAML / JSON / IR

```ts
import { parseSchemaText } from '@maxid-open/vamis'
const schema = parseSchemaText(text) // 以 { / [ 开头走 JSON，否则按 YAML 1.2 Core 解析
```

`<VamisRoot>` 与 `vamis.embed` 同时接受 YAML 字符串、JSON 字符串、JS 对象和 IR 信封（`apiVersion: lcdp.ir/v1` + `kind` + `metadata` + `spec`），YAML 与 JSON 一等平权。未知 `type` / 未实现的 `kind` 显示占位并进入 `env.onDiagnostic`，不会崩页。

<details>
<summary>纯 YAML 示例与 LCDP IR 细节</summary>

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
          - { label: 管理员, value: admin }
          - { label: 编辑, value: editor }
```

IR 信封中的 `kind: UiPage` 是 Vamis 扩展 kind，`spec` 直接放上述组件树（也支持 LCDP IR 的 `FormDef` / `TableDef` 编译预览）。`jsonToIr()` 把裸树包装为 `UiPage`，运行时先 normalize 为 IR 再 `compileIrToWidget()` 得到组件树；存储侧由宿主把 `UiPage` 注册成 `LcdpIrKind` 即可。仓库样例见 `playground/src/examples/`（15 个 YAML + 1 个 JSON）。

</details>

### 扩充生产级组件：标准注册一次接入设计器

宿主或扩展包在初始化时调用一次 `registerRenderer` 并传入标准契约与词包（以下代码的 key 已按契约词包规范配齐中英双语）：

```ts
import { registerRenderer } from '@maxid-open/vamis-core'

registerRenderer({
  type: 'acme-card',
  component: AcmeCardVue, // Vue 组件，props 为 { schema, data }
  contract: {
    protocol: 1,
    type: 'acme-card',
    labelKey: 'AcmeCard.meta.name',
    category: 'AcmeCard.meta.category',
    properties: [
      { name: 'title', labelKey: 'AcmeCard.property.title', valueType: 'string', edit: 'auto' },
    ],
    slots: [{ key: 'body', labelKey: 'AcmeCard.slot.body', multiple: true }],
    scaffold: {
      type: 'acme-card',
      title: '示例卡片',
      body: [{ type: 'tpl', tpl: '注册后自动出现在设计器物料架' }],
    },
  },
  contractLocales: {
    'zh-CN': {
      'AcmeCard.meta.name': '示例卡片',
      'AcmeCard.meta.category': '展示组件',
      'AcmeCard.property.title': '标题',
      'AcmeCard.slot.body': '内容区',
    },
    'en-US': {
      'AcmeCard.meta.name': 'Sample Card',
      'AcmeCard.meta.category': 'Display',
      'AcmeCard.property.title': 'Title',
      'AcmeCard.slot.body': 'Body',
    },
  },
})
```

组件专有动作在组件内用 `useScoped().register({ doAction })` 实现，外部按钮以 `{ actionType, componentId, args }` 调用（`componentId` 填目标组件的 `id`）。新增组件须同步设计器系统与文档站，详见 [组件开发规范](docs/superpowers/specs/2026-12-31-vamis-component-development-guide.md) 与内置标杆 [watermark](website/src/components/watermark.md)。

## 和 Amis 的关系

- **定位边界**：Amis 的 Schema 语义与交互是 Vamis 的兼容基线和早期参考（见「为什么是 Vamis」）；Vamis 在兼容外部 Schema 的前提下，按自身技术栈演进内部实现。
- **许可与来源边界**：运行时代码基于 Vue 3 + shadcn-vue / Tailwind 原生编写，不是 Amis 的 fork，也不使用 Amis 的 React/TSX 渲染器源码；同时**组件文档章节与大量 `schema` 示例改编自 Amis 文档**，行政区划数据表、图表主题配置、iconfont 字体与部分样式 helper 也取自或改写自 Amis（均为 Apache-2.0，继续遵循 Apache-2.0）。公式引擎 `@maxid-open/vamis-formula` 移植自 `amis-formula@6.13.0`（MIT）。完整来源与改动说明见 [NOTICE](NOTICE)。
- **双站对照工程**：Playwright 把同一份 schema 分别在 Amis 与 Vamis 挂载，按 schema 树结点比较渲染状态、`value`、`getComponentByName`、动作结果与盒模型（含 375px 移动端）。`pnpm compare` 的用例由 P0 用例与文档 `schema` 围栏收割生成（`loadCatalog({ docs: true })` 于 2026-12-31 实算 **2,401** 条，不含 `--all` Amis 侧独立文档收割）。上游参照版本 6.13.0，type 覆盖用 `pnpm status -- --amis ../amis` 复算（结果见 [同步状态](docs/superpowers/specs/2026-10-20-amis-sync-status.md)）。

## 开发

本地开发服务（`http://127.0.0.1:5173`）路由：

| 路由 | 用途 |
|------|------|
| `/` · `/components` · `/style` · `/examples` | 文档首页、组件文档（活示例 + YAML/JSON 双 Tab）、样式目录与示例中心 |
| `/editor` | 可视化设计器（模板与组件物料 / 大纲 / 画布 / 契约属性·外观·事件面板 / 源码，`?sample=` 切换示例） |
| `/pro` · `/pro/demo` · `/pro/scene-demo` | Pro 宣传页（含设计器入口）、全站示例（登录/权限/CRUD）、场景转场示例 |
| `/sdk/compare.html` · `/sdk/embed-case.html` | Amis / Vamis 对照（`?case=<id>&vp=mobile` 定位单例）与单引擎嵌入页 |

常用命令：

```bash
corepack enable                  # 启用 packageManager 指定的 pnpm@10.33.3
pnpm install
pnpm version:set <新版本>         # 统一根与全部 workspace 的 SemVer；pnpm version:check 检查漂移
pnpm test                        # 版本与注册表一致性检查 + 六个测试包（formula/core/pro/crypto/editor/sdk）全量测试
pnpm typecheck                   # vue-tsc --noEmit（CI 与提交门禁要求 0 错误）
pnpm sdk:build                   # 构建 packages/vamis-sdk/dist
pnpm build                       # SDK + playground 静态生产构建 + preview:size 预算门禁
pnpm registry:gen                # 修改 register.ts / extras/*.ts 后同步按需注册生成文件
pnpm registry:check              # 校验按需注册生成文件无漂移
pnpm preview:size                # 单独复核移动预览首屏载荷预算
pnpm compare                     # Playwright 双站对照（--page <type> / --mobile）
pnpm status                      # 复算 Amis type 覆盖与 Vamis 扩展计数
```

工程说明（细节均只在此处维护）：

- CI（[.github/workflows/ci.yml](.github/workflows/ci.yml)，Node 20）用并行作业代替单机串行 `pnpm test`：`guards` 跑版本与注册表一致性检查；`test` 用 **15 路矩阵**在独立 runner 上按包 / 分片跑 vitest（editor 8 分片、sdk 3 分片，每片 `--maxWorkers=4` 并开启 `--silent=passed-only --reporter=dot` 降噪提速），同时并行跑 `typecheck` 与 `build`（含 `preview:size`），最后由 `check` 汇总门禁。push 到 `main` 时 Pages 工作流通过 `workflow_call` 复用同一套 CI（不再让 `CI` 与 `pages` 各跑一遍全量测试），`PR` 直接运行 `CI`；`workflow_call` 复用与 `check` 汇总 job 名称保留可用。实测见 [CI 提速报告](docs/reports/2026-12-31-github-pages-ci-speedup.md)。
- 示例冒烟：SDK 测试通过 `import.meta.glob` 自动挂载 `playground/src/examples/*.yaml`（15 个），只验证初始渲染无「未知类型」占位与关键文案，不含交互与真实 Canvas 加载（见 [验证规格](docs/superpowers/specs/component/other/2026-12-24-playground-yaml-smoke-verify.md)）。
- 移动预览 `preview-frame.html` 使用固定 375×812 单例 iframe 与 `@maxid-open/vamis/lazy` 按需分块；`preview:size` 预算为 **raw ≤ 2,205,000、gzip ≤ 520,000、brotli ≤ 410,000、JS raw ≤ 1,000,000**（见 `scripts/preview-size.mjs`）。
- `pnpm build` 产出全静态目录，GitHub Pages 工作流见 [.github/workflows/pages.yml](.github/workflows/pages.yml)。本地按 Pages 子路径预览：`VITE_BASE=/vamis/ pnpm build && VITE_BASE=/vamis/ pnpm preview`（访问 `http://127.0.0.1:4173/vamis/`）。

## 包结构

```text
packages/vamis-core     工厂与 registerRenderer、IR、公式封装、Pinia hub、SchemaRenderer、VamisRoot、env/动作/作用域、契约注册表、统一外观、模板与信封
packages/vamis-formula  表达式 / 过滤器 / 内置函数（amis-formula 6.13.0 MIT）
packages/vamis-ui       shadcn-vue 原语、chrome 图标、主题 token / 主题包、全部渲染器默认皮肤（不依赖其它 workspace 包）
packages/vamis          渲染器（轨道 A register.ts + 轨道 B extras/*.ts）、meta 与词包、共享浮层件、全局 Host 与公开 VamisRoot（VamisApp）
packages/vamis-editor   可视化设计器（管理器、画布/大纲索引、契约面板、事件动作设计器、标准注册组件通用插件）
packages/vamis-pro      企业 Pro 模块（私有 private）：./renderers 紧凑 pro-* 类型、纯函数模板/编译/校验、./runtime 纯 TS 运行时
packages/vamis-crypto   纯密码算法积木（私有 private）：SM2 / SM3 / SM4 与编码转换（零 Vue / core 依赖）
packages/vamis-sdk      JS SDK 与 Pro 独立渲染产物构建
playground              文档站 / 组件 / 样式 / 示例 / 设计器 / Pro 演示（Vite 默认 5173，Pro Mock 在 src/pro/server/）
website                 文档 Markdown 与侧栏 nav.mjs 真源（Playground 与 VitePress 共用）
docs/superpowers/       跨组件规格（含组件开发规范）与 plans；组件增量规格在 specs/component/<分类>/
docs/design/            组件设计文档；docs/marketing/ 发布材料
```

## 文档

- **入门与 SDK**：[快速开始](website/src/start/getting-started.md)、[JS SDK](website/src/start/sdk.md)
- **组件开发与扩展**：[组件开发规范](docs/superpowers/specs/2026-12-31-vamis-component-development-guide.md)、[自定义组件扩展指南](website/src/extend/custom.md)、[通用扩展架构规范 v1.6](docs/superpowers/specs/2026-12-28-vamis-extension-architecture-design.md)
- **Vamis Pro**：[接入指南](website/src/pro/getting-started.md)、[配置说明](website/src/pro/configuration.md)（含设计器与统一外观 §9）
- **内核与样式设计**：[运行时与 IR](docs/superpowers/specs/2026-10-20-vamis-vue3-runtime-design.md)、[运行时语义](docs/superpowers/specs/2026-10-20-vamis-runtime-semantics-design.md)、[样式规范](docs/superpowers/specs/2026-11-15-vamis-style-standard.md)
- **进度与索引**：[CONTEXT.md](CONTEXT.md)（进度真源）、[组件 P0 TODO](docs/superpowers/specs/2026-10-20-vamis-component-todo.md)、[同步状态](docs/superpowers/specs/2026-10-20-amis-sync-status.md)、[设计文档总索引](docs/design/README.md)

## 参与

- 真实 Amis schema 跑不通、渲染不对或移动端异常：开 issue 并附脱敏 schema 与期望行为。
- 组件 / 文档 / 样式 / 翻译贡献：先读 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [AGENTS.md](AGENTS.md)；新增组件按《组件开发规范》完成同步交付。
- 路线图与变更：[ROADMAP.md](ROADMAP.md)、[CHANGELOG.md](CHANGELOG.md)；安全问题：[SECURITY.md](SECURITY.md)。

## 许可

Vamis 主体以 **Apache-2.0** 授权，完整条款见 [LICENSE](LICENSE)，第三方版权署名与修改说明见 [NOTICE](NOTICE)：

- **Amis 来源部分（Apache-2.0，`Copyright 2023 Baidu`）**：改编自 Amis 的组件文档与 `schema` 示例、`cityData.ts` 行政区划数据、`chartTheme.ts` 图表主题配置、`iconfont` 字体文件及样式 helper 继续按 Apache-2.0 分发，不因仓库整体授权声明而改变。
- **MIT 部分与依赖**：`@maxid-open/vamis-formula` 为 MIT（引擎来自 `amis-formula@6.13.0`，见 [packages/vamis-formula/LICENSE](packages/vamis-formula/LICENSE)）；`@maxid-open/vamis-crypto` 为 MIT（其依赖 `sm-crypto` 亦为 MIT）；shadcn-vue 原语为 MIT；Font Awesome Free 图标为 CC BY 4.0、字体为 SIL OFL 1.1、代码为 MIT。

**非百度官方实现，未获百度背书。** 二次分发时请保留 `LICENSE`、`NOTICE` 及源文件中的版权与来源声明，不要使用百度或 Amis 的名称、商标或 logo 暗示官方背书。
