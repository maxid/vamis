# @maxid-open/vamis-core

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis-core/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis-core/README.en.md)

Vamis 的核心运行时内核：LCDP IR 与 Schema 转换、渲染器注册表与 `SchemaRenderer`、Pinia 状态 hub、数据域与 `env`、公式薄封装、事件与动作执行、i18n / 主题 / RTL 以及组件 schema 纯函数。

项目主页与文档：[GitHub](https://github.com/maxid/vamis) · [在线文档](https://maxid.github.io/vamis/)

> 早期 alpha。`@maxid-open/vamis-core` 不含具体 Amis type 的皮肤渲染器；开箱渲染页面请使用 [`@maxid-open/vamis`](https://github.com/maxid/vamis/tree/main/packages/vamis)（已注册全部渲染器并转出常用 core API）。

## 安装

```bash
pnpm add @maxid-open/vamis-core vue pinia
# 公式引擎会作为依赖一并安装：@maxid-open/vamis-formula
```

从私有 npm 私服安装时，在消费项目 `.npmrc` 中加（只让 `@maxid-open` 走私服，不影响其它包源）：

```ini
@maxid-open:registry=<私服地址，例如 http://localhost:4873/>
```

## 使用

```ts
import {
  parseSchemaText,
  parseToIr,
  jsonToIr,
  IR_API_VERSION,
  createDefaultEnv,
  registerRenderer,
  makeTranslator,
} from '@maxid-open/vamis-core'

// YAML 1.2 与 JSON 自动识别
const schema = parseSchemaText('type: page\ntitle: 你好\nbody: []\n')

// 裸 widget 树 / IR 信封互转
const ir = jsonToIr(schema)
const irApiVersion = IR_API_VERSION // lcdp.ir/v1
const irFromWidget = parseToIr(schema)

// 运行时环境（fetcher、消息提示、跳转、主题等宿主能力）
const env = createDefaultEnv()
```

完整状态管理基于 Pinia，使用 `SchemaRenderer` 或自定义宿主时请确保 Vue 应用执行了 `app.use(createPinia())`。

## 包入口与打包现状

| 字段 / 子路径 | 当前指向 |
|---------------|----------|
| `main` / `types` / `exports["."]` | `./src/index.ts` |

当前包入口指向 **TypeScript 源码**（尚未输出 `dist` 编译产物与 `.d.ts`）。在 Vite 消费项目中使用时，需把 vamis 系列包加入预构建排除：

```ts
// vite.config.ts
export default {
  optimizeDeps: {
    exclude: [
      '@maxid-open/vamis-formula',
      '@maxid-open/vamis-core',
      '@maxid-open/vamis-ui',
      '@maxid-open/vamis',
      '@maxid-open/vamis-editor',
    ],
  },
}
```

## 相关包

- [`@maxid-open/vamis-formula`](https://github.com/maxid/vamis/tree/main/packages/vamis-formula)：公式与模板表达式引擎
- [`@maxid-open/vamis-ui`](https://github.com/maxid/vamis/tree/main/packages/vamis-ui)：UI 原语与默认皮肤
- [`@maxid-open/vamis`](https://github.com/maxid/vamis/tree/main/packages/vamis)：Amis type 渲染器与 `VamisRoot`

## License

Apache-2.0
