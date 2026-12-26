import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import {
  makeTranslator,
  optionsAddDialogSchema,
  optionsCreateBtnLabel,
  optionsEditDialogSchema,
  optionsEditDialogTitle,
  optionsKindLabel,
} from '@maxid-open/vamis-core'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounted: Array<ReturnType<typeof embed>> = []

afterEach(async () => {
  while (mounted.length) mounted.pop()?.unmount()
  for (let i = 0; i < 4; i += 1) await nextTick()
  document.body.innerHTML = ''
})

async function flush(ms = 30) {
  for (let i = 0; i < 10; i += 1) await nextTick()
  await new Promise((resolve) => setTimeout(resolve, ms))
  for (let i = 0; i < 4; i += 1) await nextTick()
}

describe('G4 Options shared runtime fixed strings i18n', () => {
  it('translates options dialog/title/pure helper labels and source non-Error failure fallback per instance locale while keeping defaults, custom labels and Error.message verbatim', async () => {
    const noticesA: string[] = []
    const noticesB: string[] = []
    const mode = { kind: 'string' as 'string' | 'error' }

    const makeFetcher = () => async () => {
      if (mode.kind === 'error') throw new Error('EXACT-OPTIONS-UPSTREAM')
      throw 'non-error-network-failure'
    }

    const mountSelect = (id: string, locale: string, notices: string[]) => {
      const host = document.createElement('div')
      document.body.appendChild(host)
      const scoped = embed(
        host,
        {
          type: 'form',
          body: [
            {
              id,
              type: 'select',
              name: `${id}Value`,
              label: '业务选择标签',
              source: '/api/g4-options-fail',
              options: [{ label: '业务甲', value: 'a' }],
            },
          ],
        },
        { locale },
        {
          fetcher: makeFetcher(),
          notify: (type: string, msg: string) => {
            if (type === 'error') notices.push(msg)
          },
        } as never,
      )
      mounted.push(scoped)
      return { host, scoped }
    }

    const a = mountSelect('sel-g4-a', 'zh-CN', noticesA)
    const b = mountSelect('sel-g4-b', 'zh-CN', noticesB)
    await flush(60)

    expect(noticesA.at(-1)).toBe('选项加载失败')
    expect(noticesB.at(-1)).toBe('选项加载失败')

    a.scoped.updateProps({ locale: 'en-US' })
    await flush()
    const apiA = a.scoped.getComponentById('sel-g4-a') as { reload: () => Promise<void> }
    await apiA.reload()
    await flush(60)
    expect(noticesA.at(-1)).toBe('Failed to load options')
    expect(noticesB.at(-1)).toBe('选项加载失败')

    mode.kind = 'error'
    await apiA.reload()
    await flush(60)
    expect(noticesA.at(-1)).toBe('EXACT-OPTIONS-UPSTREAM')

    a.scoped.updateProps({ locale: 'zh-CN' })
    await flush()
    mode.kind = 'string'
    await apiA.reload()
    await flush(60)
    expect(noticesA.at(-1)).toBe('选项加载失败')

    const zh = makeTranslator('zh-CN')
    const en = makeTranslator('en-US')
    expect(optionsKindLabel({}, zh)).toBe('选项')
    expect(optionsKindLabel({}, en)).toBe('Option')
    expect(optionsCreateBtnLabel({}, zh)).toBe('新增选项')
    expect(optionsCreateBtnLabel({}, en)).toBe('Add Option')
    expect(optionsEditDialogTitle({}, en)).toBe('Edit Option')
    expect(optionsCreateBtnLabel({ optionLabel: '城市', createBtnLabel: undefined }, en)).toBe('Add 城市')
    expect(optionsCreateBtnLabel({ createBtnLabel: '业务自定义按钮' }, en)).toBe('业务自定义按钮')
    expect(optionsCreateBtnLabel({})).toBe('新增选项')
    expect(optionsEditDialogTitle({})).toBe('编辑选项')

    const zhAdd = optionsAddDialogSchema({}, zh)
    const enAdd = optionsAddDialogSchema({}, en)
    expect(zhAdd.title).toBe('新增选项')
    expect(enAdd.title).toBe('Add Option')
    expect((enAdd.body as { body: Array<{ placeholder?: string }> }).body[0].placeholder).toBe('Enter name')
    expect((optionsAddDialogSchema({}).body as { body: Array<{ placeholder?: string }> }).body[0].placeholder).toBe('请输入名称')
    expect(optionsEditDialogSchema({}, en).title).toBe('Edit Option')
  }, 30000)
})
