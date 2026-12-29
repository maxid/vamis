/// <reference types="vite/client" />

declare module 'echarts/extension/bmap/bmap' {
  export const version: string
}

declare module 'sortablejs' {
  export interface SortableEvent {
    item: HTMLElement
    from?: HTMLElement
    to: HTMLElement
    oldIndex?: number
    newIndex?: number
  }
  export interface SortableOptions {
    animation?: number
    draggable?: string
    handle?: string
    ghostClass?: string
    filter?: string
    preventOnFilter?: boolean
    onEnd?: (event: SortableEvent) => void
  }
  export default class Sortable {
    constructor(el: HTMLElement, options?: SortableOptions)
    options: SortableOptions
    destroy(): void
    static get(el: HTMLElement): Sortable | undefined
  }
}

/**
 * exceljs 只在点击导出时动态 import，这里只声明用到的点；避免把 exceljs 的
 * @types/node@14 全局声明拉进 playground 的 `vue-tsc`（与 Vite 的 @types/node 冲突）。
 */
declare module 'exceljs' {
  const ExcelJS: any
  export default ExcelJS
}

declare module 'froala-editor' {
  const FroalaEditor: any
  export default FroalaEditor
}

declare module 'froala-editor/*' {
  const value: any
  export default value
}
