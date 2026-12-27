/**
 * 在主 `vite build`（产出 sdk.js / sdk.esm.js / sdk.css / assets）之后执行：
 * 把 `src/pro-style.css`（编译 `@maxid-open/vamis-pro/styles.css`）打成单文件 `dist/pro.css`，
 * 并复用 `sdk.css` 的 FontAwesome 字体 CSS 与旧 WebView `@supports not` 回退块，保证纯 `<link>` 直接可用。
 * 不改动 `vite.config.ts`（compare-catalog 测试锁定其中的兼容后处理函数），不往 `vamis-ui` 搬任何 Pro 皮肤。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { fontAwesomeCss, resolveFontAwesome } from '../vamis-ui/fontawesome-build.mjs'
import { workspaceBareResolve } from '../../scripts/vite-workspace-bare-resolve.mjs'

const sdkDir = fileURLToPath(new URL('.', import.meta.url))
const repo = path.resolve(sdkDir, '../..')
const dist = path.join(sdkDir, 'dist')
const sdkCssPath = path.join(dist, 'sdk.css')

if (!fs.existsSync(sdkCssPath)) {
  throw new Error('build-pro-css: 请先运行主 vite build 生成 dist/sdk.css')
}

const stubJsName = 'pro-style-stub.mjs'

await build({
  configFile: false,
  root: sdkDir,
  logLevel: 'warn',
  plugins: [tailwindcss(), workspaceBareResolve(repo)],
  build: {
    outDir: dist,
    emptyOutDir: false,
    cssCodeSplit: true,
    minify: true,
    target: 'es2022',
    lib: {
      entry: path.join(sdkDir, 'src/pro-style.css'),
      formats: ['es'],
      fileName: () => stubJsName,
      cssFileName: 'pro',
    },
    rollupOptions: {
      output: {
        assetFileNames: (info) => (String(info.name || '').endsWith('.css') ? 'pro.css' : '[name][extname]'),
      },
    },
  },
})

const stubPath = path.join(dist, stubJsName)
if (fs.existsSync(stubPath)) fs.unlinkSync(stubPath)

/** 从文本中抽取第一个以指定头开始的平衡大括号块（含大括号本身）。 */
function extractBlock(source, needle) {
  const start = source.indexOf(needle)
  if (start < 0) return ''
  const brace = source.indexOf('{', start)
  if (brace < 0) return ''
  let depth = 0
  for (let i = brace; i < source.length; i++) {
    if (source[i] === '{') depth++
    else if (source[i] === '}') {
      depth--
      if (depth === 0) return source.slice(start, i + 1)
    }
  }
  return ''
}

const sdkCss = fs.readFileSync(sdkCssPath, 'utf8')
let proCss = fs.readFileSync(path.join(dist, 'pro.css'), 'utf8')
const faCss = resolveFontAwesome() ? fontAwesomeCss('./assets/') : ''
const legacyBlock = extractBlock(sdkCss, '@supports not (color: oklch(0 0 0))')

const additions = []
if (faCss) additions.push(faCss)
if (legacyBlock) additions.push(legacyBlock)
if (additions.length) proCss = `${proCss.trimEnd()}\n\n${additions.join('\n\n')}\n`

fs.writeFileSync(path.join(dist, 'pro.css'), proCss, 'utf8')
console.log(`pro.css built: ${(Buffer.byteLength(proCss) / 1024).toFixed(1)} KB`)
