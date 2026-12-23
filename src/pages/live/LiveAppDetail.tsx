import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowLeft, Boxes, ChevronRight, DollarSign, ExternalLink, Heart, Loader2, Percent, RefreshCw } from 'lucide-react'
import type { SteamSession } from '../../types'
import {
  steamworks,
  type RevenueReport,
  type SteamBuild,
  type SteamworksApp,
  type WishlistReport,
} from '../../lib/steamworks'
import { money, num, percent } from '../../lib/format'
import { SectionHeading } from '../../components/ui'
import { artBackground, buildDate, relative, typeLabel } from '../steamworks/meta'
import { REFUND_RISK_RATE, isRefundRisk } from '../../lib/derive'

export function LiveAppDetail({
  session,
  appid,
  onBack,
  onOpenSteamworks,
  linkedDevProjects = [],
  onOpenDevProject,
  onOpenApp,
}: {
  session: SteamSession
  appid: number
  onBack: () => void
  onOpenSteamworks: () => void
  linkedDevProjects?: { id: string; title: string; progress: number; currentPhase: string }[]
  onOpenDevProject?: (id: string) => void
  onOpenApp?: (appid: number) => void
}) {
  const [app, setApp] = useState<SteamworksApp | null>(null)
  const [builds, setBuilds] = useState<SteamBuild[]>([])
  const [revenue, setRevenue] = useState<RevenueReport | null>(null)
  const [wishlist, setWishlist] = useState<WishlistReport | null>(null)
  const [dlcList, setDlcList] = useState<SteamworksApp[]>([])
  const [dlcTotal, setDlcTotal] = useState(0)
  const [dlcAvailable, setDlcAvailable] = useState(true)
  const [dlcChecked, setDlcChecked] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const apps = (await steamworks.apps()).apps
      const target = apps.find((a) => a.appid === appid) ?? null
      setApp(target)

      const buildPayload = await steamworks.builds([appid])
      setBuilds(buildPayload.builds[String(appid)] ?? [])

      // 读取 DLC 列表：来自 Steam 商店接口，单独失败不应拦住主页面
      try {
        const dlcReport = await steamworks.dlc(appid)
        const known = new Map(apps.map((a) => [a.appid, a]))
        const owned = dlcReport.dlc
          .map((id) => known.get(id))
          .filter((item): item is SteamworksApp => Boolean(item))
        setDlcList(owned.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN')))
        setDlcTotal(dlcReport.dlc.length)
        setDlcAvailable(dlcReport.available)
      } catch {
        setDlcAvailable(false)
      } finally {
        setDlcChecked(true)
      }

      if (session.hasFinancial) {
        const report = await steamworks.revenue(30)
        setRevenue(report)
        try {
          setWishlist(await steamworks.wishlist(appid))
        } catch {
          setWishlist(null)
        }
      } else {
        setRevenue(null)
        setWishlist(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取应用详情失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appid])

  const appRevenue = revenue?.apps.find((a) => a.appid === appid) ?? null
  const revenueByApp = new Map((revenue?.apps ?? []).map((a) => [a.appid, a]))
  const refundRate =
    appRevenue && appRevenue.grossUnits > 0
      ? (appRevenue.refundUnits / appRevenue.grossUnits) * 100
      : null
  const refundRisk = refundRate !== null && isRefundRisk(refundRate)
  const unauthorizedDlcCount = Math.max(0, dlcTotal - dlcList.length)

  if (loading) {
    return (
      <div className="flex items-center justify-center py-40 text-[11px] text-faint">
        <Loader2 size={16} className="animate-spin" />
        <span className="ml-2">正在读取应用详情…</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={onBack} className="link-quiet text-[11px]">
          <ArrowLeft size={12} /> 返回
        </button>
        <div className="rounded-xl border border-rose-400/25 bg-rose-400/10 p-6 text-[11px] text-rose-200">
          加载失败：{error}
          <button type="button" onClick={load} className="mt-3 link-quiet text-[10.5px]">
            <RefreshCw size={10} /> 重试
          </button>
        </div>
      </div>
    )
  }

  if (!app) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={onBack} className="link-quiet text-[11px]">
          <ArrowLeft size={12} /> 返回
        </button>
        <div className="panel grid place-items-center py-24 text-center text-[12.5px] text-faint">
          未找到 AppID {appid} 的应用
          <button type="button" onClick={onOpenSteamworks} className="btn btn-ghost mt-4 h-8">
            前往 Steamworks
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <section className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <button type="button" onClick={onBack} className="link-quiet mb-2 inline-flex text-[11px]">
            <ArrowLeft size={12} /> 返回应用列表
          </button>
          <div className="flex items-center gap-3">
            <div
              className="size-12 shrink-0 rounded-xl"
              style={{ background: artBackground(app.appid) }}
            />
            <div>
              <div className="text-[10.5px] font-medium tracking-[0.18em] text-faint uppercase">
                STEAMWORKS · AppID {app.appid}
              </div>
              <h1 className="mt-1 font-display text-[26px] font-semibold tracking-tight text-white sm:text-[29px]">
                {app.name}
              </h1>
            </div>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11.5px] text-muted">
            <span className="chip">{typeLabel(app.type)}</span>
            <span>·</span>
            <span>{builds.length} 个构建</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={load} className="btn btn-ghost h-9">
            <RefreshCw size={13.5} />
            刷新
          </button>
        </div>
      </section>

      {refundRisk && (
        <section className="rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 rise">
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={14} className="mt-0.5 shrink-0 text-rose-400" />
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-medium text-rose-200">退款风险提醒</div>
              <div className="mt-0.5 text-[11px] leading-relaxed text-faint">
                近 30 天退款率 {percent(refundRate ?? 0, 1)}，超过 {percent(REFUND_RISK_RATE)} 的风险阈值。
                建议排查游戏质量、性能优化与玩家反馈，或评估促销与差评应对策略。
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: '近 30 天毛收入',
            value: appRevenue ? money(Math.round(appRevenue.gross)) : '—',
            icon: DollarSign,
            tone: 'text-white',
            hint: '',
          },
          {
            label: '近 30 天净收入',
            value: appRevenue ? money(Math.round(appRevenue.net)) : '—',
            icon: DollarSign,
            tone: 'text-white',
            hint: '',
          },
          {
            label: '近 30 天销量',
            value: appRevenue ? num(appRevenue.units) : '—',
            icon: Boxes,
            tone: 'text-white',
            hint: '',
          },
          {
            label: '近 30 天退款率',
            value: refundRate !== null ? percent(refundRate, 1) : '—',
            icon: Percent,
            tone: refundRisk ? 'text-rose-400' : 'text-amber-300',
            hint: refundRisk
              ? `${percent(REFUND_RISK_RATE)}+ 风险`
              : '退款份数 ÷ 卖出份数',
          },
          {
            label: '愿望单净增（近 7 天）',
            value: wishlist ? `+${num(wishlist.totals.adds - wishlist.totals.deletes)}` : session.hasFinancial ? '—' : '未授权',
            icon: Heart,
            tone: 'text-white',
            hint: '',
          },
        ].map((card) => (
          <div
            key={card.label}
            className={`panel panel-interactive card-sweep p-4 rise ${
              card.tone === 'text-rose-400' ? 'border-rose-400/40 bg-rose-400/8' : ''
            }`}
          >
            <div className="flex items-center justify-between text-[10.5px] text-faint">
              <span>{card.label}</span>
              <card.icon size={13} className={card.tone === 'text-rose-400' ? 'text-rose-400' : 'text-brand-300'} />
            </div>
            <div className={`mt-2 truncate font-display text-[21px] font-semibold tabular ${card.tone}`}>
              {card.value}
            </div>
            {card.hint && <div className="mt-1 truncate text-[10px] text-faint">{card.hint}</div>}
          </div>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading title="构建历史" hint={`最近 ${builds.length} 个构建`} />
          <div className="mt-3 divide-y divide-white/5">
            {builds.length === 0 ? (
              <div className="py-12 text-center text-[11px] text-faint">
                暂无构建历史（或该 App 不在此密钥的构建权限内）
              </div>
            ) : (
              builds.map((build) => (
                <div key={build.buildId} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] font-medium text-slate-100 tabular">
                        #{build.buildId}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded border border-white/8 text-faint">
                        {build.branch}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[9.5px] text-faint">
                      {build.description || '无描述'}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[10.5px] text-slate-300">{buildDate(build.createdAt)}</div>
                    <div className="mt-0.5 text-[9px] text-faint">{relative(build.createdAt)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading
            title="愿望单"
            hint={session.hasFinancial ? '来自财务 API' : '需要财务 API 密钥'}
            action={
              <a
                href="https://partner.steampowered.com/"
                target="_blank"
                rel="noreferrer"
                className="link-quiet text-[10.5px]"
              >
                Steamworks <ExternalLink size={10} />
              </a>
            }
          />
          {!session.hasFinancial ? (
            <div className="mt-6 py-12 text-center text-[11px] text-faint">
              尚未配置财务 API 密钥，无法读取愿望单数据。
            </div>
          ) : !wishlist ? (
            <div className="mt-6 py-12 text-center text-[11px] text-faint">暂无愿望单数据</div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {[
                { label: '新增', value: wishlist.totals.adds, tone: 'text-mint-400' },
                { label: '移除', value: wishlist.totals.deletes, tone: 'text-rose-400' },
                { label: '购买', value: wishlist.totals.purchases, tone: 'text-slate-200' },
                { label: '赠送', value: wishlist.totals.gifts, tone: 'text-slate-200' },
              ].map((item) => (
                <div key={item.label} className="panel-quiet px-3 py-2.5">
                  <div className="text-[9.5px] text-faint">{item.label}</div>
                  <div className={`mt-1 text-[15px] font-semibold tabular ${item.tone}`}>
                    {num(item.value)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="panel panel-interactive card-sweep p-4 sm:p-5 rise">
        <SectionHeading
          title="DLC 与子模块"
          hint={
            dlcAvailable
              ? dlcList.length > 0
                ? `${dlcList.length} 个 DLC 归属于该作品${unauthorizedDlcCount > 0 ? ` · 另有 ${unauthorizedDlcCount} 个不在当前密钥权限内` : ''}`
                : '未发现归属于该作品的 DLC'
              : dlcChecked
                ? '商店页面不可用，无法读取 DLC 列表'
                : '正在从 Steam 商店读取 DLC 列表…'
          }
        />
        {!dlcChecked ? (
          <div className="mt-4 grid place-items-center gap-2 py-10 text-center text-[11px] text-faint">
            <Loader2 size={14} className="animate-spin" />
            正在读取 DLC 列表…
          </div>
        ) : dlcList.length === 0 ? (
          <div className="mt-4 py-10 text-center text-[11px] text-faint">
            {dlcAvailable ? '该项目没有 DLC 子模块' : '暂时无法读取该项目的 DLC 列表'}
          </div>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {dlcList.map((dlc) => {
              const dlcRevenue = revenueByApp.get(dlc.appid)
              return (
                <button
                  key={dlc.appid}
                  type="button"
                  onClick={() => onOpenApp?.(dlc.appid)}
                  className="group flex items-center gap-3 rounded-xl border border-white/6 bg-white/[0.02] px-3 py-2.5 text-left transition hover:border-white/12 hover:bg-white/[0.045]"
                >
                  <div
                    className="size-9 shrink-0 rounded-lg"
                    style={{ background: artBackground(dlc.appid) }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium text-slate-100">
                      {dlc.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-faint">
                      <span className="rounded border border-white/8 px-1 py-0.5 text-[9px]">
                        {typeLabel(dlc.type)}
                      </span>
                      <span className="tabular">AppID {dlc.appid}</span>
                      {dlcRevenue && (
                        <span className="tabular">· 近 30 天 {money(Math.round(dlcRevenue.gross))}</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight
                    size={12}
                    className="shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-brand-300"
                  />
                </button>
              )
            })}
          </div>
        )}
        {dlcChecked && unauthorizedDlcCount > 0 && (
          <div className="mt-3 border-t border-white/6 pt-2.5 text-[9.5px] text-faint">
            商店页面列出的 DLC 中有 {unauthorizedDlcCount}
            个不在当前 Publisher Key 的授权应用内，如需管理请到 Steamworks 群组勾选后重新连接。
          </div>
        )}
      </section>

      {linkedDevProjects.length > 0 && (
        <section className="panel p-4 sm:p-5 rise">
          <SectionHeading title="关联在研项目" hint="点击跳转查看在研开发进度" />
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {linkedDevProjects.map((dev) => (
              <button
                key={dev.id}
                type="button"
                onClick={() => onOpenDevProject?.(dev.id)}
                className="rounded-xl border border-white/6 bg-white/[0.02] p-3 text-left transition hover:bg-white/[0.05]"
              >
                <div className="truncate text-[11px] font-medium text-slate-200">{dev.title}</div>
                <div className="mt-1 flex items-center gap-1 text-[9.5px] text-faint">
                  <span className="rounded bg-white/[0.05] px-1 py-0.5 text-[9px] text-brand-300">
                    {dev.currentPhase}
                  </span>
                  <span className="text-slate-400">{dev.progress}%</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
