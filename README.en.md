# Vamis

**Amis schemas, natively on Vue 3.**

Vamis is an **Amis-compatible** JSON/YAML low-code runtime, reimplemented in Vue 3 with shadcn-vue. Keep your Amis schemas; drop the React runtime. Authoring is YAML or JSON, with an optional LCDP IR envelope (`apiVersion: lcdp.ir/v1`). Use `VamisRoot` in Vue, or `vamis.embed` on any HTML page.

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Status](https://img.shields.io/badge/status-alpha-orange.svg)](CONTEXT.md)
[![Amis types](https://img.shields.io/badge/Amis%20types-189%2F189-brightgreen.svg)](docs/superpowers/specs/2026-10-20-amis-sync-status.md)
[![Tests](https://img.shields.io/badge/tests-1841%20passing-brightgreen.svg)](package.json)
[![Vue](https://img.shields.io/badge/Vue-3.5-42b883.svg)](https://vuejs.org/)

[Live demo](https://maxid.github.io/vamis/) · [Component docs](https://maxid.github.io/vamis/components) · [Amis side-by-side](https://maxid.github.io/vamis/sdk/compare.html) · [中文](README.md)

![Vamis editor: component tree, live preview, properties and YAML/IR](assets/readme/editor.png)

> [!WARNING]
> **Early alpha. Unofficial project, not affiliated with Baidu.** 189/189 Amis component types are registered, but average semantic parity across the 155 sidebar components is **68%**. Use it for evaluation and feedback, not for critical production yet.

## Why Vamis

- **Schemas are the asset; the runtime can change.** Field names and semantics follow Amis; the same schema renders side by side in Amis and Vamis for node-level comparison.
- **Native Vue 3, not an iframe or a React shell.** Renderers, data scope, actions and formula evaluation all run in Vue; Vue components and Pinia devtools stay usable.
- **YAML and JSON are equal authoring formats.** `parseSchemaText` detects the format; raw widget trees or IR envelopes both work.
- **shadcn-vue / Tailwind design language.** No `cxd-` prefix or theme SCSS; tokens and helpers are transcribed.
- **Two embedding entries.** Vue `VamisRoot` and `vamis.embed` for any HTML page share one kernel — no `amisRequire`.

![The same CRUD schema rendered by Amis (left) and Vamis (right)](assets/readme/compare-amis.png)

## What works today

| Area | Status | Notes |
|------|--------|-------|
| Form / FormItem | In progress 95% / 91% | layout, validation, linkage, submit, `static`, 375 mobile |
| CRUD / Table / Table2 | 73% / 88% / 72% | query, pagination, bulk actions, dialog editing; column semantics still landing |
| Date / pickers | 92% | desktop calendar + mobile wheel, `minDate` / `maxDate` |
| Data display | 63% avg | Card, List, Image, Calendar, Table View, … |
| Feedback | 92% avg | Alert, Dialog, Drawer, Spinner, Toast |
| Layout / functional | 81% / 74% avg | Page, Container, Tabs, Collapse, Action, Nav, … |
| JS SDK | 90% | `vamis.embed`, `updateSchema`, `updateProps`, `doAction` |
| Visual editor | Skeleton | tree / canvas / properties / YAML; no plugin marketplace |
| Styles | Partial | helpers, CSS variables, dark mode; color palette still WIP |

Every component docs page shows its real implementation progress. "Registered" does not mean "semantically complete". See [CONTEXT.md](CONTEXT.md) and the [component TODO](docs/superpowers/specs/2026-10-20-vamis-component-todo.md) (both in Chinese).

## Quick start

Currently run from source (npm packages are being prepared). Requires Node 20+ and pnpm.

```bash
pnpm install
pnpm dev        # docs / components / examples / editor, http://127.0.0.1:5173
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
          body: [{ type: 'input-text', name: 'name', label: 'Name', required: true }],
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

Pinia is required — the internal state hub uses it (no MST).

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

Build the SDK with `pnpm sdk:build` → `packages/vamis-sdk/dist/`.

### YAML / JSON / IR

```yaml
type: page
title: New user
body:
  - type: form
    api: /api/mock2/form/saveForm
    body:
      - type: input-text
        name: name
        label: Name
        required: true
      - type: select
        name: role
        label: Role
        options:
          - label: Admin
            value: admin
          - label: Editor
            value: editor
```

```ts
import { parseSchemaText } from '@maxid-open/vamis'
const schema = parseSchemaText(text) // JSON if it starts with { or [, YAML otherwise
```

IR envelopes are accepted too:

```yaml
apiVersion: lcdp.ir/v1
kind: UiPage
metadata:
  name: form-page
spec:
  type: page
  title: Form page
  body: []
```

Unknown `type` / unimplemented `kind` renders a placeholder instead of crashing.

## How parity is verified

Playwright mounts the same schema with `amis.embed` and `vamis.embed` side by side, then compares schema-tree nodes — rendered or not, runtime `value`, `getComponentByName`, and action results — rather than whole-page screenshots. The local generated catalog has **2,264 comparison cases** (docs 158 / components 1,635 / style 471; generated 2026-12-15). The latest report in the repo is a mobile-only run: 1 case / 1 pass / 0 fail (P0 0, report dated 2026-12-09); this sync did not rerun comparisons. The same harness also checks box model and 375px mobile behavior.

Progress is public: docs pages show implementation percentages, and every task updates `CONTEXT.md`.

## Status (2026-12-20)

- Amis type names covered: **189 / 189 (100.0%)**. Vamis registers 161 types and 76 aliases (237 total, 48 Vamis extensions); no Amis type names remain.
- 155 sidebar components: **13 complete** (`container`, `hidden`, `toast`, `dialog`, `spinner`, `select`, `tree-select`, `input-tree`, `transfer`, `input-number`, `static`, `mapping`, `link`), 142 in progress, **68% average** semantic parity (71 at ≥80%, 114 at ≥50%).
- Kernel D1–D5 P0 landed; D6 P0 (path values / `validateApi` / submit `errors` / `autoFill` / Combo child `api` / InputTable row validation and row-level APIs) is in; D7 registration metadata and RendererApi injection are in; D8 diagnostics, the render error boundary, and the visual debug panel with data-chain inspector (redacted, dev-switch gated) are in.
- Tests: formula 185 + core 1093 + editor 8 + sdk 555 = **1841 passing** (includes this round's InputColor style-guard fix); `pnpm typecheck` is **0** (CI gate). Four style-guard code/test files and the synced status docs remain uncommitted.
- This sync fast-forwarded 27 commits from `origin/main` to `aa3684f0` (`main` matches `origin/main`). The local reference checkout of Amis remains at `43a33ee06` (6.13.0); `origin/master` is `b07b9e53a` (2026-12-07, 3 commits ahead), fetched directly for inspection but not merged or ported.

## Development

| Route | What |
|-------|------|
| `/` | Docs home |
| `/components` | Component docs with live YAML/JSON preview |
| `/style` | Style / CSS variables / helpers |
| `/examples` | Examples: tree + preview + schema |
| `/editor` | Editor skeleton |
| `/sdk/compare.html` | Amis vs Vamis side-by-side |
| `/sdk/embed-case.html` | Single-engine embed page |

```bash
pnpm version:set 0.1.0-alpha.2  # set one fixed SemVer across root + all workspaces
pnpm version:check # check version drift; also runs before tests and npm publishing
pnpm test        # formula + core + editor + sdk (version check first)
pnpm typecheck   # vue-tsc --noEmit; must stay 0
pnpm sdk:build   # build packages/vamis-sdk/dist/sdk.js
pnpm build       # SDK + playground production build
pnpm compare     # Playwright parity run; --page <type> / --mobile
```

The `@maxid-open/vamis-sdk` test suite also mounts every `playground/src/examples/*.yaml` file (15 at the time of writing) through `import.meta.glob`, asserting no unknown-renderer placeholder and checking each sample's title and key copy. It covers initial YAML mounting/copy only — not `vamis-form.json`, interactions, real Canvas/iframe loading or visual parity. See the [verification spec](docs/superpowers/specs/component/other/2026-12-24-playground-yaml-smoke-verify.md).

`pnpm build` writes a fully static site (one `index.html` per route); the GitHub Pages workflow is in [.github/workflows/pages.yml](.github/workflows/pages.yml).

## Packages

```
packages/vamis-core     factory, IR, formula wrapper, Pinia hub, SchemaRenderer, env, per-type schema helpers
packages/vamis-formula  expression engine (ported from amis-formula 6.13.0, MIT)
packages/vamis-ui       shadcn-vue primitives, chrome icons, theme tokens / helpers, default skins of all renderers (no workspace deps)
packages/vamis          Amis type renderers, env-aware shared overlays, global hosts
packages/vamis-editor   visual editor (plugin manager / tree / preview / properties / YAML+JSON schema)
packages/vamis-sdk      JS SDK (sdk.js + vamis.embed)
playground              docs / components / styles / examples / editor (Vite, port 5173)
website                 Markdown source for docs (optional VitePress export)
```

## Contributing

- Real Amis schemas that break, render incorrectly, or fail on mobile: open an issue with a redacted schema and expected behavior.
- Components, docs, styles, English translations: PRs welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first.
- Plans: [ROADMAP.md](ROADMAP.md) (milestones) and [CONTEXT.md](CONTEXT.md) (source of truth, Chinese).
- Changes: [CHANGELOG.md](CHANGELOG.md); security reports: [SECURITY.md](SECURITY.md).

## License

Apache-2.0. `@maxid-open/vamis-formula` is MIT, ported from `amis-formula@6.13.0`; UI primitives come from shadcn-vue (MIT). Amis concept and schema compatibility follow Apache-2.0; see [NOTICE](NOTICE).

**Unofficial project, not affiliated with Baidu.** Do not copy Amis source, logos, or documentation into this repository.
