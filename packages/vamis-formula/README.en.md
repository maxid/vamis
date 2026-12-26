# @maxid-open/vamis-formula

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis-formula/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis-formula/README.en.md)

The Vamis formula engine: expressions, `${}` template interpolation, filters, and built-in functions.

The engine core is ported from [amis-formula@6.13.0](https://github.com/aisuda/amis-tpl), whose copyright belongs to **Baidu Smart Cloud Aisuda** (MIT; this notice must be retained). The wrapper, test scaffolding, and subsequent changes belong to Vamis contributors. It preserves the same formula semantics and lexer / parser / evaluator behavior as Amis rather than inventing a different language.

Main exports:

```ts
import { evaluate, parse, registerFilter, registerFunction } from '@maxid-open/vamis-formula'

evaluate('${name}', { name: 'Ada' })
evaluate('1 + 2', {}, { evalMode: true })
```

Thin runtime wrappers live in `evalFormula` / `filterTpl` from `@maxid-open/vamis-core`.

## Installation

```bash
pnpm add @maxid-open/vamis-formula
```

To install from a private npm registry, add `@maxid-open:registry=<private-registry-url>` to your consumer project's `.npmrc` and run the same command. For prerelease versions, specify the tag (e.g. `@alpha`) or an exact version.

## Entry Point & Packaging Status

`main` / `types` / `exports["."]` currently point to `./src/index.ts` (TypeScript source entry, not compiled to `dist`). In Vite consumer projects, add `@maxid-open/vamis-formula` to `optimizeDeps.exclude`.

Repository & docs: https://github.com/maxid/vamis · https://maxid.github.io/vamis/

License: MIT
