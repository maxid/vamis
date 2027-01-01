# @maxid-open/vamis-sdk

[简体中文](https://github.com/maxid/vamis/blob/main/packages/vamis-sdk/README.md) | [English](https://github.com/maxid/vamis/blob/main/packages/vamis-sdk/README.en.md)

Vamis 的 JS SDK：在任意 HTML 页面（无需 Vue 工程构建）通过全局 **`vamis.embed`** 挂载低代码运行时，内部与 `@maxid-open/vamis` 的 `VamisRoot` 共用同一套内核。

项目主页与文档：[GitHub](https://github.com/maxid/vamis) · [在线文档](https://maxid.github.io/vamis/)

## 安装

```bash
pnpm add @maxid-open/vamis-sdk
```

从私有 npm 私服安装时，在消费项目 `.npmrc` 中加：

```ini
@maxid-open:registry=<私服地址，例如 http://localhost:4873/>
```

prerelease 版本请带 tag 或明确版本，例如 `@maxid-open/vamis-sdk@alpha`。

## 产物结构与加载方式

包内仅分发 `dist/` 目录（由 `pnpm --filter @maxid-open/vamis-sdk build` 产出）：

| 文件 / 导出 | 作用 |
|-------------|------|
| `dist/sdk.js`（`main`、`exports["."]`） | **经典 `<script>` 引导器（IIFE，非 ESM）**。自动按 `sdk.js` 所在 URL 加载同目录 `sdk.esm.js`；就绪前调用 `vamis.*` 会排队，加载完成后依次执行。 |
| `dist/sdk.esm.js` | 真正的 ESM 运行时入口（当前未在 `package.json` `exports` 单独映射，由引导器自动加载）。 |
| `dist/sdk.css`（`exports["./sdk.css"]`） | 基础完整样式（含主题 token、helper 与 Font Awesome，不含 Pro 专属皮肤）。 |
| `dist/pro.css`（`exports["./pro.css"]`） | Pro 后台页完整样式：`build-pro-css.mjs` 直接编译 `vamis-pro/styles.css` 的超集（含 `sdk.css` 基底/字体/回退 + Pro 登录皮肤与 Pro 模板工具类），供纯 `<link>` 跑 Pro Schema 使用。 |
| `dist/pro-renderers.js`（`exports["./pro-renderers.js"]`） | Pro Schema Type 渲染器 bundle（`pro-admin` / `pro-login` / `pro-page` / `pro-resource`）：在 `sdk.js` 之后用普通 `<script>` 引入，自动注册类型并挂载 `vamis.registerProRenderers`；共享 `sdk.js` 暴露的同源 Vue 与 core 运行时句柄，不二次打包 Vue/core，且在 `vamis.embed` 队列刷新前完成注册。 |
| `dist/assets/*` | `sdk.esm.js` 的动态 import 异步 chunk 与字体 / 静态资源。 |

> **必须把 `dist/` 作为一个完整静态目录一起部署 / 托管。** `sdk.js` 用相对自身 URL 的 `./sdk.esm.js` 定位运行时，`sdk.esm.js` 再按相对路径加载 `assets/` 下的 chunk。只拷 `sdk.js` 或单文件内联会导致资源 404。
>
> 同理，**不要写 `import { embed } from '@maxid-open/vamis-sdk'`**：包入口 `exports["."]` 指向的是经典引导脚本 `sdk.js`（无 ESM 导出），请使用下面的 `<script>` + `window.vamis` 方式。

## 使用示例

### 1. 把 SDK `dist` 托管为静态目录

把 `node_modules/@maxid-open/vamis-sdk/dist` 整体映射到某个 URL 前缀（例如 `/vamis-sdk/`），或复制到宿主 `public/vamis-sdk/`（Vite 项目构建后会原样拷入产物）：

```bash
cp -r node_modules/@maxid-open/vamis-sdk/dist public/vamis-sdk
```

### 2. 在 HTML 中嵌入

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <link rel="stylesheet" href="/vamis-sdk/sdk.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="/vamis-sdk/sdk.js"></script>
    <script>
      var scoped = vamis.embed('#root', {
        type: 'page',
        title: '表单页面',
        body: {
          type: 'form',
          body: [{ type: 'input-text', name: 'name', label: '名称' }],
        },
      })

      // 可选：作用域句柄支持以下操作（引导加载完成前也可提前调用，会按序执行）
      // scoped.updateSchema({ ... })
      // scoped.updateProps({ ... })
      // scoped.getComponentByName('name')
      // scoped.doAction({ ... })
      // scoped.unmount()
    </script>
  </body>
</html>
```

`vamis.embed` 支持传入 JSON 对象或 YAML 字符串（内部经 `normalizeEmbedSchema` 归一化）。返回的作用域句柄包含 `updateProps`、`updateSchema`、`unmount`、`getComponentByName`、`getComponentById`、`getComponents`、`doAction`。

## License

Apache-2.0（见 [LICENSE](https://github.com/maxid/vamis/blob/main/packages/vamis-sdk/LICENSE) 与根目录 [NOTICE](https://github.com/maxid/vamis/blob/main/NOTICE)）。构建产物 `dist/` 同时附带 `LICENSE`、`NOTICE` 与 `THIRD_PARTY_LICENSES.txt`（含 `amis-formula` MIT 声明及 Font Awesome Free 的 CC BY 4.0 / SIL OFL 1.1 / MIT 全文）。
