// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { THEME_PACKS, parseThemePack } from '../../vamis-core/src/theme-chrome'
import {
  DEFAULT_PRO_PERSIST_KEYS,
  ProCompileError,
  createProPreferencesForm,
  mergeProPreferences,
  pickPersistablePreferences,
  toThemeChrome,
  type ProPreferenceExtensionField,
  type ProPreferences,
} from '../src/index'
import { createProPreferencesStore, type ProStorageAdapter } from '../src/runtime'

class MemoryStorage implements ProStorageAdapter {
  readonly map = new Map<string, string>()
  readonly removed: string[] = []

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value))
  }

  removeItem(key: string): void {
    this.removed.push(key)
    this.map.delete(key)
  }
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child)
    Object.freeze(value)
  }
  return value
}

function collectObjects(value: unknown, into = new Set<object>()): Set<object> {
  if (!value || typeof value !== 'object') return into
  if (into.has(value)) return into
  into.add(value)
  for (const child of Object.values(value as Record<string, unknown>)) collectObjects(child, into)
  return into
}

describe('ProPreferences 纯数据契约与白名单 store（C5 / G-D）', () => {
  it('mergeProPreferences 按默认值←已存值←显式传入合并，undefined/函数不覆盖，且不修改入参、深拷贝嵌套值', () => {
    const fn = () => 'never-persist-fn'
    const defaults = deepFreeze({ dark: false, density: 'compact' as const, custom: { a: 1, keep: true } })
    const saved = deepFreeze({ dark: true, theme: 'green' as const, custom: { a: 2 } })
    const explicit = deepFreeze({ dark: undefined, progressBar: true, onCustom: fn } as unknown as Partial<ProPreferences>)

    const merged = mergeProPreferences(defaults, saved, explicit)
    expect(merged.dark).toBe(true)
    expect(merged.theme).toBe('green')
    expect(merged.density).toBe('compact')
    expect(merged.progressBar).toBe(true)
    expect('onCustom' in merged).toBe(false)

    const later = mergeProPreferences(merged, { dark: false })
    expect(later.dark).toBe(false)

    expect(merged.custom).not.toBe(saved.custom)
    expect(merged.custom).toEqual({ a: 2 })
    ;(merged.custom as Record<string, unknown>).a = 999
    expect((saved.custom as Record<string, unknown>).a).toBe(2)
    expect(defaults.dark).toBe(false)
    expect(saved.dark).toBe(true)
  })

  it('pickPersistablePreferences 只输出白名单、剔除函数/symbol/敏感键并递归清理嵌套函数与敏感值', () => {
    const defaultsPicked = pickPersistablePreferences({
      dark: true,
      theme: 'cxd',
      progressBar: true,
      motion: true,
      menuStyle: 'indicator',
    })
    expect(defaultsPicked).toEqual({ dark: true, theme: 'cxd' })
    expect(DEFAULT_PRO_PERSIST_KEYS).not.toContain('progressBar')
    expect(DEFAULT_PRO_PERSIST_KEYS).not.toContain('motion')
    expect(DEFAULT_PRO_PERSIST_KEYS).not.toContain('menuStyle')
    expect(DEFAULT_PRO_PERSIST_KEYS).not.toContain('locale')

    const keys = ['dark', 'progressBar', 'onCustom', 'token', 'password', 'myToken', 'nested']
    const picked = pickPersistablePreferences({
      dark: true,
      progressBar: false,
      onCustom: () => 'TOP_FN_SOURCE_MARKER',
      token: 'top-token-value',
      password: 'top-password-value',
      myToken: 'camel-token-value',
      extraNotInList: 'should-not-appear',
      nested: {
        ok: 1,
        list: ['keep', () => 'ARRAY_FN_MARKER', undefined],
        fn: () => 'NESTED_FN_MARKER',
        secretValue: 'nested-secret-value',
        childPassword: 'nested-password-value',
      },
    }, keys)

    expect(Object.keys(picked).sort()).toEqual(['dark', 'nested', 'progressBar'])
    expect(picked.nested).toEqual({ ok: 1, list: ['keep', null, null] })
    const json = JSON.stringify(picked)
    for (const leak of [
      'TOP_FN_SOURCE_MARKER', 'top-token-value', 'top-password-value', 'camel-token-value',
      'should-not-appear', 'ARRAY_FN_MARKER', 'NESTED_FN_MARKER', 'nested-secret-value',
      'nested-password-value', 'function', 'onCustom', 'secret', 'password', 'token',
    ]) {
      expect(json.toLowerCase()).not.toContain(leak.toLowerCase())
    }
  })

  it('store 持久化字符串只含白名单纯数据，即使传入函数、敏感键与非白名单键也不入库', () => {
    const storage = new MemoryStorage()
    const store = createProPreferencesStore({
      namespace: 'clean-store',
      defaults: { dark: false },
      persistKeys: ['dark', 'density'],
      storage,
    })
    const saved = store.save({
      dark: true,
      density: 'comfortable',
      progressBar: true,
      apiToken: 'token-should-not-persist',
      password: 'pw-should-not-persist',
      onChange: () => 'onChange-fn-source',
    })
    expect(saved.dark).toBe(true)
    const raw = storage.getItem(store.key)!
    expect(JSON.parse(raw)).toEqual({ dark: true, density: 'comfortable' })
    for (const leak of ['progressBar', 'token', 'password', 'onChange', 'fn-source']) {
      expect(raw).not.toContain(leak)
    }
    const loaded = store.load()
    loaded.dark = false
    expect(store.load().dark).toBe(true)
  })

  it('损坏 JSON 与非对象 JSON 立即 removeItem 并回退深拷贝默认值；getItem 抛错安全回退内存', () => {
    const storage = new MemoryStorage()
    const store = createProPreferencesStore({
      namespace: 'broken-store',
      defaults: { dark: false, density: 'compact' },
      storage,
    })
    const expectedDefaults = { dark: false, density: 'compact' }

    for (const bad of ['{broken json', '123', '[1]', 'null']) {
      storage.setItem(store.key, bad)
      const loaded = store.load()
      expect(loaded).toEqual(expectedDefaults)
      expect(storage.getItem(store.key)).toBeNull()
      expect(storage.removed).toContain(store.key)
      loaded.dark = true
      expect(store.load()).toEqual(expectedDefaults)
    }

    const throwingStorage: ProStorageAdapter = {
      getItem() { throw new Error('SECURITY_ERROR') },
      setItem() { throw new Error('SECURITY_ERROR') },
      removeItem() { throw new Error('SECURITY_ERROR') },
    }
    const degraded = createProPreferencesStore({ namespace: 'degraded', defaults: { dark: true }, storage: throwingStorage })
    expect(degraded.load().dark).toBe(true)
    expect(degraded.save({ dark: false }).dark).toBe(false)
    expect(degraded.load().dark).toBe(false)
    expect(() => degraded.clear()).not.toThrow()
    expect(degraded.load().dark).toBe(true)
  })

  it('不同 namespace 并存互不读写对方键；同 namespace 不同实例经 load 共享已存值；storage:null 纯内存', () => {
    const storage = new MemoryStorage()
    const a = createProPreferencesStore({ namespace: 'tenant-a', defaults: { dark: false }, persistKeys: ['dark'], storage })
    const b = createProPreferencesStore({ namespace: 'tenant-b', defaults: { dark: false }, persistKeys: ['dark'], storage })
    expect(a.key).toBe('tenant-a:pro:prefs')
    expect(b.key).toBe('tenant-b:pro:prefs')

    a.save({ dark: true })
    expect(storage.getItem(a.key)).toBeTruthy()
    expect(storage.getItem(b.key)).toBeNull()
    expect(b.load().dark).toBe(false)

    b.save({ dark: true })
    expect(JSON.parse(storage.getItem(a.key)!).dark).toBe(true)
    a.clear()
    expect(storage.getItem(a.key)).toBeNull()
    expect(storage.getItem(b.key)).not.toBeNull()

    const aPeer = createProPreferencesStore({ namespace: 'tenant-a', persistKeys: ['dark'], storage })
    b.save({ dark: false })
    aPeer.save({ dark: true })
    expect(aPeer.load().dark).toBe(true)
    expect(JSON.parse(storage.getItem('tenant-a:pro:prefs')!).dark).toBe(true)

    const memoryOnly = createProPreferencesStore({ namespace: 'mem-only', defaults: { dark: true }, storage: null })
    expect(memoryOnly.load().dark).toBe(true)
    expect(memoryOnly.save({ dark: false }).dark).toBe(false)
    expect(storage.getItem('mem-only:pro:prefs')).toBeNull()
  })

  it('setItem 抛 QuotaExceededError 时 save 不抛出且后续 load 仍返回内存最新偏好', () => {
    const storage = new MemoryStorage()
    storage.setItem('quota-prefs:pro:prefs', JSON.stringify({ dark: false }))
    const originalSet = storage.setItem.bind(storage)
    storage.setItem = (key: string, value: string) => {
      if (key === 'quota-prefs:pro:prefs') throw new DOMException('Quota exceeded', 'QuotaExceededError')
      originalSet(key, value)
    }
    const store = createProPreferencesStore({
      namespace: 'quota-prefs',
      defaults: { dark: false },
      persistKeys: ['dark'],
      storage,
    })
    expect(() => store.save({ dark: true })).not.toThrow()
    expect(store.load().dark).toBe(true)
    expect(store.save({ dark: true }).dark).toBe(true)
    expect(store.load().dark).toBe(true)
  })

  it('toThemeChrome 对全部 6 个 AdminAppearance.theme 显式映射到合法 pack，非法 theme 抛 INVALID_PREFERENCE', () => {
    const themes = ['cxd', 'antd', 'ang', 'green', 'amber', 'gold'] as const
    for (const theme of themes) {
      const chrome = toThemeChrome({ theme, dark: true, density: 'comfortable' })
      expect(chrome).toEqual({ pack: theme, dark: true, density: 'comfortable' })
      expect((THEME_PACKS as readonly string[]).includes(chrome.pack)).toBe(true)
      expect(parseThemePack(chrome.pack)).toBe(chrome.pack)
    }
    expect(toThemeChrome({})).toEqual({ pack: 'cxd', dark: false, density: 'compact' })

    for (const bad of ['neon', 'blue', '', 123]) {
      try {
        toThemeChrome({ theme: bad as never })
        throw new Error('should have thrown')
      } catch (err) {
        expect(err).toBeInstanceOf(ProCompileError)
        expect((err as ProCompileError).code).toBe('INVALID_PREFERENCE')
        expect((err as ProCompileError).path).toBe('theme')
      }
    }
  })

  it('createProPreferencesForm 输出纯 form（全树无 drawer/dialog），含 C9 开关、extensionFields 映射与词包 label，输入零共享引用', () => {
    const extensionFields = deepFreeze([
      {
        name: 'pageSize',
        label: 'Pro.preferences.extPageSize',
        type: 'input-number',
        min: 5,
        max: 50,
        step: 5,
        required: true,
        placeholder: 'Pro.preferences.extPageSize',
        options: [{ label: 'Pro.preferences.densityCompact', value: 'compact' }],
        validations: { minimum: 5 },
      },
    ] satisfies ProPreferenceExtensionField[])

    const form = createProPreferencesForm({ defaults: { dark: true, theme: 'antd' }, extensionFields })
    expect(form.type).toBe('form')
    expect(form.drawer).toBeUndefined()
    expect(form.dialog).toBeUndefined()
    expect(form.mode).toBe('normal')
    expect(form.wrapWithPanel).toBe(false)
    expect(JSON.stringify(form)).toBe(JSON.stringify(form))
    expect(createProPreferencesForm({ defaults: { dark: true, theme: 'antd' }, extensionFields })).toEqual(form)

    const visit = (node: unknown) => {
      if (Array.isArray(node)) return node.forEach(visit)
      if (!node || typeof node !== 'object') return
      const rec = node as Record<string, unknown>
      expect(rec.type).not.toBe('drawer')
      expect(rec.type).not.toBe('dialog')
      for (const val of Object.values(rec)) visit(val)
    }
    visit(form)

    const names = (form.body as Array<Record<string, unknown>>).map((f) => f.name)
    for (const key of ['theme', 'dark', 'density', 'chromeRadius', 'brandColor', 'progressBar', 'motion', 'menuStyle', 'pageSize']) {
      expect(names).toContain(key)
    }
    const pageSize = (form.body as Array<Record<string, unknown>>).find((f) => f.name === 'pageSize')!
    expect(pageSize).toMatchObject({
      type: 'input-number',
      label: 'Pro.preferences.extPageSize',
      min: 5,
      max: 50,
      step: 5,
      required: true,
    })
    expect(pageSize.validations).toMatchObject({ minimum: 5, maximum: 50 })

    const inputObjects = collectObjects(extensionFields)
    collectObjects({ theme: 'antd', dark: true }) // defaults literal separate
    const outObjects = collectObjects(form)
    for (const obj of inputObjects) expect(outObjects.has(obj)).toBe(false)
    expect(JSON.stringify(form)).not.toContain('function')

    const withoutC9 = createProPreferencesForm({ withC9: false })
    const withoutNames = (withoutC9.body as Array<Record<string, unknown>>).map((f) => f.name)
    expect(withoutNames).not.toContain('progressBar')
    expect(withoutNames).not.toContain('motion')
    expect(withoutNames).not.toContain('menuStyle')
  })
})
