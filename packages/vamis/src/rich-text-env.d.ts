import '@maxid-open/vamis-core'

declare module '@maxid-open/vamis-core' {
  interface RendererEnv {
    richTextToken?: string
    loadTinymcePlugin?: (tinymce: any) => void | Promise<void>
  }
}
