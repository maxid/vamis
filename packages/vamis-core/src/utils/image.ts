/** Image 展示。对齐 Amis：默认 110×110 缩略图；height/width / thumbMode 走模板插值。 */

import { filterTpl, resolveValue } from '../formula'
import type { PlainObject } from '../types'
import { makeTranslator, type TranslateFn } from '../locale'

export type ImageThumbMode = 'contain' | 'cover' | 'w-full' | 'h-full' | 'h-stretch'
export type ImageThumbRatio = '1:1' | '4:3' | '16:9'
export type ImageMode = 'thumb' | 'original'
export type ImageToolbarKey = 'rotateRight' | 'rotateLeft' | 'zoomIn' | 'zoomOut' | 'scaleOrigin'

export type ImageToolbarAction = {
  key: ImageToolbarKey
  label?: string
  icon?: string
  iconClassName?: string
  disabled?: boolean
}

const THUMB_MODES = new Set<string>(['contain', 'cover', 'w-full', 'h-full', 'h-stretch'])
const THUMB_RATIOS = new Set<string>(['1:1', '4:3', '16:9'])
const TOOLBAR_KEYS = new Set<string>(['rotateRight', 'rotateLeft', 'zoomIn', 'zoomOut', 'scaleOrigin'])

const IMAGE_TOOLBAR_LABEL_KEYS: Record<ImageToolbarKey, string> = {
  rotateLeft: 'Image.rotateLeft',
  rotateRight: 'Image.rotateRight',
  zoomIn: 'Image.toolbarZoomIn',
  zoomOut: 'Image.toolbarZoomOut',
  scaleOrigin: 'Image.scaleOrigin',
}

export const IMAGE_TOOLBAR_DEFAULT: ImageToolbarAction[] = [
  { key: 'rotateLeft', icon: 'rotate-left' },
  { key: 'rotateRight', icon: 'rotate-right' },
  { key: 'zoomIn', icon: 'zoom-in' },
  { key: 'zoomOut', icon: 'zoom-out' },
  { key: 'scaleOrigin', icon: 'scale-origin' },
]

/** Amis ImageField.defaultImage：无 src 时的占位图。 */
export const IMAGE_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1024 1024'%3E%3Cpath fill='%23bfbfbf' d='M960 64H64C28.8 64 0 92.8 0 128v768c0 35.2 28.8 64 64 64h896c35.2 64-28.8 64-64-64V128c0-35.2 28.8-64 64-64z'/%3E%3Cpath fill='%23bfbfbf' d='M832 288c0 53-43 96-96 96s-96-43-96-96 43-96 96-96 96 43 96 96zM896 832H128V704l224-384 256 320h64l224-192z'/%3E%3C/svg%3E"

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function tpl(raw: unknown, data: PlainObject): string {
  if (raw == null || raw === false) return ''
  return filterTpl(String(raw), data).trim()
}

/** 把 schema height/width 收成 CSS 长度。`${imageHeight}` 插值成 `200px`；插值后仍含 `$` 则丢掉。 */
export function imageBoxSize(raw: unknown, data: PlainObject = {}): string {
  if (raw == null || raw === false || raw === '') return ''
  const out = filterTpl(String(raw).trim(), data).trim()
  if (!out || out.includes('$')) return ''
  return /^\d+(\.\d+)?$/.test(out) ? `${out}px` : out
}

/** `h-stretch`：按 `height` 拉伸，宽度吃满父级。其余模式走 110px 缩略图（可再写 width/height）。 */
export function imageFillsParent(mode: ImageThumbMode): boolean {
  return mode === 'h-stretch'
}

export function imageThumbMode(schema: unknown, data: PlainObject = {}): ImageThumbMode {
  const raw = asRecord(schema).thumbMode
  const mode = filterTpl(String(raw || 'contain'), data).trim()
  return THUMB_MODES.has(mode) ? (mode as ImageThumbMode) : 'contain'
}

export function imageThumbRatio(schema: unknown, data: PlainObject = {}): ImageThumbRatio {
  const raw = asRecord(schema).thumbRatio
  const ratio = filterTpl(String(raw || '1:1'), data).trim()
  return THUMB_RATIOS.has(ratio) ? (ratio as ImageThumbRatio) : '1:1'
}

export function imageMode(schema: unknown): ImageMode {
  return asRecord(schema).imageMode === 'original' ? 'original' : 'thumb'
}

export function imageSrc(schema: unknown, data: PlainObject = {}): string {
  const rec = asRecord(schema)
  const fromSchema = rec.src || rec.url
  if (fromSchema != null && fromSchema !== false && fromSchema !== '') {
    return filterTpl(String(fromSchema), data)
  }
  if (rec.value != null && rec.value !== false && rec.value !== '') {
    return typeof rec.value === 'string' ? filterTpl(rec.value, data) : String(rec.value)
  }
  const name = String(rec.name || '')
  if (name && data[name] != null) return filterTpl(String(data[name]), data)
  return ''
}

export function imageOriginalSrc(schema: unknown, data: PlainObject = {}, fallback = ''): string {
  const rec = asRecord(schema)
  if (rec.originalSrc != null && rec.originalSrc !== false && rec.originalSrc !== '') {
    return filterTpl(String(rec.originalSrc), data)
  }
  return fallback
}

export function imageHref(schema: unknown, data: PlainObject = {}): string {
  return tpl(asRecord(schema).href, data)
}

export function imageTitle(schema: unknown, data: PlainObject = {}): string {
  return tpl(asRecord(schema).title, data)
}

export function imageCaption(schema: unknown, data: PlainObject = {}): string {
  const rec = asRecord(schema)
  return tpl(rec.imageCaption ?? rec.caption, data)
}

export function imageAlt(schema: unknown, data: PlainObject = {}): string {
  const rec = asRecord(schema)
  return tpl(rec.alt, data) || imageTitle(schema, data) || String(rec.name || 'image')
}

export function imageDefaultSrc(schema: unknown, data: PlainObject = {}): string {
  const rec = asRecord(schema)
  if (rec.defaultImage != null && rec.defaultImage !== false && rec.defaultImage !== '') {
    return filterTpl(String(rec.defaultImage), data)
  }
  return IMAGE_PLACEHOLDER
}

export function imagePlaceholderText(schema: unknown, data: PlainObject = {}): string {
  return tpl(asRecord(schema).placeholder, data)
}

export function imageEnlargeAble(schema: unknown): boolean {
  return asRecord(schema).enlargeAble === true
}

export function imageShowToolbar(schema: unknown): boolean {
  return asRecord(schema).showToolbar === true
}

export function imageToolbarActions(
  schema: unknown,
  translate: TranslateFn = makeTranslator(),
): ImageToolbarAction[] {
  const raw = asRecord(schema).toolbarActions
  if (!Array.isArray(raw) || !raw.length) {
    return IMAGE_TOOLBAR_DEFAULT.map((item) => ({
      ...item,
      label: translate(IMAGE_TOOLBAR_LABEL_KEYS[item.key]),
    }))
  }
  return raw
    .map((item) => asRecord(item))
    .filter((item) => TOOLBAR_KEYS.has(String(item.key || '')))
    .map((item) => {
      const key = item.key as ImageToolbarKey
      return {
        key,
        label: item.label != null ? String(item.label) : translate(IMAGE_TOOLBAR_LABEL_KEYS[key]),
        icon: item.icon != null ? String(item.icon) : undefined,
        iconClassName: item.iconClassName != null ? String(item.iconClassName) : undefined,
        disabled: item.disabled === true,
      }
    })
}

export function imageScaleNumber(raw: unknown, data: PlainObject, fallback: number): number {
  const text = tpl(raw, data)
  const num = text ? Number(text) : Number(raw)
  return Number.isFinite(num) ? num : fallback
}

function isPlainItem(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/** Amis Images：`source` 变量 / `value` / `name` / `options`；字符串按 delimiter 拆。 */
export function imagesList(schema: unknown, data: PlainObject = {}): unknown[] {
  const rec = asRecord(schema)
  const source = rec.source
  let list: unknown
  if (typeof source === 'string' && (source.includes('${') || /^\$[A-Za-z_]/.test(source))) {
    list = resolveValue(source, data)
  } else {
    const value =
      rec.value !== undefined && rec.value !== null
        ? rec.value
        : typeof rec.name === 'string' && rec.name
          ? data[rec.name]
          : undefined
    if (Array.isArray(value) || typeof value === 'string') list = value
    else if (Array.isArray(rec.options)) list = rec.options
  }
  const delimiter = rec.delimiter == null || rec.delimiter === '' ? ',' : String(rec.delimiter)
  if (typeof list === 'string') list = list.split(delimiter)
  else if (list != null && !Array.isArray(list)) list = [list]
  return Array.isArray(list) ? list : []
}

/** Amis Images 缩略图：作者 `src` 模板，否则 `item.image`，不要先读原图 `item.src`。 */
export function imagesItemSrc(schema: unknown, item: unknown): string {
  const rec = asRecord(schema)
  const data = isPlainItem(item) ? item : {}
  if (rec.src != null && rec.src !== false && rec.src !== '') return filterTpl(String(rec.src), data)
  if (typeof item === 'string') return item
  if (isPlainItem(item) && item.image != null && item.image !== '') return String(item.image)
  return item == null ? '' : String(item)
}

/** Amis Images 原图：作者 `originalSrc` 模板，否则 `item.src`。 */
export function imagesItemOriginalSrc(schema: unknown, item: unknown, fallback = ''): string {
  const rec = asRecord(schema)
  const data = isPlainItem(item) ? item : {}
  if (rec.originalSrc != null && rec.originalSrc !== false && rec.originalSrc !== '') {
    return filterTpl(String(rec.originalSrc), data)
  }
  if (isPlainItem(item) && item.src != null && item.src !== '') return String(item.src)
  return fallback
}

export type ImagesGalleryItem = {
  src: string
  originalSrc: string
  title?: string
  caption?: string
}

/** Amis Images.handleEnlarge：放大层吃整组 list，底栏才有缩略图条。 */
export function imagesGalleryItems(schema: unknown, list: unknown[]): ImagesGalleryItem[] {
  return list.map(item => {
    const src = imagesItemSrc(schema, item)
    const rec = isPlainItem(item) ? item : {}
    const title = rec.enlargeTitle ?? rec.title
    const caption = rec.enlargeCaption ?? rec.description ?? rec.caption
    return {
      src,
      originalSrc: imagesItemOriginalSrc(schema, item, src),
      title: title == null || title === false ? undefined : String(title),
      caption: caption == null || caption === false ? undefined : String(caption),
    }
  })
}

/** Amis ImageGallery：未写或非 false 时，多图放大显示底栏图集。 */
export function imageEnlargeWithGallary(schema: unknown): boolean {
  return asRecord(schema).enlargeWithGallary !== false
}

/** Amis ImageField zoom：`scale` 是百分点，正放大负缩小；夹在 minScale/maxScale。 */
export function imageZoomNext(current: number, deltaPercent: number, minScale = 50, maxScale = 200): number {
  const next = current + deltaPercent / 100
  const min = minScale / 100
  const max = maxScale / 100
  if (deltaPercent >= 0) return next < max ? next : max
  return next > min ? next : min
}

/** Amis Images.tsx `sortType`：九种固定排版 + `even-R-C` 网格，最多展示的图片数。 */
export function imagesSortTypeLimit(sortType: unknown): number {
  switch (String(sortType || '')) {
    case 'sm-ss-sss-m':
      return 4
    case 'sss-ss-ms-m':
      return 5
    case 'sms-ss-sms-m':
    case 'sm-ss-sss-ss':
    case 'ms-ss-sss-ss':
    case 'sss-ss-sm-ss':
    case 'sss-ss-mm-ss':
      return 6
    case 'mss-ss-ssm-ss':
      return 8
  }
  if (/^even-[1-9]\d*-[1-9]\d*$/.test(String(sortType || ''))) return Infinity
  return Infinity
}

export function imageIsEvenSortType(sortType: unknown): boolean {
  return /^even-[1-9]\d*-[1-9]\d*$/.test(String(sortType || ''))
}

/** 对齐 Amis Images.generateHeight / generateWidth / generateTranslate（含 gap=5 默认与默认 200×112.5）。 */
export function imagesSortItemStyle(
  sortType: string,
  index: number,
  width: number,
  height: number,
): Record<string, string> {
  const gap = 5
  const even = imageIsEvenSortType(sortType)
  let w = 0
  let h = 0
  if (
    sortType === 'sm-ss-sss-m' ||
    sortType === 'sss-ss-ms-m' ||
    sortType === 'sms-ss-sms-m'
  ) {
    h = index === 0 ? height : (height - gap) * 0.5
  } else if (
    sortType === 'sm-ss-sss-ss' ||
    sortType === 'ms-ss-sss-ss' ||
    sortType === 'sss-ss-sm-ss' ||
    sortType === 'mss-ss-ssm-ss' ||
    sortType === 'sss-ss-mm-ss'
  ) {
    h = (height - gap) * 0.5
  } else if (even) {
    const rows = Number(sortType.split('-')[1])
    const columns = Number(sortType.split('-')[2])
    if (index < rows * columns) h = (height - gap * (rows - 1)) / rows
  }
  if (sortType === 'sm-ss-sss-m' || sortType === 'sss-ss-ms-m') {
    w = index === 0 || index >= 2 ? (width - 2 * gap) / 3 : ((width - 2 * gap) / 3) * 2 + gap
  } else if (sortType === 'sms-ss-sms-m') {
    if ([0, 2, 4].includes(index)) w = (width - 2 * gap) / 4
    else if (index === 1 || index === 3) w = (width - 2 * gap) / 2 + gap
  } else if (sortType === 'sm-ss-sss-ss') {
    if ([0, 2, 3, 4].includes(index)) w = (width - 2 * gap) / 3
    else w = ((width - 2 * gap) / 3) * 2 + gap
  } else if (sortType === 'ms-ss-sss-ss') {
    if ([1, 2, 3, 4].includes(index)) w = (width - 2 * gap) / 3
    else w = ((width - 2 * gap) / 3) * 2 + gap
  } else if (sortType === 'sss-ss-sm-ss') {
    if ([0, 1, 2, 4].includes(index)) w = (width - 2 * gap) / 3
    else w = ((width - 2 * gap) / 3) * 2 + gap
  } else if (sortType === 'mss-ss-ssm-ss') {
    if ([1, 2, 4, 5].includes(index)) w = (width - 2 * gap) / 4
    else w = (width - 2 * gap) / 2 + gap
  } else if (sortType === 'sss-ss-mm-ss') {
    if ([0, 1, 2].includes(index)) w = (width - gap * 2) / 3
    else w = (width - gap) / 2
  } else if (even) {
    const rows = Number(sortType.split('-')[1])
    const columns = Number(sortType.split('-')[2])
    if (index < rows * columns) w = (width - gap * (columns - 1)) / columns
  }
  const style: Record<string, string> = {
    position: 'absolute',
    boxSizing: 'content-box',
    height: `${h}px`,
    width: `${w}px`,
  }
  if (sortType === 'sm-ss-sss-m') {
    if (index === 1) style.transform = `translate(${(width - 2 * gap) / 3 + gap}px,0px)`
    else if (index === 2)
      style.transform = `translate(${(width - 2 * gap) / 3 + gap}px,${((height - gap) * 0.5 + gap)}px)`
    else if (index === 3)
      style.transform = `translate(${((width - 2 * gap) / 3) * 2 + 2 * gap}px,${((height - gap) * 0.5 + gap)}px)`
  } else if (sortType === 'sss-ss-ms-m') {
    if (index === 1)
      style.transform = `translate(${(width - 2 * gap) / 3 + gap}px,${((height - gap) * 0.5 + gap)}px)`
    else if (index === 2) style.transform = `translate(${(width - 2 * gap) / 3 + gap}px,0px)`
    else if (index === 3)
      style.transform = `translate(${((width - 2 * gap) / 3) * 2 + 2 * gap}px,0px)`
  } else if (sortType === 'sms-ss-sms-m') {
    if (index === 1) style.transform = `translate(${(width - 2 * gap) / 4 + gap}px,0px)`
    else if (index === 2)
      style.transform = `translate(${(((width - 2 * gap) / 4) * 3 + 3 * gap)}px,0px)`
    else if (index === 3)
      style.transform = `translate(${(width - 2 * gap) / 4 + gap}px,${(height - gap) / 2 + gap}px)`
    else if (index === 4)
      style.transform = `translate(${(((width - 2 * gap) / 4) * 3 + 3 * gap)}px,${(height - gap) / 2 + gap}px)`
  } else if (sortType === 'sm-ss-sss-ss') {
    if (index === 1) style.transform = `translate(${(width - 2 * gap) / 3 + gap}px,0px)`
    else if (index === 2) style.transform = `translate(0px,${(height - gap) / 2 + gap}px)`
    else if (index === 3)
      style.transform = `translate(${(width - 2 * gap) / 3 + gap}px,${(height - gap) / 2 + gap}px)`
    else if (index === 4)
      style.transform = `translate(${((width - 2 * gap) / 3) * 2 + 2 * gap}px,${(height - gap) / 2 + gap}px)`
  } else if (sortType === 'ms-ss-sss-ss') {
    if (index === 1) style.transform = `translate(${((width - 2 * gap) / 3) * 2 + 2 * gap}px,0px)`
    else if (index === 2) style.transform = `translate(0px,${(height - gap) / 2 + gap}px)`
    else if (index === 3)
      style.transform = `translate(${(width - 2 * gap) / 3 + gap}px,${(height - gap) / 2 + gap}px)`
    else if (index === 4)
      style.transform = `translate(${((width - 2 * gap) / 3) * 2 + 2 * gap}px,${(height - gap) / 2 + gap}px)`
  } else if (sortType === 'sss-ss-sm-ss') {
    if (index === 1) style.transform = `translate(${(width - 2 * gap) / 3 + gap}px,0px)`
    else if (index === 2) style.transform = `translate(${((width - 2 * gap) / 3) * 2 + 2 * gap}px,0px)`
    else if (index === 3) style.transform = `translate(0px,${(height - gap) / 2 + gap}px)`
    // 对齐 Amis 6.13.0 Images.generateTranslate：该分支源码缺右括号，浏览器会忽略该 transform。
    else if (index === 4)
      style.transform = `translate(${((width - 2 * gap) / 3) * 2 + 2 * gap}px,${(height - gap) / 2 + gap}px`
  } else if (sortType === 'mss-ss-ssm-ss') {
    if (index === 1 || index === 2)
      style.transform = `translate(${((width - 2 * gap) / 4 + gap) * (index + 1)}px,0px)`
    else if (index === 3) style.transform = `translate(0px,${(height - gap) / 2 + gap}px)`
    else if (index === 4 || index === 5)
      style.transform = `translate(${((width - 2 * gap) / 4 + gap) * (index - 2)}px,${(height - gap) / 2 + gap}px)`
  } else if (sortType === 'sss-ss-mm-ss') {
    if (index === 1 || index === 2)
      style.transform = `translate(${((width - 2 * gap) / 3 + gap) * index}px,0px)`
    else if (index === 3 || index === 4)
      style.transform = `translate(${((width - gap) / 2 + gap) * (index - 3)}px,${(height - gap) / 2 + gap}px)`
  } else if (even) {
    const rows = Number(sortType.split('-')[1])
    const columns = Number(sortType.split('-')[2])
    if (index < rows * columns) {
      const cellWidth = (width - (columns - 1) * gap) / columns
      const cellHeight = (height - (rows - 1) * gap) / rows
      const x = (index % columns) * (cellWidth + gap)
      const y = Math.floor(index / columns) * (cellHeight + gap)
      style.transform = `translate(${x}px,${y}px)`
    }
  }
  return style
}
