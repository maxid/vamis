/**
 * 在主 `vite build` 与 `build-pro-css.mjs` 之后执行：
 * 把 `@maxid-open/vamis-pro/renderers` 打成纯 `<script>` 可直接引入的 `dist/pro-renderers.js`。
 *
 * 关键约束：
 * 1. 不二次打包 Vue，也不二次打包 `@maxid-open/vamis-core`（Symbol / 响应式 / registerRenderer 注册表必须同源）：
 *    `vue` 外置到全局占位 `__VAMIS_PRO_VUE__`；core 根入口与 `/runtime` 经虚拟模块映射到 `globalThis.__VAMIS_PRO_CORE_BRIDGE__`。
 *    两处值都由 sdk.js 暴露的 `api.Vue` / `api.proCore` 在 install 执行瞬间注入，用完即删。
 * 2. 与 `sdk-loader.js` 协同：在 `__VAMIS_SDK_READY` 链最前面先 install（完成内置 `pro-*` 类型注册），
 *    再让原 loader 刷新 `pending` 里的 `vamis.embed` 队列——用户紧跟 `<script>` 写 `vamis.embed` 也不会遇到未注册 type。
 * 3. 不修改 `vamis-sdk/src` 对 `@maxid-open/vamis-pro` 的零依赖边界（入口文件放在 `scripts/` 而非 `src/`）。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { writeDistLicenses } from './scripts/write-dist-licenses.mjs'

const sdkDir = fileURLToPath(new URL('.', import.meta.url))
const repo = path.resolve(sdkDir, '../..')
const proSrc = path.join(repo, 'packages/vamis-pro/src')
const dist = path.join(sdkDir, 'dist')

if (!fs.existsSync(path.join(dist, 'sdk.js')) || !fs.existsSync(path.join(dist, 'sdk.esm.js'))) {
  throw new Error('build-pro-renderers: 请先运行主 vite build 生成 dist/sdk.js 与 dist/sdk.esm.js')
}

const CORE_IDS = new Set(['@maxid-open/vamis-core', '@maxid-open/vamis-core/runtime'])

/** 与 `packages/vamis-sdk/src/index.ts` 的 `proCore` 键集合保持一致的导出清单（由契约测试双向核对）。 */
const PRO_CORE_BRIDGE_EXPORTS = [
  'EnvKey',
  'SchemaRenderer',
  'appAppearance',
  'applyRuntimeAppearance',
  'applySchemaEnv',
  'applyThemeChrome',
  'brandScaleVars',
  'createAppHistoryBridge',
  'createAppSession',
  'createDefaultEnv',
  'createProtocolFetcher',
  'createScope',
  'evalExpression',
  'filterTpl',
  'formatSchemaAs',
  'provideEnv',
  'provideScope',
  'registerLocalePack',
  'registerRenderer',
  'replaceSchemaText',
  'requestApi',
  'schemaEnvIsMobile',
  'setEnvCacheIdentity',
  'syncAppAppearance',
  'syncDocumentChromeRadius',
  'translateSchemaText',
  'useEnv',
  'useScope',
  'useOverlay',
]

const bridgeModuleCode = `
const __bridge = globalThis.__VAMIS_PRO_CORE_BRIDGE__
${PRO_CORE_BRIDGE_EXPORTS.map((name) => `export const ${name} = __bridge[${JSON.stringify(name)}]`).join('\n')}
`

/** pre 插件：把 core 根与 core/runtime 重定向到虚拟桥模块，并确保不意外打包其它 core 子路径。 */
function proCoreBridgePlugin() {
  const ROOT_VIRTUAL = '\0vamis-pro-core-bridge:root'
  const RUNTIME_VIRTUAL = '\0vamis-pro-core-bridge:runtime'
  return {
    name: 'vamis-pro-core-bridge',
    enforce: 'pre',
    resolveId(source) {
      if (source === '@maxid-open/vamis-core') return ROOT_VIRTUAL
      if (source === '@maxid-open/vamis-core/runtime') return RUNTIME_VIRTUAL
      if (source.startsWith('@maxid-open/vamis-core/')) {
        throw new Error(`build-pro-renderers: 未在桥清单中的 core 子路径导入：${source}`)
      }
      return null
    },
    load(id) {
      if (id === ROOT_VIRTUAL || id === RUNTIME_VIRTUAL) return bridgeModuleCode
      return null
    },
  }
}

const result = await build({
  configFile: false,
  root: sdkDir,
  logLevel: 'warn',
  plugins: [proCoreBridgePlugin()],
  resolve: {
    alias: [
      { find: '@maxid-open/vamis-pro/renderers', replacement: path.join(proSrc, 'renderers/index.ts') },
      { find: '@maxid-open/vamis-pro/runtime', replacement: path.join(proSrc, 'runtime.ts') },
    ],
  },
  build: {
    write: false,
    emptyOutDir: false,
    target: 'es2022',
    minify: true,
    lib: {
      entry: path.join(sdkDir, 'scripts/pro-renderers-entry.ts'),
      name: 'VamisProRenderers',
      formats: ['iife'],
      fileName: () => 'pro-renderers-inner.js',
    },
    rollupOptions: {
      external: ['vue'],
      output: {
        globals: { vue: '__VAMIS_PRO_VUE__' },
        exports: 'named',
      },
    },
  },
})

const outputs = Array.isArray(result) ? result.flatMap((r) => r.output) : result.output
const chunk = outputs.find((item) => item.type === 'chunk' && item.isEntry)
if (!chunk || chunk.type !== 'chunk') throw new Error('build-pro-renderers: 未找到入口 chunk')
const innerCode = chunk.code
if (!/var VamisProRenderers\s*=/.test(innerCode)) {
  throw new Error('build-pro-renderers: IIFE 全局变量名不符合预期，无法安全内联')
}

const banner = `/*! Vamis Pro Schema Type renderers (shares Vue & core runtime with sdk.js; load after sdk.js) */`
const wrapped = `${banner}
;(function (root) {
  var readyRegister = null
  var pendingConfigs = []

  function publicRegister(options) {
    if (readyRegister) readyRegister(options || {})
    else pendingConfigs.push(options || {})
  }

  // 同步立即可调：sdk.js 尚未就绪时先排队，在 install 内按序执行且早于任何排队的 vamis.embed
  if (root.vamis) root.vamis.registerProRenderers = publicRegister

  function install(api) {
    if (!api || !api.Vue || !api.proCore) {
      throw new Error('[vamis-pro] pro-renderers.js 需要带 Vue / proCore 桥的 sdk.js（请重新执行 pnpm sdk:build）')
    }
    root.__VAMIS_PRO_VUE__ = api.Vue
    root.__VAMIS_PRO_CORE_BRIDGE__ = api.proCore
    try {
${innerCode}
      if (typeof VamisProRenderers === 'undefined' || typeof VamisProRenderers.installVamisProRenderers !== 'function') {
        throw new Error('[vamis-pro] pro-renderers.js 内部入口未正确导出')
      }
      VamisProRenderers.installVamisProRenderers(api)
      readyRegister = function (opts) {
        VamisProRenderers.registerProRenderers(opts || {})
      }
      api.registerProRenderers = publicRegister
      var jobs = pendingConfigs
      pendingConfigs = []
      for (var i = 0; i < jobs.length; i++) readyRegister(jobs[i])
      if (root.vamis) root.vamis.registerProRenderers = publicRegister
    } finally {
      delete root.__VAMIS_PRO_VUE__
      delete root.__VAMIS_PRO_CORE_BRIDGE__
    }
  }

  if (root.__vamisSdkReady && root.vamis && root.vamis.proCore) {
    install(root.vamis)
  } else if (typeof root.__VAMIS_SDK_READY === 'function') {
    var prevReady = root.__VAMIS_SDK_READY
    root.__VAMIS_SDK_READY = function (api) {
      try {
        install(api)
      } finally {
        prevReady(api)
      }
    }
  } else {
    root.addEventListener('vamis-sdk-ready', function () {
      install(root.vamis)
    }, { once: true })
  }
})(typeof window !== 'undefined' ? window : globalThis)
`

fs.writeFileSync(path.join(dist, 'pro-renderers.js'), wrapped, 'utf8')
writeDistLicenses(dist)
console.log(`pro-renderers.js built: ${(Buffer.byteLength(wrapped) / 1024).toFixed(1)} KB`)
