import { ArrowUpRight, ChevronDown, Loader2, RefreshCw } from 'lucide-react'
import type { SteamBuild, SteamworksApp, WishlistReport } from '../../lib/steamworks'
import { money, num } from '../../lib/format'
import { Sparkline } from '../../components/charts'
import { artBackground, buildDate, relative, typeLabel } from './meta'

export type WishlistState = { loading: boolean; data?: WishlistReport; error?: string }

export function AppRow({
  app,
  builds,
  buildsLoading,
  revenue,
  expanded,
  hasFinancial,
  wishlist,
  onToggle,
  onRefreshWishlist,
}: {
  app: SteamworksApp
  builds: SteamBuild[]
  buildsLoading: boolean
  revenue?: number
  expanded: boolean
  hasFinancial: boolean
  wishlist?: WishlistState
  onToggle: () => void
  onRefreshWishlist: () => void
}) {
  const latest = builds[0]

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-white/[0.025]"
      >
        <span
          className="grid size-9 shrink-0 place-items-center rounded-lg text-[10px] font-semibold text-white/80"
          style={{ background: artBackground(app.appid) }}
        >
          {app.appid % 1000}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[12.5px] font-medium text-slate-100">{app.name}</span>
            <span className="chip shrink-0 !py-0 !text-[9.5px]">{typeLabel(app.type)}</span>
          </span>
          <span className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-faint tabular">
            {app.appid}
            {latest && (
              <span className="font-sans">
                · 最新构建 #{latest.buildId} · {buildDate(latest.createdAt)}
              </span>
            )}
            {buildsLoading && !latest && <span className="font-sans">· 构建读取中</span>}
          </span>
        </span>
        <span className="hidden w-[104px] shrink-0 text-right text-[11.5px] tabular sm:block">
          {revenue === undefined ? (
            <span className="text-faint">—</span>
          ) : (
            <span className="text-mint-400">{money(revenue)}</span>
          )}
        </span>
        <span className="hidden w-[76px] shrink-0 text-right text-[10.5px] text-faint sm:block">
          {latest ? relative(latest.createdAt) : buildsLoading ? '读取中' : '无构建'}
        </span>
        <a
          href={`https://partner.steampowered.com/app/${app.appid}/`}
          target="_blank"
          rel="noreferrer"
          onClick={(event) => event.stopPropagation()}
          className="hidden size-7 shrink-0 place-items-center rounded-lg text-faint transition hover:bg-white/6 hover:text-brand-200 sm:grid"
          aria-label="在 Steamworks 打开"
          title="在 Steamworks 打开"
        >
          <ArrowUpRight size={13} />
        </a>
        <ChevronDown
          size={14}
          className={`shrink-0 text-faint transition ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <div className="fade grid gap-3 border-t border-white/5 bg-black/25 px-4 py-3 sm:grid-cols-2">
          <div>
            <div className="text-[10px] tracking-[0.16em] text-faint uppercase">构建历史</div>
            {builds.length === 0 ? (
              <div className="mt-2 text-[11px] text-faint">
                {buildsLoading ? '读取中…' : '没有可读取的构建记录'}
              </div>
            ) : (
              <div className="mt-2 space-y-1.5">
                {builds.map((build) => (
                  <div
                    key={`${build.buildId}-${build.branch}`}
                    className="flex items-center gap-2 rounded-lg border border-white/6 bg-white/[0.02] px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="font-mono text-[10px] text-brand-200 tabular">
                      #{build.buildId}
                    </span>
                    <span className="chip !py-0 !text-[9.5px]">{build.branch}</span>
                    <span className="ml-auto text-[10px] text-faint tabular">
                      {buildDate(build.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] tracking-[0.16em] text-faint uppercase">
                近 7 天愿望单
              </span>
              {hasFinancial && (
                <button
                  type="button"
                  onClick={onRefreshWishlist}
                  className="inline-flex items-center gap-1 text-[10px] text-brand-300 hover:text-brand-200"
                >
                  <RefreshCw size={10} className={wishlist?.loading ? 'animate-spin' : ''} />
                  刷新
                </button>
              )}
            </div>
            {!hasFinancial ? (
              <div className="mt-2 text-[11px] leading-relaxed text-faint">
                愿望单数据来自 IPartnerFinancialsService，需要财务 API Group 的密钥。
              </div>
            ) : wishlist?.error ? (
              <div className="mt-2 text-[11px] text-rose-300">{wishlist.error}</div>
            ) : !wishlist?.data ? (
              <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-faint">
                {wishlist?.loading && <Loader2 size={11} className="animate-spin" />}
                {wishlist?.loading ? '读取中…' : '展开后自动加载'}
              </div>
            ) : (
              <div className="mt-2 space-y-2">
                <div className="flex items-end gap-4">
                  <div>
                    <div className="text-[10px] text-faint">新增</div>
                    <div className="text-[15px] font-semibold text-slate-100 tabular">
                      {num(wishlist.data.totals.adds)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-faint">移除</div>
                    <div className="text-[15px] font-semibold text-slate-300 tabular">
                      {num(wishlist.data.totals.deletes)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-faint">转化</div>
                    <div className="text-[15px] font-semibold text-mint-400 tabular">
                      {num(wishlist.data.totals.purchases)}
                    </div>
                  </div>
                  <div className="ml-auto h-8 w-[92px] opacity-80">
                    <Sparkline
                      data={wishlist.data.series.map((item) => item.adds)}
                      color="#66b8ef"
                      height={32}
                    />
                  </div>
                </div>
                <div className="text-[10px] text-faint tabular">
                  {wishlist.data.series[0]?.date} →{' '}
                  {wishlist.data.series[wishlist.data.series.length - 1]?.date}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}