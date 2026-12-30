import type { InjectionKey } from 'vue'
import type { SchemaObject } from '@maxid-open/vamis-core'
import type { ImageGalleryItem } from '../overlay/image-gallery-types'

/** Image 放大时交给外层的图集上下文（CRUD / Table 聚合多行图片）。 */
export interface ImageEnlargeInfo extends ImageGalleryItem {
  showToolbar?: boolean
  toolbarActions?: unknown
  enlargeWithGallary?: boolean
  imageGallaryClassName?: string
  thumbMode?: string
  thumbRatio?: string
}

export interface ImageGalleryHost {
  /** 返回 true 表示外层已接管打开图集（含多行聚合）；false 时 Image 打开自己的单图 / 本组图集。 */
  enlarge(info: ImageEnlargeInfo, schema: SchemaObject, data?: Record<string, unknown>): boolean
}

export const ImageGalleryHostKey: InjectionKey<ImageGalleryHost> = Symbol('vamis-image-gallery-host')
