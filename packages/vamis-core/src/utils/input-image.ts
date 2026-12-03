import type { SchemaObject } from '../types'

/** Amis `buildCrop` 交给 cropperjs 1.x 的选项。 */
export type ImageCropOptions = {
  aspectRatio?: number
  guides?: boolean
  dragMode?: string
  viewMode?: number
  rotatable?: boolean
  scalable?: boolean
  [key: string]: unknown
}

/** `crop && multiple` 互斥：返回 null，调用方再 alert `Image.configError`。 */
export function buildImageCrop(crop: unknown, multiple: boolean): ImageCropOptions | null {
  if (!crop || multiple) return null
  const extra =
    crop === true
      ? {}
      : crop && typeof crop === 'object' && !Array.isArray(crop)
        ? { ...(crop as Record<string, unknown>) }
        : null
  if (!extra) return null
  return {
    aspectRatio: undefined,
    guides: true,
    dragMode: 'move',
    viewMode: 1,
    rotatable: true,
    scalable: true,
    ...extra,
  }
}

export function imageDropCrop(schema: SchemaObject): boolean {
  return schema.dropCrop !== false
}

export function imageReCropable(schema: SchemaObject): boolean {
  return schema.reCropable !== false
}

export function imageCropFormat(schema: SchemaObject, originType?: string): string {
  const raw = schema.cropFormat
  if (typeof raw === 'string' && raw) return raw
  if (typeof originType === 'string' && originType) return originType
  return 'image/png'
}

export function imageCropQuality(schema: SchemaObject): number {
  const n = Number(schema.cropQuality)
  return Number.isFinite(n) && n > 0 ? n : 1
}

/** Amis `handleFrameImageLoaded`：占位图宽高比 ×（添加块 clientHeight − 2px 边）。 */
export function frameImageWidthFrom(naturalWidth: number, naturalHeight: number, clientHeight: number): number {
  if (!naturalWidth || !naturalHeight || !clientHeight) return 0
  const ratio = naturalWidth / naturalHeight
  return Number((ratio * (clientHeight - 2)).toFixed(2))
}
