/**
 * Markdown 渲染：对齐 Amis 6.13.0 `amis-ui/src/components/Markdown.tsx`
 * —— markdown-it（默认 linkify: true）+ markdown-it-html5-media 的 video/audio 图片语法。
 */
import MarkdownIt from 'markdown-it'

const VIDEO_EXT = ['mp4', 'm4v', 'ogv', 'webm', 'mpg', 'mpeg']
const AUDIO_EXT = ['aac', 'm4a', 'mp3', 'oga', 'ogg', 'wav']

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function mediaTypeOf(src: string): 'video' | 'audio' | null {
  const clean = src.split(/[?#]/)[0]
  const match = /\.([a-zA-Z0-9]+)$/.exec(clean)
  if (!match) return null
  const ext = match[1].toLowerCase()
  if (VIDEO_EXT.includes(ext)) return 'video'
  if (AUDIO_EXT.includes(ext)) return 'audio'
  return null
}

let cached: MarkdownIt | null = null
let baseOptions: Record<string, unknown> = { linkify: true }
function instance(): MarkdownIt {
  if (cached) return cached
  const md = new MarkdownIt({ linkify: true })
  const originalImage = md.renderer.rules.image
  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    const src = token.attrGet('src') || ''
    const type = mediaTypeOf(src)
    if (type) {
      const url = md.utils.escapeHtml(src)
      const title = token.attrGet('title')
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : ''
      const label = type === 'video' ? 'video' : 'audio'
      const cls = type === 'video' ? 'html5-video-player' : 'html5-audio-player'
      const fallback = `Your browser does not support playing HTML5 ${label}.\nYou can <a href="${url}" download>download the file</a> instead.`
      const description = token.content ? `\nHere is a description of the content: ${escapeHtml(token.content)}` : ''
      return `<${type} src="${url}"${titleAttr} controls class="${cls}">\n${fallback}${description}\n</${type}>`
    }
    if (originalImage) return originalImage(tokens, idx, options, env, self)
    return self.renderToken(tokens, idx, options)
  }
  cached = md
  baseOptions = { ...(md.options as Record<string, unknown>), linkify: true }
  return md
}

export function renderMarkdown(source: string, options?: Record<string, unknown> | null): string {
  const md = instance()
  md.set({ ...baseOptions, ...(options && typeof options === 'object' ? options : {}) })
  try {
    return md.render(String(source ?? ''))
  } finally {
    md.set({ ...baseOptions })
  }
}
