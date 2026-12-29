import { handleMockExtras } from './extras'
import { isMockRaw, type MockRaw } from './raw-response'

export { isMockRaw, type MockRaw }
import { cloneRows, createSampleRows, type SampleRow } from './sample'

export type MockFile = {
  __file: true
  body: string
  contentType: string
  filename: string
}

export type MockJson = {
  status: number
  msg?: string
  data?: unknown
  errors?: unknown
}

export type MockPayload = MockJson | MockFile

export function isMockFile(payload: unknown): payload is MockFile {
  return (payload as MockFile).__file === true
}

let sampleRows: SampleRow[] = createSampleRows()

function filterSample(query: Record<string, string>): SampleRow[] {
  const keywords = String(query.keywords || '').trim().toLowerCase()
  const engine = String(query.engine || '').trim().toLowerCase()
  const platform = String(query.platform || '').trim().toLowerCase()
  const grade = String(query.grade || '').trim()
  const id = String(query.id || '').trim()
  let browser = String(query.browser || '').trim().toLowerCase()
  if (browser === 'ie') browser = 'internet explorer'
  if (browser === 'aol') browser = 'aol'

  let rows = cloneRows(sampleRows)
  // 对齐 Amis `mock/cfc/mock/sample.js`：每次请求给 engine 拼随机后缀，避免看起来没刷新。
  rows = rows.map((row) => ({
    ...row,
    engine: `${row.engine} - ${Math.random().toString(36).substring(7)}`,
  }))
  if (id) rows = rows.filter((row) => String(row.id) === id)
  if (keywords) {
    rows = rows.filter((row) => JSON.stringify(row).toLowerCase().includes(keywords))
  }
  if (engine) rows = rows.filter((row) => row.engine.toLowerCase().includes(engine))
  if (browser) rows = rows.filter((row) => row.browser.toLowerCase().includes(browser))
  if (platform) rows = rows.filter((row) => row.platform.toLowerCase().includes(platform))
  if (grade) rows = rows.filter((row) => row.grade === grade)

  const orderBy = String(query.orderBy || '')
  const orderDir = String(query.orderDir || 'asc')
  const sortable = new Set(['id', 'engine', 'browser', 'platform', 'version', 'grade', 'name', 'status'])
  if (sortable.has(orderBy)) {
    const direction = orderDir === 'desc' ? -1 : 1
    rows.sort((a, b) => {
      const left = String(a[orderBy as keyof SampleRow] ?? '')
      const right = String(b[orderBy as keyof SampleRow] ?? '')
      if (/^\d+(\.\d+)?$/.test(left) && /^\d+(\.\d+)?$/.test(right)) {
        return (Number(left) - Number(right)) * direction
      }
      return left.localeCompare(right) * direction
    })
  }
  return rows
}

function listPayload(rows: SampleRow[], query: Record<string, string>): MockPayload {
  const page = Number(query.page || 1)
  const perPage = Number(query.perPage || 10)
  const start = Math.max(0, (page - 1) * perPage)
  const items = perPage > 0 ? rows.slice(start, start + perPage) : rows
  return {
    status: 0,
    msg: 'ok',
    data: {
      items,
      rows: items,
      total: rows.length,
      count: rows.length,
    },
  }
}

/**
 * Amis `mock/cfc/mock/page/initData.json` 把 `date` 钉死成 `2017-10-13`（只有日期）。
 * Form `interval` / Page / Service 轮询、以及「时间戳」输入框，都要靠时分秒才看得出刷新。
 * 这条 URL 对齐 Amis，不要另起 mock；payload 带当前时间是 Vamis 可见刷新，禁止还原成静态日期。
 */
function pageInitDateTime(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function treePayload(query: Record<string, string>): MockPayload {
  const rows = cloneRows(sampleRows)
  const suffix = (row: SampleRow) => {
    let hash = 0
    for (const ch of `${row.id}:${row.browser}`) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
    return hash.toString(36).slice(-6)
  }
  const decorate = (row: SampleRow): Record<string, any> => ({
    ...row,
    engine: `${row.engine} - ${suffix(row)}`,
  })
  const children = [rows[1], rows[2], rows[3]].map(decorate)
  const nested = [
    { ...decorate(rows[0]), children },
    { ...decorate(rows[4]), children: [decorate(rows[5])] },
    decorate(rows[6]),
    decorate(rows[7]),
    decorate(rows[8]),
    decorate(rows[9]),
  ].filter((row) => {
    const keywords = String(query.keywords || '').trim().toLowerCase()
    return !keywords || JSON.stringify(row).toLowerCase().includes(keywords)
  })
  const page = Number(query.page || 1)
  const perPage = Number(query.perPage || 10)
  const start = Math.max(0, (page - 1) * perPage)
  const items = perPage > 0 ? nested.slice(start, start + perPage) : nested
  return {
    status: 0,
    msg: 'ok',
    data: {
      count: nested.length,
      total: nested.length,
      rows: items,
      items,
    },
  }
}

function idsFrom(pathname: string, body: Record<string, any> = {}): string[] {
  if (body.ids != null && String(body.ids).trim()) {
    return String(body.ids)
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean)
  }
  const tail = pathname.split('/').pop() || ''
  return tail
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id && id !== 'sample')
}

function applyPatch(id: string, patch: Record<string, any>): boolean {
  const index = sampleRows.findIndex((row) => String(row.id) === String(id))
  if (index < 0) return false
  const next = { ...sampleRows[index], ...patch, id: sampleRows[index].id }
  if (patch.engine && !patch.name) next.name = String(patch.engine)
  if (patch.grade && !patch.status) {
    next.status = patch.grade === 'A' ? 'online' : patch.grade === 'C' ? 'offline' : 'repair'
  }
  sampleRows[index] = next
  return true
}

function decorateFromBody(body: Record<string, any>, id: number): SampleRow {
  const engine = String(body.engine || body.name || `item-${id}`)
  const grade = String(body.grade || 'A')
  return {
    id,
    engine,
    browser: String(body.browser || '-'),
    platform: String(body.platform || '-'),
    version: String(body.version || '-'),
    grade,
    name: String(body.name || engine),
    status: String(body.status || (grade === 'A' ? 'online' : 'offline')),
  }
}

/** Amis mock `waitSeconds` 与 autoComplete3 `delay=true` 随机延迟。waitSeconds 优先，避免叠两次。 */
export async function waitMockDelay(query: Record<string, string | undefined> = {}) {
  const wait = Number(query.waitSeconds || 0)
  if (wait > 0) {
    await new Promise((resolve) => setTimeout(resolve, wait * 1000))
    return
  }
  if (query.delay === 'true' || query.delay === '1') {
    const timeouts = [0, 200, 500, 700, 1000, 2000]
    await new Promise((resolve) => setTimeout(resolve, timeouts[Math.floor(Math.random() * timeouts.length)]))
  }
}

const AUTOCOMPLETE_DB = [
  { label: 'zhugeliang', value: '1' },
  { label: 'zhongwuyan', value: '2' },
  { label: 'buzhihuowu', value: '3' },
  { label: 'zhongkui', value: '4' },
  { label: 'luna', value: '5' },
  { label: 'wangzhaojun', value: '6' },
]

const AUTOCOMPLETE3_NAMES = [
  'Alice', 'Bob', 'Charlie', 'David', 'Eve', 'Frank', 'Grace', 'Heidi', 'Ivan', 'Judy',
  'Mike', 'Nina', 'Oliver', 'Polly', 'Queenie', 'Randy', 'Sybil', 'Trudy', 'Victor', 'Wendy',
  'Xander', 'Yvonne', 'Zoe',
]

function mapAutoCompleteRows(
  db: { label: string; value: string }[],
  query: Record<string, string>,
  body: Record<string, any>,
  caseInsensitive = false,
) {
  const labelField = String(query.labelField || body.labelField || 'label')
  const valueField = String(query.valueField || body.valueField || 'value')
  const term = String(query.term || body.term || '')
  const q = caseInsensitive ? term.toLowerCase() : term
  const matched = term
    ? db.filter((item) => (caseInsensitive ? item.label.toLowerCase().includes(q) : item.label.includes(term)))
    : db
  return matched.map((item) => ({ [labelField]: item.label, [valueField]: item.value }))
}

function randomAutoComplete3(total: number) {
  const out: { label: string; value: string }[] = []
  const count = Number.isFinite(total) && total > 0 ? total : 20
  for (let i = 0; i < count; i++) {
    const name = AUTOCOMPLETE3_NAMES[Math.floor(Math.random() * AUTOCOMPLETE3_NAMES.length)]
    out.push({ label: name, value: name })
  }
  return [...new Map(out.map((item) => [item.value, item])).values()]
}

/** 与 dev 中间件同一套 `/api/mock2` 语义；Pages 上没有后端，走这份纯函数。 */
export function handleMockApi(input: {
  method: string
  pathname: string
  query?: Record<string, string>
  body?: Record<string, any>
}): MockPayload | MockRaw {
  const method = (input.method || 'GET').toUpperCase()
  let pathname = (input.pathname || '').split('?')[0]
  const query = input.query || {}
  const body = input.body || {}

  if (pathname.startsWith('/api/amis-mock/mock2/')) {
    pathname = `/api/mock2/${pathname.slice('/api/amis-mock/mock2/'.length)}`
  } else if (pathname === '/api/amis-mock/sample' || pathname === '/api/sample') {
    pathname = '/api/mock2/sample'
  }
  const extra = handleMockExtras({ method, pathname, query, body })
  if (extra) return extra

  if (pathname === '/api/mock2/crud/tree' && method === 'GET') {
    return treePayload(query)
  }

  if (pathname === '/api/mapping') {
    // 对齐 Amis mock/cfc/mock/mapping.json
    return {
      status: 0,
      msg: '',
      data: {
        '1': "<span class='label label-info'>漂亮</span>",
        '2': "<span class='label label-success'>开心</span>",
        '3': "<span class='label label-danger'>惊吓</span>",
        '4': "<span class='label label-warning'>紧张</span>",
        '*': '其他：${type}',
      },
    }
  }

  if (pathname === '/api/download') {
    return {
      __file: true,
      filename: 'download.pdf',
      contentType: 'application/pdf',
      body: '%PDF-1.1\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n',
    }
  }

  if (pathname === '/api/mock2/page/initData') {
    // 对齐 Amis 路径 `/api/mock2/page/initData`（优先用这条）。date 必须每次带时分秒，见 pageInitDateTime。
    return {
      status: 0,
      msg: '',
      data: {
        title: 'Test Page Component',
        date: pageInitDateTime(),
      },
    }
  }

  if (pathname === '/api/mock2/page/initDataError') {
    // 对齐 Amis `initDataError.json` 的失败夹具，这里可以保持静态日期。
    return {
      status: 404,
      msg: '测试返回错误',
      data: {
        title: 'Test Page Component',
        date: '2017-10-13',
      },
    }
  }

  if (pathname === '/api/mock2/crud/table' || pathname === '/api/mock2/crud/table2' || pathname === '/api/mock2/crud/table4') {
    return listPayload(filterSample(query), { ...query, perPage: query.perPage || '10' })
  }

  if (pathname === '/api/crud/dynamic') {
    const payload = listPayload(filterSample(query), query) as MockJson
    const data = (payload.data || {}) as Record<string, unknown>
    return {
      status: 0,
      msg: 'ok',
      data: {
        ...data,
        columns: [
          { label: 'ID', name: 'id' },
          { label: '引擎', name: 'engine' },
          { label: '浏览器', name: 'browser' },
          { label: '平台', name: 'platform' },
        ],
      },
    }
  }

  // 对齐 Amis `mock/cfc/mock/crud/table6.js`：列表只给顶层行并标 `defer`，带 `parentId` 时返回该行详情 + children。
  if (pathname === '/api/mock2/crud/table6') {
    const top = sampleRows.slice(0, 5)
    const kidsOf = (id: number) =>
      id < 1000
        ? sampleRows.slice(id, id + 2).map((row, i) => ({ ...row, id: id * 1000 + i + 1, defer: i === 0 }))
        : id < 1000000
          ? sampleRows.slice(0, 1).map((row) => ({ ...row, id: id * 1000 + 1 }))
          : []
    if (query.parentId) {
      const id = Number(query.parentId)
      const base = sampleRows[(id < 1000 ? id : Math.floor(id / 1000)) - 1] || sampleRows[0]
      if (!Number.isFinite(id) || !base) return { status: 404, msg: 'Not Found' }
      return { status: 0, msg: 'ok', data: { ...base, id, children: kidsOf(id) } }
    }
    return { status: 0, msg: 'ok', data: { count: top.length, rows: top.map((row) => ({ ...row, defer: true })) } }
  }

  // 对齐 Amis `mock/cfc/mock/crud/filterOptions.js`：表头过滤 `filterable.source` 的选项。
  if (pathname === '/api/mock2/crud/filterOptions') {
    return {
      status: 0,
      msg: 'ok',
      data: {
        options: ['A', 'B', 'C', 'D', 'X'].map((value) => ({ label: value, value })),
      },
    }
  }

  if (pathname === '/api/mock2/service/schema') {
    const type = String(query.type || body.type || '')
    const schemas: Record<string, unknown> = {
      tabs: {
        type: 'tabs',
        tabs: [
          { title: 'TabA', body: '卡片A内容' },
          { title: 'TabB', body: '卡片B内容' },
        ],
      },
      form: {
        type: 'form',
        title: '常规模式',
        mode: 'normal',
        api: '/api/mock2/form/saveForm?waitSeconds=2',
        body: [
          { type: 'input-email', name: 'email', required: true, placeholder: '请输入邮箱', label: '邮箱' },
          { type: 'input-password', name: 'password', label: '密码', required: true, placeholder: '请输入密码' },
          // Amis 源码 `label: 记住登录`；本表 `mode: normal`，标签在上，不要用 `option` 把文案贴到勾选盒右侧。
          { type: 'checkbox', name: 'rememberMe', label: '记住登录' },
          { type: 'static', value: 'https://maxid.github.io/vamis/' },
        ],
      },
      crud: {
        type: 'crud',
        draggable: true,
        api: '/api/mock2/sample',
        syncLocation: false,
        perPage: 50,
        filter: {
          title: '条件搜索',
          submitText: '',
          body: [
            {
              type: 'input-text',
              name: 'keywords',
              placeholder: '通过关键字搜索',
              addOn: { label: '搜索', type: 'submit' },
            },
            { type: 'plain', text: '这里的表单项可以配置多个' },
          ],
        },
        bulkActions: [
          {
            type: 'button',
            label: '批量删除',
            actionType: 'ajax',
            api: 'delete:/api/mock2/sample$ids',
            confirmText: '确定要批量删除?',
          },
          {
            type: 'button',
            label: '批量修改',
            actionType: 'dialog',
            dialog: {
              title: '批量编辑',
              name: 'sample-bulk-edit',
              body: {
                type: 'form',
                api: '/api/mock2/samplebulkUpdate2',
                body: [
                  { type: 'hidden', name: 'ids' },
                  { type: 'input-text', name: 'engine', label: 'Engine' },
                ],
              },
            },
          },
        ],
        quickSaveApi: '/api/mock2/samplebulkUpdate',
        quickSaveItemApi: '/api/mock2/sample$id',
        columns: [
          { name: 'id', label: 'ID', width: 30, sortable: true, type: 'text', toggled: true },
          {
            name: 'engine',
            label: 'Rendering engine',
            sortable: true,
            searchable: true,
            type: 'text',
            toggled: true,
          },
          { name: 'browser', label: 'Browser', sortable: true, type: 'text', toggled: true },
          { name: 'platform', label: 'Platform(s)', sortable: true, type: 'text', toggled: true },
          { name: 'version', label: 'Engine version', quickEdit: true, type: 'text', toggled: true },
          {
            name: 'grade',
            label: 'CSS grade',
            quickEdit: {
              mode: 'inline',
              type: 'select',
              options: ['A', 'B', 'C', 'D', 'X'],
              saveImmediately: true,
            },
            type: 'text',
            toggled: true,
          },
          {
            type: 'operation',
            label: '操作',
            width: 130,
            buttons: [
              {
                type: 'button',
                icon: 'fa fa-eye',
                actionType: 'dialog',
                dialog: {
                  title: '查看',
                  body: {
                    type: 'form',
                    body: [
                      { type: 'static', name: 'engine', label: 'Engine' },
                      { type: 'divider' },
                      { type: 'static', name: 'browser', label: 'Browser' },
                      { type: 'divider' },
                      { type: 'static', name: 'platform', label: 'Platform(s)' },
                      { type: 'divider' },
                      { type: 'static', name: 'version', label: 'Engine version' },
                      { type: 'divider' },
                      { type: 'static', name: 'grade', label: 'CSS grade' },
                      { type: 'divider' },
                      {
                        type: 'html',
                        html: '<p>添加其他 <span>Html 片段</span> 需要支持变量替换（todo）.</p>',
                      },
                    ],
                  },
                },
              },
              {
                type: 'button',
                icon: 'fa fa-pencil',
                actionType: 'dialog',
                dialog: {
                  title: '编辑',
                  body: {
                    type: 'form',
                    name: 'sample-edit-form',
                    api: '/api/mock2/sample$id',
                    body: [
                      { type: 'input-text', name: 'engine', label: 'Engine', required: true },
                      { type: 'divider' },
                      { type: 'input-text', name: 'browser', label: 'Browser', required: true },
                      { type: 'divider' },
                      { type: 'input-text', name: 'platform', label: 'Platform(s)', required: true },
                      { type: 'divider' },
                      { type: 'input-text', name: 'version', label: 'Engine version' },
                      { type: 'divider' },
                      { type: 'input-text', name: 'grade', label: 'CSS grade' },
                    ],
                  },
                },
              },
              {
                type: 'button',
                icon: 'fa fa-times text-danger',
                actionType: 'ajax',
                confirmText: '您确认要删除?',
                api: 'delete:/api/mock2/sample$id',
              },
            ],
            toggled: true,
          },
        ],
      },
      controls: {
        controls: [
          { label: '名称', type: 'input-text', labelClassName: 'text-muted', name: 'name' },
          { label: '作者', type: 'input-text', labelClassName: 'text-muted', name: 'author' },
          { label: '请求时间', type: 'input-datetime', labelClassName: 'text-muted', name: 'date' },
          // 对齐 Amis `service/schema.js` 的 `static` + `AMIS_HOST`（Play.jsx 换成 gitee 文档站）；Vamis 换成 GitHub Pages 文档站，不是仓库 URL。
          { type: 'static', value: 'https://maxid.github.io/vamis/' },
        ],
      },
    }
    const data = schemas[type]
    if (!data) return { status: 404, msg: 'Not Found' }
    return { status: 0, msg: '', data }
  }

  if (pathname === '/api/mock2/number/random') {
    if (query.error) return { status: 404, msg: 'Not Found' }
    const max = query.max != null ? Number(query.max) : 10
    const min = query.min != null ? Number(query.min) : 1
    return {
      status: 0,
      msg: '随机返回一个数字',
      data: {
        random: Math.floor(Math.random() * (max - min + 1) + min),
      },
    }
  }

  if (pathname === '/api/mock2/form/saveForm') {
    // 对齐 Amis `mock/cfc/mock/form/saveForm.json`：只回 `{ id: 1 }`，不要把请求体再摊进 data。
    return { status: 0, msg: '保存成功', data: { id: 1 } }
  }

  if (pathname === '/api/mock2/form/asyncCheck') {
    // Form asyncApi / initAsyncApi：立刻 finished，活示例才不会一直转圈。
    // Amis 文档把 asyncApi 也写成 /page/initData，那条没有 finished，会轮询到卸载。
    // interval 轮询仍走 /page/initData（Amis 路径优先），不要把初始化刷新改到这条。
    return { status: 0, msg: '', data: { finished: true, id: 1 } }
  }

  if (pathname === '/api/upload/file' || pathname === '/api/mock2/upload/file') {
    const file = body?.file
    const filename =
      file && typeof file === 'object' && 'name' in file
        ? String((file as { name?: unknown }).name || 'file')
        : typeof file === 'string'
          ? file
          : 'fis3-react.md'
    const url = `https://vamis.example/upload/${encodeURIComponent(filename)}`
    return {
      status: 0,
      msg: 'ok',
      data: { value: url, url, filename },
    }
  }

  if (pathname === '/api/mock2/upload/random') {
    const n = Math.floor(Math.random() * 10) + 1
    if (n <= 5) return { status: 500, msg: '上传失败', data: null }
    const url = `https://vamis.example/random/${n}`
    return {
      status: 0,
      msg: '上传成功',
      data: { value: url, url, filename: `random${n}.js` },
    }
  }

  if (pathname === '/api/upload/startChunk') {
    return {
      status: 0,
      msg: '',
      data: {
        key: `images/${String(body?.filename || 'file')}`,
        uploadId: '036f64cd5dd95750d4bcb33556b629c6',
      },
    }
  }

  if (pathname === '/api/upload/chunk') {
    return { status: 0, msg: '', data: { eTag: '016bd9b68ddd5cd7318875da3ea28207' } }
  }

  if (pathname === '/api/upload/finishChunk' || pathname === '/api/upload/finishChunkApi') {
    const filename = String(body?.filename || 'file')
    const url = `https://xxxx.cdn.bcebos.com/images/${encodeURIComponent(filename)}`
    return { status: 0, msg: '', data: { value: url, url } }
  }

  if (pathname === '/api/mock2/form/saveFormFailed') {
    return {
      status: 422,
      msg: '',
      errors: { test2: '服务器端说，这个有错误。' },
      data: null,
    }
  }

  if (pathname === '/api/mock2/form/saveFormFailedCombo') {
    return {
      status: 422,
      msg: '',
      errors: {
        combo1: '服务器端说，这个combo1有问题',
        'combo1[1].a': '服务器端说，这个combo1的第二项中的a有问题',
        combo2: '服务器端说，这个combo2有问题',
        'combo2.b': '服务器端说，这个combo2中的b有问题',
      },
      data: null,
    }
  }

  if (pathname === '/api/mock2/form/saveFormFailedTable') {
    return {
      status: 422,
      msg: '',
      errors: {
        table: '表格有问题',
        'table[0].a': '表格的第一项中的 a 有问题',
        'table[1].b': '表格的第二项中的 b 有问题',
        'combo.table[0].b': 'Combo中表格的第一项中的 b 有问题',
        'combo.table[1].a': 'Combo中表格的第二项中的 a 有问题',
      },
      data: null,
    }
  }

  if (pathname === '/api/mock2/form/formitemFailed') {
    return { status: 422, msg: '', errors: '当前用户已存在', data: null }
  }

  if (pathname === '/api/mock2/form/formitemSuccess') {
    return { status: 0 }
  }

  if (pathname === '/api/mock2/form/autoUpdate') {
    const browser = String(query.browser || body.browser || '')
    const rows = [
      { browser: 'Chrome', version: '1', platform: 'linux 1', Chrome: 'xxx1' },
      { browser: 'Chrome', version: '2', platform: 'windows xp', Chrome: 'xxx2' },
      { browser: 'Firefox', version: '3', platform: 'linux 2', Chrome: 'xxx3' },
      { browser: 'Firefox', version: '4', platform: 'windows 8', Chrome: 'xxx4' },
      { browser: 'Opera', version: '5', platform: 'linux 3', Chrome: 'xxx5' },
      { browser: 'Opera', version: '6', platform: 'windows 10', Chrome: 'xxx6' },
    ]
    const hit = browser
      ? rows.find((row) => row.browser.toLowerCase().includes(browser.toLowerCase()))
      : undefined
    return { status: 0, msg: '', data: query.items ? rows : hit }
  }

  if (pathname === '/api/mock2/form/getOptions') {
    const size = Number(query.size || body.size || 0)
    const options =
      size > 0
        ? Array.from({ length: Math.ceil(size) }, (_, index) => ({
            label: `Option ${index}`,
            value: String(index),
          }))
        : [
            { label: 'Option A', value: 'a' },
            { label: 'Option B', value: 'b' },
            { label: 'Option C', value: 'c' },
            { label: 'Option D', value: 'd' },
            { label: 'Option E', value: 'e' },
            { label: 'Option F', value: 'f' },
            { label: 'Option G', value: 'g' },
            { label: 'Option H', value: 'h' },
            { label: 'Option I', value: 'i' },
            { label: 'Option J', value: 'j' },
            { label: 'Option K', value: 'k' },
            { label: 'Option L', value: 'l' },
            { label: 'Option M', value: 'm' },
            { label: 'Option N', value: 'n' },
            { label: 'Option O', value: 'o' },
            { label: 'Option P', value: 'p' },
            { label: 'Option Q', value: 'q' },
          ]
    return { status: 0, msg: 'ok', data: { options } }
  }

  if (pathname === '/api/mock2/form/initData') {
    const tpl = String(query.tpl || body.tpl || 'tpl1')
    const names: Record<string, { name: string; author: string }> = {
      tpl1: { name: 'Vamis Renderer', author: 'vamis' },
      tpl2: { name: 'Vamis Runtime', author: 'vamis' },
      tpl3: { name: 'LCDP IR', author: 'lcdp' },
    }
    const picked = names[tpl] || names.tpl1
    const info = query.keywords ? `你输入的关键子是 ${query.keywords}` : ''
    return {
      status: 0,
      msg: '',
      data: {
        ...picked,
        infoId: query.id,
        date: Math.round(Date.now() / 1000),
        info,
      },
    }
  }

  if (pathname === '/api/mock2/options/level2') {
    const a = String(query.a || body.a || '')
    const byA: Record<string, { label: string; value: string }[]> = {
      '1': [
        { label: '选项 A-1', value: 'a1' },
        { label: '选项 A-2', value: 'a2' },
      ],
      '2': [
        { label: '选项 B-1', value: 'b1' },
        { label: '选项 B-2', value: 'b2' },
      ],
      '3': [
        { label: '选项 C-1', value: 'c1' },
      ],
    }
    return { status: 0, data: { options: byA[a] || [] } }
  }

  if (pathname === '/api/mock2/options/autoComplete3') {
    const total = /^\d+$/.test(String(query.total || '')) ? Number(query.total) : 20
    return {
      status: 0,
      msg: '',
      data: mapAutoCompleteRows(randomAutoComplete3(total), query, body, true),
    }
  }

  if (pathname === '/api/mock2/options/autoComplete') {
    return {
      status: 0,
      msg: '',
      data: mapAutoCompleteRows(AUTOCOMPLETE_DB, query, body),
    }
  }

  if (pathname === '/api/mock2/options') {
    return {
      status: 0,
      data: {
        options: [
          { label: '在线', value: 'online' },
          { label: '离线', value: 'offline' },
          { label: '维修', value: 'repair' },
        ],
      },
    }
  }

  if (pathname === '/api/mock2/chart/chart' || pathname === '/api/mock2/chart/chart1') {
    const rand = () => Math.ceil(Math.random() * 100)
    if (pathname.endsWith('chart1')) {
      // 对齐 Amis `mock/cfc/mock/chart/chart1.js`：data 是带函数和 echarts.graphic 的配置字符串。
      const data = `{
        backgroundColor: new echarts.graphic.RadialGradient(${Math.random()},${Math.random()},${Math.random()}, [{
            offset: 0,
            color: '#f7f8fa'
        }, {
            offset: 1,
            color: '#cdd0d5'
        }]),
        title: {
            text: '1990 与 2015 年各国家人均寿命与 GDP'
        },
        legend: {
            right: 10,
            data: ['1990', '2015']
        },
        xAxis: {
            splitLine: {
                lineStyle: {
                    type: 'dashed'
                }
            }
        },
        yAxis: {
            splitLine: {
                lineStyle: {
                    type: 'dashed'
                }
            },
            scale: true
        },
        series: [{
            name: '1990',
            data: [[28604,77,17096869,'Australia',1990],[31163,77.4,27662440,'Canada',1990],[1516,68,1154605773,'China',1990],[13670,74.7,10582082,'Cuba',1990],[28599,75,4986705,'Finland',1990],[29476,77.1,56943299,'France',1990],[31476,75.4,78958237,'Germany',1990],[28666,78.1,254830,'Iceland',1990],[1777,57.7,870601776,'India',1990],[29550,79.1,122249285,'Japan',1990],[2076,67.9,20194354,'North Korea',1990],[12087,72,42972254,'South Korea',1990],[24021,75.4,3397534,'New Zealand',1990],[43296,76.8,4240375,'Norway',1990],[10088,70.8,38195258,'Poland',1990],[19349,69.6,147568552,'Russia',1990],[10670,67.3,53994605,'Turkey',1990],[26424,75.7,57110117,'United Kingdom',1990],[37062,75.4,252847810,'United States',1990]],
            type: 'scatter',
            symbolSize: function (data) {
                return Math.sqrt(data[2]) / 5e2;
            },
            label: {
                emphasis: {
                    show: true,
                    formatter: function (param) {
                        return param.data[3];
                    },
                    position: 'top'
                }
            },
            itemStyle: {
                normal: {
                    shadowBlur: 10,
                    shadowColor: 'rgba(120, 36, 50, 0.5)',
                    shadowOffsetY: 5,
                    color: new echarts.graphic.RadialGradient(0.4, 0.3, 1, [{
                        offset: 0,
                        color: 'rgb(251, 118, 123)'
                    }, {
                        offset: 1,
                        color: 'rgb(204, 46, 72)'
                    }])
                }
            }
        }, {
            name: '2015',
            data: [[44056,81.8,23968973,'Australia',2015],[43294,81.7,35939927,'Canada',2015],[13334,76.9,1376048943,'China',2015],[21291,78.5,11389562,'Cuba',2015],[38923,80.8,5503457,'Finland',2015],[37599,81.9,64395345,'France',2015],[44053,81.1,80688545,'Germany',2015],[42182,82.8,329425,'Iceland',2015],[5903,66.8,1311050527,'India',2015],[36162,83.5,126573481,'Japan',2015],[1390,71.4,25155317,'North Korea',2015],[34644,80.7,50293439,'South Korea',2015],[34186,80.6,4528526,'New Zealand',2015],[64304,81.6,5210967,'Norway',2015],[24787,77.3,38611794,'Poland',2015],[23038,73.13,143456918,'Russia',2015],[19360,76.5,78665830,'Turkey',2015],[38225,81.4,64715810,'United Kingdom',2015],[53354,79.1,321773631,'United States',2015]],
            type: 'scatter',
            symbolSize: function (data) {
                return Math.sqrt(data[2]) / 5e2;
            },
            label: {
                emphasis: {
                    show: true,
                    formatter: function (param) {
                        return param.data[3];
                    },
                    position: 'top'
                }
            },
            itemStyle: {
                normal: {
                    shadowBlur: 10,
                    shadowColor: 'rgba(25, 100, 150, 0.5)',
                    shadowOffsetY: 5,
                    color: new echarts.graphic.RadialGradient(0.4, 0.3, 1, [{
                        offset: 0,
                        color: 'rgb(129, 227, 238)'
                    }, {
                        offset: 1,
                        color: 'rgb(25, 183, 207)'
                    }])
                }
            }
        }]
      }`
      return { status: 0, msg: 'ok', data }
    }
    return {
      status: 0,
      msg: 'ok',
      data: {
        title: { text: '销售情况' },
        tooltip: {},
        legend: { data: ['销量'] },
        xAxis: { data: ['衬衫', '羊毛衫', '雪纺衫', '裤子', '高跟鞋', '袜子'] },
        yAxis: {},
        series: [{ name: '销量', type: 'bar', data: [rand(), rand(), rand(), rand(), rand(), rand()] }],
      },
    }
  }

  if (pathname === '/api/mock2/sample/reset') {
    sampleRows = createSampleRows()
    return { status: 0, msg: '测试数据已重置', data: { total: sampleRows.length } }
  }

  if (pathname === '/api/mock2/sample/bulkUpdate' || pathname === '/api/mock2/sample/bulkUpdate2') {
    const ids = idsFrom(pathname, body)
    const patch = { ...body }
    delete patch.ids
    delete patch.rowsDiff
    const ok = ids.every((id: string, index: number) => {
      const rowPatch = Array.isArray(body.rowsDiff) ? body.rowsDiff[index] || patch : patch
      return applyPatch(id, rowPatch)
    })
    if (!ok) return { status: 404, msg: '保存失败，数据可能已被删除！' }
    return { status: 0, msg: '保存成功' }
  }

  if (pathname.startsWith('/api/mock2/sample/') && method === 'GET') {
    const id = pathname.split('/').pop() || ''
    const row = sampleRows.find((item) => String(item.id) === String(id))
    if (!row) return { status: 404, msg: '未找到数据' }
    return { status: 0, msg: 'ok', data: row }
  }

  if (pathname === '/api/mock2/sample' && method === 'GET') {
    return listPayload(filterSample(query), {
      ...query,
      perPage: query.perPage ?? '0',
    })
  }

  if (pathname === '/api/mock2/sample' && (method === 'POST' || method === 'PUT')) {
    if (body.id) {
      if (!applyPatch(String(body.id), body)) {
        return { status: 404, msg: '保存失败，数据可能已被删除！' }
      }
    } else {
      const id = Math.max(0, ...sampleRows.map((row) => row.id)) + 1
      sampleRows.push(decorateFromBody(body, id))
    }
    return { status: 0, msg: '保存成功', data: body }
  }

  if (pathname.startsWith('/api/mock2/sample/') && method === 'DELETE') {
    const ids = idsFrom(pathname)
    const ok = ids.every((id) => {
      const index = sampleRows.findIndex((row) => String(row.id) === String(id))
      if (index < 0) return false
      sampleRows.splice(index, 1)
      return true
    })
    if (!ok) return { status: 404, msg: '删除失败，数据可能已被删除！' }
    return { status: 0, msg: '删除成功' }
  }

  if (pathname.startsWith('/api/mock2/sample/') && (method === 'POST' || method === 'PUT')) {
    const ids = idsFrom(pathname, body)
    const ok = ids.every((id) => applyPatch(id, body))
    if (!ok) return { status: 404, msg: '保存失败，数据可能已被删除！' }
    return { status: 0, msg: '保存成功' }
  }

  if (pathname.startsWith('/api/xxx') || pathname.startsWith('/api/xxxx')) {
    return { status: 0, msg: 'ok', data: { ...(method === 'GET' ? query : body), ok: true } }
  }

  return { status: 404, msg: `未实现的 mock：${method} ${pathname}` }
}
