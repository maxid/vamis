/**
 * Monaco `editor.create({ language })` / `setModelLanguage` 只识别已注册的语言 ID
 * （如 `typescript` / `javascript` / `shell`），不解析 Markdown 围栏简写（`ts` / `js` / `bash`）。
 * 未归一的语言会静默退化为纯文本（全部 token `mtk1` 无颜色）。
 */

const CODE_LANGUAGE_ALIASES: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  es6: 'javascript',
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  py: 'python',
  yml: 'yaml',
  md: 'markdown',
  txt: 'plaintext',
  text: 'plaintext',
  htm: 'html',
  vue: 'html',
  cs: 'csharp',
  'c#': 'csharp',
  'c++': 'cpp',
  docker: 'dockerfile',
  kt: 'kotlin',
  kts: 'kotlin',
  rs: 'rust',
  golang: 'go',
  ps1: 'powershell',
  tf: 'hcl',
  coffee: 'coffeescript',
}

/** 纯静态归一：把常见 Markdown 围栏简写 / 扩展名映射为 Monaco 语言 ID（同步可用，供 `data-lang` 与 watch 复用）。 */
export function normalizeCodeLanguage(raw: unknown): string {
  const cleaned = String(raw ?? '').trim().toLowerCase().replace(/^\.+/, '')
  if (!cleaned) return 'plaintext'
  return CODE_LANGUAGE_ALIASES[cleaned] || cleaned
}

interface MonacoLanguageLike {
  id: string
  aliases?: readonly string[]
  extensions?: readonly string[]
}

interface MonacoLanguageRegistryLike {
  languages: {
    getLanguages(): readonly MonacoLanguageLike[]
  }
}

/** 结合 Monaco 实际注册表解析：先静态简写表，再按注册 ID / alias / 扩展名（带不带 `.` 均可）精确匹配。 */
export function resolveMonacoLanguageId(monaco: MonacoLanguageRegistryLike, raw: unknown): string {
  const normalized = normalizeCodeLanguage(raw)
  const languages = monaco.languages.getLanguages()
  if (!languages.length) return normalized
  const direct = languages.find((lang) => lang.id.toLowerCase() === normalized)
  if (direct) return direct.id
  for (const lang of languages) {
    if ((lang.aliases || []).some((alias) => String(alias).toLowerCase() === normalized)) return lang.id
  }
  for (const lang of languages) {
    if ((lang.extensions || []).some((ext) => String(ext).replace(/^\./, '').toLowerCase() === normalized)) {
      return lang.id
    }
  }
  return normalized
}
