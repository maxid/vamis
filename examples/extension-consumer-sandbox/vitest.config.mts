import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import type { PluginOption } from 'vite'

const sandboxDir = fileURLToPath(new URL('.', import.meta.url))
const repoRoot = path.resolve(sandboxDir, '../..')

const requireEditor = createRequire(path.join(repoRoot, 'packages/vamis-editor/package.json'))
const requireSdk = createRequire(path.join(repoRoot, 'packages/vamis-sdk/package.json'))

const vuePluginModule = requireEditor('@vitejs/plugin-vue') as { default?: () => unknown } | (() => unknown)
const vuePlugin = (typeof vuePluginModule === 'function' ? vuePluginModule : vuePluginModule.default!) as () => PluginOption

function esmEntry(requireFn: NodeRequire, pkgName: string, relEntry: string): string {
  const pkgJsonPath = requireFn.resolve(`${pkgName}/package.json`)
  return path.join(path.dirname(pkgJsonPath), relEntry)
}

function packageExportsAliases(): Array<{ find: string; replacement: string }> {
  const packageDirs: Record<string, string> = {
    '@maxid-open/vamis-core': 'vamis-core',
    '@maxid-open/vamis': 'vamis',
    '@maxid-open/vamis-ui': 'vamis-ui',
    '@maxid-open/vamis-editor': 'vamis-editor',
    '@maxid-open/vamis-formula': 'vamis-formula',
  }
  const aliases: Array<{ find: string; replacement: string }> = []
  for (const [pkgName, dirName] of Object.entries(packageDirs)) {
    const pkgDir = path.join(repoRoot, 'packages', dirName)
    const pkgJson = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')) as {
      exports?: Record<string, string | Record<string, string>>
      main?: string
    }
    const exp = pkgJson.exports
    const entries: Array<[string, string]> = []
    if (exp && typeof exp === 'object') {
      for (const [key, val] of Object.entries(exp)) {
        const target = typeof val === 'string' ? val : val.default || val.import || ''
        if (target.startsWith('./') && !target.endsWith('.css')) entries.push([key, target])
      }
    } else if (pkgJson.main) {
      entries.push(['.', pkgJson.main])
    }
    for (const [subKey, target] of entries) {
      const find = subKey === '.' ? pkgName : `${pkgName}/${subKey.slice(2)}`
      aliases.push({ find, replacement: path.join(pkgDir, target.slice(2)) })
    }
  }
  aliases.push({ find: '@maxid-open/vamis-sdk', replacement: path.join(repoRoot, 'packages/vamis-sdk/src/embed.ts') })
  aliases.push({ find: 'monaco-editor/min/vs/editor/editor.main.css', replacement: path.join(repoRoot, 'packages/vamis/node_modules/monaco-editor/min/vs/editor/editor.main.css') })
  aliases.push({ find: 'vue', replacement: esmEntry(requireEditor, 'vue', 'dist/vue.runtime.esm-bundler.js') })
  aliases.push({ find: 'pinia', replacement: esmEntry(requireSdk, 'pinia', 'dist/pinia.mjs') })
  aliases.sort((a, b) => b.find.length - a.find.length)
  return aliases
}

export default defineConfig({
  root: sandboxDir,
  plugins: [vuePlugin()],
  resolve: {
    alias: packageExportsAliases(),
    dedupe: ['vue', 'pinia'],
  },
  test: {
    environment: 'happy-dom',
    include: ['__tests__/**/*.test.ts'],
    testTimeout: 60000,
    hookTimeout: 60000,
    maxWorkers: 2,
  },
})
