import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const workspaceFile = path.join(root, 'pnpm-workspace.yaml')
const semverPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/

function usage() {
  console.log(`用法：
  node scripts/version.mjs <SemVer>
  node scripts/version.mjs --check

示例：
  pnpm version:set 0.1.0-alpha.2
  pnpm version:set 0.1.0-beta.1
  pnpm version:set 0.1.0-rc.1
  pnpm version:set 0.1.0
  pnpm version:check

版本同步到根 package.json 与 pnpm-workspace.yaml 枚举的所有包。`)
}

function relative(file) {
  return path.relative(root, file).split(path.sep).join('/')
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    throw new Error(`无法读取 ${relative(file)}：${error.message}`)
  }
}

function workspacePatterns() {
  let source
  try {
    source = fs.readFileSync(workspaceFile, 'utf8')
  } catch (error) {
    throw new Error(`无法读取 ${relative(workspaceFile)}：${error.message}`)
  }
  const patterns = []
  let inPackages = false
  for (const line of source.split(/\r?\n/)) {
    if (/^packages:\s*(?:#.*)?$/.test(line)) {
      inPackages = true
      continue
    }
    if (!inPackages) continue
    if (/^\S/.test(line)) break
    const match = line.match(/^\s*-\s*([^#]+?)\s*(?:#.*)?$/)
    if (!match) continue
    const value = match[1].trim()
    const unquoted = value.startsWith('"') && value.endsWith('"')
      ? value.slice(1, -1)
      : value.startsWith("'") && value.endsWith("'")
        ? value.slice(1, -1)
        : value
    if (unquoted) patterns.push(unquoted)
  }
  if (!patterns.length) throw new Error(`${relative(workspaceFile)} 的 packages 列表为空`)
  return patterns
}

function expandWorkspace(pattern) {
  const normalized = pattern.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/$/, '')
  if (normalized.startsWith('!')) return []
  const star = normalized.indexOf('*')
  if (star === -1) return [path.resolve(root, normalized)]
  if (star !== normalized.lastIndexOf('*')) {
    throw new Error(`暂不支持包含多个 * 的 workspace 模式：${pattern}`)
  }
  const prefix = normalized.slice(0, star)
  const suffix = normalized.slice(star + 1)
  if (suffix.includes('/')) {
    throw new Error(`暂不支持跨目录的 workspace 模式：${pattern}`)
  }
  const parent = path.resolve(root, prefix)
  let entries
  try {
    entries = fs.readdirSync(parent, { withFileTypes: true })
  } catch (error) {
    throw new Error(`无法展开 workspace 模式 ${pattern}：${error.message}`)
  }
  return entries
    .filter((entry) => entry.isDirectory() && entry.name.endsWith(suffix))
    .map((entry) => path.join(parent, entry.name))
}

function manifests() {
  const directories = workspacePatterns().flatMap(expandWorkspace)
  const files = [path.join(root, 'package.json')]
  for (const directory of directories) {
    const file = path.join(directory, 'package.json')
    if (!fs.existsSync(file)) throw new Error(`workspace 缺少 manifest：${relative(file)}`)
    if (!files.includes(file)) files.push(file)
  }
  return files.map((file) => ({ file, data: readJson(file) }))
}

function validateSemver(version) {
  if (typeof version !== 'string' || !semverPattern.test(version)) {
    throw new Error(`非法 SemVer：${JSON.stringify(version)}；期望完整 x.y.z，可带 prerelease/build，数字标识不得有前导零`)
  }
}

function setVersion(version) {
  validateSemver(version)
  const entries = manifests()
  for (const { file, data } of entries) {
    data.version = version
    fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`)
  }
  console.log(`已统一 ${entries.length} 份 package.json 至 ${version}`)
}

function checkVersion() {
  const entries = manifests()
  const expected = entries[0].data.version
  try {
    validateSemver(expected)
  } catch {
    throw new Error(`根 package.json 的 version 非法：${JSON.stringify(expected)}；请先用 pnpm version:set <SemVer> 设置`)
  }
  const mismatches = entries.slice(1).filter(({ data }) => data.version !== expected)
  if (mismatches.length) {
    console.error(`版本漂移：期望所有 workspace 与根版本 ${expected} 一致`)
    for (const { file, data } of mismatches) {
      console.error(`  ${relative(file)}: actual=${JSON.stringify(data.version)} expected=${expected}`)
    }
    process.exitCode = 1
    return
  }
  console.log(`版本一致：${expected}（${entries.length} 份 package.json）`)
}

const args = process.argv.slice(2)
try {
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    usage()
  } else if (args.length === 1 && args[0] === '--check') {
    checkVersion()
  } else if (args.length === 1 && !args[0].startsWith('-')) {
    setVersion(args[0])
  } else {
    const detail = args.length ? `未知参数或参数数量错误：${args.join(' ') || '<空版本>'}` : '缺少版本或 --check'
    throw new Error(detail)
  }
} catch (error) {
  console.error(`错误：${error.message}`)
  console.error('运行 node scripts/version.mjs --help 查看用法')
  process.exitCode = 1
}
