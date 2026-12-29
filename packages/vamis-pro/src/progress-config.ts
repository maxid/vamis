import type { ProgressBarConfig } from '@maxid-open/vamis-core'
import { ProCompileError } from './error'

export interface NormalizedProProgressBar {
  enabled: boolean
  height: number
  showSpinner: boolean
  delayMs: number
  minVisibleMs: number
  scope: 'shell' | 'viewport'
  includeApiUrls: string[]
}

export interface ProShellMotionConfig {
  sidebar?: boolean
  submenu?: boolean
  flyout?: boolean
  page?: boolean | 'fade' | 'fade-slide'
  durationMs?: number
  collapseWidth?: number
}

export interface NormalizedProMotion {
  sidebar: boolean
  submenu: boolean
  flyout: boolean
  page: boolean | 'fade' | 'fade-slide'
  durationMs: number
  collapseWidth: number
}

export type ProMenuStyle = 'solid' | 'indicator'

const DEFAULT_PROGRESS: NormalizedProProgressBar = {
  enabled: false,
  height: 2,
  showSpinner: false,
  delayMs: 120,
  minVisibleMs: 200,
  scope: 'shell',
  includeApiUrls: [],
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function fail(path: string): never {
  throw new ProCompileError('INVALID_SHELL_CONFIG', path)
}

function readBoolean(value: unknown, fallback: boolean, path: string): boolean {
  if (value === undefined) return fallback
  if (typeof value !== 'boolean') fail(path)
  return value
}

function readDuration(value: unknown, fallback: number, path: string): number {
  if (value === undefined) return fallback
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) fail(path)
  return value
}

function readIntInRange(value: unknown, fallback: number, min: number, max: number, path: string): number {
  if (value === undefined) return fallback
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) fail(path)
  return value
}

export function normalizeProProgressBar(
  input: boolean | ProgressBarConfig | undefined,
  path = 'progressBar',
): NormalizedProProgressBar {
  if (input === undefined || input === false) return { ...DEFAULT_PROGRESS, includeApiUrls: [] }
  if (input === true) return { ...DEFAULT_PROGRESS, enabled: true, includeApiUrls: [] }
  if (!isPlainObject(input)) fail(path)
  const raw = input as Record<string, unknown>
  const scope = raw.scope === undefined ? 'shell' : raw.scope
  if (scope !== 'shell' && scope !== 'viewport') fail(`${path}.scope`)
  const includeApiUrls = raw.includeApiUrls === undefined
    ? []
    : Array.isArray(raw.includeApiUrls) && raw.includeApiUrls.every((v) => typeof v === 'string')
      ? [...raw.includeApiUrls]
      : fail(`${path}.includeApiUrls`)
  return {
    enabled: readBoolean(raw.enabled, true, `${path}.enabled`),
    height: readIntInRange(raw.height, 2, 1, 4, `${path}.height`),
    showSpinner: readBoolean(raw.showSpinner, false, `${path}.showSpinner`),
    delayMs: readDuration(raw.delayMs, 120, `${path}.delayMs`),
    minVisibleMs: readDuration(raw.minVisibleMs, 200, `${path}.minVisibleMs`),
    scope,
    includeApiUrls,
  }
}

export function normalizeProMotion(
  input: boolean | ProShellMotionConfig | undefined,
  path = 'motion',
): NormalizedProMotion {
  if (input === false) {
    return { sidebar: false, submenu: false, flyout: false, page: false, durationMs: 280, collapseWidth: 64 }
  }
  if (input === undefined || input === true) {
    return { sidebar: true, submenu: true, flyout: true, page: false, durationMs: 280, collapseWidth: 64 }
  }
  if (!isPlainObject(input)) fail(path)
  const raw = input as Record<string, unknown>
  const sidebar = readBoolean(raw.sidebar, true, `${path}.sidebar`)
  const submenu = readBoolean(raw.submenu, sidebar, `${path}.submenu`)
  const flyout = readBoolean(raw.flyout, sidebar, `${path}.flyout`)
  const page = raw.page === undefined
    ? false
    : raw.page === true || raw.page === false || raw.page === 'fade' || raw.page === 'fade-slide'
      ? raw.page
      : fail(`${path}.page`)
  return {
    sidebar,
    submenu,
    flyout,
    page,
    durationMs: readIntInRange(raw.durationMs, 280, 100, 500, `${path}.durationMs`),
    collapseWidth: readIntInRange(raw.collapseWidth, 64, 48, 96, `${path}.collapseWidth`),
  }
}

export function normalizeProMenuStyle(
  input: unknown,
  path = 'menuStyle',
): ProMenuStyle {
  if (input === undefined) return 'solid'
  if (input === 'solid' || input === 'indicator') return input
  fail(path)
}
