# npm 发布清单（alpha）

结论：**npm 发布是当前首发最大的阻塞项，不建议为了赶首发硬发源码。**
现状是所有包（除 `@maxid-open/vamis-sdk`）的 `main` / `types` / `exports` 都指向 `./src/index.ts`，npm 用户 `pnpm add @maxid-open/vamis` 之后拿到的是 TypeScript 源码——Vite 能勉强处理一部分，但库的 `exports` 条件、CSS、字体、类型声明都不对，属于"装上了但跑不起来"。

这份清单按"最小可用 alpha"写，目标是 `pnpm add @maxid-open/vamis @maxid-open/vamis-ui` 后能在 Vue 3 + Vite 工程里渲染一个表单。

## 1. 当前缺口

| 包 | 缺口 | 影响 |
|----|------|------|
| 全部 | `repository` / `homepage` / `bugs` 缺失 | npm 页面没有源码入口，不像正经包 |
| 全部 | `files` 缺失（除 sdk） | `npm pack` 会把 `__tests__`、源码、README 一起塞进去 |
| `@maxid-open/vamis` / `@maxid-open/vamis-core` / `@maxid-open/vamis-ui` / `@maxid-open/vamis-editor` | `main` / `types` / `exports` 指向 `src/*.ts` | 消费方拿到 TS 源码，未编译 |
| 全部 | 没有 `dist` 构建脚本（sdk 有） | 同上 |
| 全部 | `description` 不完整（core / ui / editor / vamis 没有） | npm 搜索与页面信息缺失 |
| `@maxid-open/vamis` / `@maxid-open/vamis-core` | `vue` / `pinia` 放在 `dependencies` 而非 `peerDependencies` | 宿主可能出现双份 Vue |
| `@maxid-open/vamis` | `echarts` / `monaco-editor` 是硬依赖 | 安装体积大；不用图表/Monaco 的人也被迫装 |
| `@maxid-open/vamis-ui` | CSS 与 Font Awesome webfont 的产物路径未定义 | `import '@maxid-open/vamis-ui/styles.css'` 需要保证文件在包内 |
| `@maxid-open/vamis-editor` | 依赖 `@maxid-open/vamis` 的源码入口 | 编辑器包必须等主包构建 |
| `@maxid-open/vamis-sdk` | `exports` 只有 `sdk.js` loader；`sdk.esm.js` 没导出 | npm 用户不能按 ESM 导入 |
| scope | `@maxid-open` 未确认占用 | npm 上 `@maxid-open/vamis-core` / `@maxid-open/vamis` 当前 404，需要先注册/占名 |

`pnpm typecheck` 已清零，CI 按 0 门禁。发 npm 时声明文件（.d.ts）仍受「入口指向 `src/*.ts`、没有 dist 构建」挡住，不是 typecheck。

## 2. 推荐方案：先做完整构建，再发 alpha

### 2.1 构建顺序

```
@maxid-open/vamis-formula  →  @maxid-open/vamis-core  →  @maxid-open/vamis-ui  →  @maxid-open/vamis  →  @maxid-open/vamis-sdk / @maxid-open/vamis-editor
```

- `@maxid-open/vamis-formula`：纯 TS，`tsc` / Vite lib 均可；注意 `doc.md` 与内置函数文档要随包。
- `@maxid-open/vamis-core`：依赖 formula + vue + pinia；`env`、IR、渲染器注册表。
- `@maxid-open/vamis-ui`：需要把 `src/styles.css`、`fontawesome.css`、webfonts、shadcn 组件样式一起打进 `dist`；CSS 引用路径要相对 dist。
- `@maxid-open/vamis`：渲染器注册表 + `register.ts`；把 `echarts` / `monaco-editor` 改成 optional / 动态导入（或至少放到 `peerDependenciesMeta.optional`），否则安装会拖两个大包。
- `@maxid-open/vamis-sdk`：现在的 `vite build` 已产出 `sdk.js` / `sdk.esm.js` / chunks / `sdk.css`；补 `files` + `exports` 即可。
- `@maxid-open/vamis-editor`：最后发；依赖主包和 ui 的 dist。

统一建议：

- 每个包加 `"build": "vite build"`（lib mode）+ `"types": "vue-tsc --emitDeclarationOnly"` 或 `vite-plugin-dts`；
- `package.json` 的 `exports` 至少给 `import` / `types` 两个条件；
- 保留 `src` 到 npm 的映射吗？不建议：消费者只应看到 `dist`；
- `sideEffects` 标出 CSS 与注册副作用，避免被 tree-shake。

### 2.2 元数据模板

每个包补齐（按包替换 name / description）：

```jsonc
{
  "name": "@maxid-open/vamis",
  "version": "0.1.0-alpha.1",
  "description": "用 Vue 3 原生渲染 Amis schema 的 JSON/YAML 低代码运行时",
  "license": "Apache-2.0",
  "repository": {
    "type": "git",
    "url": "git+https://github.com/maxid/vamis.git",
    "directory": "packages/vamis"
  },
  "homepage": "https://github.com/maxid/vamis#readme",
  "bugs": { "url": "https://github.com/maxid/vamis/issues" },
  "files": ["dist", "README.md"],
  "main": "./dist/index.js",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    },
    "./package.json": "./package.json"
  },
  "sideEffects": ["*.css", "./dist/**/*.css"]
}
```

`@maxid-open/vamis-ui` 额外：

```jsonc
"exports": {
  ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" },
  "./styles.css": "./dist/styles.css",
  "./fontawesome.css": "./dist/fontawesome.css"
}
```

`@maxid-open/vamis-sdk` 额外：

```jsonc
"exports": {
  ".": "./dist/sdk.js",
  "./esm": "./dist/sdk.esm.js",
  "./sdk.css": "./dist/sdk.css"
}
```

### 2.3 peerDependencies

宿主会自己装 Vue / Pinia，库包应改成 peer：

```jsonc
"peerDependencies": { "vue": "^3.5.0", "pinia": "^3.0.0" },
"devDependencies": { "vue": "^3.5.22", "pinia": "^3.0.0" }
```

`@maxid-open/vamis` 的 `echarts` / `monaco-editor` 建议：

- 改成 `optionalDependencies` 或 `peerDependenciesMeta.optional`；
- 代码里已经按需动态加载（monaco / echarts 用到才加载），npm 侧不应强制安装；
- 如果这一版来不及，至少把 README 的安装说明写清楚"会装 echarts 和 monaco"。

## 3. 发布前验证（必须做）

```bash
# 0) 确认 scope 可用（npm 上 @maxid-open/vamis-core 当前 404）
npm login
npm org ls @maxid-open || npm whoami

# 1) 每个包 dry-run，检查文件列表与体积
cd packages/vamis && npm pack --dry-run
# 期望：dist/、README.md、LICENSE；不应出现 src/、__tests__/、.map 之外的调试文件

# 2) workspace 依赖替换检查（pnpm publish 会自动替换 workspace:*）
pnpm -r publish --dry-run --tag alpha
```

再开一个**空目录**做真实安装验证：

```bash
mkdir /tmp/vamis-consumer && cd /tmp/vamis-consumer
pnpm init
pnpm add vue pinia vite @vitejs/plugin-vue
pnpm add @maxid-open/vamis @maxid-open/vamis-ui
# 按 README 写一个最小 App，确认：
# - import { VamisRoot } from '@maxid-open/vamis' 能解析
# - import '@maxid-open/vamis-ui/styles.css' 有样式
# - 浏览器控制台无 Vue 重复实例、无 404
```

## 4. 发布步骤

**先处理并验收第 1 节的产物缺口，再执行真实发布。** 根目录 `npmjs-publish.sh` 只校验固定版本、跑现有门禁和发布，不修改任何 manifest；除 sdk 外没有 build 脚本的包会跳过构建，入口仍指向 `src/*.ts` 的现状不会被脚本修复。必须逐包检查脚本输出的 `npm pack --dry-run` 文件清单，确认本次实际产物符合发布意图；dry-run 不等于 consumer 可用。

```bash
# 根版本是唯一真源；统一根 + packages/* + playground + website
pnpm version:set 0.1.0-alpha.2
pnpm version:check

# 全量发布六个包
NPM_TOKEN=... ./npmjs-publish.sh

# 只发 sdk：自动补目标版本尚未发布的 formula/core/ui/vamis
NPM_TOKEN=... ./npmjs-publish.sh sdk

# 可同时指定 sdk/editor；也接受 vamis-sdk、@maxid-open/vamis-editor 等写法
NPM_TOKEN=... ./npmjs-publish.sh vamis-sdk @maxid-open/vamis-editor

# 查看全部别名、版本规则与流程
./npmjs-publish.sh --help
```

采用 **SemVer 2.0.0 fixed versioning（固定版本组）**：根 `package.json` 的 `version` 是唯一真源，根与所有 workspace 始终同版。`version:set` 接受完整 SemVer（含 prerelease/build，数字标识不允许前导零），`version:check` 发现漂移会列出文件、实际版本和期望版本并非 0 退出。开发阶段按 `0.1.0-alpha.1 → 0.1.0-alpha.2 → 0.1.0-beta.1 → 0.1.0-rc.1 → 0.1.0` 递进。

| 根版本示例 | 发布版本 | dist-tag |
|------------|----------|----------|
| `0.1.0-alpha.1` / `0.1.0-alpha.2` | 根版本原样发布 | `alpha` |
| `0.1.0-beta.1` | 根版本原样发布 | `beta` |
| `0.1.0-rc.1` | 根版本原样发布 | `rc` |
| `0.1.0` | 根版本原样发布 | `latest` |

- 发布脚本在 token / `npm whoami` 前执行 `version.mjs --check`，所有九份 manifest 必须与根一致；它不再写版本。`workspace:*` 不改写，由 `pnpm publish` 转成实际版本。
- 指定模块时只补**目标版本尚未发布**的内部依赖，最终始终按 `formula → core → ui → vamis → sdk/editor` 拓扑构建和发布，参数重复会自动去重。
- 固定版本检查通过后，凭证通过 `npm whoami` 验证，依次执行 `pnpm install`、`pnpm test`、`pnpm typecheck`、选中包已有的 build、逐包 `npm pack --dry-run` 和发布。任一门禁失败就停止。
- 发布后等待 registry 可见，设置并校验 dist-tag，最后再次确认所有选中版本可见且本次 tag 指向目标版本。prerelease 按首个标识推导 `alpha` / `beta` / `rc` 等 tag，不顶 `latest`；只有稳定版使用 `latest`。
- 部分发布后可直接重跑，已发布版本会跳过重复发布，但仍会补设/修复并校验本次 dist-tag；因此上次在 tag 设置或校验处中断也能重入恢复。npm staged 冲突时按脚本提示先审批，不要反复发同一个版本。
- 使用 `maxid-open` 组织的 Granular Access Token（Read and write + Bypass 2FA）；token 只落在 `mktemp` 创建的临时 npmrc，退出自动删除，不要写入仓库、CI 明文或命令日志。
- 第一次发 `@maxid-open/vamis` / `@maxid-open/vamis-core` 等包名时确认没有被抢注；如果目标包名被占，先暂停发布并重新确认命名，再同步 README 与 SDK 文档。

脚本成功只代表 registry 版本与 tag 已核对。**发布后仍必须手工执行第 3 节的空目录 consumer 验证**：实际从 npm 安装，确认 `VamisRoot` 可解析、样式与字体可加载、浏览器无 Vue 重复实例或 404；当前源码入口缺口未解决前，不得用脚本成功代替这项验收。

## 5. 发布后

- README 打开 npm 徽章与 `pnpm add @maxid-open/vamis` 安装段（当前 README 先按源码运行写）。
- 加 StackBlitz / CodeSandbox 模板：`@maxid-open/vamis` + Vite + Vue，一条链接能跑。
- npm 页面 README 用根 README 的英文版（`README.en.md`），中文版可另放。
- 打 tag：`git tag v0.1.0-alpha.1 && git push --tags`（需要作者确认后再做）。
- 在 GitHub Release 里写"npm 已发布 / 仅源码"。

## 6. 回滚

- 72 小时内可以 `npm unpublish <pkg>@<version>`；超过 72 小时不要删，用 `npm deprecate` 标注问题版本。
- 已发布的版本不能被覆盖；出错就发 `alpha.2` 并在 Release 说明。
- 不要 unpublish 整个包名（会触发 24 小时重发限制，也可能被别人抢注）。

## 7. 如果首发来不及

可以按这个顺序降级，保证首发仍有"可安装"的入口：

1. **只发 `@maxid-open/vamis-sdk`**：它的产物是完整的 `sdk.js` + `sdk.css`，不依赖消费方构建；但要把 workspace 依赖改为具体版本并确认产物已 bundle，否则安装会 404。
2. **只发 `@maxid-open/vamis-formula`**：纯 TS 包，构建最简单，先占住 `@maxid-open` scope，建立 npm 存在感。
3. **都不发**：README 必须明确写"当前从源码运行"，不要出现 `npm i`；首发文案里也不要暗示 npm 可用。等构建补齐后单独做一次"npm 发布"小事件。

无论哪种，**不要发一个装不上的包**——首发的信任成本比晚一周高得多。
