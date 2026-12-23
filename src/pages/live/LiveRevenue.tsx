import { useMemo, useState } from 'react'
import { ExternalLink, KeyRound, Plug, ArrowRight, Wallet, AlertCircle, CreditCard } from 'lucide-react'
import { useLiveWorkspace } from '../../lib/useLiveWorkspace'
import { num, percent } from '../../lib/format'
import { isRefundRisk } from '../../lib/derive'
import { getPaidOut, setPaidOut } from '../../lib/settingsStore'
import { useCurrency, formatPrice, convert } from '../../lib/currency'
import { CurrencyToggle, SalesMetrics } from '../../components/SalesMetrics'
import { artBackground } from '../steamworks/meta'
import { SectionHeading } from '../../components/ui'
import { AreaChart } from '../../components/charts'

const RANGES = [
  { key: 7, label: '7 天' },
  { key: 30, label: '30 天' },
  { key: 90, label: '90 天' },
  { key: 0, label: '全部' },
] as const

export function LiveRevenue({
  hasFinancial,
  onOpenProject,
  onOpenSteamworks,
}: {
  hasFinancial: boolean
  onOpenProject: (id: string) => void
  onOpenSteamworks: () => void
}) {
  const [range, setRange] = useState(30)
  const { revenue, loading, error, refresh } = useLiveWorkspace(range, hasFinancial)

  const totals = revenue?.totals ?? null
  const series = revenue?.series ?? []
  const dates = revenue?.dates ?? []
  const apps = revenue?.apps ?? []

  const months = useMemo(() => {
    const map = new Map<
      string,
      {
        month: string
        gross: number
        net: number
        tax: number
        refunds: number
        grossUnits: number
        refundUnits: number
        netUnits: number
      }
    >()
    for (const day of series) {
      const month = day.date.slice(0, 7)
      const entry =
        map.get(month) ?? {
          month,
          gross: 0,
          net: 0,
          tax: 0,
          refunds: 0,
          grossUnits: 0,
          refundUnits: 0,
          netUnits: 0,
        }
      entry.gross += day.gross
      entry.net += day.net
      entry.tax += day.tax
      entry.refunds += day.refunds
      entry.grossUnits += day.grossUnits
      entry.refundUnits += day.refundUnits
      entry.netUnits += day.units
      map.set(month, entry)
    }
    return [...map.values()].sort((a, b) => b.month.localeCompare(a.month))
  }, [series])
  const totalGross = apps.reduce((acc, entry) => acc + entry.gross, 0)
  const [paidOut, setPaidOutValue] = useState<number | null>(() => getPaidOut())
  const { currency, rate, setCurrency, setRate } = useCurrency()

  const editPaidOut = () => {
    const input = window.prompt('输入已打款金额（USD，留空则清除）', paidOut != null ? String(paidOut) : '')
    if (input == null) return
    const trimmed = input.trim()
    if (trimmed === '') {
      setPaidOut(null)
      setPaidOutValue(null)
      return
    }
    const value = Number(trimmed.replace(/[,$\s]/g, ''))
    if (!Number.isFinite(value) || value < 0) return
    setPaidOut(value)
    setPaidOutValue(value)
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-40 text-center text-[11px] text-faint">
        <span className="flex items-center gap-2">
          <span className="size-4 animate-pulse rounded-full bg-white/6" />
          {range === 0 ? '正在汇总全部历史数据…' : '正在从 Steamworks 读取收入数据…'}
        </span>
        {range === 0 && (
          <span className="text-[10px] text-faint/80">
            需要逐日拉取 Steam 财务记录，首次可能要 1–3 分钟，完成后会缓存 30 分钟
          </span>
        )}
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
            STEAMWORKS · 实时收入
          </div>
          <h1 className="mt-1.5 font-display text-[27px] font-semibold tracking-tight text-white sm:text-[30px]">
            收入分析
          </h1>
          <p className="mt-1.5 text-[12.5px] text-muted">
            来自 Steamworks 官方 Web API 的真实结算数据 · 密钥仅保存在本机服务内存
          </p>
        </div>
        <div className="flex items-center gap-2">
          <CurrencyToggle
            currency={currency}
            rate={rate}
            onCurrency={setCurrency}
            onRate={setRate}
          />
          <div className="flex items-center gap-1 rounded-xl border border-white/7 bg-black/25 p-1">
            {RANGES.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setRange(option.key)}
                className="tab"
                data-active={range === option.key}
              >
                {option.label}
              </button>
            ))}
          </div>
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
              收入、销量与退款数据需要 Financial API Group 的专属密钥。重新连接时在「财务 API Key」栏填入即可。
            </div>
          </div>
          <button type="button" onClick={onOpenSteamworks} className="btn btn-ghost h-8 text-[11.5px]">
            前往配置
            <ArrowRight size={12} />
          </button>
        </section>
      )}

      <SalesMetrics
        data={{
          gross: totals?.gross ?? 0,
          grossUnits: totals?.grossUnits ?? 0,
          refunds: totals?.refunds ?? 0,
          refundUnits: totals?.refundUnits ?? 0,
          refundRate:
            totals && totals.grossUnits > 0 ? (totals.refundUnits / totals.grossUnits) * 100 : 0,
          net: totals?.net ?? 0,
          netUnits: totals?.units ?? 0,
        }}
        currency={currency}
        rate={rate}
      />

      <p className="px-1 text-[10px] leading-relaxed text-faint">
        毛收入口径：含 VAT / DLC / 捆绑包 / 内购，不扣退款、Steam 分成与预扣税；不含第三方平台售出的 Steam Key。
        {range === 0 ? '当前为全部时间（lifetime），可与 Steam Stats 的 lifetime gross 直接对比。' : ''}
      </p>

      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        <div className="panel panel-interactive card-sweep rise p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] text-muted">覆盖应用</span>
            <span className="grid size-7 place-items-center rounded-lg bg-white/5 text-brand-300">
              <Plug size={12.5} />
            </span>
          </div>
          <div className="mt-2.5 font-display text-[23px] font-semibold leading-none text-white tabular">
            {apps.length}
          </div>
        </div>
        <div className="panel panel-interactive card-sweep p-4 rise">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] text-muted">累计销售收入</span>
            <span className="grid size-7 place-items-center rounded-lg bg-white/5 text-brand-300">
              <Wallet size={12.5} />
            </span>
          </div>
          <div className="mt-2.5 font-display text-[23px] font-semibold leading-none text-brand-200 tabular">
            {formatPrice(totalGross, currency, rate)}
          </div>
        </div>
        <div onClick={editPaidOut} className="panel panel-interactive card-sweep rise p-4 cursor-pointer">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] text-muted">已打款金额</span>
            <span className="grid size-7 place-items-center rounded-lg bg-white/5 text-brand-300">
              <CreditCard size={12.5} />
            </span>
          </div>
          <div className="mt-2.5 font-display text-[23px] font-semibold leading-none text-mint-400 tabular">
            {paidOut != null ? formatPrice(paidOut, currency, rate) : '—'}
          </div>
          <div className="mt-2 text-[10px] text-faint">
            {paidOut != null ? '点击修改（本地维护）' : 'API 不提供打款记录，点击手动录入'}
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading
            title="收入趋势"
            hint={range > 0 ? `近 ${range} 天合并毛收入` : '全部时间合并毛收入'}
          />
          {series.length > 0 ? (
            <div className="mt-4">
              <AreaChart
                series={[
                  {
                    name: '毛收入',
                    color: '#66b8ef',
                    data: series.map((item) => convert(item.gross, currency, rate)),
                  },
                ]}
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
                {hasFinancial ? '该时间段内没有结算记录' : '配置财务 Key 后显示每日收入趋势'}
              </span>
            </div>
          )}
        </div>

        <div className="panel panel-interactive card-sweep overflow-hidden p-4 sm:p-5">
          <SectionHeading title="作品明细" hint={`${apps.length} 个作品 · 点击查看详情`} />
          <div className="mt-3 overflow-x-auto scroll-slim">
            {apps.length === 0 ? (
              <div className="py-16 text-center text-[11px] text-faint">
                {hasFinancial ? '暂无收入明细' : '需要财务 API Key'}
              </div>
            ) : (
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-y border-white/6 bg-white/[0.018] text-[9.5px] tracking-[0.1em] text-faint uppercase">
                    <th className="py-2.5 pl-2 pr-3 font-medium">作品</th>
                    <th className="px-3 py-2.5 text-right font-medium">销量</th>
                    <th className="px-3 py-2.5 text-right font-medium">退款数量</th>
                    <th className="px-3 py-2.5 text-right font-medium">退款率</th>
                    <th className="px-3 py-2.5 text-right font-medium">毛收入</th>
                    <th className="py-2.5 pl-3 pr-2 text-right font-medium">净收入</th>
                  </tr>
                </thead>
                <tbody>
                  {apps.map((entry) => (
                    <tr
                      key={entry.appid}
                      onClick={() => onOpenProject(String(entry.appid))}
                      className="group cursor-pointer border-b border-white/4 transition hover:bg-white/[0.03]"
                    >
                      <td className="py-3 pl-2 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="size-8 shrink-0 rounded-lg"
                            style={{ background: artBackground(entry.appid) }}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-[12px] font-medium text-slate-100">
                              {entry.name}
                            </div>
                            <div className="mt-0.5 truncate text-[9.5px] text-faint">
                              AppID {entry.appid}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right text-[11.5px] text-slate-200 tabular">
                        {num(entry.grossUnits)}
                      </td>
                      <td className="px-3 py-3 text-right text-[11.5px] text-rose-300 tabular">
                        {num(entry.refundUnits)}
                      </td>
                      <td
                        className={`px-3 py-3 text-right text-[11.5px] tabular ${isRefundRisk(
                          entry.grossUnits > 0
                            ? (entry.refundUnits / entry.grossUnits) * 100
                            : null,
                        )
                          ? 'text-rose-400 font-medium'
                          : 'text-slate-200'}`}
                      >
                        {entry.grossUnits > 0
                          ? percent((entry.refundUnits / entry.grossUnits) * 100, 2)
                          : '—'}
                      </td>
                      <td className="px-3 py-3 text-right text-[11.5px] text-slate-200 tabular">
                        {formatPrice(entry.gross, currency, rate)}
                      </td>
                      <td className="py-3 pl-3 pr-2 text-right text-[11.5px] font-medium text-mint-400 tabular">
                        {formatPrice(entry.net, currency, rate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-white/[0.022] text-[11px]">
                    <td className="py-3 pl-2 pr-3 font-medium text-slate-300">合计</td>
                    <td className="px-3 py-3 text-right font-medium text-slate-200 tabular">
                      {num(totals?.grossUnits ?? 0)}
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-rose-300 tabular">
                      {num(totals?.refundUnits ?? 0)}
                    </td>
                    <td className="px-3 py-3 text-right font-medium text-slate-200 tabular">
                      {formatPrice(totals?.gross ?? 0, currency, rate)}
                    </td>
                    <td className="py-3 pl-3 pr-2 text-right font-medium text-mint-400 tabular">
                      {formatPrice(totals?.net ?? 0, currency, rate)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-[9.5px] text-faint">
            <ExternalLink size={10} className="text-brand-300" />
            口径与 Steamworks 后台「报告与付款」一致 · 币种 {currency}
          </div>
        </div>
      </section>

      <section className="panel panel-interactive card-sweep overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-5">
          <SectionHeading title="月度账单" hint="按自然月聚合的 Steamworks 财务数据" />
          <span className="text-[10px] text-faint">
            {months.length} 个月 · 币种 {currency}
          </span>
        </div>
        <div className="mt-3 overflow-x-auto scroll-slim">
          {months.length === 0 ? (
            <div className="py-16 text-center text-[11px] text-faint">暂无月度数据</div>
          ) : (
            <table className="w-full min-w-[1040px] border-collapse text-left">
              <thead>
                <tr className="border-y border-white/6 bg-white/[0.018] text-[9.5px] tracking-[0.1em] text-faint uppercase">
                  <th className="py-2.5 pl-4 pr-3 font-medium sm:pl-5">月份</th>
                  <th className="px-3 py-2.5 text-right font-medium">毛收入</th>
                  <th className="px-3 py-2.5 text-right font-medium">退款额</th>
                  <th className="px-3 py-2.5 text-right font-medium">税</th>
                  <th className="px-3 py-2.5 text-right font-medium">净收入</th>
                  <th className="px-3 py-2.5 text-right font-medium">Steam 分成</th>
                  <th className="px-3 py-2.5 text-right font-medium">到手收入</th>
                  <th className="px-3 py-2.5 text-right font-medium">销量</th>
                  <th className="px-3 py-2.5 text-right font-medium">退款数量</th>
                  <th className="px-3 py-2.5 text-right font-medium">退款率</th>
                  <th className="py-2.5 pl-3 pr-4 text-right font-medium sm:pr-5">净售出</th>
                </tr>
              </thead>
              <tbody>
                {months.map((month) => (
                  <tr key={month.month} className="border-b border-white/4">
                    <td className="py-3 pl-4 pr-3 text-[11.5px] font-medium text-slate-200 sm:pl-5">
                      {month.month}
                    </td>
                    <td className="px-3 py-3 text-right text-[11.5px] text-slate-200 tabular">
                      {formatPrice(month.gross, currency, rate)}
                    </td>
                    <td className="px-3 py-3 text-right text-[11.5px] text-rose-400 tabular">
                      -{formatPrice(month.refunds, currency, rate)}
                    </td>
                    <td className="px-3 py-3 text-right text-[11.5px] text-amber-300 tabular">
                      {formatPrice(month.tax, currency, rate)}
                    </td>
                    <td className="px-3 py-3 text-right text-[11.5px] font-medium text-mint-400 tabular">
                      {formatPrice(month.net, currency, rate)}
                    </td>
                    <td className="px-3 py-3 text-right text-[11.5px] text-brand-200 tabular">
                      {formatPrice(month.net * 0.3, currency, rate)}
                    </td>
                    <td className="px-3 py-3 text-right text-[11.5px] text-mint-400 tabular">
                      {formatPrice(month.net * 0.7, currency, rate)}
                    </td>
                    <td className="px-3 py-3 text-right text-[11.5px] text-slate-200 tabular">
                      {num(month.grossUnits)}
                    </td>
                    <td className="px-3 py-3 text-right text-[11.5px] text-rose-300 tabular">
                      {num(month.refundUnits)}
                    </td>
                    <td
                      className={`px-3 py-3 text-right text-[11.5px] tabular ${
                        month.grossUnits > 0 &&
                        isRefundRisk((month.refundUnits / month.grossUnits) * 100)
                          ? 'text-rose-400 font-medium'
                          : 'text-amber-300'
                      }`}
                    >
                      {percent(
                        month.grossUnits > 0 ? (month.refundUnits / month.grossUnits) * 100 : 0,
                        2,
                      )}
                    </td>
                    <td className="py-3 pl-3 pr-4 text-right text-[11.5px] font-medium text-mint-400 tabular sm:pr-5">
                      {num(month.netUnits)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  )
}
