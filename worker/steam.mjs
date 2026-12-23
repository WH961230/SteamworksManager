export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

const array = (value) => Array.isArray(value) ? value : value == null ? [] : [value]
const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0
const round = (value) => Math.round(value * 100) / 100
const zero = () => ({ gross: 0, net: 0, units: 0, grossUnits: 0, refunds: 0, refundUnits: 0, tax: 0 })

async function partner(env, path, params, financial = false) {
  const key = financial ? env.STEAMWORKS_FINANCIAL_KEY : env.STEAMWORKS_PUBLISHER_KEY
  if (!key) throw new HttpError(400, financial ? '请在 Cloudflare Secrets 配置财务 API Key' : '请在 Cloudflare Secrets 配置 Publisher API Key')
  const url = new URL(`https://partner.steam-api.com${path}`)
  Object.entries({ ...params, key }).forEach(([k, v]) => url.searchParams.set(k, String(v)))
  let response
  try { response = await fetch(url, { signal: AbortSignal.timeout(20000) }) }
  catch (error) { throw new HttpError(502, `Steamworks 请求超时或网络不可达 [${error?.name}: ${error?.message}]`) }
  if (!response.ok) throw new HttpError(502, `Steamworks 返回 ${response.status}，请检查密钥权限和 IP 限制`)
  try { return await response.json() } catch { throw new HttpError(502, 'Steamworks 返回格式错误') }
}

async function cached(env, key, seconds, producer, refresh = false) {
  if (!refresh) {
    const row = await env.DB.prepare('SELECT value FROM api_cache WHERE key = ? AND expires_at > ?').bind(key, Date.now()).first()
    if (row) return JSON.parse(row.value)
  }
  const value = await producer()
  await env.DB.prepare('INSERT INTO api_cache(key, value, expires_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, expires_at=excluded.expires_at')
    .bind(key, JSON.stringify(value), Date.now() + seconds * 1000).run()
  return value
}

export async function apps(env, refresh = false) {
  return cached(env, 'apps', 60, async () => {
    const data = await partner(env, '/ISteamApps/GetPartnerAppListForWebAPIKey/v2/', {})
    return array(data?.applist?.apps).flatMap((item) => array(item?.app))
      .filter((app) => number(app?.appid) > 0)
      .map((app) => ({ appid: Number(app.appid), name: app.app_name ?? `App ${app.appid}`, type: app.app_type ?? 'game' }))
  }, refresh)
}

function refunds(row) {
  for (const key of ['gross_returns_usd', 'gross_sales_returned_usd', 'gross_refund_usd', 'net_sales_returned_usd', 'sales_returned_usd', 'refund_sales_usd']) {
    if (number(row[key])) return Math.abs(number(row[key]))
  }
  for (const [key, value] of Object.entries(row)) {
    if (/return|refund/i.test(key) && /usd|amount/i.test(key) && number(value)) return Math.abs(number(value))
  }
  return 0
}

async function salesDay(env, date) {
  const day = date.replaceAll('/', '-')
  const age = Math.floor((Date.now() - Date.parse(`${day}T00:00:00Z`)) / 86400000)
  // Settled days never change, so keep them for a week; today/yesterday stay short-lived.
  const ttl = Number.isFinite(age) && age > 2 ? 7 * 24 * 3600 : 1800
  return cached(env, `sales:${day}`, ttl, async () => {
    let mark = 0
    const names = new Map()
    const totals = new Map()
    let complete = false
    for (let page = 0; page < 35; page++) {
      const data = await partner(env, '/IPartnerFinancialsService/GetDetailedSales/v001/', { date, highwatermark_id: mark }, true)
      for (const info of array(data?.response?.app_info)) if (info) names.set(number(info.appid), info.app_name)
      for (const row of array(data?.response?.results)) {
        if (!row) continue
        const appid = number(row.primary_appid || row.appid)
        const total = totals.get(appid) ?? { appid, ...zero() }
        const grossUnits = number(row.gross_units_sold)
        const values = {
          gross: number(row.gross_sales_usd), net: number(row.net_sales_usd),
          units: number(row.net_units_sold ?? grossUnits), grossUnits,
          refunds: refunds(row), refundUnits: Math.abs(number(row.gross_units_returned ?? row.net_units_returned)),
          tax: Math.abs(number(row.net_tax_usd)),
        }
        Object.keys(values).forEach((key) => { total[key] += values[key] })
        totals.set(appid, total)
      }
      const next = data?.response?.max_id
      if (next === undefined || String(next) === String(mark)) { complete = true; break }
      mark = next
    }
    if (!complete) throw new HttpError(422, `日期 ${date} 超出单次同步上限，未写入不完整报表`)
    const appList = [...totals.values()].map((item) => {
      for (const key of ['gross', 'net', 'refunds', 'tax']) item[key] = round(item[key])
      return { ...item, name: names.get(item.appid) ?? `App ${item.appid}` }
    })
    const total = zero()
    for (const item of appList) Object.keys(total).forEach((key) => { total[key] += item[key] })
    return { date: date.replaceAll('/', '-'), apps: appList, ...total }
  })
}

async function allDates(env) {
  return cached(env, 'dates:all', 600, async () => {
    const seen = []
    let mark = 0
    for (let page = 0; page < 5; page++) {
      const data = await partner(env, '/IPartnerFinancialsService/GetChangedDatesForPartner/v001/', { highwatermark: mark }, true)
      const batch = array(data?.response?.dates).map(String)
      if (!batch.every((v) => /^\d{4}[-/]\d{2}[-/]\d{2}$/.test(v))) throw new HttpError(502, 'Steamworks 日期格式错误')
      seen.push(...batch)
      const next = data?.response?.highwatermark ?? data?.response?.max_id
      if (next === undefined || String(next) === String(mark) || batch.length === 0) break
      mark = next
    }
    return [...new Set(seen.map((v) => v.replaceAll('/', '-')))].sort()
  })
}

function targetDates(all, days) {
  if (days > 0) return all.slice(-Math.min(days, 90))
  if (all.length > 1500) throw new HttpError(422, `历史共 ${all.length} 天，超过 1500 天上限，请选择 90 天区间`)
  return all
}

export async function revenueSync(env, days, batch) {
  const all = await allDates(env)
  const target = targetDates(all, days)
  const rows = await env.DB.prepare("SELECT key FROM api_cache WHERE key LIKE 'sales:%' AND expires_at > ?").bind(Date.now()).all()
  const have = new Set((rows.results ?? []).map((row) => String(row.key).slice(6)))
  const missing = target.filter((date) => !have.has(date))
  const todo = missing.slice(0, Math.min(Math.max(batch, 1), 12))
  let synced = 0
  let lastError = null
  for (const date of todo) {
    try {
      await salesDay(env, date)
      synced += 1
    } catch (error) {
      lastError = error instanceof HttpError ? error.message : '同步失败'
    }
  }
  const remaining = missing.length - synced
  return { total: target.length, cached: target.length - missing.length, synced, remaining, lastError, done: remaining <= 0 }
}

export async function revenueSummary(env, days) {
  const all = await allDates(env)
  const target = targetDates(all, days)
  const wanted = new Set(target)
  const rows = await env.DB.prepare("SELECT key, value FROM api_cache WHERE key LIKE 'sales:%'").all()
  const byDate = new Map()
  for (const row of rows.results ?? []) {
    const key = String(row.key).slice(6)
    if (wanted.has(key)) byDate.set(key, JSON.parse(row.value))
  }
  const series = []
  const appMap = new Map()
  for (const date of [...wanted].sort()) {
    const day = byDate.get(date)
    if (!day) continue
    series.push({ date: day.date, gross: day.gross, net: day.net, units: day.units, grossUnits: day.grossUnits, refunds: day.refunds, refundUnits: day.refundUnits, tax: day.tax })
    for (const app of day.apps ?? []) {
      const current = appMap.get(app.appid) ?? { appid: app.appid, name: app.name, ...zero() }
      for (const key of Object.keys(zero())) current[key] += app[key] ?? 0
      appMap.set(app.appid, current)
    }
  }
  const totals = zero()
  for (const day of series) for (const key of Object.keys(totals)) totals[key] += day[key]
  for (const key of ['gross', 'net', 'refunds', 'tax']) totals[key] = round(totals[key])
  const apps = [...appMap.values()]
    .map((item) => {
      for (const key of ['gross', 'net', 'refunds', 'tax']) item[key] = round(item[key])
      return item
    })
    .sort((a, b) => b.gross - a.gross)
  return { days, dates: series.map((day) => day.date), series, apps, totals, expected: target.length, synced: series.length }
}

export async function steamRoute(env, url) {
  const path = url.pathname
  if (path.endsWith('/apps')) return { apps: await apps(env, url.searchParams.get('refresh') === '1') }
  if (path.endsWith('/builds')) {
    const list = (url.searchParams.get('appids') ?? '').split(',').map(Number).filter((v) => Number.isSafeInteger(v) && v > 0).slice(0, 16)
    const allowed = new Set((await apps(env)).map((a) => a.appid))
    if (list.some((id) => !allowed.has(id))) throw new HttpError(403, '应用未授权')
    const builds = {}, errors = []
    for (const appid of list) {
      try {
        builds[appid] = await cached(env, `builds:${appid}`, 60, async () => {
          const data = await partner(env, '/ISteamApps/GetAppBuilds/v1/', { appid, count: 5 })
          return array(data?.response?.builds).filter(Boolean).map((b) => ({ buildId: number(b.buildid ?? b.build_id), branch: b.branch ?? b.betakey ?? b.beta ?? 'public', createdAt: number(b.buildtime ?? b.timeupdated ?? b.timestamp), description: b.description ?? b.build_description ?? '' }))
        })
      } catch (error) { builds[appid] = []; errors.push(`App ${appid} ${error.message}`) }
    }
    return { builds, errors }
  }
  if (path.endsWith('/revenue-sync') || path.endsWith('/revenue-summary')) {
    const rawDays = Number(url.searchParams.get('days') ?? 30)
    const days = rawDays <= 0 ? 0 : Math.min(90, Math.max(1, Math.floor(rawDays)))
    if (path.endsWith('/revenue-sync')) {
      const rawBatch = Number(url.searchParams.get('batch') ?? 8)
      return revenueSync(env, days, Number.isFinite(rawBatch) ? Math.floor(rawBatch) : 8)
    }
    return revenueSummary(env, days)
  }
  if (path.endsWith('/revenue-dates')) {
    const mark = url.searchParams.get('mark') ?? '0'
    if (!/^\d{1,30}$/.test(mark)) throw new HttpError(400, '分页参数无效')
    return cached(env, `dates:${mark}`, 300, async () => {
      const data = await partner(env, '/IPartnerFinancialsService/GetChangedDatesForPartner/v001/', { highwatermark: mark }, true)
      const dates = array(data?.response?.dates).map(String)
      if (!dates.every((v) => /^\d{4}[-/]\d{2}[-/]\d{2}$/.test(v))) throw new HttpError(502, 'Steamworks 日期格式错误')
      const next = data?.response?.highwatermark ?? data?.response?.max_id
      return { dates, next: dates.length && next !== undefined && String(next) !== mark ? String(next) : null }
    })
  }
  if (path.endsWith('/revenue-day')) {
    const date = url.searchParams.get('date') ?? ''
    if (!/^\d{4}[-/]\d{2}[-/]\d{2}$/.test(date)) throw new HttpError(400, '日期参数无效')
    return salesDay(env, date)
  }
  const appid = Number(url.searchParams.get('appid'))
  if (!Number.isSafeInteger(appid) || appid <= 0) throw new HttpError(400, '缺少有效 AppID')
  if (!(await apps(env)).some((a) => a.appid === appid)) throw new HttpError(403, '应用未授权')
  if (path.endsWith('/wishlist')) {
    const rawDays = Number(url.searchParams.get('days') ?? 7)
    if (!Number.isSafeInteger(rawDays) || rawDays < 1 || rawDays > 14) throw new HttpError(400, '天数参数无效')
    return cached(env, `wishlist:${appid}:${rawDays}`, 600, async () => {
      const series = []
      for (let index = rawDays - 1; index >= 0; index--) {
        const date = new Date(); date.setUTCDate(date.getUTCDate() - index)
        const day = date.toISOString().slice(0, 10)
        const data = await partner(env, '/IPartnerFinancialsService/GetAppWishlistReporting/v001/', { appid, date: day }, true)
        const s = data?.response?.wishlist_summary ?? {}
        series.push({ date: day, adds: number(s.wishlist_adds), deletes: number(s.wishlist_deletes), purchases: number(s.wishlist_purchases), gifts: number(s.wishlist_gifts) })
      }
      const totals = { adds: 0, deletes: 0, purchases: 0, gifts: 0 }
      for (const day of series) Object.keys(totals).forEach((key) => { totals[key] += day[key] })
      return { appid, days: rawDays, series, totals }
    })
  }
  if (path.endsWith('/dlc')) {
    return cached(env, `dlc:${appid}`, 900, async () => {
      let response
      try { response = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=basic`, { signal: AbortSignal.timeout(12000) }) }
      catch { throw new HttpError(502, 'Steam 商店请求超时或不可达') }
      if (!response.ok) throw new HttpError(502, 'Steam 商店暂不可用')
      const data = await response.json()
      const entry = data[String(appid)]
      return { appid, available: Boolean(entry?.success), dlc: array(entry?.data?.dlc).map(Number).filter((v) => v > 0) }
    })
  }
  throw new HttpError(404, '接口不存在')
}
