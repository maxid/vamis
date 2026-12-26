// 设计器 i18n 守卫判定口径：
// 1. 范围：packages/vamis-editor/src 下 .ts/.vue（排除 *.test.* / *.spec.* / *.d.ts / fixtures 目录与 *-fixtures.ts /
//    contract-upgrade-suite.ts 测试夹具模块）。词包 editor-i18n.ts 与 *.locale.ts 参与私有通道扫描但中文计数记 0。
// 2. 硬编码中文计数单位：TS AST 中含汉字的字符串/无替换模板字面量节点（模板字符串含插值时整体计 1）+
//    Vue template AST 中含汉字的 Text / 静态属性值节点（Directive/Interpolation 内的表达式再按 TS 字符串字面量计）。
//    注释（JS/TS comment 与 HTML Comment 节点）、import 路径、属性键、ElementAccess 键、非 UI 字段值
//    （value/defaultValue 整棵子树及 name/type/id/icon/className/tpl 等标识符字段）不计，降低业务 Schema 示例误报。
// 3. 私有通道：makeTranslator 按文件白名单上限计数（仅 editor-i18n/实例 computed/纯函数无上下文回退）；
//    extendLocale 生产代码白名单为空（统一走 registerLocalePack）；provideEnv 白名单仅 editor-i18n.ts 的 standalone 兜底
//    与 VamisEditor.vue 的响应式 editorPanelEnv，且任何文件内联 provideEnv(createDefaultEnv(...)) 一律拒绝；
//    provide(EnvKey, ...) / app.provide(EnvKey, ...) 一律拒绝。
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const requireRoot = createRequire(import.meta.url)
const ts = requireRoot('typescript')
const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..')
const requireEditor = createRequire(path.join(repoRoot, 'packages/vamis-editor/package.json'))
const { parse: parseSfc } = requireEditor('vue/compiler-sfc')

const CHINESE_RE = /[一-龥]/
const LOCALE_PACK_FILES = new Set(['editor-i18n.ts'])
const TEST_HARNESS_FILES = new Set(['contract-upgrade-suite.ts'])
const SKIP_SUBTREE_KEYS = new Set(['value', 'defaultValue'])
const NON_UI_VALUE_KEYS = new Set([
  'name', 'type', 'id', 'key', 'keys', 'icon', 'iconSvg', 'className', 'style', 'url', 'link', 'href', 'src',
  'api', 'method', 'actionType', 'eventName', 'componentId', 'componentName', 'rendererName', 'tpl', 'width', 'height',
])

export const DEFAULT_MAKE_TRANSLATOR_ALLOWLIST = Object.freeze({
  'editor-i18n.ts': 1,
  'EditorFrame.vue': 1,
  'VamisEditor.vue': 1,
  'event-actions.ts': 1,
  'style-contract.ts': 1,
  'property-contract.ts': 1,
  'panel-metadata.ts': 2,
})

export const DEFAULT_EXTEND_LOCALE_ALLOWLIST = Object.freeze({})

export const DEFAULT_PROVIDE_ENV_ALLOWLIST = Object.freeze({
  'editor-i18n.ts': ['provideEnv(env)'],
  'VamisEditor.vue': ['provideEnv(editorPanelEnv)'],
})

function posix(value) {
  return value.split(path.sep).join('/')
}

export function isProductionEditorSourcePath(relativePath) {
  const rel = posix(relativePath)
  if (!/\.(?:ts|vue)$/.test(rel) || rel.endsWith('.d.ts')) return false
  if (/\.(?:test|spec)\.(?:ts|tsx|vue)$/.test(rel)) return false
  if (rel.split('/').some((seg) => seg === '__tests__' || seg === '__fixtures__' || seg === 'fixtures' || seg === 'test-fixtures')) {
    return false
  }
  if (TEST_HARNESS_FILES.has(rel) || /(?:^|\.)-?fixtures\.(?:ts|tsx|vue)$/.test(rel) || rel.endsWith('-fixtures.ts')) return false
  return true
}

function isLocalePack(relativePath) {
  const base = posix(relativePath).split('/').pop() || ''
  return LOCALE_PACK_FILES.has(base) || base.endsWith('.locale.ts')
}

function hasChinese(text) {
  return typeof text === 'string' && CHINESE_RE.test(text)
}

function calleeName(expr) {
  if (ts.isIdentifier(expr)) return expr.text
  if (ts.isPropertyAccessExpression(expr)) return expr.name.text
  return ''
}

function compactSource(text) {
  return text.replace(/\s+/g, '')
}

function propertyKeyText(nameNode) {
  if (ts.isIdentifier(nameNode) || ts.isStringLiteral(nameNode) || ts.isNumericLiteral(nameNode)) return nameNode.text
  return undefined
}

function isPropertyKeyPosition(node) {
  const parent = node.parent
  if (!parent) return false
  if ((ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent) || ts.isPropertyDeclaration(parent)) && parent.name === node) {
    return true
  }
  if (ts.isBindingElement(parent) && parent.name !== node) return true
  return false
}

function shouldSkipStringLiteral(node) {
  const parent = node.parent
  if (!parent) return false
  if (isPropertyKeyPosition(node)) return true
  if (
    (ts.isImportDeclaration(parent) && parent.moduleSpecifier === node) ||
    (ts.isExportDeclaration(parent) && parent.moduleSpecifier === node) ||
    (ts.isExternalModuleReference(parent) && parent.expression === node)
  ) {
    return true
  }
  if (ts.isElementAccessExpression(parent) && parent.argumentExpression === node) return true
  if (ts.isPropertyAssignment(parent) && parent.initializer === node) {
    const key = propertyKeyText(parent.name)
    if (key && NON_UI_VALUE_KEYS.has(key)) return true
  }
  return false
}

function countSnippetChineseStrings(snippet) {
  const sf = ts.createSourceFile('__template-expr.ts', snippet, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  let count = 0
  function visit(node) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!shouldSkipStringLiteral(node) && hasChinese(node.text)) count += 1
      return
    }
    if (ts.isTemplateExpression(node)) {
      const text = node.head.text + node.templateSpans.map((span) => span.literal.text).join('')
      if (hasChinese(text)) count += 1
      for (const span of node.templateSpans) visit(span.expression)
      return
    }
    if (ts.isPropertyAssignment(node) && SKIP_SUBTREE_KEYS.has(propertyKeyText(node.name) || '')) return
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return count
}

function walkTemplateAst(node) {
  if (!node || typeof node !== 'object') return 0
  if (node.type === 3) return 0
  if (node.type === 2) return hasChinese(node.content) ? 1 : 0
  if (node.type === 4) return 0

  let total = 0
  if (node.type === 6) {
    if (hasChinese(node.value?.content)) total += 1
    return total
  }
  if (node.type === 7 && node.exp) {
    return countSnippetChineseStrings(node.exp.loc?.source || '')
  }
  if (node.type === 5) {
    return countSnippetChineseStrings(node.content?.loc?.source || node.content?.content || '')
  }
  for (const prop of node.props || []) total += walkTemplateAst(prop)
  for (const child of node.children || []) total += walkTemplateAst(child)
  return total
}

function scriptKindFor(filePath) {
  return filePath.endsWith('.vue') || filePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
}

function scanScriptContent(content, filePath, pushViolation) {
  const sf = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, scriptKindFor(filePath))
  let chineseCount = 0
  const makeTranslatorCalls = []
  const extendLocaleCalls = []
  const provideEnvViolations = []

  function lineAt(node) {
    return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
  }

  function visit(node) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!shouldSkipStringLiteral(node) && hasChinese(node.text)) chineseCount += 1
      return
    }
    if (ts.isTemplateExpression(node)) {
      const text = node.head.text + node.templateSpans.map((span) => span.literal.text).join('')
      if (hasChinese(text)) chineseCount += 1
      for (const span of node.templateSpans) visit(span.expression)
      return
    }
    if (ts.isPropertyAssignment(node) && SKIP_SUBTREE_KEYS.has(propertyKeyText(node.name) || '')) return

    if (ts.isCallExpression(node)) {
      const name = calleeName(node.expression)
      const compactCall = compactSource(node.getText(sf))
      if (name === 'makeTranslator') makeTranslatorCalls.push(lineAt(node))
      if (name === 'extendLocale') extendLocaleCalls.push(lineAt(node))
      if (name === 'provideEnv') {
        const firstArg = node.arguments[0]
        const inlineDefaultEnv = firstArg && ts.isCallExpression(firstArg) && calleeName(firstArg.expression) === 'createDefaultEnv'
        provideEnvViolations.push({ line: lineAt(node), text: compactCall, inlineDefaultEnv })
      }
      if (
        (name === 'provide' && node.arguments.length > 0 && compactSource(node.arguments[0].getText(sf)) === 'EnvKey')
      ) {
        pushViolation('default-env-override', lineAt(node), `${compactCall.slice(0, 80)}`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)

  return { chineseCount, makeTranslatorCalls, extendLocaleCalls, provideEnvViolations }
}

export function scanEditorI18nFile(relativePath, content, channelOptions = {}) {
  const rel = posix(relativePath)
  const makeAllow = channelOptions.makeTranslatorAllowlist ?? DEFAULT_MAKE_TRANSLATOR_ALLOWLIST
  const extendAllow = channelOptions.extendLocaleAllowlist ?? DEFAULT_EXTEND_LOCALE_ALLOWLIST
  const envAllow = channelOptions.provideEnvAllowlist ?? DEFAULT_PROVIDE_ENV_ALLOWLIST
  const violations = []
  const push = (rule, line, detail) => {
    violations.push({ file: rel, rule, detail, line })
  }

  let chineseCount = 0
  const makeCalls = []
  const extendCalls = []
  const envCalls = []
  const collectScript = (code) => {
    const scanned = scanScriptContent(code, rel, push)
    chineseCount += isLocalePack(rel) ? 0 : scanned.chineseCount
    makeCalls.push(...scanned.makeTranslatorCalls)
    extendCalls.push(...scanned.extendLocaleCalls)
    envCalls.push(...scanned.provideEnvViolations)
  }

  if (rel.endsWith('.vue')) {
    const parsed = parseSfc(content, { filename: rel })
    const descriptor = parsed.descriptor
    const scriptBlocks = [descriptor.script, descriptor.scriptSetup].filter(Boolean)
    if (scriptBlocks.length === 0) collectScript(content)
    else for (const block of scriptBlocks) collectScript(block.content)
    if (descriptor.template?.ast) {
      chineseCount += isLocalePack(rel) ? 0 : walkTemplateAst(descriptor.template.ast)
    }
  } else {
    collectScript(content)
  }

  const makeLimit = makeAllow[rel] ?? 0
  if (makeCalls.length > makeLimit) {
    for (const line of makeCalls) {
      push('private-translator', line, `makeTranslator 调用 ${makeCalls.length} 处，超出白名单上限 ${makeLimit}`)
    }
  }
  const extendLimit = extendAllow[rel] ?? 0
  if (extendCalls.length > extendLimit) {
    for (const line of extendCalls) {
      push('private-locale-extend', line, `extendLocale 调用 ${extendCalls.length} 处，超出白名单上限 ${extendLimit}`)
    }
  }
  const envAllowedTexts = (envAllow[rel] || []).map(compactSource)
  for (const item of envCalls) {
    if (item.inlineDefaultEnv || !envAllowedTexts.includes(item.text)) {
      push('default-env-override', item.line, `provideEnv 非白名单或内联 createDefaultEnv：${item.text.slice(0, 80)}`)
    }
  }

  return { chineseCount, violations }
}

export function countEditorChineseStrings(relativePath, content) {
  return scanEditorI18nFile(relativePath, content, {
    makeTranslatorAllowlist: {},
    extendLocaleAllowlist: {},
    provideEnvAllowlist: {},
  }).chineseCount
}

export function collectEditorSourceFiles(srcDir) {
  const out = {}
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile()) {
        const rel = posix(path.relative(srcDir, full))
        if (isProductionEditorSourcePath(rel)) out[rel] = fs.readFileSync(full, 'utf8')
      }
    }
  }
  walk(srcDir)
  return out
}

export function readEditorI18nBaseline(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')).chinese
}

export function auditEditorI18n(options) {
  const makeAllow = options.makeTranslatorAllowlist ?? DEFAULT_MAKE_TRANSLATOR_ALLOWLIST
  const extendAllow = options.extendLocaleAllowlist ?? DEFAULT_EXTEND_LOCALE_ALLOWLIST
  const envAllow = options.provideEnvAllowlist ?? DEFAULT_PROVIDE_ENV_ALLOWLIST

  const violations = []
  const chineseCounts = {}
  const errors = []
  const files = Object.keys(options.files).sort()

  for (const file of files) {
    const rel = posix(file)
    if (!isProductionEditorSourcePath(rel)) continue
    const audit = scanEditorI18nFile(rel, options.files[file], {
      makeTranslatorAllowlist: makeAllow,
      extendLocaleAllowlist: extendAllow,
      provideEnvAllowlist: envAllow,
    })
    chineseCounts[rel] = audit.chineseCount
    violations.push(...audit.violations)
  }

  for (const v of violations) {
    errors.push(`[${v.rule}] ${v.file}:${v.line} ${v.detail}`)
  }

  const baseline = options.baseline || {}
  const newFilesWithChinese = []
  const increasedFiles = []
  let totalChineseCount = 0
  let filesWithChinese = 0
  let reducedFiles = 0
  const remainingByFile = {}

  for (const [file, count] of Object.entries(chineseCounts).sort(([a], [b]) => a.localeCompare(b))) {
    totalChineseCount += count
    if (count > 0) {
      filesWithChinese += 1
      remainingByFile[file] = count
      const limit = baseline[file]
      if (limit === undefined) newFilesWithChinese.push(file)
      else if (count > limit) increasedFiles.push({ file, count, limit })
    }
    const limit = baseline[file]
    if (limit !== undefined && count < limit) reducedFiles += 1
  }

  for (const item of increasedFiles) {
    errors.push(`[hardcoded-chinese-increase] ${item.file}: ${item.count} > baseline ${item.limit}`)
  }
  for (const file of newFilesWithChinese) {
    errors.push(`[hardcoded-chinese-new-file] ${file}: 未登记基线含 ${chineseCounts[file]} 处硬编码中文`)
  }

  const baselineValues = Object.values(baseline)
  const summary = {
    scannedFiles: files.length,
    filesWithChinese,
    totalChineseCount,
    baselineFilesWithChinese: baselineValues.filter((n) => n > 0).length,
    baselineChineseCount: baselineValues.reduce((sum, n) => sum + n, 0),
    reducedFiles,
    newFilesWithChinese,
    increasedFiles,
    remainingByFile,
  }
  return { ok: errors.length === 0, errors, violations, summary }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const baselinePath = path.join(repoRoot, 'packages/vamis-editor/test-fixtures/editor-i18n-baseline.json')
  const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8')).chinese
  const srcDir = path.join(repoRoot, 'packages/vamis-editor/src')
  const result = auditEditorI18n({ files: collectEditorSourceFiles(srcDir), baseline })
  if (process.argv.includes('--summary')) {
    console.log(JSON.stringify({ ok: result.ok, errors: result.errors, summary: { ...result.summary, remainingByFile: undefined } }, null, 2))
  } else if (!result.ok) {
    console.error(result.errors.join('\n'))
  }
  if (!result.ok) process.exit(1)
}
