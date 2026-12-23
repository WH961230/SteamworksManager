import { ExternalLink, KeyRound, Wallet, DollarSign, ShoppingBag, Plug, ArrowRight, AlertCircle, CreditCard } from 'lucide-react'
import { useLiveWorkspace } from '../../lib/useLiveWorkspace'
import { money, num } from '../../lib/format'
import { getPaidOut } from '../../lib/settingsStore'
import { artBackground, buildDate, filterMainApps, typeLabel } from '../steamworks/meta'
import { SectionHeading } from '../../components/ui'
import { AreaChart, Sparkline } from '../../components/charts'

export function LiveOverview({
  hasFinancial,
  onOpenProject,
  onOpenSteamworks,
}: {
  hasFinancial: boolean
  onOpenProject: (id: string) => void
  onOpenSteamworks: () => void
}) {
  const { apps, builds, revenue, loading, error, refresh } = useLiveWorkspace(30, hasFinancial)

  const days = 30
  const totals = revenue?.totals ?? null
  const series = revenue?.series ?? []
  const dates = revenue?.dates ?? []
  const revenueByApp = new Map((revenue?.apps ?? []).map((a) => [a.appid, a]))

  // DLC、原声带等子模块隶属于主应用，不计为独立项目
  const mainApps = filterMainApps(apps)
  const subModuleCount = apps.length - mainApps.length

  const paidOutValue = getPaidOut()
  const cards = [
    {
      label: '独立项目',
      value: mainApps.length.toString(),
      hint: loading
        ? '读取中…'
        : subModuleCount > 0
          ? `${subModuleCount} 个 DLC 等子模块已归入所属作品，不计入项目数`
          : `${mainApps.length} 个项目 · DLC 等子模块不计入`,
      icon: Plug,
      spark: undefined as number[] | undefined,
    },
    {
      label: `近 ${days} 天毛收入`,
      value: totals ? money(Math.round(totals.gross)) : hasFinancial ? '—' : '未授权',
      hint: totals
        ? `净收入 ${money(Math.round(totals.net))}`
        : hasFinancial
          ? '读取中…'
          : '需要财务 API Key',
      icon: Wallet,
      spark: series.map((item) => item.gross),
    },
    {
      label: `近 ${days} 天净收入`,
      value: totals ? money(Math.round(totals.net)) : hasFinancial ? '—' : '未授权',
      hint: totals ? '扣除 Steam 分成与退款后到手' : '在连接弹窗添加财务 Key 后可读取',
      icon: DollarSign,
    },
    {
      label: `近 ${days} 天销量`,
      value: totals ? num(Math.round(totals.units)) : hasFinancial ? '—' : '未授权',
      hint: totals ? '按财务 API 净销量口径' : '需要财务 API Key',
      icon: ShoppingBag,
    },
    {
      label: '累计销售收入',
      value: totals ? money(Math.round((revenue?.apps ?? []).reduce((a, e) => a + e.gross, 0))) : '—',
      hint: '全部应用合并毛收入',
      icon: Wallet,
    },
    {
      label: '已打款金额',
      value: paidOutValue != null ? money(Math.round(paidOutValue)) : '—',
      hint: paidOutValue != null ? '本地维护（可在收入页编辑）' : '未设置',
      icon: CreditCard,
    },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center py-40 text-[11px] text-faint">
        <span className="flex items-center gap-2">
          <span className="size-4 animate-pulse rounded-full bg-white/6" /> 正在从 Steamworks 读取数据…
        </span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-400/25 bg-rose-400/10 p-6 text-[11px] text-rose-200">
        <span className="flex items-center gap-2">
          <AlertCircle size={13} className="text-rose-400" />
          加载失败：{error}
        </span>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={refresh} className="btn btn-ghost h-8 text-[10.5px]">
            <ArrowRight size={10} /> 重试
          </button>
          <button type="button" onClick={onOpenSteamworks} className="btn btn-ghost h-8 text-[10.5px]">
            返回 Steamworks 页
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <section className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10.5px] font-medium tracking-[0.18em] text-faint uppercase">
            STEAMWORKS · 实时数据
          </div>
          <h1 className="mt-1.5 font-display text-[27px] font-semibold tracking-tight text-white sm:text-[30px]">
            总览
          </h1>
          <p className="mt-1.5 text-[12.5px] text-muted">
            数据来自 Steamworks 官方 Web API · 密钥仅保存在本机服务内存
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={refresh} className="btn btn-ghost h-9">
            <KeyRound size={13.5} />
            刷新数据
          </button>
          <button type="button" onClick={onOpenSteamworks} className="btn btn-primary h-9">
            <Plug size={13.5} />
            前往 Steamworks
          </button>
        </div>
      </section>

      {!hasFinancial && (
        <section className="rise panel panel-interactive card-sweep flex flex-wrap items-center gap-3 p-3.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-400/12 text-amber-300">
            <AlertCircle size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-medium text-fg">尚未配置财务 API Key</div>
            <div className="mt-0.5 text-[11px] leading-relaxed text-faint">
              应用与构建可正常读取；收入、销量与愿望单需要 Financial API Group 的专属密钥。
            </div>
          </div>
          <button type="button" onClick={onOpenSteamworks} className="btn btn-ghost h-8 text-[11.5px]">
            前往配置
            <ArrowRight size={12} />
          </button>
        </section>
      )}

      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((item, index) => (
          <div key={item.label} className="panel panel-interactive card-sweep p-4 rise" style={{ animationDelay: `${40 + index * 50}ms` }}>
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] text-muted">{item.label}</span>
              <span className="grid size-7 place-items-center rounded-lg bg-white/5 text-brand-300">
                <item.icon size={12.5} />
              </span>
            </div>
            <div className="mt-2.5 flex items-end gap-2">
              <span className="font-display text-[23px] font-semibold leading-none text-white tabular">
                {item.value}
              </span>
              {item.spark && item.spark.length > 1 && (
                <div className="ml-2 h-5 w-[48px] shrink-0 opacity-80">
                  <Sparkline data={item.spark} color="#4ddcb0" height={20} />
                </div>
              )}
            </div>
            <div className="mt-1 truncate text-[10px] text-faint">{item.hint}</div>
          </div>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionHeading title="收入趋势" hint={`近 ${days} 天合并毛收入`} />
          </div>
          {totals && series.length > 0 ? (
            <div className="mt-4">
              <AreaChart
                series={[{ name: '毛收入', color: '#66b8ef', data: series.map((item) => item.gross) }]}
                labels={dates}
                height={216}
              />
            </div>
          ) : (
            <div className="mt-4 grid place-items-center gap-1 py-24 text-center text-[11.5px] text-faint">
              <span className="text-[12.5px] text-slate-300">
                {hasFinancial ? '暂无收入数据' : '需要财务 API Key'}
              </span>
              <span>
                {hasFinancial
                  ? '该时间段内没有结算记录'
                  : '在连接弹窗添加财务 Key 后，这里会显示每日收入趋势'}
              </span>
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              { label: '毛收入', value: totals ? money(Math.round(totals.gross)) : '—', tone: 'text-white' },
              { label: '净收入', value: totals ? money(Math.round(totals.net)) : '—', tone: 'text-mint-400' },
              { label: '销量', value: totals ? num(Math.round(totals.units)) : '—', tone: 'text-white' },
            ].map((item) => (
              <div key={item.label} className="panel-quiet px-3 py-2">
                <div className="text-[9.5px] text-faint">{item.label}</div>
                <div className={`mt-1 text-[12.5px] font-medium tabular ${item.tone}`}>{item.value}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading
            title="应用列表"
            hint={`${mainApps.length} 个项目${subModuleCount ? ` + ${subModuleCount} 个子模块` : ''} · 点击查看构建与收入详情`}
            action={
              <button type="button" onClick={onOpenSteamworks} className="link-quiet text-[10.5px]">
                全部 <ExternalLink size={10} />
              </button>
            }
          />
          <div className="mt-3 space-y-1.5">
            {apps.length === 0 ? (
              <div className="py-12 text-center text-[11px] text-faint">
                该密钥下暂无应用。请到 Steamworks →「用户与权限」→「群组」，打开群组并在应用列表里勾选你的 App。
              </div>
            ) : (
              apps.map((app) => {
                const appRevenue = revenueByApp.get(app.appid)
                const appBuilds = builds[app.appid] ?? []
                const latest = appBuilds[0]
                return (
                  <button
                    key={app.appid}
                    type="button"
                    onClick={() => onOpenProject(String(app.appid))}
                    className="group flex w-full items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5 text-left transition hover:border-white/12 hover:bg-white/[0.045]"
                  >
                    <div
                      className="size-9 shrink-0 rounded-lg"
                      style={{ background: artBackground(app.appid) }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[12px] font-medium text-slate-100">
                          {app.name}
                        </span>
                        <span className="shrink-0 rounded border border-white/8 px-1.5 py-0.5 text-[9px] text-faint">
                          {typeLabel(app.type)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-faint">
                        <span className="tabular">AppID {app.appid}</span>
                        <span>·</span>
                        <span>{appBuilds.length} 个构建</span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-[11px] font-medium text-slate-200 tabular">
                        {appRevenue ? money(Math.round(appRevenue.gross)) : '—'}
                      </div>
                      <div className="mt-0.5 text-[9px] text-faint">
                        {latest ? `${buildDate(latest.createdAt)} · #${latest.buildId}` : '无构建'}
                      </div>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
