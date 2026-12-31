import { describe, expect, it } from 'vitest'
import { withDocAssetBase } from '../../../playground/src/docs/base'

describe('withDocAssetBase', () => {
  it('prefixes public doc assets in schema with the Vite base without touching other URLs', () => {
    const schema = {
      type: 'page',
      body: [
        { type: 'office-viewer', src: '/examples/static/simple.docx' },
        { type: 'office-viewer-excel', src: '/examples/static/all.xlsx?rev=1' },
        { type: 'audio', src: '/audio/demo.wav' },
        { type: 'watermark', image: '/examples/static/word-alt.png' },
        { type: 'button', url: '/pro/demo' },
        { type: 'service', api: '/api/mock2/form/initData' },
        { type: 'office-viewer', src: 'https://cdn.example.com/simple.docx' },
        { type: 'office-viewer', src: '${fileUrl}' },
        { type: 'tpl', tpl: 'see /examples/static/not-at-start' },
      ],
    }
    const input = JSON.parse(JSON.stringify(schema))

    expect(withDocAssetBase(schema, '/vamis/')).toEqual({
      type: 'page',
      body: [
        { type: 'office-viewer', src: '/vamis/examples/static/simple.docx' },
        { type: 'office-viewer-excel', src: '/vamis/examples/static/all.xlsx?rev=1' },
        { type: 'audio', src: '/vamis/audio/demo.wav' },
        { type: 'watermark', image: '/vamis/examples/static/word-alt.png' },
        { type: 'button', url: '/pro/demo' },
        { type: 'service', api: '/api/mock2/form/initData' },
        { type: 'office-viewer', src: 'https://cdn.example.com/simple.docx' },
        { type: 'office-viewer', src: '${fileUrl}' },
        { type: 'tpl', tpl: 'see /examples/static/not-at-start' },
      ],
    })
    expect(schema).toEqual(input)
    expect(withDocAssetBase(['/examples/static/simple.docx', null, 1], '/vamis/')).toEqual([
      '/vamis/examples/static/simple.docx',
      null,
      1,
    ])
    expect(withDocAssetBase('/examples/static/simple.docx', '/')).toBe('/examples/static/simple.docx')
  })
})
