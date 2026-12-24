#!/usr/bin/env node
/**
 * 编辑器逐组件双站真实鼠标/键盘点击审计（可一键重跑，只写 --out 目录，不改仓库文件）。
 * 用法：
 *   node scripts/audit-editor-components.mjs --platform both --out /tmp/vamis-editor-audit
 *   node scripts/audit-editor-components.mjs --platform amis --only input-text,crud --out /tmp/audit-amis
 *   node scripts/audit-editor-components.mjs --specs /path/to/specs.json --platform vamis --screenshots false
 * 默认规格来自同目录 editor-audit-specs.json（99 项离线规格），缺文件时回退内置 DEFAULT_SPECS。
 * 依赖 Amis 本地编辑器（默认 8888）与 Vamis dev（默认 5173）已启动；playwright 从 @maxid-open/vamis-sdk 解析。
 */
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const requireSdk = createRequire(new URL('../packages/vamis-sdk/package.json', import.meta.url))
const { chromium } = requireSdk('playwright')
const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const defaultSpecsFile = path.join(scriptDir, 'editor-audit-specs.json')

function parseArgs(argv) {
  const out = {
    platform: 'both',
    amisUrl: 'http://127.0.0.1:8888/packages/amis-editor/',
    vamisUrl: 'http://127.0.0.1:5173/editor',
    out: '/tmp/vamis-editor-audit',
    concurrency: 3,
    timeout: 60000,
    specs: defaultSpecsFile,
    only: '',
    screenshots: 'true',
  }
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i]
    if (!key.startsWith('--')) continue
    const name = key.slice(2)
    const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true'
    if (name === 'concurrency' || name === 'timeout') out[name] = Number(val)
    else if (name in out) out[name] = val
  }
  out.screenshots = out.screenshots !== 'false' && out.screenshots !== false
  return out
}

const DEFAULT_SPECS = [
  { key: 'page', label: '页面 (page)', schema: { type: 'page', title: '页面标题', subTitle: '副标题', body: [{ type: 'tpl', tpl: '正文内容' }] } },
  { key: 'form', label: '表单 (form)', schema: { type: 'form', title: '表单标题', body: [{ type: 'input-text', name: 'name', label: '姓名' }] } },
  { key: 'input-text', label: '文本框 (input-text)', schema: { type: 'input-text', name: 'name', label: '姓名', placeholder: '请输入姓名' } },
  { key: 'select', label: '下拉框 (select)', schema: { type: 'select', name: 'city', label: '城市', options: [{ label: '北京', value: 'bj' }] } },
  { key: 'crud', label: '增删改查 (crud)', schema: { type: 'crud', source: [{ id: 1, engine: 'Trident' }], columns: [{ name: 'id', label: 'ID' }] } },
]

const escReg = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const normLabel = (s) => String(s || '').replace(/\s+/g, ' ').replace(/\*$/, '').trim()

async function openAmisContext(browser, url, schema) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, locale: 'zh-CN' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`) })
  await page.addInitScript(() => { try { localStorage.setItem('suda-i18n-locale', 'zh-CN'); localStorage.setItem('amis-locale', 'zh-CN') } catch {} })
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('.ae-Editor', { timeout: 60000 })
  await page.waitForTimeout(3500)
  await page.evaluate((s) => window.editorStore.setSchema(s), schema)
  await page.waitForTimeout(800)
  return { context, page, errors }
}

async function openVamisContext(browser, url, schema) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, locale: 'zh-CN' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`) })
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForSelector('[data-editor-canvas]', { timeout: 60000 })
  await page.waitForTimeout(1500)
  await page.evaluate((s) => {
    let vm = document.querySelector('[data-editor-canvas]').__vueParentComponent
    while (vm && !vm.setupState?.manager) vm = vm.parent
    if (!vm) throw new Error('Vamis editor manager not found')
    window.__auditManager = vm.setupState.manager
    vm.setupState.manager.setSchema(s)
  }, schema)
  await page.waitForTimeout(600)
  return { context, page, errors }
}

async function getActiveId(page, platform) {
  return platform === 'amis'
    ? page.evaluate(() => String(window.editorStore.activeId || ''))
    : page.evaluate(() => String(window.__auditManager?.activeId || ''))
}

async function getNodeByPathData(page, platform, p) {
  return page.evaluate(({ platform, p }) => {
    const read = (root) => (!p ? root : p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), root))
    const val = platform === 'amis' ? read(window.editorStore.schema) : read(window.__auditManager?.value || {})
    return JSON.parse(JSON.stringify(val ?? {}))
  }, { platform, p })
}

async function clickLeftRail(page, platform, which) {
  if (platform === 'amis') {
    const sel = which === 'outline' ? 'li.ae-Editor-outlinePane' : 'li.ae-Editor-renderersPane'
    await page.locator(sel).first().click().catch(() => {})
  } else {
    const title = which === 'outline' ? '大纲' : '组件'
    await page.locator(`aside button[title="${title}"]`).first().click().catch(() => {})
  }
  await page.waitForTimeout(400)
}

async function clickOuterTab(page, platform, tabName) {
  const loc = platform === 'amis'
    ? page.locator('.editor-prop-config-tabs li.cxd-Tabs-link').filter({ hasText: new RegExp(`^\\s*${escReg(tabName)}\\s*$`) }).first()
    : page.locator('.vamis-editor-right-panel').locator('> div').first().locator('button').filter({ hasText: new RegExp(`^\\s*${escReg(tabName)}\\s*$`) }).first()
  if (await loc.count()) {
    await loc.click({ timeout: 3000 }).catch(() => {})
    await page.waitForTimeout(180)
  }
}

async function selectViaOutline(page, platform, targetId, path) {
  await clickLeftRail(page, platform, 'outline')
  const pt = await page.evaluate(({ platform, targetId, path }) => {
    const isAmis = platform === 'amis'
    const root = isAmis ? document : (document.querySelector('aside[data-left-panel="outline"]') || document)
    const candidates = Array.from(root.querySelectorAll(isAmis ? 'a[data-node-id]' : 'button[data-outline-path]'))
      .filter((el) => {
        if (el.getBoundingClientRect().width <= 0) return false
        if (isAmis) {
          const t = el.textContent || ''
          return el.getAttribute('data-node-id') === targetId && !el.getAttribute('data-node-region') && !t.includes('公共配置') && !t.includes('表单配置')
        }
        return el.getAttribute('data-outline-path') === path && !el.hasAttribute('data-region-key')
      })
    if (!candidates.length) return null
    const anchor = isAmis ? (candidates[0].querySelector('.ae-Outline-node-text') || candidates[0]) : candidates[0]
    anchor.scrollIntoView({ block: 'center' })
    const r = anchor.getBoundingClientRect()
    return { x: r.x + Math.min(Math.max(4, r.width - 4), Math.max(4, r.width / 3)), y: r.y + r.height / 2 }
  }, { platform, targetId, path })
  if (pt) {
    await page.mouse.click(pt.x, pt.y)
    await page.waitForTimeout(400)
  }
  await clickLeftRail(page, platform, 'components')
}

async function tryLiveEdit(page, platform, path, specKey, tabNames) {
  const isAmis = platform === 'amis'
  const preferred = ['字段名', '名称', '按钮文字', '文字内容', '按钮文案', '标题', '页面标题', '标题（文字）', '文字', '标签内容', '占位符', '标签名称', '列名', '内容', 'CSS 类名']
  const tried = []

  for (const tabName of tabNames.slice(0, 4)) {
    await clickOuterTab(page, platform, tabName)
    try {
      const beforeNode = await getNodeByPathData(page, platform, path)
      // Expand collapsed groups with real mouse clicks first so fields inside groups are reachable.
      const collapsedHeaders = await page.evaluate((amis) => {
        const root = document.querySelector(amis ? '.editor-right-panel' : '.vamis-editor-right-panel')
        if (!root) return []
        const headers = Array.from(root.querySelectorAll(amis ? '.cxd-Collapse:not(.is-active) > .cxd-Collapse-header' : '.vamis-collapse__header[aria-expanded="false"]'))
        const out = []
        for (const h of headers) {
          const r = h.getBoundingClientRect()
          if (r.width > 20 && r.height > 10 && r.bottom > 0 && r.top < window.innerHeight) out.push({ x: r.x + Math.min(40, r.width / 3), y: r.y + r.height / 2 })
          if (out.length >= 6) break
        }
        return out
      }, isAmis)
      for (const h of collapsedHeaders) {
        await page.mouse.click(h.x, h.y).catch(() => {})
        await page.waitForTimeout(120)
      }
      await page.waitForTimeout(300)

      const found = await page.evaluate(({ amis, preferred }) => {
        const root = document.querySelector(amis ? '.editor-right-panel' : '.vamis-editor-right-panel')
        if (!root) return { texts: [], switches: [] }
        root.querySelectorAll('[data-audit-idx]').forEach((el) => el.removeAttribute('data-audit-idx'))
        const itemSel = amis ? '.cxd-Form-item' : '.vamis-form-item'
        const texts = []
        const switches = []
        root.querySelectorAll(itemSel).forEach((item) => {
          const ir = item.getBoundingClientRect()
          if (ir.width <= 0 || ir.height <= 0) return
          const l = item.querySelector(amis ? 'label' : '.vamis-form-item__label')
          const label = l && l.getBoundingClientRect().width > 0 ? l.textContent.trim().replace(/\s+/g, ' ').replace(/\*$/, '').trim() : ''
          if (!label || label.length > 30) return
          if (label === '条件' || label === '可见' || label === '隐藏') return
          const inps = Array.from(item.querySelectorAll('input[type="text"], input:not([type]), textarea')).filter((i) => {
            if (i.disabled || i.readOnly) return false
            if (['visibleOn', 'hiddenOn', 'disabledOn', 'visible', 'hidden'].includes(i.name)) return false
            if (i.getAttribute('role') === 'combobox' || i.getAttribute('aria-autocomplete')) return false
            const r = i.getBoundingClientRect()
            if (r.width <= 12 || r.height <= 10 || r.bottom < 0 || r.top > window.innerHeight) return false
            let p = i
            for (let d = 0; p && d < 4; p = p.parentElement, d++) {
              const pc = String(p.className || '').toLowerCase()
              if (pc.includes('cxd-select') || pc.includes('vamis-select') || pc.includes('select2') || pc.includes('formula')) return false
            }
            return true
          })
          if (inps.length) {
            inps[0].setAttribute('data-audit-idx', String(texts.length))
            const r = inps[0].getBoundingClientRect()
            const rank = preferred.includes(label) ? preferred.indexOf(label) : 100 + texts.length
            texts.push({ idx: texts.length, label, rank })
          } else {
            const sw = item.querySelector('label.vamis-switch, button[role="switch"], .cxd-Switch')
            if (sw && label !== '可见') {
              const sr = sw.getBoundingClientRect()
              const inputEl = sw.querySelector('input[type="checkbox"]')
              const disabled = !!sw.disabled || !!inputEl?.disabled || sw.getAttribute('aria-disabled') === 'true' || sr.width <= 0 || sr.y < 0 || sr.bottom > window.innerHeight
              if (!disabled) switches.push({ label, x: sr.x + sr.width / 2, y: sr.y + sr.height / 2 })
            }
          }
        })
        texts.sort((a, b) => a.rank - b.rank)
        return { texts: texts.slice(0, 1), switches }
      }, { amis: isAmis, preferred })

      if (found.texts.length) {
        const typed = `审计值${specKey.length}`
        const cand = found.texts[0]
        const loc = page.locator(`[data-audit-idx="${cand.idx}"]`).first()
        await loc.click({ timeout: 3000 })
        await loc.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A')
        await loc.pressSequentially(typed, { delay: 14 })
        await page.waitForTimeout(700)
        await loc.press('Tab')
        await page.waitForTimeout(350)
        const afterNode = await getNodeByPathData(page, platform, path)
        const keys = Array.from(new Set([...Object.keys(beforeNode), ...Object.keys(afterNode)]))
          .filter((k) => !k.startsWith('$$') && JSON.stringify(beforeNode[k]) !== JSON.stringify(afterNode[k]))
        const entry = { tab: tabName, mode: 'text', label: cand.label, typed, changedKeys: keys, schemaChanged: keys.length > 0 }
        tried.push(entry)
        if (entry.schemaChanged) return { ...entry, tried }
      } else if (found.switches.length) {
        const sw = found.switches[0]
        await page.mouse.click(sw.x, sw.y)
        await page.waitForTimeout(300)
        const afterNode = await getNodeByPathData(page, platform, path)
        const keys = Array.from(new Set([...Object.keys(beforeNode), ...Object.keys(afterNode)]))
          .filter((k) => !k.startsWith('$$') && JSON.stringify(beforeNode[k]) !== JSON.stringify(afterNode[k]))
        const entry = { tab: tabName, mode: 'switch', label: sw.label, changedKeys: keys, schemaChanged: keys.length > 0 }
        tried.push(entry)
        if (entry.schemaChanged) return { ...entry, tried }
      } else {
        tried.push({ tab: tabName, noEditableControl: true })
      }
    } catch (e) {
      await page.keyboard.press('Escape').catch(() => {})
      tried.push({ tab: tabName, error: String(e.message || e).slice(0, 120) })
    }
  }
  return { schemaChanged: false, tried }
}

async function nodePoint(page, platform, targetId, path, preferOffsetY) {
  return page.evaluate(({ platform, targetId, path, preferOffsetY }) => {
    const els = Array.from(document.querySelectorAll(platform === 'amis' ? '[data-editor-id]' : '[data-editor-path]'))
      .filter((el) => (platform === 'amis' ? el.getAttribute('data-editor-id') === targetId : el.getAttribute('data-editor-path') === path))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter((x) => x.r.width > 2 && x.r.height > 0)
    if (!els.length) return null
    els.sort((a, b) => {
      const aNode = a.el.classList.contains('vamis-node') ? 1 : 0
      const bNode = b.el.classList.contains('vamis-node') ? 1 : 0
      if (aNode !== bNode) return bNode - aNode
      return b.r.width * b.r.height - a.r.width * a.r.height
    })
    els[0].el.scrollIntoView({ block: 'nearest' })
    const r = els[0].el.getBoundingClientRect()
    const dx = Math.min(Math.max(2, r.width * 0.1), r.width - 3, 24)
    const dy = preferOffsetY != null
      ? Math.min(Math.max(0.5, preferOffsetY), r.height - 0.5)
      : (r.height < 12 ? r.height / 2 : Math.min(10, r.height - 2))
    return { x: r.x + dx, y: r.y + dy, w: r.width, h: r.height }
  }, { platform, targetId, path, preferOffsetY })
}

async function auditOne(browser, spec, platform, opts, hooks) {
  const tStart = Date.now()
  let tPrev = tStart
  const mark = (label) => {
    if (!process.env.AUDIT_DEBUG) return
    const now = Date.now()
    console.error(`  [${platform}:${spec.key}] ${label}: +${now - tPrev}ms (total ${now - tStart}ms)`)
    tPrev = now
  }
  const full = spec.key === 'page' ? JSON.parse(JSON.stringify(spec.schema)) : { type: 'page', title: '承载页', body: [JSON.parse(JSON.stringify(spec.schema))] }
  const p = spec.key === 'page' ? '' : 'body.0'
  const { context, page, errors } = platform === 'amis'
    ? await openAmisContext(browser, opts.amisUrl, full)
    : await openVamisContext(browser, opts.vamisUrl, full)
  hooks?.onContext?.(context)
  mark('open')
  page.setDefaultTimeout(5000)
  const isAmis = platform === 'amis'
  const rec = { key: spec.key, label: spec.label, platform }
  try {
    await clickOuterTab(page, platform, '属性')
    if (isAmis) {
      const tabTexts = await page.locator('.editor-prop-config-tabs li.cxd-Tabs-link').allTextContents().catch(() => [])
      if (!tabTexts.some((t) => normLabel(t) === '属性') && tabTexts.some((t) => normLabel(t) === '常规')) {
        await clickOuterTab(page, platform, '常规')
      }
    }

    const targetId = isAmis
      ? await page.evaluate((p) => { const n = !p ? window.editorStore.schema : p.split('.').reduce((a, k) => a?.[k], window.editorStore.schema); return String(n?.$$id || '') }, p)
      : await page.evaluate((p) => { const m = window.__auditManager; const n = m.getNodeByPath(p); return String(n?.id || '') }, p)
    const loc = page.locator(isAmis ? `[data-editor-id="${targetId}"]` : `[data-editor-path="${p}"]`).first()
    rec.foundInDom = (await loc.count()) > 0
    const pt0 = await nodePoint(page, platform, targetId, p)
    const cx = pt0 ? pt0.x : 480
    const cy = pt0 ? pt0.y : 240
    if (pt0) await page.mouse.click(pt0.x, pt0.y).catch(() => {})
    await page.waitForTimeout(300)
    rec.selectedId = await getActiveId(page, platform)
    rec.selectedMatched = !!targetId && rec.selectedId === targetId
    rec.selectedViaOutline = false
    if (!rec.selectedMatched) {
      await selectViaOutline(page, platform, targetId, p)
      rec.selectedId = await getActiveId(page, platform)
      rec.selectedMatched = !!targetId && rec.selectedId === targetId
      rec.selectedViaOutline = rec.selectedMatched
    }
    mark('select')

    rec.tabTitles = await page.evaluate((amis) => {
      if (amis) {
        const bar = document.querySelector('.editor-prop-config-tabs') || document.querySelector('.editor-right-panel .cxd-Tabs--line')
        return bar ? Array.from(bar.querySelectorAll('li.cxd-Tabs-link')).map((li) => li.textContent.trim()).filter(Boolean) : []
      }
      const root = document.querySelector('.vamis-editor-right-panel')
      if (!root) return []
      const bar = Array.from(root.children).find((c) => c.querySelector(':scope > button')) || root
      return Array.from(bar.querySelectorAll(':scope > button, :scope > div > button')).map((x) => (x.textContent || '').trim()).filter(Boolean)
    }, isAmis)

    rec.tabs = {}
    for (const tabName of rec.tabTitles.slice(0, 6)) {
      await clickOuterTab(page, platform, tabName)
      const captured = await page.evaluate(({ amis }) => {
        const root = document.querySelector(amis ? '.editor-right-panel' : '.vamis-editor-right-panel')
        if (!root) return null
        const groupSel = amis ? '.cxd-Collapse' : '.vamis-collapse'
        const groups = []
        root.querySelectorAll(groupSel).forEach((el) => {
          if (el.getBoundingClientRect().width <= 0 || el.getBoundingClientRect().height <= 0) return
          const h = el.querySelector(amis ? '.cxd-Collapse-header' : '.vamis-collapse__title')
          const t = h ? h.textContent.trim() : ''
          if (t && !groups.includes(t)) groups.push(t)
        })
        const labels = []
        root.querySelectorAll(amis ? '.cxd-Form-item' : '.vamis-form-item').forEach((item) => {
          if (item.getBoundingClientRect().width <= 0 || item.getBoundingClientRect().height <= 0) return
          const l = item.querySelector(amis ? 'label' : '.vamis-form-item__label')
          if (!l || l.getBoundingClientRect().width <= 0) return
          const t = l.textContent.trim().replace(/\s+/g, ' ').replace(/\*$/, '').trim()
          if (t && t.length <= 28 && !labels.includes(t)) labels.push(t)
        })
        return { groups: groups.slice(0, 20), labels: labels.slice(0, 40) }
      }, { amis: isAmis })
      rec.tabs[tabName] = captured
    }
    if (rec.tabTitles[0]) await clickOuterTab(page, platform, rec.tabTitles[0])
    mark('tabs')

    rec.liveEdit = await tryLiveEdit(page, platform, p, spec.key, rec.tabTitles.length ? rec.tabTitles : ['属性'])
    mark('liveEdit')

    // Ensure target is selected and no stray dropdown overlays remain before menu capture.
    await page.keyboard.press('Escape').catch(() => {})
    await page.waitForTimeout(120)
    const curSelId = await getActiveId(page, platform)
    if (curSelId !== targetId) {
      const ptSel = await nodePoint(page, platform, targetId, p)
      if (ptSel) await page.mouse.click(ptSel.x, ptSel.y).catch(() => {})
      await page.waitForTimeout(250)
      if ((await getActiveId(page, platform)) !== targetId) await selectViaOutline(page, platform, targetId, p)
    }

    async function readMenu() {
      return page.evaluate((amis) => {
        if (amis) {
          const ul = Array.from(document.querySelectorAll('ul.cxd-ContextMenu-list')).find((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0 && !(el.parentElement && el.parentElement.closest('li.cxd-ContextMenu-item')))
          return ul ? Array.from(ul.children).filter((li) => li.tagName === 'LI').map((li) => { const c = li.cloneNode(true); c.querySelectorAll('ul').forEach((u) => u.remove()); const t = c.textContent.trim(); return (!t && li.className.includes('divider')) ? '|' : (t || '|') + (li.className.includes('is-disabled') ? '(d)' : '') + (li.className.includes('has-child') ? '>' : '') }) : null
        }
        const root = Array.from(document.querySelectorAll('.vamis-editor-context-menu')).find((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0)
        if (!root) return null
        const list = root.querySelector('.vamis-editor-context-items') || root
        const items = Array.from(list.children).map((entry) => {
          if (entry.classList.contains('vamis-editor-context-divider')) return '|'
          const btn = entry.querySelector(':scope > button')
          return btn ? (btn.innerText || '').trim().replace(/\s+/g, ' ') + (btn.disabled ? '(d)' : '') : '|'
        }).filter(Boolean)
        return items.length ? items : null
      }, isAmis)
    }

    async function isMenuOpen() {
      return page.evaluate((amis) => {
        if (amis) return !!Array.from(document.querySelectorAll('ul.cxd-ContextMenu-list')).find((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0)
        return Array.from(document.querySelectorAll('.vamis-editor-context-menu')).some((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0)
      }, isAmis)
    }

    rec.contextMenu = null
    rec.contextMenuVia = null
    for (const mode of ['canvas-right-click', 'toolbar-more', 'canvas-right-click', 'toolbar-more']) {
      if (rec.contextMenu && rec.contextMenu.length) break
      await page.keyboard.press('Escape').catch(() => {})
      if (await isMenuOpen()) {
        await page.keyboard.press('Escape').catch(() => {})
        await page.waitForTimeout(150)
      }
      if (mode === 'canvas-right-click') {
        const pt2 = await nodePoint(page, platform, targetId, p)
        if (!pt2) continue
        await page.mouse.click(pt2.x, pt2.y, { button: 'right' }).catch(() => {})
        await page.waitForTimeout(350)
        const items = await readMenu()
        if (items && items.length) { rec.contextMenu = items; rec.contextMenuVia = mode }
      } else {
        const ptMore = await page.evaluate((amis) => {
          const bars = amis
            ? Array.from(document.querySelectorAll('.ae-Editor-toolbarPopover')).filter((el) => el.getBoundingClientRect().width > 0)
            : [document.querySelector('[data-editor-toolbar]')].filter(Boolean)
          const bar = bars[0]
          if (!bar) return null
          const btns = Array.from(bar.querySelectorAll('button')).filter((b) => b.getBoundingClientRect().width > 0)
          const target = btns.find((b) => b.getAttribute('data-tooltip') === '更多' || b.getAttribute('title') === '更多' || (b.textContent || '').trim() === '更多' || b.classList.contains('vamis-editor-toolbar-more'))
          if (!target) return null
          target.scrollIntoView({ block: 'nearest' })
          const r = target.getBoundingClientRect()
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
        }, isAmis)
        if (ptMore) {
          await page.mouse.click(ptMore.x, ptMore.y).catch(() => {})
          await page.waitForTimeout(350)
          const items = await readMenu()
          if (items && items.length) { rec.contextMenu = items; rec.contextMenuVia = mode }
        }
      }
    }

    if (await isMenuOpen()) {
      await page.keyboard.press('Escape').catch(() => {})
      await page.waitForTimeout(200)
    }

    mark('contextMenu')
    if ((await getActiveId(page, platform)) !== targetId) {
      const pt3 = await nodePoint(page, platform, targetId, p)
      if (pt3) await page.mouse.click(pt3.x, pt3.y).catch(() => {})
      await page.waitForTimeout(200)
      if ((await getActiveId(page, platform)) !== targetId) await selectViaOutline(page, platform, targetId, p)
    }
    rec.toolbar = await page.evaluate((amis) => {
      if (amis) {
        const bar = Array.from(document.querySelectorAll('.ae-Editor-toolbarPopover')).find((el) => el.getBoundingClientRect().width > 0)
        return bar ? Array.from(bar.querySelectorAll('button')).filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.getAttribute('data-tooltip') || x.textContent.trim()) : null
      }
      const bar = document.querySelector('[data-editor-toolbar]')
      return bar ? Array.from(bar.querySelectorAll('button')).filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.getAttribute('title') || x.getAttribute('data-tooltip') || '').filter((t) => t && !t.startsWith('选中父级')) : null
    }, isAmis)

    if (opts.screenshots) {
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(200)
      const shotRel = path.join('screenshots', `${platform}-${spec.key}.png`)
      fs.mkdirSync(path.join(opts.out, 'screenshots'), { recursive: true })
      await page.screenshot({ path: path.join(opts.out, shotRel), fullPage: false }).catch(() => {})
      rec.screenshot = shotRel
    }

    rec.jsErrors = errors.filter((e) => !e.includes('Failed to load resource') && !e.includes('net::ERR') && !e.startsWith('console: Warning:')).slice(0, 5)
    return rec
  } finally {
    hooks?.onContext?.(null)
    await context.close().catch(() => {})
  }
}

async function withTimeout(run, ms, onTimeout) {
  let timer
  try {
    return await Promise.race([
      run(),
      new Promise((_, rej) => {
        timer = setTimeout(() => {
          try { onTimeout?.() } catch {}
          rej(new Error('SPEC_TIMEOUT'))
        }, ms)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

async function runPlatform(platform, specs, opts) {
  const browser = await chromium.launch({ headless: true })
  const outFile = path.join(opts.out, `${platform}-audit.json`)
  const results = new Array(specs.length)
  let idx = 0
  async function worker() {
    while (idx < specs.length) {
      const my = idx++
      const spec = specs[my]
      let itemContext = null
      try {
        const res = await withTimeout(
          () => auditOne(browser, spec, platform, opts, { onContext: (c) => { itemContext = c } }),
          opts.timeout,
          () => { if (itemContext) itemContext.close().catch(() => {}) },
        )
        results[my] = res
        console.log(`[${platform}] OK ${spec.key} sel=${res.selectedMatched} edit=${res.liveEdit?.schemaChanged} tabs=${(res.tabTitles || []).join('/')}`)
      } catch (e) {
        results[my] = { key: spec.key, label: spec.label, platform, fatal: String(e.message || e).slice(0, 200) }
        console.log(`[${platform}] FAIL ${spec.key} ${results[my].fatal}`)
      }
      fs.mkdirSync(opts.out, { recursive: true })
      fs.writeFileSync(outFile, JSON.stringify(results.filter(Boolean), null, 2))
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.max(1, opts.concurrency) }, () => worker()))
  } finally {
    await browser.close().catch(() => {})
  }
  fs.writeFileSync(outFile, JSON.stringify(results.filter(Boolean), null, 2))
  return results.filter(Boolean)
}

function overlapCount(a, b) {
  const setB = new Set(b || [])
  return (a || []).filter((x) => setB.has(x)).length
}

function cleanMenuItems(list) {
  return (list || []).filter((x) => x && x !== '|').map((x) => x.replace(/\(d\)$/, '').replace(/>$/, ''))
}

export function buildComparison(amisList, vamisList, opts) {
  const amisMap = new Map(amisList.map((r) => [r.key, r]))
  const vamisMap = new Map(vamisList.map((r) => [r.key, r]))
  const keys = Array.from(new Set([...amisMap.keys(), ...vamisMap.keys()]))
  const rows = []
  let bothSelected = 0
  let vamisSelected = 0
  let amisSelected = 0
  let tabsExact = 0
  let labelOverlap = 0
  let amisLabelTotal = 0
  let propLabelOverlap = 0
  let propAmisTotal = 0
  let amisEditOk = 0
  let vamisEditOk = 0
  let bothEditOk = 0
  let amisCtxFirst = 0
  let vamisCtxFirst = 0
  let vamisErrorFree = 0

  for (const key of keys) {
    const a = amisMap.get(key) || {}
    const v = vamisMap.get(key) || {}
    const aTabs = a.tabTitles || []
    const vTabs = v.tabTitles || []
    const commonTabs = aTabs.filter((t) => vTabs.includes(t))
    let tabA = 0
    let tabO = 0
    for (const t of commonTabs) {
      const al = a.tabs?.[t]?.labels || []
      const vl = v.tabs?.[t]?.labels || []
      tabA += al.length
      tabO += overlapCount(al, vl)
    }
    labelOverlap += tabO
    amisLabelTotal += tabA

    const aFirst = aTabs[0]
    const vFirstTabName = vTabs.find((t) => t === '属性') || vTabs[0]
    const aPropName = aTabs.find((t) => t === '属性') || aFirst
    const pa = aPropName ? (a.tabs?.[aPropName]?.labels || []) : []
    const pv = vFirstTabName ? (v.tabs?.[vFirstTabName]?.labels || []) : []
    propLabelOverlap += overlapCount(pa, pv)
    propAmisTotal += pa.length

    const aSel = !!a.selectedMatched
    const vSel = !!v.selectedMatched
    if (aSel) amisSelected++
    if (vSel) vamisSelected++
    if (aSel && vSel) bothSelected++
    if (JSON.stringify(aTabs) === JSON.stringify(vTabs)) tabsExact++
    const aEdit = !!a.liveEdit?.schemaChanged
    const vEdit = !!v.liveEdit?.schemaChanged
    if (aEdit) amisEditOk++
    if (vEdit) vamisEditOk++
    if (aEdit && vEdit) bothEditOk++
    if ((a.toolbar || [])[0] === '上下文数据') amisCtxFirst++
    if ((v.toolbar || [])[0] === '上下文数据') vamisCtxFirst++
    if (!(v.jsErrors || []).length) vamisErrorFree++

    rows.push({
      key,
      label: v.label || a.label || key,
      amisTabs: aTabs,
      vamisTabs: vTabs,
      commonTabs,
      labelOverlap: tabO,
      amisLabelCount: tabA,
      propAmisLabels: pa.length,
      propOverlap: overlapCount(pa, pv),
      amisSelected: aSel,
      vamisSelected: vSel,
      amisSelectedViaOutline: !!a.selectedViaOutline,
      vamisSelectedViaOutline: !!v.selectedViaOutline,
      amisToolbar: a.toolbar || null,
      vamisToolbar: v.toolbar || null,
      amisContextMenu: a.contextMenu || null,
      vamisContextMenu: v.contextMenu || null,
      contextMenuOverlap: overlapCount(cleanMenuItems(v.contextMenu), cleanMenuItems(a.contextMenu)),
      amisContextMenuCount: cleanMenuItems(a.contextMenu).length,
      liveEditAmis: a.liveEdit || null,
      liveEditVamis: v.liveEdit || null,
      vamisJsErrors: v.jsErrors || [],
      fatalAmis: a.fatal || null,
      fatalVamis: v.fatal || null,
      screenshots: {
        amis: a.screenshot || `screenshots/amis-${key}.png`,
        vamis: v.screenshot || `screenshots/vamis-${key}.png`,
        pair: `screenshots/pair-${key}.png`,
      },
    })
  }

  const n = keys.length || 1
  const summary = {
    total: keys.length,
    foundInDomAmis: amisList.filter((r) => r.foundInDom).length,
    foundInDomVamis: vamisList.filter((r) => r.foundInDom).length,
    selectedMatchedAmis: amisSelected,
    selectedMatchedVamis: vamisSelected,
    selectedMatchedBoth: bothSelected,
    outerTabsExactMatch: tabsExact,
    commonTabLabelOverlap: labelOverlap,
    commonTabAmisLabelTotal: amisLabelTotal,
    commonTabLabelOverlapPct: Number(((labelOverlap / (amisLabelTotal || 1)) * 100).toFixed(1)),
    firstPropertyTabLabelOverlap: propLabelOverlap,
    firstPropertyTabAmisLabelTotal: propAmisTotal,
    firstPropertyTabLabelOverlapPct: Number(((propLabelOverlap / (propAmisTotal || 1)) * 100).toFixed(1)),
    liveEditChangedAmis: amisEditOk,
    liveEditChangedVamis: vamisEditOk,
    liveEditChangedBoth: bothEditOk,
    contextDataFirstToolbarAmis: amisCtxFirst,
    contextDataFirstToolbarVamis: vamisCtxFirst,
    vamisJsErrorFree: vamisErrorFree,
    screenshotsGenerated: opts.screenshots,
    ratioSanity: Number((n / (keys.length || 1)).toFixed(2)),
  }
  delete summary.ratioSanity

  const md = [
    '# 编辑器逐组件双站点击审计对比',
    '',
    `- 样本总数：**${summary.total}**；画布 DOM 命中 Amis ${summary.foundInDomAmis}/${summary.total}、Vamis ${summary.foundInDomVamis}/${summary.total}`,
    `- 目标节点成功选中（含大纲真实点击回退）：Amis **${summary.selectedMatchedAmis}/${summary.total}**、Vamis **${summary.selectedMatchedVamis}/${summary.total}**、双站同时 **${summary.selectedMatchedBoth}/${summary.total}**`,
    `- 外层页签序列完全一致：**${summary.outerTabsExactMatch}/${summary.total}**`,
    `- 共同外层页签下字段标签重合：**${summary.commonTabLabelOverlap}/${summary.commonTabAmisLabelTotal}（${summary.commonTabLabelOverlapPct}%）**；首个属性页标签重合 **${summary.firstPropertyTabLabelOverlap}/${summary.firstPropertyTabAmisLabelTotal}（${summary.firstPropertyTabLabelOverlapPct}%）**`,
    `- 至少 1 个字段真实鼠标/键盘回写改变目标节点 Schema：Amis **${summary.liveEditChangedAmis}/${summary.total}**、Vamis **${summary.liveEditChangedVamis}/${summary.total}**、双站同时 **${summary.liveEditChangedBoth}/${summary.total}**`,
    `- 工具条首枚按钮为「上下文数据」：Amis **${summary.contextDataFirstToolbarAmis}/${summary.total}**、Vamis **${summary.contextDataFirstToolbarVamis}/${summary.total}**`,
    `- Vamis 侧 0 非网络类 JS 错误组件数：**${summary.vamisJsErrorFree}/${summary.total}**`,
    '',
    '并排截图见 `screenshots/pair-<key>.png`（左 Amis、右 Vamis），单站全尺寸见 `screenshots/amis-<key>.png` / `vamis-<key>.png`。',
    '',
    '| key | Amis 页签 | Vamis 页签 | 标签重合(共同页签) | 回写 Amis / Vamis | 选中 Amis / Vamis | 右键重合项数 |',
    '|-----|-----------|------------|--------------------|-------------------|-------------------|--------------|',
    ...rows.map((r) => `| \`${r.key}\` | ${r.amisTabs.join('/')} | ${r.vamisTabs.join('/')} | ${r.labelOverlap}/${r.amisLabelCount} | ${r.liveEditAmis?.schemaChanged ? '✓' : '✗'} / ${r.liveEditVamis?.schemaChanged ? '✓' : '✗'} | ${r.amisSelected ? '✓' : '✗'}${r.amisSelectedViaOutline ? '(纲)' : ''} / ${r.vamisSelected ? '✓' : '✗'}${r.vamisSelectedViaOutline ? '(纲)' : ''} | ${r.contextMenuOverlap}/${r.amisContextMenuCount} |`),
    '',
  ].join('\n')

  return { summary, rows, md }
}

async function renderPairScreenshots(browser, keys, outDir) {
  const page = await browser.newPage({ viewport: { width: 1660, height: 560 } })
  try {
    for (const key of keys) {
      const aPath = path.join(outDir, 'screenshots', `amis-${key}.png`)
      const vPath = path.join(outDir, 'screenshots', `vamis-${key}.png`)
      if (!fs.existsSync(aPath) || !fs.existsSync(vPath)) continue
      const aB64 = fs.readFileSync(aPath).toString('base64')
      const vB64 = fs.readFileSync(vPath).toString('base64')
      await page.setViewportSize({ width: 1660, height: 560 })
      await page.setContent(`<!doctype html><html><body style="margin:0;background:#fff"><div id="pair" style="width:1640px;display:grid;grid-template-columns:820px 820px;font:600 14px/1.4 sans-serif;color:#111"><div><div style="padding:5px 10px;border-bottom:1px solid #d1d5db;background:#f8fafc">Amis 6.13 · ${key}</div><img src="data:image/png;base64,${aB64}" style="width:820px;height:512px;display:block;object-fit:contain" /></div><div style="border-left:1px solid #d1d5db"><div style="padding:5px 10px;border-bottom:1px solid #d1d5db;background:#f8fafc">Vamis · ${key}</div><img src="data:image/png;base64,${vB64}" style="width:820px;height:512px;display:block;object-fit:contain" /></div></div></body></html>`)
      await page.locator('#pair').screenshot({ path: path.join(outDir, 'screenshots', `pair-${key}.png`) })
    }
  } finally {
    await page.close()
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  let specs = opts.specs && fs.existsSync(opts.specs)
    ? JSON.parse(fs.readFileSync(opts.specs, 'utf8'))
    : DEFAULT_SPECS
  if (opts.only) {
    const keys = new Set(opts.only.split(',').map((s) => s.trim()).filter(Boolean))
    specs = specs.filter((s) => keys.has(s.key))
  }
  fs.mkdirSync(opts.out, { recursive: true })
  const summary = {}
  const results = {}
  const platforms = ['amis', 'vamis'].filter((platform) => opts.platform === platform || opts.platform === 'both')
  await Promise.all(platforms.map(async (platform) => {
    results[platform] = await runPlatform(platform, specs, opts)
    summary[platform] = results[platform].map((r) => ({ key: r.key, selectedMatched: r.selectedMatched, liveEdit: r.liveEdit, fatal: r.fatal || null }))
  }))
  fs.writeFileSync(path.join(opts.out, 'summary.json'), JSON.stringify(summary, null, 2))
  if (results.amis && results.vamis) {
    const comparison = buildComparison(results.amis, results.vamis, opts)
    fs.writeFileSync(path.join(opts.out, 'comparison.json'), JSON.stringify(comparison, null, 2))
    fs.writeFileSync(path.join(opts.out, 'comparison.md'), `${comparison.md}\n`)
    console.log('Comparison summary:', JSON.stringify(comparison.summary))
  }
  if (opts.screenshots) {
    const pairBrowser = await chromium.launch({ headless: true })
    try {
      await renderPairScreenshots(pairBrowser, specs.map((s) => s.key), opts.out)
    } finally {
      await pairBrowser.close()
    }
  }
  console.log('Audit written to', opts.out)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(err); process.exitCode = 1 })
}
