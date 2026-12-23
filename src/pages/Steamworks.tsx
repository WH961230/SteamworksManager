import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  DollarSign,
  ExternalLink,
  KeyRound,
  Loader2,
  Plug,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  TrendingUp,
  Unplug,
} from 'lucide-react'
import type { SteamSession } from '../types'
import {
  steamworks,
  type RevenueReport,
  type SteamBuild,
  type SteamworksApp,
} from '../lib/steamworks'
import { money, num } from '../lib/format'
import { SectionHeading } from '../components/ui'
import { toast } from '../lib/toast'
import { AppRow, type WishlistState } from './steamworks/AppRow'
import { RevenuePanel } from './steamworks/RevenuePanel'
import { relative, typeLabel } from './steamworks/meta'

export function Steamworks({
  session,
  onReconnect,
  onDisconnect,
  hasBackend,
}: {
  session: SteamSession
  onReconnect: () => void
  onDisconnect: () => void
  hasBackend: boolean
}) {
  const [apps, setApps] = useState<SteamworksApp[] | null>(null)
  const [appsLoading, setAppsLoading] = useState(false)
  const [appsError, setAppsError] = useState<string | null>(null)
  const [builds, setBuilds] = useState<Record<string, SteamBuild[]>>({})
  const [buildsLoading, setBuildsLoading] = useState(false)
  const [buildErrors, setBuildErrors] = useState<string[]>([])
  const [revenueDays, setRevenueDays] = useState(30)
  const [revenue, setRevenue] = useState<RevenueReport | null>(null)
  const [revenueLoading, setRevenueLoading] = useState(false)
  const [revenueError, setRevenueError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [expanded, setExpanded] = useState<number | null>(null)
  const [wishlists, setWishlists] = useState<Record<number, WishlistState>>({})

  const loadBuilds = useCallback(async (list: SteamworksApp[]) => {
    if (list.length === 0) return
    setBuildsLoading(true)
    try {
      const payload = await steamworks.builds(list.slice(0, 12).map((app) => app.appid))
      setBuilds(payload.builds)
      setBuildErrors(payload.errors ?? [])
    } catch (error) {
      setBuildErrors([error instanceof Error ? error.message : '构建读取失败'])
    } finally {
      setBuildsLoading(false)
    }
  }, [])

  const loadRevenue = useCallback(
    async (days: number) => {
      if (!session.hasFinancial) return
      setRevenueLoading(true)
      setRevenueError(null)
      try {
        setRevenue(await steamworks.revenue(days))
      } catch (error) {
        setRevenue(null)
        setRevenueError(error instanceof Error ? error.message : '收入读取失败')
      } finally {
        setRevenueLoading(false)
      }
    },
    [session.hasFinancial],
  )

  const loadApps = useCallback(
    async (refresh = false) => {
      setAppsLoading(true)
      setAppsError(null)
      try {
        const payload = await steamworks.apps(refresh)
        setApps(payload.apps)
        void loadBuilds(payload.apps)
      } catch (error) {
        setApps(null)
        setAppsError(error instanceof Error ? error.message : '无法读取 Steamworks 应用')
      } finally {
        setAppsLoading(false)
      }
    },
    [loadBuilds],
  )

  const loadWishlist = useCallback(
    async (appid: number) => {
      if (!session.hasFinancial) return
      setWishlists((current) => ({ ...current, [appid]: { loading: true } }))
      try {
        const data = await steamworks.wishlist(appid)
        setWishlists((current) => ({ ...current, [appid]: { loading: false, data } }))
      } catch (error) {
        setWishlists((current) => ({
          ...current,
          [appid]: {
            loading: false,
            error: error instanceof Error ? error.message : '愿望单读取失败',
          },
        }))
      }
    },
    [session.hasFinancial],
  )

  useEffect(() => {
    if (session.demo) return
    void loadApps()
  }, [loadApps, session.demo])

  useEffect(() => {
    if (session.demo || !session.hasFinancial) return
    void loadRevenue(revenueDays)
  }, [loadRevenue, revenueDays, session.demo, session.hasFinancial])

  const filtered = useMemo(() => {
    if (!apps) return []
    const keyword = search.trim().toLowerCase()
    return apps
      .filter((app) => typeFilter === 'all' || app.type === typeFilter)
      .filter(
        (app) =>
          keyword.length === 0 ||
          app.name.toLowerCase().includes(keyword) ||
          String(app.appid).includes(keyword),
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
  }, [apps, search, typeFilter])

  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const app of apps ?? []) counts.set(app.type, (counts.get(app.type) ?? 0) + 1)
    return counts
  }, [apps])

  const revenueByApp = useMemo(() => {
    const map = new Map<number, number>()
    for (const entry of revenue?.apps ?? []) map.set(entry.appid, entry.gross)
    return map
  }, [revenue])

  const latestBuild = useMemo(() => {
    let best: { appid: number; build: SteamBuild } | null = null
    for (const [appid, list] of Object.entries(builds)) {
      for (const build of list) {
        if (!best || build.createdAt > best.build.createdAt) best = { appid: Number(appid), build }
      }
    }
    return best
  }, [builds])

  const nameOf = (appid: number) => apps?.find((app) => app.appid === appid)?.name ?? `App ${appid}`

  const toggleApp = (appid: number) => {
    setExpanded((current) => (current === appid ? null : appid))
    if (session.hasFinancial && !wishlists[appid]?.data && !wishlists[appid]?.loading) {
      void loadWishlist(appid)
    }
  }

  if (session.demo) {
    return (
      <div className="space-y-5">
        <section className="rise">
          <div className="text-[10.5px] font-medium tracking-[0.18em] text-faint uppercase">
            STEAMWORKS · DEMO MODE
          </div>
          <h1 className="mt-1.5 font-display text-[27px] font-semibold tracking-tight text-white sm:text-[30px]">
            Steamworks
          </h1>
          <p className="mt-1.5 text-[12.5px] text-muted">
            当前是本地演示数据。连接 Publisher Web API Key 后，这里会列出你名下的全部应用、构建与财务数据。
          </p>
        </section>

        <section className="rise panel panel-interactive card-sweep p-6" style={{ animationDelay: '60ms' }}>
          <div className="flex flex-wrap items-start gap-4">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-300 to-brand-500 text-[#04121d]">
              <KeyRound size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-semibold text-fg">连接你的 Steamworks 账号</h2>
              <p className="mt-1 max-w-[560px] text-[12px] leading-relaxed text-muted">
                Valve 没有开放第三方网页登录，浏览器登录态（含 Steam Guard）无法被外部应用复用。正确做法是从
                Steamworks 生成 Publisher Web API Key，由本机服务端调用官方 API。
              </p>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {[
                  {
                    title: '应用与构建',
                    detail: 'GetPartnerAppListForWebAPIKey · GetAppBuilds · GetAppBetas',
                  },
                  {
                    title: '收入与愿望单',
                    detail: 'IPartnerFinancialsService（需 Financial API Group 密钥）',
                  },
                ].map((item) => (
                  <div key={item.title} className="rounded-xl border border-white/7 bg-white/[0.03] p-3">
                    <div className="text-[11.5px] font-medium text-slate-200">{item.title}</div>
                    <div className="mt-0.5 font-mono text-[10px] leading-relaxed text-faint">
                      {item.detail}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button type="button" onClick={onReconnect} className="btn btn-primary h-9">
                  <Plug size={14} />
                  去连接 Steamworks
                </button>
                <a
                  href="https://partner.steampowered.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost h-9"
                >
                  <ExternalLink size={13} />
                  打开 Steamworks
                </a>
                {!hasBackend && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-400">
                    <AlertTriangle size={12} />
                    本地服务未启动：先执行 npm run server
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <section className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10.5px] font-medium tracking-[0.18em] text-faint uppercase">
            STEAMWORKS · LIVE
          </div>
          <h1 className="mt-1.5 font-display text-[27px] font-semibold tracking-tight text-white sm:text-[30px]">
            Steamworks
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
            <span className="inline-flex items-center gap-1.5 text-mint-400">
              <span className="size-1.5 rounded-full bg-mint-400" />
              Publisher Key {session.keyMasked}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={12} className="text-brand-300" />
              {session.hasFinancial ? '财务 API 已连接' : '未配置财务 Key（收入不可用）'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadApps(true)
              if (session.hasFinancial) void loadRevenue(revenueDays)
              toast('正在重新拉取 Steamworks 数据')
            }}
            disabled={appsLoading}
            className="btn btn-ghost h-9 disabled:opacity-50"
          >
            <RefreshCw size={13.5} className={appsLoading ? 'animate-spin' : ''} />
            刷新
          </button>
          <button type="button" onClick={onDisconnect} className="btn btn-ghost h-9 text-rose-300">
            <Unplug size={13.5} />
            断开连接
          </button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: '授权应用',
            value: apps ? num(apps.length) : '—',
            hint: apps ? `${typeCounts.size} 种类型` : '正在读取',
            icon: Plug,
          },
          {
            label: '游戏 / DLC',
            value: apps
              ? `${num(typeCounts.get('game') ?? 0)} / ${num(typeCounts.get('dlc') ?? 0)}`
              : '—',
            hint: apps ? '按 app_type 统计' : '正在读取',
            icon: Star,
          },
          {
            label: '最近构建',
            value: latestBuild ? relative(latestBuild.build.createdAt) : '—',
            hint: latestBuild
              ? `${nameOf(latestBuild.appid)} · #${latestBuild.build.buildId}`
              : buildsLoading
                ? '正在读取构建历史'
                : '未获取到构建',
            icon: CalendarClock,
          },
          {
            label: `近 ${revenueDays} 天毛收入`,
            value: revenue ? money(revenue.totals.gross) : session.hasFinancial ? '读取中' : '未授权',
            hint: revenue
              ? `${num(revenue.totals.units)} 份净销量 · 覆盖 ${revenue.dates.length} 天`
              : session.hasFinancial
                ? revenueError
                  ? '读取失败，可重试'
                  : '正在汇总财务数据'
                : '需要 Financial API Key',
            icon: DollarSign,
          },
        ].map((card, index) => (
          <div
            key={card.label}
            className="rise panel panel-interactive card-sweep p-4"
            style={{ animationDelay: `${40 + index * 45}ms` }}
          >
            <div className="flex items-center justify-between text-[10.5px] text-faint">
              <span>{card.label}</span>
              <card.icon size={13} className="text-brand-300" />
            </div>
            <div className="mt-2 truncate font-display text-[21px] font-semibold text-white tabular">
              {card.value}
            </div>
            <div className="mt-1 truncate text-[10.5px] text-faint">{card.hint}</div>
          </div>
        ))}
      </section>

      {session.hasFinancial && (
        <RevenuePanel
          days={revenueDays}
          onDays={setRevenueDays}
          report={revenue}
          loading={revenueLoading}
          error={revenueError}
          onRetry={() => void loadRevenue(revenueDays)}
        />
      )}

      <section className="rise panel panel-interactive card-sweep overflow-hidden" style={{ animationDelay: '130ms' }}>
        <div className="flex flex-wrap items-center gap-3 border-b border-white/6 p-4">
          <SectionHeading
            title="应用列表"
            hint={
              apps
                ? `${apps.length} 个应用 · 已读取最近 ${Math.min(apps.length, 12)} 个的构建历史`
                : '正在从 partner.steam-api.com 读取'
            }
            className="min-w-0 flex-1"
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex items-center">
              <Search size={12} className="pointer-events-none absolute left-2.5 text-faint" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="搜索名称或 AppID"
                className="h-8 w-[190px] rounded-lg border border-white/8 bg-white/[0.035] pl-7 pr-2.5 text-[11.5px] text-fg outline-none transition placeholder:text-faint focus:border-brand-400/40"
              />
            </label>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              className="h-8 appearance-none rounded-lg border border-white/8 bg-white/[0.035] px-2.5 text-[11px] text-slate-300 outline-none transition hover:border-white/16 focus:border-brand-400/40"
            >
              <option value="all">全部类型</option>
              {[...typeCounts.entries()].map(([type, count]) => (
                <option key={type} value={type}>
                  {typeLabel(type)}（{count}）
                </option>
              ))}
            </select>
          </div>
        </div>

        {appsError && (
          <div className="m-4 flex flex-wrap items-center gap-3 rounded-xl border border-rose-400/25 bg-rose-400/10 px-3.5 py-3 text-[11.5px] text-rose-200">
            <AlertTriangle size={14} />
            <span className="min-w-0 flex-1">{appsError}</span>
            <button
              type="button"
              onClick={() => void loadApps()}
              className="btn btn-ghost h-8 text-[11px]"
            >
              重试
            </button>
          </div>
        )}

        {appsLoading && !apps ? (
          <div className="grid place-items-center gap-2 py-20 text-[11.5px] text-faint">
            <Loader2 size={16} className="animate-spin" />
            正在验证密钥并读取应用
          </div>
        ) : filtered.length === 0 ? (
          <div className="grid place-items-center gap-1 py-16 text-center text-[11.5px] text-faint">
            <span className="text-[12.5px] text-slate-300">
              {apps && apps.length > 0 ? '没有匹配的应用' : '该密钥下没有应用'}
            </span>
            {apps && apps.length > 0 && <span>换个关键词，或切换类型筛选</span>}
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filtered.map((app) => (
              <AppRow
                key={app.appid}
                app={app}
                builds={builds[app.appid] ?? []}
                buildsLoading={buildsLoading}
                revenue={revenueByApp.get(app.appid)}
                expanded={expanded === app.appid}
                hasFinancial={session.hasFinancial}
                wishlist={wishlists[app.appid]}
                onToggle={() => toggleApp(app.appid)}
                onRefreshWishlist={() => void loadWishlist(app.appid)}
              />
            ))}
          </div>
        )}

        {buildErrors.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-white/6 px-4 py-2.5 text-[10.5px] text-amber-300">
            <AlertTriangle size={12} />
            {buildErrors.length} 个应用的构建读取失败：{buildErrors[0]}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/6 px-4 py-2.5 text-[10px] text-faint">
          <span className="inline-flex items-center gap-1.5">
            <TrendingUp size={11} />
            数据来自 Steamworks 官方 Web API · 密钥由个人后端托管
          </span>
          <a
            href="https://partner.steampowered.com/nav_games.php"
            target="_blank"
            rel="noreferrer"
            className="link-quiet !text-[10.5px]"
          >
            打开 Steamworks 应用列表 <ExternalLink size={10} />
          </a>
        </div>
      </section>

      {!hasBackend && (
        <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 px-3.5 py-2.5 text-[11px] text-amber-100">
          本地服务未响应：先运行
          <code className="mx-1 rounded bg-black/35 px-1">npm run server</code>
          ，再刷新本页。
        </div>
      )}
      <div className="px-1 text-[10px] text-faint">
        提示：收入区间与 Steamworks 后台「报告与付款」口径一致；开发进度与里程碑不在 Steamworks API
        内，仍在「项目」页由本地维护。
      </div>
    </div>
  )
}