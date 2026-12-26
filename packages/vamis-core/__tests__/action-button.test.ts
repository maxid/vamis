import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  actionActive,
  actionActiveClassName,
  actionActiveLevel,
  actionBlank,
  actionBody,
  actionConfirmText,
  actionConfirmTitle,
  actionCopyFormat,
  actionCountDown,
  actionCountDownTpl,
  actionDisabledTip,
  actionHotKey,
  actionJumpUrl,
  actionIconClass,
  actionIconOnly,
  actionIconSrc,
  actionIsContainer,
  actionKind,
  actionLabel,
  actionLevel,
  actionMailto,
  actionRequiredNames,
  actionSchemaLoading,
  actionShowLabel,
  actionTooltip,
  actionTooltipConfig,
  actionTooltipOverlayPlacement,
  actionTooltipPlacement,
  actionTooltipRootClose,
  actionTooltipTriggers,
  countdownRemaining,
  countdownStorageKey,
  fileNameFromUrl,
  matchHotKey,
  parseContentDisposition,
  readCountdownEnd,
  writeCountdownEnd,
} from '../src/utils/action'

describe('actionKind / actionLevel', () => {
  it('defaults type button and maps primary to level', () => {
    expect(actionKind({})).toBe('button')
    expect(actionKind({ type: 'submit' })).toBe('submit')
    expect(actionKind({ actionType: 'dialog' })).toBe('dialog')
    expect(actionLevel({})).toBe('')
    expect(actionLevel({ level: 'danger' })).toBe('danger')
    expect(actionLevel({ primary: true })).toBe('primary')
    expect(actionLevel({ primary: true, level: 'info' })).toBe('info')
  })
})

describe('actionLabel', () => {
  it('keeps an empty label and interpolates templates', () => {
    expect(actionLabel({ label: '弹框' })).toBe('弹框')
    expect(actionLabel({ title: '弹框' })).toBe('弹框')
    expect(actionLabel({ label: '' })).toBe('')
    expect(actionShowLabel({ label: '' })).toBe(false)
    expect(actionLabel({ label: 'hi ${name}' }, { name: 'Ada' })).toBe('hi Ada')
  })

  it('treats label:false as explicit hide without falling back to title', () => {
    expect(actionLabel({ label: false, title: '回退标题' })).toBe('')
    expect(actionShowLabel({ label: false, title: '回退标题' })).toBe(false)
    expect(actionLabel({ label: '', title: '回退标题' })).toBe('')
    expect(actionShowLabel({ label: '', title: '回退标题' })).toBe(false)
    expect(actionLabel({ title: '回退标题' })).toBe('回退标题')
    expect(actionShowLabel({ title: '回退标题' })).toBe(true)
  })

  it('does not invent 按钮 when label is omitted', () => {
    expect(actionLabel({})).toBe('')
    expect(actionShowLabel({})).toBe(false)
    expect(actionLabel({ icon: 'fa fa-eye' })).toBe('')
    expect(actionShowLabel({ icon: 'fa fa-eye' })).toBe(false)
    expect(actionShowLabel({ icon: 'fa fa-eye', label: '查看详情' })).toBe(true)
    expect(actionShowLabel({ title: '弹框' })).toBe(true)
  })
})

describe('actionIconOnly', () => {
  it('matches Amis icon && !label && level !== link, plus schema iconOnly', () => {
    expect(actionIconOnly({ icon: 'fa fa-plus', label: '' })).toBe(true)
    expect(actionIconOnly({ icon: 'fa fa-plus' })).toBe(true)
    expect(actionIconOnly({ icon: 'fa fa-plus', label: false })).toBe(true)
    expect(actionIconOnly({ icon: 'fa fa-plus', iconOnly: true, label: '隐藏' })).toBe(true)
    expect(actionShowLabel({ icon: 'fa fa-plus', iconOnly: true, label: '隐藏' })).toBe(false)
    expect(actionIconOnly({ icon: 'fa fa-plus', label: '弹框' })).toBe(false)
    expect(actionIconOnly({ label: '' })).toBe(false)
    expect(actionIconOnly({ icon: 'fa fa-plus', label: '', level: 'link' })).toBe(false)
    expect(actionIconOnly({ icon: 'fa fa-plus', title: '弹框' })).toBe(false)
  })
})

describe('actionIconSrc / actionIconClass', () => {
  it('treats a path as url and fa as class', () => {
    expect(actionIconSrc({ icon: 'https://suda.cdn.bcebos.com/diamond.svg' })).toBe(
      'https://suda.cdn.bcebos.com/diamond.svg',
    )
    expect(actionIconSrc({ icon: 'fa fa-plus' })).toBe('')
    expect(actionIconClass({ icon: 'fa fa-plus' })).toBe('fa fa-plus')
    expect(actionIconClass({ icon: 'https://example.com/a.svg' })).toBe('')
    expect(actionIconSrc({ icon: 'plus.png' })).toBe('plus.png')
    expect(actionIconClass({ icon: 'plus.png' })).toBe('')
  })
})

describe('actionTooltip / actionMailto', () => {
  it('reads tooltip content and builds mailto', () => {
    expect(actionTooltip({ tooltip: '点击链接跳转' })).toBe('点击链接跳转')
    expect(actionTooltip({ tooltip: { content: '点我' } })).toBe('点我')
    expect(actionDisabledTip({ disabledTip: '禁用了' })).toBe('禁用了')
    expect(actionTooltipPlacement({ tooltipPlacement: 'right' })).toBe('right')
    expect(actionTooltipPlacement({})).toBe('top')
    expect(actionTooltipOverlayPlacement({})).toBe('center-top-center-bottom')
    expect(actionTooltipOverlayPlacement({ tooltipPlacement: 'right' })).toBe('right-center-left-center')
    expect(actionTooltipOverlayPlacement({ tooltipPlacement: 'bottom' })).toBe('center-bottom-center-top')
    expect(actionTooltipOverlayPlacement({ tooltipPlacement: 'left' })).toBe('left-center-right-center')
    expect(actionMailto({ to: 'amis@baidu.com', subject: '这是邮件主题', body: '这是邮件正文' })).toBe(
      'mailto:amis@baidu.com?subject=%E8%BF%99%E6%98%AF%E9%82%AE%E4%BB%B6%E4%B8%BB%E9%A2%98&body=%E8%BF%99%E6%98%AF%E9%82%AE%E4%BB%B6%E6%AD%A3%E6%96%87',
    )
  })

  it('keeps TooltipObject fields from tooltip-wrapper and skips wrapper-only keys', () => {
    const cfg = actionTooltipConfig({
      tooltipPlacement: 'right',
      tooltip: {
        type: 'tooltip-wrapper',
        body: '不要当内容',
        className: 'no',
        inline: true,
        wrapperComponent: 'pre',
        title: '标题 ${name}',
        content: '${text}',
        tooltipTheme: 'dark',
        showArrow: false,
        mouseEnterDelay: 1000,
        placement: 'left',
      },
    }, { name: 'Ada', text: '提示文字' })
    expect(cfg).toMatchObject({
      title: '标题 Ada',
      content: '提示文字',
      tooltipTheme: 'dark',
      showArrow: false,
      mouseEnterDelay: 1000,
      placement: 'left',
    })
    expect(cfg).not.toHaveProperty('type')
    expect(cfg).not.toHaveProperty('body')
    expect(cfg).not.toHaveProperty('className')
    expect(cfg).not.toHaveProperty('inline')
    expect(cfg).not.toHaveProperty('wrapperComponent')
    expect(actionTooltipPlacement({ tooltip: { placement: 'left' }, tooltipPlacement: 'right' })).toBe('left')
    expect(actionTooltipOverlayPlacement({ tooltip: { placement: 'auto' } })).toBe('auto')
    expect(actionTooltipTriggers(cfg)).toEqual(['hover', 'focus'])
    expect(actionTooltipTriggers({ trigger: 'click' })).toEqual(['click'])
    expect(actionTooltipRootClose(cfg)).toBe(false)
    expect(actionTooltipRootClose({ rootClose: true })).toBe(true)
    expect(actionTooltipConfig({ tooltip: '点我' }, {}, true)).toBeNull()
    expect(actionTooltipConfig({ tooltip: '点我', disabledTip: '禁用了' }, {}, true)?.content).toBe('禁用了')
    expect(actionTooltipConfig({ tooltip: { content: 'x', disabled: true } })).toBeNull()
  })
})

describe('countDown / hotKey / body / active / loading', () => {
  it('reads countdown seconds and default tpl', () => {
    expect(actionCountDown({})).toBe(0)
    expect(actionCountDown({ countDown: 60 })).toBe(60)
    expect(actionCountDownTpl({})).toBe('${timeLeft} 秒')
    expect(actionCountDownTpl({ countDownTpl: '${timeLeft} 秒后重发' })).toBe('${timeLeft} 秒后重发')
    expect(countdownRemaining(Date.now() + 3500, Date.now())).toBe(3)
    expect(countdownStorageKey({ name: 'countdown1' }, 'x')).toBe('vamis-countdownend-countdown1')
    const store = new Map<string, string>()
    const fake = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    } as Storage
    writeCountdownEnd('k', 9, fake)
    expect(readCountdownEnd('k', fake)).toBe(9)
    writeCountdownEnd('k', 0, fake)
    expect(readCountdownEnd('k', fake)).toBe(0)
  })

  it('matches Amis-style hotKey combos', () => {
    expect(actionHotKey({ hotKey: 'command+o,ctrl+o' })).toBe('command+o,ctrl+o')
    const ctrlO = { key: 'o', metaKey: false, ctrlKey: true, altKey: false, shiftKey: false, code: 'KeyO' } as KeyboardEvent
    const metaO = { key: 'o', metaKey: true, ctrlKey: false, altKey: false, shiftKey: false, code: 'KeyO' } as KeyboardEvent
    const shiftO = { key: 'o', metaKey: false, ctrlKey: false, altKey: false, shiftKey: true, code: 'KeyO' } as KeyboardEvent
    expect(matchHotKey('command+o,ctrl+o', ctrlO)).toBe(true)
    expect(matchHotKey('command+o,ctrl+o', metaO)).toBe(true)
    expect(matchHotKey('command+o,ctrl+o', shiftO)).toBe(false)
    expect(matchHotKey('shift+enter', { key: 'Enter', metaKey: false, ctrlKey: false, altKey: false, shiftKey: true, code: 'Enter' } as KeyboardEvent)).toBe(true)
  })

  it('treats non-email body as a container', () => {
    expect(actionIsContainer({ body: { type: 'color', value: '#108cee' } })).toBe(true)
    expect(actionBody({ body: { type: 'color', value: '#108cee' } })).toEqual([{ type: 'color', value: '#108cee' }])
    expect(actionIsContainer({ actionType: 'email', body: '邮件正文' })).toBe(false)
    expect(actionBody({ actionType: 'email', body: '邮件正文' })).toEqual([])
  })

  it('reads blank / copyFormat / active / loadingOn / required', () => {
    expect(actionBlank({ blank: true })).toBe(true)
    expect(actionBlank({ args: { blank: true } })).toBe(true)
    expect(actionBlank({})).toBe(false)
    expect(actionCopyFormat({})).toBe('text/plain')
    expect(actionCopyFormat({ copyFormat: 'text/html' })).toBe('text/html')
    expect(actionActive({ active: true })).toBe(true)
    expect(actionActiveLevel({ activeLevel: 'primary' })).toBe('primary')
    expect(actionActiveClassName({})).toBe('is-active')
    expect(actionSchemaLoading({ loading: true }, {})).toBe(true)
    expect(actionSchemaLoading({ loadingOn: '${busy}' }, { busy: true })).toBe(true)
    expect(actionSchemaLoading({ loadingOn: '${busy}' }, { busy: false })).toBe(false)
    expect(actionRequiredNames({ required: ['b', 'c'] })).toEqual(['b', 'c'])
    expect(
      actionJumpUrl(
        {
          actionType: 'url',
          args: {
            url: 'http://www.baidu.com',
            blank: true,
            params: { name: 'jack', jon: '${myjon}' },
            name: '${myname}',
            age: 18,
          },
        },
        { myname: 'lvxj', myjon: 'player' },
      ),
    ).toBe('http://www.baidu.com?name=lvxj&jon=player&age=18')
  })

  it('resolves confirmText / confirmTitle before onEvent ajax', () => {
    expect(actionConfirmText({ confirmText: '确认要发出这个请求？' })).toBe('确认要发出这个请求？')
    expect(actionConfirmText({ confirmText: '删 ${name}？' }, { name: 'Ada' })).toBe('删 Ada？')
    expect(actionConfirmText({})).toBe('')
    expect(actionConfirmTitle({})).toBeUndefined()
    expect(actionConfirmTitle({ confirmTitle: '炸弹' })).toBe('炸弹')
    expect(actionConfirmTitle({ confirmTitle: '' })).toBeUndefined()
  })

  it('parses Content-Disposition and url file names', () => {
    expect(parseContentDisposition('attachment; filename="download.pdf"')).toBe('download.pdf')
    expect(parseContentDisposition("attachment; filename*=UTF-8''%E4%B8%8B%E8%BD%BD.pdf")).toBe('下载.pdf')
    expect(fileNameFromUrl('/api/download/report.csv?x=1')).toBe('report.csv')
    expect(fileNameFromUrl('/api/download')).toBe('download')
  })
})

describe('button disabled color', () => {
  it('overrides level color with Amis disabled tokens', () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const css = readFileSync(resolve(here, '../../vamis-ui/src/styles.css'), 'utf8')
    expect(css).toContain("[data-slot='button']:disabled")
    expect(css).toContain("[data-slot='button'].is-disabled")
    expect(css).toContain('background: var(--button-disabled-bg)')
    expect(css).toContain('color: var(--button-disabled-color)')
    expect(css).toContain('border-color: var(--button-disabled-border)')
    expect(css).toContain('opacity: 1')
    expect(css).toContain("[data-variant='link'][data-slot='button']:disabled")
    expect(css).toContain('background: transparent')
    expect(css).toContain('border-width: 0')
    expect(css).toContain('--button-disabled-bg: var(--colors-neutral-fill-10)')
    expect(css).toContain('--button-disabled-color: var(--colors-neutral-text-6)')
    expect(css).toContain('--button-disabled-border: var(--colors-neutral-line-10)')
  })
})

describe('action tooltip overlay', () => {
  it('teleports TooltipObject via VamisTooltipLayer at --z-tooltip', () => {
    const here = dirname(fileURLToPath(import.meta.url))
    const vue = readFileSync(resolve(here, '../../vamis/src/renderers/Action.vue'), 'utf8')
    const layer = readFileSync(resolve(here, '../../vamis/src/overlay/VamisTooltipLayer.vue'), 'utf8')
    const overlay = readFileSync(resolve(here, '../../vamis/src/overlay/VamisOverlay.vue'), 'utf8')
    const css = readFileSync(resolve(here, '../../vamis-ui/src/styles.css'), 'utf8')
    expect(vue).toContain('VamisTooltipLayer')
    expect(vue).toContain('actionTooltipConfig')
    expect(vue).toContain('data-vamis-action')
    expect(vue.match(/data-vamis-action/g)?.length).toBeGreaterThanOrEqual(2)
    expect(vue).toContain("runOnEvent(props.schema, name, ctx)")
    expect(vue).toContain('actionConfirmText')
    expect(vue).toContain('ignoreConfirm: true')
    const onClick = vue.slice(vue.indexOf('async function onClick'), vue.indexOf('function onHotKey'))
    expect(onClick.indexOf('actionConfirmText')).toBeGreaterThan(-1)
    expect(onClick.indexOf('actionConfirmText')).toBeLessThan(onClick.indexOf('runOnEvent(props.schema, ACTION_EVENT.click'))
    expect(vue).not.toContain('loading.value = true')
    expect(vue).toContain('useDropdownMenuItem')
    expect(vue).toContain('vamis-dropdown-action')
    expect(vue).toContain('vamis-card-action')
    expect(vue).toContain('__cardAction')
    expect(vue).toContain('runPointerEvent(ACTION_EVENT.mouseenter')
    expect(vue).toContain('runPointerEvent(ACTION_EVENT.mouseleave')
    const sr = readFileSync(resolve(here, '../src/SchemaRenderer.vue'), 'utf8')
    expect(sr).toContain('SELF_POINTER_TYPES')
    expect(sr).toContain("eventName === 'mouseenter' || eventName === 'mouseleave'")
    expect(sr).toContain('SELF_POINTER_TYPES.has(type)')
    expect(vue).not.toContain('z-50')
    expect(vue).not.toMatch(/class="absolute z-/)
    expect(layer).toContain('vamis-tooltip')
    expect(layer).toContain('tooltipTheme')
    expect(layer).toContain('VamisOverlay')
    expect(overlay).toContain('layerClass')
    expect(overlay).toContain('offset: props.offset')
    expect(css).toContain('.vamis-overlay.vamis-overlay--tooltip')
    expect(css).toContain('z-index: var(--z-tooltip, 1600)')
    expect(css).toContain('.vamis-tooltip--dark')
  })
})
