/**
 * 把 LICENSE / NOTICE / THIRD_PARTY_LICENSES.txt 写进 SDK dist：
 * dist 里的 sdk.esm.js / assets/*.js 打包了 vamis-formula（MIT）及多个第三方依赖，
 * sdk.css 与 assets/ 里的 Font Awesome 样式/字体受 MIT / SIL OFL 1.1 / CC BY 4.0 约束，
 * 压缩器会剥掉非保留注释，因此必须以随包文件形式附带许可全文与版权署名。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { resolveFontAwesome } from '../../vamis-ui/fontawesome-build.mjs'

const sdkDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repo = path.resolve(sdkDir, '../..')

const SOURCE_PACKAGES = [
  'packages/vamis-sdk',
  'packages/vamis',
  'packages/vamis-core',
  'packages/vamis-ui',
  'packages/vamis-pro',
]

function resolvePackageDir(fromPkgJson, depName) {
  const req = createRequire(fromPkgJson)
  try {
    const pj = req.resolve(`${depName}/package.json`)
    if (fs.existsSync(pj)) return fs.realpathSync(path.dirname(pj))
  } catch {
    // package.json 未在 exports 中暴露时，退回入口文件向上找同名包根
  }
  let entry
  try {
    entry = req.resolve(depName)
  } catch {
    return undefined
  }
  let dir = fs.realpathSync(path.dirname(entry))
  while (dir.startsWith(repo) || fs.existsSync(path.join(dir, 'package.json'))) {
    const pj = path.join(dir, 'package.json')
    if (fs.existsSync(pj)) {
      try {
        const data = JSON.parse(fs.readFileSync(pj, 'utf8'))
        if (data.name === depName) return fs.realpathSync(dir)
      } catch {
        // 继续向上查找
      }
    }
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return undefined
}

function readLicenseFile(pkgDir) {
  const names = fs.readdirSync(pkgDir).filter((n) => /^licen[cs]e/i.test(n)).sort((a, b) => {
    const score = (s) => (s.toUpperCase() === 'LICENSE' ? 0 : s.toUpperCase().startsWith('LICENSE.') || s.toUpperCase().startsWith('LICENCE.') ? 1 : 2)
    return score(a) - score(b) || a.localeCompare(b)
  })
  for (const name of names) {
    const full = path.join(pkgDir, name)
    if (fs.statSync(full).isFile()) return fs.readFileSync(full, 'utf8')
  }
  return undefined
}

function collectDependencySections(apacheText) {
  const found = new Map()
  for (const rel of SOURCE_PACKAGES) {
    const pkgJsonPath = path.join(repo, rel, 'package.json')
    const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'))
    const depNames = new Set([
      ...Object.keys(pkg.dependencies || {}),
      ...Object.keys(pkg.peerDependencies || {}),
    ])
    for (const dep of depNames) {
      if (dep === '@maxid-open/vamis-formula') continue
      const dir = resolvePackageDir(pkgJsonPath, dep)
      if (!dir) continue
      let meta = {}
      try {
        meta = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
      } catch {
        // 无 package.json 元数据时按目录名记录
      }
      const key = `${meta.name || dep}@${meta.version || 'unknown'}`
      if (found.has(key)) continue
      const text = readLicenseFile(dir)
      found.set(key, {
        name: meta.name || dep,
        version: meta.version || '',
        license: meta.license || '',
        homepage: meta.homepage || '',
        text,
      })
    }
  }

  // vamis-formula 是 workspace 包但带独立 MIT 上游版权，必须收录其 LICENSE 全文
  const formulaDir = path.join(repo, 'packages/vamis-formula')
  const formulaMeta = JSON.parse(fs.readFileSync(path.join(formulaDir, 'package.json'), 'utf8'))
  found.set(`@maxid-open/vamis-formula@${formulaMeta.version}`, {
    name: '@maxid-open/vamis-formula',
    version: formulaMeta.version,
    license: formulaMeta.license,
    text: fs.readFileSync(path.join(formulaDir, 'LICENSE'), 'utf8'),
  })

  return [...found.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((item) => {
      const header = [
        '='.repeat(72),
        `${item.name}${item.version ? `@${item.version}` : ''}${item.license ? ` (declared license: ${item.license})` : ''}`,
        '='.repeat(72),
      ].join('\n')
      if (!item.text) {
        const ref = item.homepage ? `\nProject: ${item.homepage}` : ''
        if (/apache/i.test(item.license)) {
          return `${header}\nLicensed under the Apache License, Version 2.0 (full text in LICENSE; upstream tarball does not ship a separate LICENSE file).${ref}\n`
        }
        return `${header}\nUpstream tarball does not ship a separate LICENSE file; see the package repository for declared license terms.${ref}\n`
      }
      if (item.text.trim() === apacheText.trim()) {
        return `${header}\nLicensed under the Apache License, Version 2.0 (identical full text in LICENSE).\n`
      }
      return `${header}\n${item.text.trim()}\n`
    })
}

export function writeDistLicenses(destDir) {
  const dest = path.resolve(destDir || path.join(sdkDir, 'dist'))
  fs.mkdirSync(dest, { recursive: true })

  const pkgLicensePath = path.join(sdkDir, 'LICENSE')
  const rootLicensePath = path.join(repo, 'LICENSE')
  const licenseText = fs.readFileSync(fs.existsSync(pkgLicensePath) ? pkgLicensePath : rootLicensePath, 'utf8')
  const noticeText = fs.readFileSync(path.join(repo, 'NOTICE'), 'utf8')

  const faDir = resolveFontAwesome()
  let faLicenseText = ''
  if (faDir) {
    const faLicensePath = path.join(faDir, 'LICENSE.txt')
    if (fs.existsSync(faLicensePath)) faLicenseText = fs.readFileSync(faLicensePath, 'utf8')
  }

  const sections = collectDependencySections(licenseText)
  if (faLicenseText && !sections.some((s) => s.includes('Font Awesome Free License'))) {
    sections.unshift(`${'='.repeat(72)}\nFont Awesome Free (SIL OFL 1.1 fonts / CC BY 4.0 icons / MIT code)\n${'='.repeat(72)}\n${faLicenseText.trim()}\n`)
  }

  const thirdPartyHeader = [
    'THIRD-PARTY LICENSE NOTICES FOR VAMIS SDK DISTRIBUTION',
    '',
    'This distribution bundles third-party open-source components whose license and',
    'copyright notices must accompany copies of the software (including minified JS,',
    'CSS and font files). Vamis itself is licensed under Apache-2.0 (see LICENSE and',
    'NOTICE).',
    '',
  ].join('\n')

  const written = []
  const writeOne = (file, content) => {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, content.endsWith('\n') ? content : `${content}\n`, 'utf8')
    written.push(file)
  }

  writeOne(path.join(dest, 'LICENSE'), licenseText)
  writeOne(path.join(dest, 'NOTICE'), noticeText)
  writeOne(path.join(dest, 'THIRD_PARTY_LICENSES.txt'), `${thirdPartyHeader}${sections.join('\n\n')}\n`)

  if (faLicenseText) {
    writeOne(path.join(dest, 'assets', 'FONTAWESOME-LICENSE.txt'), faLicenseText)
  }

  return written.map((f) => path.relative(dest, f))
}
