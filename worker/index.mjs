import { validWorkspace, EMPTY_WORKSPACE } from '../shared/workspace.mjs'
import { apps, HttpError, steamRoute } from './steam.mjs'

const SESSION = '__Host-projectmanager_session'
const STATE = '__Host-projectmanager_oauth'
const TTL = 8 * 60 * 60 * 1000
const token = () => `${crypto.randomUUID()}${crypto.randomUUID()}`
const cookie = (name, value, seconds) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`
const cookies = (request) => Object.fromEntries((request.headers.get('Cookie') ?? '').split(';').map((v) => v.trim().split('=')))
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const redirect = (location, setCookie) => new Response(null, { status: 302, headers: { Location: location, ...(setCookie ? { 'Set-Cookie': setCookie } : {}), 'Cache-Control': 'no-store' } })

async function body(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw new HttpError(415, '需要 JSON 请求')
  const reader = request.body?.getReader()
  if (!reader) throw new HttpError(400, '缺少请求体')
  const chunks = []
  let length = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    length += value.byteLength
    if (length > 2 * 1024 * 1024) { await reader.cancel(); throw new HttpError(413, '工作区超过 2 MB 上限') }
    chunks.push(value)
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  try { return JSON.parse(new TextDecoder().decode(bytes)) } catch { throw new HttpError(400, 'JSON 格式错误') }
}

const allowed = (env, userId, login) => {
  const id = String(env.ALLOWED_GITHUB_ID ?? '').trim()
  const name = String(env.ALLOWED_GITHUB_LOGIN ?? '').trim().toLowerCase()
  if (id && String(userId) === id) return true
  return Boolean(name) && String(login ?? '').toLowerCase() === name
}
const allowlistConfigured = (env) =>
  (/^\d+$/.test(String(env.ALLOWED_GITHUB_ID ?? '').trim())) ||
  /^[a-z\d](?:[a-z\d-]{0,38})$/i.test(String(env.ALLOWED_GITHUB_LOGIN ?? '').trim())

async function identity(request, env) {
  const sid = cookies(request)[SESSION]
  if (!sid || sid.length > 100) return null
  const row = await env.DB.prepare('SELECT * FROM sessions WHERE id = ? AND expires_at > ?').bind(sid, Date.now()).first()
  return row && allowed(env, row.user_id, row.login) ? row : null
}

async function rate(env, key, maximum) {
  const minute = Math.floor(Date.now() / 60000)
  const row = await env.DB.prepare('INSERT INTO rate_limits(key, bucket, count) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET bucket=excluded.bucket, count=CASE WHEN rate_limits.bucket=excluded.bucket THEN rate_limits.count+1 ELSE 1 END RETURNING count').bind(key, minute).first()
  if (row.count > maximum) throw new HttpError(429, '请求过于频繁，请一分钟后重试')
}

async function github(url, init) {
  let response
  try { response = await fetch(url, { ...init, signal: AbortSignal.timeout(15000) }) }
  catch (error) {
    throw new HttpError(502, `GitHub 登录服务暂不可用 [${error?.name}: ${error?.message}]`)
  }
  if (!response.ok) {
    throw new HttpError(502, `GitHub 登录验证失败 (${response.status})`)
  }
  return response.json()
}

async function oauth(request, env, url) {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !allowlistConfigured(env)) throw new HttpError(503, '尚未配置 GitHub 登录和账号白名单')
  const callback = `${url.origin}/api/auth/callback`
  if (url.pathname === '/api/auth/login') {
    await rate(env, `login:${request.headers.get('CF-Connecting-IP') ?? 'local'}`, 15)
    const state = token()
    await env.DB.prepare('INSERT INTO oauth_states(id, expires_at) VALUES (?, ?)').bind(state, Date.now() + 10 * 60000).run()
    const target = new URL('https://github.com/login/oauth/authorize')
    target.searchParams.set('client_id', env.GITHUB_CLIENT_ID)
    target.searchParams.set('redirect_uri', callback)
    target.searchParams.set('state', state)
    // No repository permissions are requested.
    return redirect(target.toString(), cookie(STATE, state, 600))
  }
  const state = url.searchParams.get('state')
  if (!state || state !== cookies(request)[STATE]) throw new HttpError(403, '登录校验失败，请重新登录')
  const row = await env.DB.prepare('DELETE FROM oauth_states WHERE id = ? AND expires_at > ? RETURNING id').bind(state, Date.now()).first()
  if (!row || !url.searchParams.get('code')) throw new HttpError(403, '登录请求已失效或被取消')
  const result = await github('https://github.com/login/oauth/access_token', {
    method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'ProjectManager' },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code: url.searchParams.get('code'), redirect_uri: callback }),
  })
  if (!result.access_token) throw new HttpError(403, 'GitHub 未授权登录，请重试')
  const user = await github('https://api.github.com/user', { headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${result.access_token}`, 'User-Agent': 'ProjectManager' } })
  // No repository permissions are requested; only the public profile is read.
  if (!allowed(env, user.id, user.login)) throw new HttpError(403, '这个 GitHub 账号没有访问权限')
  const sid = token()
  await env.DB.prepare('INSERT INTO sessions(id, user_id, login, expires_at) VALUES (?, ?, ?, ?)').bind(sid, String(user.id), user.login, Date.now() + TTL).run()
  const response = redirect('/', cookie(SESSION, sid, TTL / 1000))
  response.headers.append('Set-Cookie', cookie(STATE, '', 0))
  return response
}

const sessionPayload = (env, login, count = 0) => ({
  persona: env.WORKSPACE_NAME || login || '个人工作区', steamId: 'cloud-workspace', level: count,
  demo: false, mode: 'steamworks', hasFinancial: Boolean(env.STEAMWORKS_FINANCIAL_KEY), keyMasked: env.STEAMWORKS_PUBLISHER_KEY ? 'Cloudflare Secret' : '尚未配置',
})

async function route(request, env) {
  const url = new URL(request.url)
  if (url.pathname === '/api/config') return json({ cloud: true })
  if (url.pathname === '/api/health') return json({ ok: true, cloud: true })
  if (url.pathname === '/api/debug/steam-test') {
    const started = Date.now()
    try {
      const probe = await fetch('https://partner.steam-api.com/ISteamApps/GetAppList/v2/', { signal: AbortSignal.timeout(15000) })
      const keyUrl = new URL('https://partner.steam-api.com/ISteamApps/GetPartnerAppListForWebAPIKey/v2/')
      keyUrl.searchParams.set('key', env.STEAMWORKS_PUBLISHER_KEY ?? '')
      const keyProbe = await fetch(keyUrl, { signal: AbortSignal.timeout(20000) })
      const keyBody = await keyProbe.text()
      return json({
        reachable: probe.status, ms: Date.now() - started,
        hasKey: Boolean(env.STEAMWORKS_PUBLISHER_KEY), keyStatus: keyProbe.status, keyBytes: keyBody.length,
      })
    } catch (error) {
      return json({ ok: false, error: `${error?.name}: ${error?.message}`, ms: Date.now() - started })
    }
  }
  if (!url.pathname.startsWith('/api/')) {
    if (!['GET', 'HEAD'].includes(request.method)) throw new HttpError(405, '请求方法不支持')
    return env.ASSETS.fetch(request)
  }
  if (!env.DB) throw new HttpError(503, '尚未绑定 D1 数据库')
  if (!['GET', 'HEAD'].includes(request.method)) {
    if (request.headers.get('Origin') !== url.origin) throw new HttpError(403, '请求来源校验失败')
  }
  if (['/api/auth/login', '/api/auth/callback'].includes(url.pathname)) {
    if (request.method !== 'GET') throw new HttpError(405, '请求方法不支持')
    return oauth(request, env, url)
  }
  const user = await identity(request, env)
  if (url.pathname === '/api/auth/status' && request.method === 'GET') return json({ authenticated: Boolean(user), login: user?.login })
  if (!user) throw new HttpError(401, '请先使用授权的 GitHub 账号登录')
  await rate(env, `user:${user.user_id}`, 300)
  if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
    await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(user.id).run()
    return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Set-Cookie': cookie(SESSION, '', 0) } })
  }
  if (url.pathname === '/api/workspace') {
    if (request.method === 'GET') {
      const row = await env.DB.prepare('SELECT revision, value FROM workspace WHERE id = 1').first()
      return json(row ? { revision: row.revision, data: JSON.parse(row.value) } : { revision: 0, data: EMPTY_WORKSPACE })
    }
    if (request.method === 'PUT') {
      const input = await body(request)
      if (!Number.isSafeInteger(input.revision) || input.revision < 0 || !validWorkspace(input.data)) throw new HttpError(400, '工作区数据格式无效')
      const result = await env.DB.prepare('UPDATE workspace SET value = ?, revision = revision + 1, updated_at = ? WHERE id = 1 AND revision = ? RETURNING revision')
        .bind(JSON.stringify(input.data), new Date().toISOString(), input.revision).first()
      if (!result) throw new HttpError(409, '云端已被其他设备更新。请先导出当前修改，再重新载入云端数据')
      return json({ revision: result.revision })
    }
    throw new HttpError(405, '请求方法不支持')
  }
  if (url.pathname === '/api/steamworks/status' && request.method === 'GET') return json({ connected: Boolean(env.STEAMWORKS_PUBLISHER_KEY), session: sessionPayload(env, user.login) })
  if (url.pathname === '/api/steamworks/connect' && request.method === 'POST') {
    const input = await body(request)
    if (input.publisherKey || input.financialKey) throw new HttpError(400, '云端密钥请在 Cloudflare Secrets 配置，不通过网页提交')
    const list = await apps(env, true)
    return json({ session: sessionPayload(env, user.login, list.length) })
  }
  if (url.pathname === '/api/steamworks/disconnect' && request.method === 'POST') {
    // Logout ends web access. Provider secrets are managed separately in Cloudflare.
    await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(user.id).run()
    return new Response('{"ok":true}', { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Set-Cookie': cookie(SESSION, '', 0) } })
  }
  if (request.method !== 'GET') throw new HttpError(405, '请求方法不支持')
  if (/^\/api\/steamworks\/(apps|builds|revenue-dates|revenue-day|revenue-sync|revenue-summary|wishlist|dlc)$/.test(url.pathname)) return json(await steamRoute(env, url))
  throw new HttpError(404, '接口不存在')
}

export default {
  async fetch(request, env) {
    let response
    try { response = await route(request, env) }
    catch (error) { response = json({ error: error instanceof HttpError ? error.message : '服务暂不可用，请检查数据库迁移与服务配置' }, error instanceof HttpError ? error.status : 500) }
    const headers = new Headers(response.headers)
    headers.set('X-Content-Type-Options', 'nosniff')
    headers.set('Referrer-Policy', 'same-origin')
    headers.set('X-Frame-Options', 'DENY')
    headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
  },
  async scheduled(_event, env) {
    const now = Date.now()
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
      env.DB.prepare('DELETE FROM oauth_states WHERE expires_at < ?').bind(now),
      env.DB.prepare('DELETE FROM api_cache WHERE expires_at < ?').bind(now),
      env.DB.prepare('DELETE FROM rate_limits WHERE bucket < ?').bind(Math.floor(now / 60000) - 60),
    ])
  },
}
