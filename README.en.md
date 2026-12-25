# Vamis

**Amis schemas, natively on Vue 3.**

Vamis is an **Amis-compatible** JSON/YAML low-code runtime, reimplemented in Vue 3 with shadcn-vue. Keep your Amis schemas; drop the React runtime. Authoring is YAML or JSON, with an optional LCDP IR envelope (`apiVersion: lcdp.ir/v1`). Use `VamisRoot` in Vue, or `vamis.embed` on any HTML page.

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Status](https://img.shields.io/badge/status-alpha-orange.svg)](CONTEXT.md)
[![Amis types](https://img.shields.io/badge/Amis%20types-189%2F189-brightgreen.svg)](docs/superpowers/specs/2026-10-20-amis-sync-status.md)
[![Tests](https://img.shields.io/badge/tests-2936%20passing-brightgreen.svg)](package.json)
[![Vue](https://img.shields.io/badge/Vue-3.5-42b883.svg)](https://vuejs.org/)

[Live demo](https://maxid.github.io/vamis/) · [Component docs](https://maxid.github.io/vamis/components) · [Amis side-by-side](https://maxid.github.io/vamis/sdk/compare.html) · [中文](README.md)

![Vamis editor: component tree, live preview, properties and YAML/IR](assets/readme/editor.png)

> [!WARNING]
> **Early alpha. Unofficial project, not affiliated with Baidu.** 189/189 Amis component types are registered, but average semantic parity across the 155 sidebar components is **85.5%**. Use it for evaluation and feedback, not for critical production yet.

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
| Form / FormItem | In progress 95% / 95% | layout, validation, linkage, submit, `static`, 375 mobile |
| CRUD / Table / Table2 | 80% / 95% / 86% | query, pagination, bulk actions, dialog editing; column semantics still landing |
| Date / pickers | Dates 96–98% / core pickers 100% | desktop calendar, mobile wheel/calendar, ranges and shortcuts |
| Data display | 84% avg | Card, List, Image, Calendar, Table View, … |
| Feedback | 95% avg | Alert, Dialog, Drawer, Spinner, Toast |
| Layout / functional | 87% / 92% avg | Page, Container, Tabs, Collapse, Action, Nav, … |
| JS SDK | 90% | `vamis.embed`, `updateSchema`, `updateProps`, `doAction` |
| Visual editor | 80% in progress | workspaces, dedicated panels, event actions, theme editor and YAML+JSON |
| Styles | Home 50% / CSS variables 70% | helpers and palette tables 90%, dark mode and RTL |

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

Playwright mounts the same schema with `amis.embed` and `vamis.embed` side by side, then compares schema-tree nodes — rendered or not, runtime `value`, `getComponentByName`, and action results — rather than whole-page screenshots. The local generated catalog has **2,276 comparison cases** (2026-12-22). See [CONTEXT.md](CONTEXT.md) and the comparison report for component-batch results; this status sync did not rerun comparisons. The same harness also checks box model and 375px mobile behavior.

Progress is public: docs pages show implementation percentages, and every task updates `CONTEXT.md`.

## Status (2026-12-25)

- Amis type names covered: **189 / 189 (100.0%)**. Vamis registers 163 types and 75 aliases (238 total, 49 Vamis extensions); no Amis type names remain.
- 155 sidebar components: **17 complete** (`container`, `hidden`, `toast`, `dialog`, `spinner`, `select`, `tree-select`, `input-tree`, `transfer`, `input-number`, `static`, `mapping`, `link`, `service`, `page`, `action`, `tabs`), 138 in progress, **85.5% average** semantic parity (137 at ≥80%, 150 at ≥50%).
- Kernel D1–D5 P0 landed; D6 P0 (path values / `validateApi` / submit `errors` / `autoFill` / Combo child `api` / InputTable row validation and row-level APIs) is in; D7 registration metadata and RendererApi injection are in; D8 diagnostics, the render error boundary, and the visual debug panel with data-chain inspector (redacted, dev-switch gated) are in.
- Tests: formula 185 + core 1376 + editor 354 + SDK 1021 = **2936 passing**; `pnpm typecheck` is **0**, and `pnpm build` (243 static routes) plus the preview-size budget pass (all rechecked 2026-12-25).
- HEAD is `5ebc159a` (`main` is 2 commits ahead of `origin/main`, unpushed; the main worktree was clean before this sync, and the status-doc changes are uncommitted). The local Amis checkout remains at `43a33ee06` (6.13.0); `origin/master` is still `b07b9e53a` (2026-12-07, 3 commits ahead), rechecked read-only with no new changes. The three commits were evaluated previously and have not been merged or ported wholesale.
- The linked worktree `vamis-component-contract` (branch `experiment/component-contract`, commit `5faca834`, one commit ahead of `main`) carries a committed Button event-contract single-source slice (verified in that worktree at 2939/2939 tests and typecheck 0, with its build passing); it is awaiting review, not merged, and not included in the main checkout's test or progress counts.

## Development

| Route | What |
|-------|------|
| `/` | Docs home |
| `/components` | Component docs with live YAML/JSON preview |
| `/style` | Style / CSS variables / helpers |
| `/examples` | Examples: tree + preview + schema |
| `/editor` | Visual editor workspaces, canvas, dedicated panels and YAML/JSON schema |
| `/sdk/compare.html` | Amis vs Vamis side-by-side |
| `/sdk/embed-case.html` | Single-engine embed page |

```bash
pnpm version:set 0.1.0-alpha.2  # set one fixed SemVer across root + all workspaces
pnpm version:check # check version drift; also runs before tests and npm publishing
pnpm test        # formula + core + pro + editor + sdk (version check first)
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
packages/vamis-pro      private admin app scaffold: layouts, patterns and templates emit plain schema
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
