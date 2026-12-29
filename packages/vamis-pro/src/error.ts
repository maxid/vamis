export type ProErrorCode =
  | 'EMPTY_APP' | 'INVALID_ROUTE' | 'DUPLICATE_ROUTE'
  | 'UNSUPPORTED_PATTERN' | 'UNBOUND_RESOURCE' | 'UNBOUND_OPERATION'
  | 'INVALID_FIELDS' | 'UNKNOWN_FIELD'
  | 'INVALID_RESOURCE_SPEC' | 'INVALID_ACCESS_RULE' | 'INVALID_PREFERENCE' | 'INVALID_DICT' | 'INVALID_SHELL_CONFIG'

/** 诊断指向生成输入；由调用方决定如何展示和翻译。 */
export class ProCompileError extends Error {
  constructor(readonly code: ProErrorCode, readonly path: string, message?: string) {
    super(message === undefined ? `${code}: ${path}` : `${code}: ${path} (${message})`)
    this.name = 'ProCompileError'
  }
}
