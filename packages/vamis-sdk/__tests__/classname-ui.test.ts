import { nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { embed } from '../src/embed'
import '@maxid-open/vamis'

const mounts: Array<ReturnType<typeof embed>> = []

afterEach(() => {
  while (mounts.length) mounts.pop()?.unmount()
  document.body.innerHTML = ''
})

function mount(schema: unknown) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const scoped = embed(host, schema, {}, { notify: () => {} } as Parameters<typeof embed>[3])
  mounts.push(scoped)
  return host
}

async function flush() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}

describe('xxxClassName consumption (Amis 6.13.0 schema fields)', () => {
  it('applies region classes on fieldset / progress / qrcode / card2 / video', async () => {
    const host = mount({
      type: 'page',
      body: [
        {
          type: 'fieldset',
          title: 'FieldSet',
          headingClassName: 'verify-heading',
          bodyClassName: 'verify-fs-body',
          body: [{ type: 'tpl', tpl: 'body' }],
        },
        { type: 'progress', value: 50, progressClassName: 'verify-progress' },
        { type: 'qrcode', value: 'https://vamis.example/qr', qrcodeClassName: 'verify-qr', mode: 'svg' },
        { type: 'card2', bodyClassName: 'verify-card2', body: [{ type: 'tpl', tpl: 'card2' }] },
        { type: 'video', src: 'https://vamis.example/v.mp4', playerClassName: 'verify-video' },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-fieldset__legend.verify-heading')).toBeTruthy()
    expect(host.querySelector('.vamis-fieldset__body.verify-fs-body')).toBeTruthy()
    expect(host.querySelector('.vamis-progress.verify-progress')).toBeTruthy()
    expect(host.querySelector('svg.verify-qr')).toBeTruthy()
    expect(host.querySelector('.verify-card2')).toBeTruthy()
    expect(host.querySelector('.vamis-video__player.verify-video')).toBeTruthy()
  })

  it('applies timeline classes with per-item override priority', async () => {
    const host = mount({
      type: 'timeline',
      timeClassName: 'verify-time',
      titleClassName: 'verify-title',
      detailClassName: 'verify-detail',
      items: [
        { time: 't1', title: 'a', detail: 'd1' },
        { time: 't2', title: 'b', detail: 'd2', timeClassName: 'verify-time-override' },
      ],
    })
    await flush()
    const times = host.querySelectorAll('.vamis-timeline__time')
    expect(times[0]?.classList.contains('verify-time')).toBe(true)
    expect(times[1]?.classList.contains('verify-time-override')).toBe(true)
    expect(times[1]?.classList.contains('verify-time')).toBe(false)
    expect(host.querySelectorAll('.vamis-timeline__title.verify-title')).toHaveLength(2)
    expect(host.querySelectorAll('.vamis-timeline__detail-visible.verify-detail')).toHaveLength(2)
  })

  it('applies rating / checkboxes / radios / button-group-select option classes', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'input-rating',
          name: 'rating',
          label: 'Rating',
          value: 5,
          texts: { '5': '很好' },
          charClassName: 'verify-char',
          textClassName: 'verify-rating-text',
        },
        {
          type: 'checkboxes',
          name: 'checks',
          label: 'Checks',
          options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }],
          itemClassName: 'verify-item',
          labelClassName: 'verify-label',
        },
        {
          type: 'radios',
          name: 'radios',
          label: 'Radios',
          options: [{ label: 'A', value: 'a' }],
          optionClassName: 'verify-option',
        },
        {
          type: 'button-group-select',
          name: 'bgs',
          label: 'BGS',
          options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }],
          btnClassName: 'verify-btn',
          btnActiveClassName: 'verify-active',
        },
      ],
    })
    await flush()
    expect(host.querySelectorAll('.vamis-rating__star.verify-char')).toHaveLength(5)
    expect(host.querySelector('.vamis-rating__text.verify-rating-text')).toBeTruthy()
    expect(host.querySelectorAll('label.vamis-checkbox-option.verify-item')).toHaveLength(2)
    expect(host.querySelectorAll('label.vamis-checkbox-option .verify-label')).toHaveLength(2)
    expect(host.querySelector('label.vamis-radio-option .verify-option')).toBeTruthy()
    const bgsButtons = host.querySelectorAll<HTMLButtonElement>('[data-vamis-button-group] button.verify-btn')
    expect(bgsButtons).toHaveLength(2)
    bgsButtons[1]?.click()
    await flush()
    // Amis 6.13.0 ButtonGroupSelect.tsx：btnActiveClassName 只走 getLevelFromClassName 推导激活 level，
    // 不作为 CSS 类名挂到按钮上；激活态类名固定为 ButtonGroup-button--active。
    expect(host.querySelectorAll('[data-vamis-button-group] button.ButtonGroup-button--active')).toHaveLength(1)
  })

  it('applies input-sub-form item / items / addButton classes', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'input-sub-form',
          name: 'sub',
          label: 'Sub',
          multiple: true,
          value: [{ x: 'a' }],
          itemClassName: 'verify-sub-item',
          itemsClassName: 'verify-sub-items',
          addButtonClassName: 'verify-sub-add',
          form: { body: [{ type: 'input-text', name: 'x', label: 'X' }] },
        },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-subform__values.verify-sub-items')).toBeTruthy()
    expect(host.querySelector('.vamis-subform__value.verify-sub-item')).toBeTruthy()
    expect(host.querySelector('.vamis-subform__add-btn.verify-sub-add')).toBeTruthy()
  })

  it('applies wizard steps / step / body / footer / action classes', async () => {
    const host = mount({
      type: 'wizard',
      stepsClassName: 'verify-steps',
      stepClassName: 'verify-step',
      bodyClassName: 'verify-body',
      footerClassName: 'verify-footer',
      actionClassName: 'verify-action',
      steps: [{ title: 'S1', body: [{ type: 'tpl', tpl: 'step1' }] }],
    })
    await flush()
    expect(host.querySelector('.vamis-wizard__steps.verify-steps')).toBeTruthy()
    expect(host.querySelector('.vamis-steps__item.verify-step')).toBeTruthy()
    expect(host.querySelector('.verify-body')).toBeTruthy()
    expect(host.querySelector('.verify-footer')).toBeTruthy()
    expect(host.querySelector('button.verify-action')).toBeTruthy()
  })

  it('applies image / images / input-file class names', async () => {
    const host = mount({
      type: 'page',
      body: [
        {
          type: 'image',
          src: 'https://vamis.example/a.png',
          title: 'T',
          imageCaption: 'C',
          enlargeAble: true,
          imageControlClassName: 'verify-img-ctl',
          imageContentClassName: 'verify-img-content',
          titleControlClassName: 'verify-img-title',
          desControlClassName: 'verify-img-caption',
          iconControlClassName: 'verify-img-icon',
        },
        {
          type: 'images',
          listClassName: 'verify-images-list',
          value: ['https://vamis.example/a.png'],
        },
        {
          type: 'form',
          body: [{ type: 'input-file', name: 'f', label: 'File', btnClassName: 'verify-file-btn' }],
        },
      ],
    })
    await flush()
    expect(host.querySelector('.vamis-image.verify-img-ctl')).toBeTruthy()
    expect(host.querySelector('.vamis-image-thumb.verify-img-content')).toBeTruthy()
    expect(host.querySelector('.vamis-image-title.verify-img-title')).toBeTruthy()
    expect(host.querySelector('.vamis-image-caption.verify-img-caption')).toBeTruthy()
    expect(host.querySelector('.vamis-image-overlay__view.verify-img-icon')).toBeTruthy()
    expect(host.querySelector('.vamis-images.verify-images-list')).toBeTruthy()
    expect(host.querySelector('.vamis-file__select.verify-file-btn')).toBeTruthy()
  })

  it('applies nested-select menuClassName', async () => {
    const host = mount({
      type: 'form',
      body: [
        {
          type: 'nested-select',
          name: 'ns',
          label: 'NS',
          menuClassName: 'verify-nested-menu',
          options: [{ label: 'A', value: 'a' }],
        },
      ],
    })
    await flush()
    const trigger = host.querySelector<HTMLButtonElement>('.vamis-nested-select__hint')
    trigger?.closest('button')?.click()
    await flush()
    expect(document.querySelector('.vamis-nested-select__menu.verify-nested-menu')).toBeTruthy()
  })
})
