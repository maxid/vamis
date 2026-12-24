import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 10))
  await nextTick()
}

describe('Page regions schema semantics', () => {
  it('renders explicitly enabled empty chrome regions and hides body immediately when removed', async () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const makeSchema = (regions: unknown) => ({
      type: 'page',
      title: 'Simple Form Page',
      regions,
      body: [{ type: 'tpl', tpl: '正文内容' }],
    })
    const scoped = embed(host, makeSchema(['body', 'toolbar', 'aside', 'header']))
    mounts.push(scoped)
    await flush()

    expect(host.querySelector('.vamis-page__body')).not.toBeNull()
    expect(host.querySelector('.vamis-page__header')).not.toBeNull()
    expect(host.querySelector('.vamis-page__toolbar')).not.toBeNull()
    expect(host.querySelector('.vamis-page__aside')).not.toBeNull()

    scoped.updateSchema(makeSchema(['toolbar', 'aside', 'header']))
    await flush()
    expect(host.querySelector('.vamis-page__body')).toBeNull()
    expect(host.textContent).not.toContain('正文内容')
    expect(host.querySelector('.vamis-page__aside')).not.toBeNull()
    expect(host.querySelector('.vamis-page__toolbar')).not.toBeNull()
    expect(host.querySelector('.vamis-page__header')).not.toBeNull()

    scoped.updateSchema(makeSchema('toolbar,aside,header'))
    await flush()
    expect(host.querySelector('.vamis-page__body')).toBeNull()

    scoped.updateSchema(makeSchema(['body', 'aside']))
    await flush()
    expect(host.querySelector('.vamis-page__body')).not.toBeNull()
    expect(host.querySelector('.vamis-page__aside')).not.toBeNull()
    expect(host.querySelector('.vamis-page__header')).toBeNull()
    expect(host.querySelector('.vamis-page__toolbar')).toBeNull()
  })
})
