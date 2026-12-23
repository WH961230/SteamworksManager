import { AlertTriangle, Loader2 } from 'lucide-react'
import type { RevenueReport } from '../../lib/steamworks'
import { money, num } from '../../lib/format'
import { AreaChart } from '../../components/charts'
import { SectionHeading } from '../../components/ui'

export function RevenuePanel({
  days,
  onDays,
  report,
  loading,
  error,
  onRetry,
}: {
  days: number
  onDays: (days: number) => void
  report: RevenueReport | null
  loading: boolean
  error: string | null
  onRetry: () => void
}) {
  return (
    <section className="rise panel panel-interactive card-sweep p-4 sm:p-5" style={{ animationDelay: '90ms' }}>
      <SectionHeading
        title="收入 · IPartnerFinancialsService"
        hint="按太平洋时间结算的每日数据；上调历史日期会得到修正后的值"
        action={
          <div className="flex items-center gap-1 rounded-xl border border-white/6 bg-black/25 p-1">
            {[7, 30, 90].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onDays(item)}
                className="tab"
                data-active={days === item}
              >
                {item} 天
              </button>
            ))}
          </div>
        }
      />

      {error ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-rose-400/25 bg-rose-400/10 px-3.5 py-3 text-[11.5px] text-rose-200">
          <AlertTriangle size={14} />
          <span className="min-w-0 flex-1">{error}</span>
          <button type="button" onClick={onRetry} className="btn btn-ghost h-8 text-[11px]">
            重试
          </button>
        </div>
      ) : loading && !report ? (
        <div className="mt-4 grid h-[230px] place-items-center rounded-xl border border-white/6 bg-black/20 text-[11.5px] text-faint">
          <span className="inline-flex items-center gap-2">
            <Loader2 size={14} className="animate-spin" />
            正在逐日拉取结算数据（首次较慢）…
          </span>
        </div>
      ) : report && report.series.length > 0 ? (
        <>
          <div className="mt-4 flex flex-wrap items-end gap-6">
            <div>
              <div className="text-[10.5px] text-faint">毛收入</div>
              <div className="mt-0.5 font-display text-[24px] font-semibold text-white tabular">
                {money(report.totals.gross)}
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-faint">净收入</div>
              <div className="mt-0.5 text-[16px] font-semibold text-mint-400 tabular">
                {money(report.totals.net)}
              </div>
            </div>
            <div>
              <div className="text-[10.5px] text-faint">净销量</div>
              <div className="mt-0.5 text-[16px] font-semibold text-slate-200 tabular">
                {num(report.totals.units)}
              </div>
            </div>
            <div className="ml-auto text-[10.5px] text-faint tabular">
              {report.dates[0]} → {report.dates[report.dates.length - 1]}
            </div>
          </div>

          <div className="mt-3">
            <AreaChart
              series={[
                { name: '毛收入', color: '#4ddcb0', data: report.series.map((item) => item.gross) },
              ]}
              labels={report.series.map((item) => item.date.slice(5))}
              height={210}
            />
          </div>

          {report.apps.length > 0 && (
            <div className="mt-3 space-y-1.5 border-t border-white/6 pt-3">
              {report.apps.slice(0, 6).map((entry) => (
                <div key={entry.appid} className="flex items-center gap-3 text-[11.5px] text-muted">
                  <span className="w-[64px] shrink-0 font-mono text-[10px] text-faint tabular">
                    {entry.appid || '—'}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-slate-200">{entry.name}</span>
                  <span className="tabular text-slate-200">{money(entry.gross)}</span>
                  <span className="w-[70px] shrink-0 text-right text-[10.5px] text-faint tabular">
                    {num(entry.units)} 份
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="mt-4 grid h-[160px] place-items-center rounded-xl border border-white/6 bg-black/20 text-center text-[11.5px] text-faint">
          该时间段内没有结算数据
        </div>
      )}
    </section>
  )
}