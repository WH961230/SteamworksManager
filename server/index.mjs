/**
 * Steamworks bridge (local only).
 *
 * Steamworks has no OAuth / OpenID for third-party apps, so this server talks to
 * the official partner Web API with a Publisher Web API Key:
 *
 *   POST /api/steamworks/connect    body { publisherKey, financialKey?, workspaceName? }
 *   GET  /api/steamworks/status
 *   GET  /api/steamworks/apps
 *   GET  /api/steamworks/builds?appids=1,2,3
 *   GET  /api/steamworks/revenue?days=30      (needs Financial API key)
 *   GET  /api/steamworks/wishlist?appid=..    (needs Financial API key)
 *   GET  /api/steamworks/dlc?appid=..         (DLC list from Steam store front-end)
 *
 * Keys stay in this process' memory only — never written to disk, never logged.
 */
import { randomBytes } from 'node:crypto'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const loadEnvFile = () => {
  const envPath = path.join(ROOT, '.env')
  if (!existsSync(envPath)) return
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line)
    if (!match || line.trim().startsWith('#')) continue
    if (process.env[match[1]] !== undefined) continue
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, '')
  }
}
loadEnvFile()

const PORT = Number(process.env.PORT ?? 8787)
const HOST = process.env.HOST ?? '127.0.0.1'
const PARTNER_API = 'https://partner.steam-api.com'
const STORE_API = 'https://store.steampowered.com/api/appdetails'
const COOKIE = 'steamline_sid'
const SESSION_TTL = 8 * 60 * 60 * 1000

const sessions = new Map()
const cache = new Map()

const log = (...args) => console.log('[steamline]', ...args)

class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/* ----------------------------- helpers ----------------------------- */

const readJson = (req) =>
  new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > 64 * 1024) {
        reject(new ApiError(413, '请求体过大'))
        req.destroy()
      }
    })
    req.on('end', () => {
      if (!body) return resolve({})
      try {
        resolve(JSON.parse(body))
      } catch {
        reject(new ApiError(400, '请求体不是合法 JSON'))
      }
    })
    req.on('error', reject)
  })

const parseCookies = (header = '') =>
  header.split(';').reduce((acc, part) => {
    const index = part.indexOf('=')
    if (index === -1) return acc
    acc[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim())
    return acc
  }, {})

const json = (res, status, data, headers = {}) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  })
  res.end(JSON.stringify(data))
}

const maskKey = (key) => `${key.slice(0, 4)}••••••••${key.slice(-4)}`

const cached = async (key, ttl, producer) => {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ttl) return hit.value
  const value = await producer()
  cache.set(key, { at: Date.now(), value })
  return value
}

const mapLimit = async (items, limit, worker) => {
  const results = []
  let cursor = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      results[index] = await worker(items[index], index)
    }
  })
  await Promise.all(runners)
  return results
}

const partnerGet = async (apiPath, params = {}) => {
  const url = new URL(`${PARTNER_API}${apiPath}`)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value))
    }
  }

  let response
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(20_000),
    })
  } catch (error) {
    throw new ApiError(502, `无法连接 Steamworks API（${error.name === 'TimeoutError' ? '超时' : '网络错误'}）`)
  }

  const text = await response.text()
  if (!response.ok) {
    if (response.status === 403) {
      throw new ApiError(403, 'Steamworks 拒绝了该密钥：请确认密钥有效、有对应应用权限，且未被 IP 白名单限制')
    }
    if (response.status === 401) {
      throw new ApiError(401, '密钥无效或已被撤销')
    }
    throw new ApiError(502, `Steamworks API 返回 ${response.status}`)
  }

  try {
    return JSON.parse(text)
  } catch {
    throw new ApiError(502, 'Steamworks 返回了非 JSON 响应')
  }
}

/* -------------------------- steamworks data ------------------------- */

const asArray = (value) => {
  if (Array.isArray(value)) return value
  if (value === null || value === undefined) return []
  return typeof value === 'object' ? [value] : []
}

const fetchPartnerApps = async (key) => {
  const data = await partnerGet('/ISteamApps/GetPartnerAppListForWebAPIKey/v2/', { key })
  const container = data?.applist?.apps
  const list = asArray(container).flatMap((item) => asArray(item?.app))
  return list
    .filter((app) => app && Number(app.appid) > 0)
    .map((app) => ({
      appid: Number(app.appid),
      name: app.app_name ?? `App ${app.appid}`,
      type: app.app_type ?? 'game',
    }))
}

const validateFinancialKey = async (key) => {
  await partnerGet('/IPartnerFinancialsService/GetChangedDatesForPartner/v001/', {
    key,
    highwatermark: 0,
  })
}

const fetchBuilds = async (key, appid) => {
  const data = await partnerGet('/ISteamApps/GetAppBuilds/v1/', { key, appid, count: 5 })
  const builds = asArray(data?.response?.builds).filter(Boolean)
  return builds.map((build) => ({
    buildId: Number(build.buildid ?? build.build_id ?? 0),
    branch: build.branch ?? build.betakey ?? build.beta ?? 'public',
    createdAt: Number(build.buildtime ?? build.timeupdated ?? build.timestamp ?? 0),
    description: build.description ?? build.build_description ?? '',
  }))
}

const normalizeDate = (value) => String(value).replaceAll('/', '-')

const RETURN_USD_KEYS = [
  'gross_returns_usd',
  'gross_sales_returned_usd',
  'gross_refund_usd',
  'net_sales_returned_usd',
  'sales_returned_usd',
  'refund_sales_usd',
]

const pickReturnUsd = (row) => {
  for (const key of RETURN_USD_KEYS) {
    const value = Number(row[key] ?? 0)
    if (Number.isFinite(value) && value !== 0) return Math.abs(value)
  }
  for (const [key, raw] of Object.entries(row)) {
    if (/return|refund/i.test(key) && /usd|amount/i.test(key)) {
      const value = Number(raw ?? 0)
      if (Number.isFinite(value) && value !== 0) return Math.abs(value)
    }
  }
  return 0
}

const fetchRevenue = async (key, days) => {
  const allDates = []
  let dateMark = 0
  let dateGuard = 0
  while (dateGuard < 30) {
    const page = await partnerGet('/IPartnerFinancialsService/GetChangedDatesForPartner/v001/', {
      key,
      highwatermark: dateMark,
    })
    const batch = asArray(page?.response?.dates)
    allDates.push(...batch)
    const next = page?.response?.highwatermark ?? page?.response?.max_id
    if (next === undefined || String(next) === String(dateMark) || batch.length === 0) break
    dateMark = next
    dateGuard += 1
  }
  const uniqueDates = [...new Set(allDates)]
  const MAX_LIFETIME_DATES = 1500
  const dates = days > 0 ? uniqueDates.slice(-days) : uniqueDates.slice(-MAX_LIFETIME_DATES)
  if (dates.length === 0) {
    return {
      days,
      dates: [],
      series: [],
      apps: [],
      totals: { gross: 0, net: 0, units: 0, grossUnits: 0, refunds: 0, refundUnits: 0, tax: 0 },
    }
  }

  const perDay = await mapLimit(dates, 10, async (date) => {
    try {
      const rows = []
      let highwatermark = 0
      let guard = 0
      while (guard < 4) {
        guard += 1
        const page = await partnerGet('/IPartnerFinancialsService/GetDetailedSales/v001/', {
          key,
          date,
          highwatermark_id: highwatermark,
        })
        const results = asArray(page?.response?.results)
        const appInfo = asArray(page?.response?.app_info)
        rows.push({ results, appInfo })
        const maxId = page?.response?.max_id
        if (maxId === undefined || String(maxId) === String(highwatermark)) break
        highwatermark = maxId
      }
      return { date: normalizeDate(date), pages: rows }
    } catch {
      return { date: normalizeDate(date), pages: [] }
    }
  })

  const names = new Map()
  const appTotals = new Map()
  const series = []

  for (const day of perDay) {
    let gross = 0
    let net = 0
    let units = 0
    let grossUnits = 0
    let refunds = 0
    let refundUnits = 0
    let tax = 0
    for (const page of day.pages) {
      for (const info of page.appInfo.filter(Boolean)) {
        names.set(Number(info.appid), info.app_name)
      }
      for (const row of page.results.filter(Boolean)) {
        const appid = Number(row.primary_appid || row.appid || 0)
        const rowGross = Number(row.gross_sales_usd ?? 0)
        const rowNet = Number(row.net_sales_usd ?? 0)
        const rowGrossUnits = Number(row.gross_units_sold ?? 0)
        const rowNetUnits = Number(row.net_units_sold ?? rowGrossUnits)
        const rowRefundGross = pickReturnUsd(row)
        const rowRefundUnits = Math.abs(
          Number(row.gross_units_returned ?? row.net_units_returned ?? 0),
        )
        const rowTax = Math.abs(Number(row.net_tax_usd ?? 0))
        gross += rowGross
        net += rowNet
        units += rowNetUnits
        grossUnits += rowGrossUnits
        refunds += rowRefundGross
        refundUnits += rowRefundUnits
        tax += rowTax
        const entry =
          appTotals.get(appid) ?? {
            appid,
            gross: 0,
            net: 0,
            units: 0,
            grossUnits: 0,
            refunds: 0,
            refundUnits: 0,
            tax: 0,
          }
        entry.gross += rowGross
        entry.net += rowNet
        entry.units += rowNetUnits
        entry.grossUnits += rowGrossUnits
        entry.refunds += rowRefundGross
        entry.refundUnits += rowRefundUnits
        entry.tax += rowTax
        appTotals.set(appid, entry)
      }
    }
    series.push({
      date: day.date,
      gross: Math.round(gross * 100) / 100,
      net: Math.round(net * 100) / 100,
      units,
      grossUnits,
      refunds: Math.round(refunds * 100) / 100,
      refundUnits,
      tax: Math.round(tax * 100) / 100,
    })
  }

  const apps = [...appTotals.values()]
    .map((entry) => ({
      appid: entry.appid,
      name: names.get(entry.appid) ?? (entry.appid ? `App ${entry.appid}` : '未归属应用'),
      gross: Math.round(entry.gross * 100) / 100,
      net: Math.round(entry.net * 100) / 100,
      units: entry.units,
      grossUnits: entry.grossUnits,
      refunds: Math.round(entry.refunds * 100) / 100,
      refundUnits: entry.refundUnits,
      tax: Math.round(entry.tax * 100) / 100,
    }))
    .sort((a, b) => b.gross - a.gross)

  return {
    days,
    dates: series.map((item) => item.date),
    series,
    apps,
    totals: {
      gross: Math.round(series.reduce((acc, item) => acc + item.gross, 0) * 100) / 100,
      net: Math.round(series.reduce((acc, item) => acc + item.net, 0) * 100) / 100,
      units: series.reduce((acc, item) => acc + item.units, 0),
      grossUnits: series.reduce((acc, item) => acc + item.grossUnits, 0),
      refunds: Math.round(series.reduce((acc, item) => acc + item.refunds, 0) * 100) / 100,
      refundUnits: series.reduce((acc, item) => acc + item.refundUnits, 0),
      tax: Math.round(series.reduce((acc, item) => acc + item.tax, 0) * 100) / 100,
    },
  }
}

const fetchWishlist = async (key, appid, days) => {
  const today = new Date()
  const dates = Array.from({ length: days }, (_, index) => {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
    date.setUTCDate(date.getUTCDate() - (days - 1 - index))
    return date.toISOString().slice(0, 10)
  })

  const series = await mapLimit(dates, 3, async (date) => {
    const data = await partnerGet('/IPartnerFinancialsService/GetAppWishlistReporting/v001/', {
      key,
      appid,
      date,
    })
    const summary = data?.response?.wishlist_summary ?? {}
    return {
      date,
      adds: Number(summary.wishlist_adds ?? 0),
      deletes: Number(summary.wishlist_deletes ?? 0),
      purchases: Number(summary.wishlist_purchases ?? 0),
      gifts: Number(summary.wishlist_gifts ?? 0),
    }
  })

  return {
    appid,
    days,
    series,
    totals: {
      adds: series.reduce((acc, item) => acc + item.adds, 0),
      deletes: series.reduce((acc, item) => acc + item.deletes, 0),
      purchases: series.reduce((acc, item) => acc + item.purchases, 0),
      gifts: series.reduce((acc, item) => acc + item.gifts, 0),
    },
  }
}

/**
 * Steam 商店前端的 appdetails 接口会返回游戏的 DLC AppID 列表（partner API 不提供
 * 父子关系）。这是判断“某个作品下有哪些 DLC”的通用做法；仅读取公开的 DLC 列表。
 */
const fetchStoreDlc = async (appid) => {
  const url = new URL(STORE_API)
  url.searchParams.set('appids', String(appid))
  url.searchParams.set('filters', 'basic')

  let response
  try {
    response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Steamline/0.1 (local publisher tool)',
      },
      signal: AbortSignal.timeout(12_000),
    })
  } catch (error) {
    throw new ApiError(
      502,
      `无法连接 Steam 商店接口（${error.name === 'TimeoutError' ? '超时' : '网络错误'}）`,
    )
  }
  if (!response.ok) throw new ApiError(502, `Steam 商店接口返回 ${response.status}`)

  let payload = null
  try {
    payload = await response.json()
  } catch {
    throw new ApiError(502, 'Steam 商店接口返回了非 JSON 响应')
  }

  const entry = payload?.[String(appid)]
  const data = entry && entry.success ? entry.data : null
  const dlc = asArray(data?.dlc)
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0)

  return { appid, available: Boolean(data), dlc }
}

/* --------------------------- session state -------------------------- */

const sessionPayload = (session) => ({
  persona: session.workspaceName,
  steamId: maskKey(session.publisherKey),
  level: session.apps.length,
  demo: false,
  mode: 'steamworks',
  hasFinancial: Boolean(session.financialKey),
  keyMasked: maskKey(session.publisherKey),
})

const currentSession = (req) => {
  const sid = parseCookies(req.headers.cookie)[COOKIE]
  const session = sid ? sessions.get(sid) : null
  if (!session) return null
  if (Date.now() - session.createdAt > SESSION_TTL) {
    sessions.delete(sid)
    return null
  }
  return { sid, session }
}

const handleConnect = async (req, res) => {
  const body = await readJson(req)
  const publisherKey = String(body.publisherKey ?? process.env.STEAMWORKS_PUBLISHER_KEY ?? '').trim()
  const financialKey = String(body.financialKey ?? process.env.STEAMWORKS_FINANCIAL_KEY ?? '').trim()
  const workspaceName = String(body.workspaceName ?? '').trim().slice(0, 40) || 'Steamworks 工作区'

  if (!publisherKey) throw new ApiError(400, '请填写 Publisher Web API Key')
  if (!/^[0-9a-fA-F]{32}$/.test(publisherKey)) {
    throw new ApiError(400, 'Publisher Key 格式不正确（应为 32 位十六进制字符）')
  }
  if (financialKey && !/^[0-9a-fA-F]{32}$/.test(financialKey)) {
    throw new ApiError(400, '财务 Key 格式不正确（应为 32 位十六进制字符）')
  }

  const apps = await fetchPartnerApps(publisherKey).catch((error) => {
    if (error instanceof ApiError) throw error
    throw new ApiError(502, '无法解析 Steamworks 返回的应用列表，请稍后重试')
  })
  if (apps.length === 0) {
    throw new ApiError(
      401,
      '该密钥所属群组下没有任何应用。请到 Steamworks →「用户与权限」→「群组」，打开这个群组并在应用列表里勾选你的 App，保存后重新连接；如果这个群组本来就是空组，请改用包含应用的那个群组的密钥。',
    )
  }

  if (financialKey) {
    await validateFinancialKey(financialKey)
  }

  const sid = randomBytes(24).toString('hex')
  const session = {
    publisherKey,
    financialKey: financialKey || null,
    workspaceName,
    apps,
    createdAt: Date.now(),
  }
  sessions.set(sid, session)
  cache.delete(`apps:${publisherKey}`)

  const cookie = [
    `${COOKIE}=${sid}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL / 1000)}`,
  ].join('; ')

  log(`connected workspace "${workspaceName}" with ${apps.length} apps`)
  json(res, 200, { session: sessionPayload(session) }, { 'Set-Cookie': cookie })
}

const handleStatus = (req, res) => {
  const found = currentSession(req)
  if (!found) return json(res, 200, { connected: false })
  return json(res, 200, { connected: true, session: sessionPayload(found.session) })
}

const handleApps = async (req, res, url) => {
  const found = currentSession(req)
  if (!found) throw new ApiError(401, '尚未连接 Steamworks')
  const { publisherKey } = found.session

  if (url.searchParams.get('refresh') === '1') cache.delete(`apps:${publisherKey}`)

  const apps = await cached(`apps:${publisherKey}`, 60_000, () => fetchPartnerApps(publisherKey))
  found.session.apps = apps
  json(res, 200, { apps })
}

const handleBuilds = async (req, res, url) => {
  const found = currentSession(req)
  if (!found) throw new ApiError(401, '尚未连接 Steamworks')

  const requested = (url.searchParams.get('appids') ?? '')
    .split(',')
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isFinite(value) && value > 0)
  const appids =
    requested.length > 0 ? requested.slice(0, 16) : found.session.apps.slice(0, 12).map((app) => app.appid)

  const builds = {}
  const errors = []
  await mapLimit(appids, 4, async (appid) => {
    try {
      builds[appid] = await fetchBuilds(found.session.publisherKey, appid)
    } catch (error) {
      builds[appid] = []
      errors.push(`App ${appid}: ${error.message}`)
    }
  })

  json(res, 200, { builds, errors })
}

const handleRevenue = async (req, res, url) => {
  const found = currentSession(req)
  if (!found) throw new ApiError(401, '尚未连接 Steamworks')
  if (!found.session.financialKey) {
    throw new ApiError(400, '未配置财务 API Key，无法读取收入数据')
  }

  const rawDays = Number(url.searchParams.get('days') ?? 30)
  const days = rawDays <= 0 ? 0 : Math.min(90, Math.max(1, rawDays))
  const ttl = days === 0 ? 30 * 60_000 : 5 * 60_000
  const report = await cached(`revenue:${found.sid}:${days}`, ttl, () =>
    fetchRevenue(found.session.financialKey, days),
  )
  json(res, 200, report)
}

const handleWishlist = async (req, res, url) => {
  const found = currentSession(req)
  if (!found) throw new ApiError(401, '尚未连接 Steamworks')
  if (!found.session.financialKey) {
    throw new ApiError(400, '未配置财务 API Key，无法读取愿望单数据')
  }

  const appid = Number(url.searchParams.get('appid'))
  if (!Number.isFinite(appid) || appid <= 0) throw new ApiError(400, '缺少有效的 appid')
  const days = Math.min(14, Math.max(1, Number(url.searchParams.get('days') ?? 7)))

  const report = await cached(`wishlist:${found.sid}:${appid}:${days}`, 10 * 60_000, () =>
    fetchWishlist(found.session.financialKey, appid, days),
  )
  json(res, 200, report)
}

const handleDlc = async (req, res, url) => {
  const found = currentSession(req)
  if (!found) throw new ApiError(401, '尚未连接 Steamworks')

  const appid = Number(url.searchParams.get('appid'))
  if (!Number.isFinite(appid) || appid <= 0) throw new ApiError(400, '缺少有效的 appid')

  const report = await cached(`dlc:${appid}`, 15 * 60_000, () => fetchStoreDlc(appid))
  json(res, 200, report)
}

const handleDisconnect = (req, res) => {
  const found = currentSession(req)
  if (found) {
    sessions.delete(found.sid)
    log('disconnected workspace')
  }
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Set-Cookie': `${COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`,
  })
  res.end(JSON.stringify({ ok: true }))
}

/* --------------------------- static files --------------------------- */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
}

const serveStatic = async (req, res) => {
  const dist = path.join(ROOT, 'dist')
  if (!existsSync(dist)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('dist/ not found — run `npm run build` first, or use `npm run dev`.')
    return
  }

  const urlPath = decodeURIComponent(new URL(req.url, `http://${HOST}:${PORT}`).pathname)
  let filePath = path.join(dist, urlPath === '/' ? 'index.html' : urlPath)
  if (!filePath.startsWith(dist)) {
    res.writeHead(403)
    res.end('forbidden')
    return
  }
  if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
    filePath = path.join(dist, 'index.html')
  }

  const ext = path.extname(filePath)
  res.writeHead(200, {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  })
  if (ext === '.html') {
    res.end(await readFile(filePath))
  } else {
    createReadStream(filePath).pipe(res)
  }
}

/* ------------------------------ router ------------------------------ */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`)
  const { pathname } = url

  try {
    if (pathname === '/api/health') {
      return json(res, 200, { ok: true, steamworks: true, hasEnvKey: Boolean(process.env.STEAMWORKS_PUBLISHER_KEY) })
    }
    if (pathname === '/api/steamworks/connect' && req.method === 'POST') return await handleConnect(req, res)
    if (pathname === '/api/steamworks/status') return handleStatus(req, res)
    if (pathname === '/api/steamworks/apps') return await handleApps(req, res, url)
    if (pathname === '/api/steamworks/builds') return await handleBuilds(req, res, url)
    if (pathname === '/api/steamworks/revenue') return await handleRevenue(req, res, url)
    if (pathname === '/api/steamworks/wishlist') return await handleWishlist(req, res, url)
    if (pathname === '/api/steamworks/dlc') return await handleDlc(req, res, url)
    if (pathname === '/api/steamworks/disconnect' && req.method === 'POST') return handleDisconnect(req, res)
    if (pathname.startsWith('/api/')) return json(res, 404, { error: '接口不存在' })

    return await serveStatic(req, res)
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500
    if (status >= 500) log('error:', error.message)
    return json(res, status, { error: error.message ?? '服务器内部错误' })
  }
})

server.listen(PORT, HOST, () => {
  log(`listening on http://${HOST}:${PORT}`)
  log('Steamworks Web API key stays in this process memory only; requests are localhost-bound.')
  if (process.env.STEAMWORKS_PUBLISHER_KEY) log('STEAMWORKS_PUBLISHER_KEY detected in env')
})
