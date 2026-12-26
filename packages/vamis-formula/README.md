# @maxid-open/vamis-formula

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis-formula/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis-formula/README.en.md)

Vamis 公式引擎：表达式、模板 `${}`、过滤器、内置函数。

引擎正文从 [amis-formula@6.13.0](https://github.com/aisuda/amis-tpl) 搬运，版权仍是 **百度智能云爱速搭**（MIT，必须保留）。本包的包装、测试脚手架和后续改动归 Vamis contributors。保留 lexer / parser / evaluator 与 Amis 相同的公式语义，不改写成另一套语言。

对外入口：

```ts
import { evaluate, parse, registerFilter, registerFunction } from '@maxid-open/vamis-formula'

evaluate('${name}', { name: 'Ada' })
evaluate('1 + 2', {}, { evalMode: true })
```

运行时薄封装在 `@maxid-open/vamis-core` 的 `evalFormula` / `filterTpl`。

## 安装

```bash
pnpm add @maxid-open/vamis-formula
```

从私有 npm 私服安装时，在消费项目 `.npmrc` 中加 `@maxid-open:registry=<私服地址>` 后执行同一命令；prerelease 版本请带对应 tag（如 `@alpha`）或明确版本。

## 包入口与打包现状

`main` / `types` / `exports["."]` 当前指向 `./src/index.ts`（TypeScript 源码入口，未编译 `dist`）。在 Vite 消费项目中请将 `@maxid-open/vamis-formula` 加入 `optimizeDeps.exclude`。

仓库与文档：https://github.com/maxid/vamis · https://maxid.github.io/vamis/

License：MIT
