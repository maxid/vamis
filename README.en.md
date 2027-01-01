# Vamis

**Amis schemas, natively on Vue 3.**

Vamis is a JSON/YAML low-code runtime and component system natively built with Vue 3 + shadcn-vue: keep your Amis schema assets and drop the React runtime. Authoring supports **YAML** and **JSON** (with an **LCDP IR** envelope, `apiVersion: lcdp.ir/v1`) and three usage paths: Vue `VamisRoot`, plain HTML `vamis.embed`, and the visual designer `/editor`.

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Status](https://img.shields.io/badge/status-alpha-orange.svg)](CONTEXT.md)
[![Amis types](https://img.shields.io/badge/Amis%20types-189%2F189-brightgreen.svg)](docs/superpowers/specs/2026-10-20-amis-sync-status.md)
[![Tests](https://img.shields.io/badge/tests-5395%20passing-brightgreen.svg)](CONTEXT.md)
[![Vue](https://img.shields.io/badge/Vue-3.5-42b883.svg)](https://vuejs.org/)

[Live demo](https://maxid.github.io/vamis/) · [Component docs](https://maxid.github.io/vamis/components) · [Amis side-by-side](https://maxid.github.io/vamis/sdk/compare.html) · [中文](README.md)

![Vamis visual designer: template materials on the left, watermark block canvas in the center, standard contract property panel on the right](assets/readme/editor.png)

> [!WARNING]
> **Early alpha — unofficial implementation (not endorsed by Baidu).** Vamis's schema semantics, component docs, and many examples are adapted from Amis (Apache-2.0), with thanks to the Amis team and contributors. npm packages are not published yet (run from source or workspace) and **not recommended for critical production**. Suitable for evaluation and collaboration.

## Why Vamis

- **Grounded in compatibility, refined over time.** Amis's schema semantics and interactions serve as Vamis's early reference and compatibility baseline; Vamis keeps external Schema compatibility while gradually improving its internals around Vue 3 and its own architecture.
- **Component as contract, registered once.** A production component with a `ComponentContract` and bilingual locales registered via `registerRenderer` automatically powers runtime rendering, `validateSchema`, completions and designer materials, property panels, slots and event/action editors — with no bespoke editor plugin.
- **Transparent designer trees; Pro is templates + capabilities.** Authoring Schema tree = canvas tree = outline tree. Pro layouts, CRUD, login and shells instantiate into plain native Schema on insert ("fork on insert"), with blank templates for workflows, dashboards, security and other non-admin apps.
- **Native Vue 3 with token-based UI.** Renderers, Scope data chain, actions and formulas run in Vue (Pinia hub, no React / MST / iframe wrapper); UI uses shadcn-vue / Tailwind token skins without `cxd-` prefixes or SCSS.
- **Unified runtime appearance, isolated per instance.** `RuntimeAppearanceConfig`, root `appearance` with `appearanceScope: 'local'`, `setAppearance` and `actionType: 'setAppearance'` let multiple instances change theme without mutating global `document`.

![The same CRUD schema rendered by Amis (left) and Vamis (right)](assets/readme/compare-amis.png)

## What works today

| Area | Status | Notes |
|------|--------|-------|
| Type coverage & extensions | Amis **189 / 189 (100%)**, 0 missing; **51** Vamis extensions | **165** registered types + **75** aliases = **240** total (includes Track B `watermark` container) |
| 155 sidebar components | **88.5%** avg (**17** complete, 138 in progress, 0 not started) | ≥80%: **155** items; category averages: Layout 87%, Functional 92%, Data Input 88%, Data Display 89%, Feedback 95%, Other 84%. `form` 95%, `crud` 80%, `table` 95%, `table2` 86% |
| Kernel & extension architecture | Kernel D1–D8 P0 landed; M1–M7 / E1–E4 **completed & accepted** (spec v1.6) | Data chain, formulas, API pipeline, actions, RendererApi & Debug inspector; instance `:renderers`, contract registry, `vamis.template/v1` & `EnvelopeCodec` fidelity, inspector tools & consumer sandbox |
| Visual designer `/editor` | Main flows usable | Templates instantiate to plain Schema; standard contract-registered components get palette items, contract panels, slot regions and `componentId` action configuration out of the box |
| Vamis Pro (private) | Supported items available; `planned` items marked honestly | Compact `pro-*` types (`./renderers`) + pure compilers (`createAdminApp`, `compilePageLayout`, `compileResourceCrud`, `compileLoginPage`, `compileProNode`) + `validateProCrudSpec` + `./runtime` pure-TS runtime; governed by `PRO_CAPABILITY_MANIFEST` |
| JS SDK, UI & crypto | Usable | `vamis.embed`, `updateSchema` / `updateProps`, `doAction`, lookup APIs, themes & i18n (inline dayjs, lazy Monaco/ECharts); `@maxid-open/vamis-ui` standalone; private `vamis-crypto` pure SM2/SM3/SM4 primitives |

Every component docs page shows its real progress ("registered ≠ complete"). See the [component TODO](docs/superpowers/specs/2026-10-20-vamis-component-todo.md) (Chinese).

**Quality gates (verified 2026-12-31)**: clean full `pnpm test` **5,395 passing across 1,021 test files** (formula 185 + core 1,616 + pro 328 + editor 1,332 + SDK 1,934), `pnpm typecheck` **0 errors**, `pnpm build` produces **252 static routes** (+ `404.html`) and passes the mobile preview size budget. Open gaps are mainly deep long-tail behaviors in heavy components, `themeCss` sub-scopes and `planned` roadmap stages.

## Quick start

Run from source. Requires **Node >= 20** and **pnpm 10.33.3** (pinned in `packageManager`; run `corepack enable` first).

```bash
pnpm install
pnpm dev        # docs / components / styles / examples / designer / Pro demos, http://127.0.0.1:5173
```

### Vue

```ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis' // includes register side-effects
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
          body: [{ type: 'input-text', name: 'name', label: 'Name', required: true }],
        },
      ],
    }
    return { schema }
  },
  template: '<VamisRoot :schema="schema" />',
})
app.use(createPinia()) // Pinia is required (state hub)
app.mount('#app')
```

`/api/mock2/...` is the docs site's built-in mock API; replace it with your backend URLs or configure `env.fetcher` in a standalone project.

### Any HTML page (JS SDK)

```html
<link rel="stylesheet" href="./sdk.css" />
<div id="root"></div>
<script src="./sdk.js"></script>
<script>
  vamis.embed('#root', {
    type: 'page',
    title: 'Form page',
    body: {
      type: 'form',
      body: [{ type: 'input-text', name: 'name', label: 'Name' }],
    },
  })
</script>
```

Run `pnpm sdk:build` first → `packages/vamis-sdk/dist/`: `sdk.js` loader (global `vamis`), `sdk.esm.js`, lazy chunks and `sdk.css` (plus `pro-renderers.js` and `pro.css` for compact `pro-*` pages).

### YAML / JSON / IR

```ts
import { parseSchemaText } from '@maxid-open/vamis'
const schema = parseSchemaText(text) // JSON when starting with { or [, YAML 1.2 Core otherwise
```

`VamisRoot` and `vamis.embed` accept YAML strings, JSON strings, plain objects and IR envelopes (`apiVersion: lcdp.ir/v1` + `kind` + `metadata` + `spec`) on equal footing. Unknown `type` / unimplemented `kind` renders a non-crashing placeholder and reports `env.onDiagnostic`. See the collapsible YAML example and IR details in the Chinese [README](README.md#yaml--json--ir).

### Extending production components via standard contract registration

Register once via `registerRenderer({ type, component, contract, contractLocales })` with a `protocol: 1` `ComponentContract` and matching `zh-CN` / `en-US` `contractLocales` (copy-paste-ready snippet in the Chinese [扩充生产级组件](README.md#扩充生产级组件标准注册一次接入设计器)). The component then appears in `/editor` under "Custom Components → Display" with a contract panel, slot regions and `componentId`-targeted actions, no editor plugin required. Reference: [`watermark`](website/src/components/watermark.md) and the [component development guide](docs/superpowers/specs/2026-12-31-vamis-component-development-guide.md).

## Relationship with Amis

- **Role**: Amis's schema semantics and interactions provide the compatibility baseline and early reference for Vamis (see "Why Vamis"); Vamis evolves its internal implementation around Vue 3 while keeping external Schema compatibility.
- **License & provenance**: Runtime code is written natively with Vue 3 + shadcn-vue / Tailwind — Vamis is not a fork and does not use Amis's React/TSX renderer source files. At the same time, **component documentation sections and many `schema` examples are adapted from Amis docs**, and the administrative-division dataset, chart theme config, iconfont files and style helpers are taken from or adapted from Amis (Apache-2.0, which continues to apply to those portions). `@maxid-open/vamis-formula` is ported from MIT `amis-formula@6.13.0`. Full attribution and modification notices are in [NOTICE](NOTICE).
- **Parity harness**: Playwright mounts the same schema in both engines and compares schema-tree rendering, `value`, `getComponentByName`, action results and box metrics (including 375px mobile). Cases come from P0 cases and doc `schema` fences via `pnpm compare` (`loadCatalog({ docs: true })` = **2,401** cases on 2026-12-31, excluding `--all` Amis-side doc harvest). Reference version: 6.13.0; recompute coverage with `pnpm status -- --amis ../amis` (see [sync status](docs/superpowers/specs/2026-10-20-amis-sync-status.md)).

## Development

Dev server routes (default `http://127.0.0.1:5173`):

| Route | Purpose |
|-------|---------|
| `/` · `/components` · `/style` · `/examples` | Docs home, component docs with YAML/JSON live editing, styles catalog and examples |
| `/editor` | Visual designer (templates & components, outline, canvas, contract panels, YAML/JSON source; `?sample=` supported) |
| `/pro` · `/pro/demo` · `/pro/scene-demo` | Pro landing page, full-site demo (auth/permissions/CRUD), scene transition demo |
| `/sdk/compare.html` · `/sdk/embed-case.html` | Amis vs Vamis comparison and single-engine embed page |

Commands and engineering notes:

```bash
corepack enable
pnpm install
pnpm test          # version/registry checks + all six package suites (formula/core/pro/crypto/editor/sdk)
pnpm typecheck     # vue-tsc --noEmit (must be 0)
pnpm sdk:build     # build packages/vamis-sdk/dist
pnpm build         # static production build + preview:size budget
pnpm compare       # Playwright parity (--page <type> / --mobile)
```

CI ([ci.yml](.github/workflows/ci.yml), Node 20) runs a **15-leg matrix** on separate GitHub runners instead of a single serial `pnpm test`: `guards` checks version/registry consistency; `test` shards editor (8 shards) and sdk (3 shards) plus formula/core/pro/crypto (`--maxWorkers=4` per heavy shard, `--silent=passed-only --reporter=dot`); `typecheck` and `build` (with `preview:size`) run concurrently with tests; `check` summarizes the gate. Pushes to `main` invoke this reusable CI from [pages.yml](.github/workflows/pages.yml) via `workflow_call` (no duplicate CI + Pages test runs on the same commit), while PRs run `CI` directly. See [speedup report](docs/reports/2026-12-31-github-pages-ci-speedup.md). The SDK suite smoke-mounts 15 `playground/src/examples/*.yaml` samples via `import.meta.glob` (initial render only, see [spec](docs/superpowers/specs/component/other/2026-12-24-playground-yaml-smoke-verify.md)). `preview:size` budgets are **raw ≤ 2,205,000 / gzip ≤ 520,000 / brotli ≤ 410,000 / JS raw ≤ 1,000,000** ([preview-size.mjs](scripts/preview-size.mjs)). Static output works on GitHub Pages ([pages.yml](.github/workflows/pages.yml)); local Pages-path preview: `VITE_BASE=/vamis/ pnpm build && VITE_BASE=/vamis/ pnpm preview`.

## Packages

```text
packages/vamis-core     factory & registerRenderer, IR, formula, Pinia hub, SchemaRenderer, VamisRoot, contracts, runtime appearance, templates
packages/vamis-formula  expression engine (ported from amis-formula 6.13.0, MIT)
packages/vamis-ui       shadcn-vue primitives, chrome icons, theme tokens/packs, default renderer skins (no workspace deps)
packages/vamis          renderers (Track A register.ts + Track B extras/*.ts), meta/locales, overlays, hosts, public VamisRoot
packages/vamis-editor   visual designer (manager, transparent canvas/outline, contract panels, event editor)
packages/vamis-pro      private Pro module: ./renderers compact types, pure compilers/validators, ./runtime pure-TS runtime
packages/vamis-crypto   private pure crypto primitives (SM2/SM3/SM4 & encoding, zero Vue/core deps)
packages/vamis-sdk      JS SDK and Pro standalone render bundle build
playground              docs / components / styles / examples / designer / Pro pages (Vite, port 5173)
website                 Markdown docs & nav.mjs source shared by Playground and VitePress
docs/superpowers/       cross-component specs & plans; component specs in specs/component/<category>/
```

## Documentation

Chinese docs are canonical; main links are grouped in the Chinese [README 文档](README.md#文档) list. Direct entry points: [Quick start](website/src/start/getting-started.md), [JS SDK](website/src/start/sdk.md), [Custom component extension](website/src/extend/custom.md), [Pro getting started](website/src/pro/getting-started.md), [Pro configuration](website/src/pro/configuration.md), [Component development guide](docs/superpowers/specs/2026-12-31-vamis-component-development-guide.md).

## Contributing

- Open issues with a redacted schema and expected behavior for broken Amis schemas or mobile issues.
- Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) before submitting PRs. New components must follow the Component Development Guide to sync designer and docs.
- Plans & changes: [ROADMAP.md](ROADMAP.md), [CHANGELOG.md](CHANGELOG.md); security: [SECURITY.md](SECURITY.md).

## License

Vamis is licensed primarily under **Apache-2.0** — full text in [LICENSE](LICENSE), third-party copyrights and modification notices in [NOTICE](NOTICE):

- **Amis-derived portions (Apache-2.0, `Copyright 2023 Baidu`)**: component docs and `schema` examples adapted from Amis, `cityData.ts` data, `chartTheme.ts` theme config, `iconfont` font files and style helpers remain under Apache-2.0.
- **MIT portions & dependencies**: `@maxid-open/vamis-formula` is MIT (engine from `amis-formula@6.13.0`, see [packages/vamis-formula/LICENSE](packages/vamis-formula/LICENSE)); `@maxid-open/vamis-crypto` is MIT (its dependency `sm-crypto` is also MIT); shadcn-vue primitives are MIT. Font Awesome Free icons are CC BY 4.0, fonts SIL OFL 1.1, and code MIT.

**Unofficial implementation, not endorsed by Baidu.** When redistributing, retain `LICENSE`, `NOTICE`, and copyright/source notices in source files, and do not use Baidu or Amis names, trademarks, or logos to imply official endorsement.
