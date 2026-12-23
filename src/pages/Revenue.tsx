import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  ChevronRight,
  CreditCard,
  Download,
  Percent,
  Wallet,
} from 'lucide-react'
import { portfolio, totalGrossAllTime } from '../lib/derive'
import { formatDate, num, percent } from '../lib/format'
import { toast } from '../lib/toast'
import { AreaChart, Sparkline } from '../components/charts'
import { Artwork, Delta, SectionHeading, StageBadge } from '../components/ui'
import { LiveRevenue } from './live/LiveRevenue'
import { getPaidOut, setPaidOut } from '../lib/settingsStore'
import { useCurrency, formatPrice, convert } from '../lib/currency'
import { CurrencyToggle, SalesMetrics } from '../components/SalesMetrics'

const RANGES = [
  { key: 7, label: '7 天' },
  { key: 30, label: '30 天' },
  { key: 90, label: '90 天' },
] as const

export function Revenue({
  onOpenProject,
  demo,
  hasFinancial,
  onOpenSteamworks,
}: {
  onOpenProject: (id: string) => void
  demo: boolean
  hasFinancial: boolean
  onOpenSteamworks: () => void
}) {
  if (!demo) {
    return (
      <LiveRevenue
        hasFinancial={hasFinancial}
        onOpenProject={onOpenProject}
        onOpenSteamworks={onOpenSteamworks}
      />
    )
  }

  const [range, setRange] = useState<number>(30)
  const [hidden, setHidden] = useState<string[]>([])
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

  const stats = useMemo(() => portfolio(range), [range])
  const labels = useMemo(
    () =>
      Array.from({ length: range }, (_, index) => {
        const date = new Date()
        date.setDate(date.getDate() - (range - 1 - index))
        return `${date.getMonth() + 1}/${date.getDate()}`
      }),
    [range],
  )

  const visible = stats.entries.filter((entry) => !hidden.includes(entry.project.id))
  const series = visible.map((entry) => ({
    name: entry.project.title,
    color: entry.project.id === 'echoes-of-orbit' ? '#66b8ef' : '#9d8dff',
    data: entry.stats.series.map((value) => convert(value, currency, rate)),
  }))

  const toggle = (projectId: string) => {
    setHidden((current) => {
      if (current.includes(projectId)) return current.filter((id) => id !== projectId)
      if (current.length >= stats.entries.length - 1) return current
      return [...current, projectId]
    })
  }

  const nextPayoutOffset = 14
  const pending = Math.round(stats.net * 0.31)
  const lastPayout = 42_860

  return (
    <div className="space-y-5">
      <section className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10.5px] font-medium tracking-[0.18em] text-faint uppercase">
            FINANCE · {formatDate(-(range - 1), false)} – {formatDate(0, false)}
          </div>
          <h1 className="mt-1.5 font-display text-[27px] font-semibold tracking-tight text-white sm:text-[30px]">
            收入分析
          </h1>
          <p className="mt-1.5 text-[12.5px] text-muted">
            合并所有已发售作品的销量、分成与结算进度。
          </p>
        </div>
        <div className="flex items-center gap-2">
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
          <CurrencyToggle
            currency={currency}
            rate={rate}
            onCurrency={setCurrency}
            onRate={setRate}
          />
          <button
            type="button"
            onClick={() => toast('结算明细 CSV 已生成（演示）')}
            className="btn btn-ghost h-9"
          >
            <Download size={13.5} />
            导出
          </button>
        </div>
      </section>

      {!demo && (
        <section className="rise panel panel-interactive card-sweep flex flex-wrap items-center gap-3 p-3.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-400/12 text-amber-300">
            <AlertTriangle size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-medium text-fg">本页仍是本地演示口径</div>
            <div className="mt-0.5 text-[11px] leading-relaxed text-faint">
              真实的 Steamworks 结算数据按太平洋时间逐日返回，请在 Steamworks 页查看你账号的实际收入与销量。
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSteamworks}
            className="btn btn-ghost h-8 text-[11.5px]"
          >
            查看真实收入
            <ArrowRight size={12} />
          </button>
        </section>
      )}

      <SalesMetrics
        data={{
          gross: stats.gross,
          grossUnits: stats.grossUnits,
          refunds: stats.refunds,
          refundUnits: stats.refundUnits,
          refundRate: stats.grossUnits > 0 ? (stats.refundUnits / stats.grossUnits) * 100 : 0,
          net: stats.net,
          netUnits: stats.netUnits,
        }}
        currency={currency}
        rate={rate}
        steamCut={stats.steamCut}
        payout={stats.net}
      />

      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-2">
        <div className="panel panel-interactive card-sweep rise p-4">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] text-muted">累计销售收入</span>
            <span className="grid size-7 place-items-center rounded-lg bg-white/5 text-brand-300">
              <Wallet size={12.5} />
            </span>
          </div>
          <div className="mt-2.5 font-display text-[23px] font-semibold leading-none text-brand-200 tabular">
            {formatPrice(totalGrossAllTime(), currency, rate)}
          </div>
          <div className="mt-2 text-[10px] text-faint">全部已发售作品累计</div>
        </div>
        <div onClick={editPaidOut} className="panel panel-interactive card-sweep rise cursor-pointer p-4">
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

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionHeading title="收入趋势" hint="按作品拆分的每日毛收入" />
            <div className="flex items-center gap-2 text-[10px] text-faint">
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-mint-400" /> 扣费后到手
              </span>
              <span className="tabular">{formatPrice(stats.net, currency, rate)}</span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {stats.entries.map((entry) => {
              const color = entry.project.id === 'echoes-of-orbit' ? '#66b8ef' : '#9d8dff'
              const off = hidden.includes(entry.project.id)
              return (
                <button
                  key={entry.project.id}
                  type="button"
                  onClick={() => toggle(entry.project.id)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[10.5px] transition ${
                    off
                      ? 'border-white/6 bg-transparent text-faint'
                      : 'border-white/10 bg-white/[0.035] text-slate-200'
                  }`}
                >
                  <span
                    className="size-1.5 rounded-full"
                    style={{ background: color, opacity: off ? 0.3 : 1 }}
                  />
                  {entry.project.title}
                  <span className="tabular text-[10px] text-faint">
                    {formatPrice(entry.stats.gross, currency, rate, { compact: true })}
                  </span>
                </button>
              )
            })}
            <span className="ml-auto text-[9.5px] text-faint">点击图例可隐藏作品</span>
          </div>

          <div className="mt-1">
            <AreaChart series={series} labels={labels} height={252} />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/6 bg-white/[0.025] px-3.5 py-2.5 text-[10.5px] text-faint">
            <span className="inline-flex items-center gap-1.5">
              <Percent size={11} className="text-brand-300" />
              平台抽成与退款已自动扣除，净收入按逐日汇率折算
            </span>
            <span className="tabular">{currency}</span>
          </div>
        </div>

        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading title="结算进度" hint="Steam 直接付款 · 月度结算" />

          <div className="mt-4 rounded-2xl border border-brand-400/20 bg-gradient-to-br from-brand-500/12 to-transparent p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] text-muted">待结算金额</span>
              <span className="chip chip-brand">
                <CalendarDays size={10} />
                {formatDate(nextPayoutOffset, false)}
              </span>
            </div>
            <div className="mt-2 font-display text-[26px] font-semibold leading-none text-white tabular">
              {formatPrice(pending, currency, rate)}
            </div>
            <div className="mt-2 text-[10px] text-faint">
              已计入 {formatDate(-6, false)} 之前的收入 · 预计 3 个工作日到账
            </div>
            <div className="mt-3">
              <div className="bar" style={{ height: 4 }}>
                <i style={{ width: '68%' }} />
              </div>
            </div>
          </div>

          <dl className="mt-4 space-y-2.5 text-[11px]">
            {[
              ['上一次结算', `${formatPrice(lastPayout, currency, rate)} · ${formatDate(-16, false)}`],
              ['付款方式', 'Steam 直接存款 (USD)'],
              ['收款账户', 'Steamline Studio LLC'],
              ['税务状态', '已完成 W-8BEN 认证'],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-3 border-b border-white/4 pb-2 last:border-0 last:pb-0"
              >
                <dt className="text-faint">{label}</dt>
                <dd className="text-right text-slate-200">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-4 grid gap-2">
            <button
              type="button"
              onClick={() => toast('已前往 Steamworks 财务后台（演示）')}
              className="btn btn-ghost h-8 w-full text-[11.5px]"
            >
              <CreditCard size={12} />
              管理付款信息
            </button>
            <div className="flex items-center gap-1.5 text-[9.5px] text-faint">
              <Banknote size={11} className="text-mint-400" />
              本周期退款 {formatPrice(stats.refunds, currency, rate)}，已从待结算金额中扣除。
            </div>
          </div>
        </div>
      </section>

      <section className="panel panel-interactive card-sweep overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-5">
          <SectionHeading title="作品明细" hint={`${stats.entries.length} 个已发售作品 · 点击查看详情`} />
          <span className="text-[10px] text-faint">
            {formatDate(-(range - 1), false)} – {formatDate(0, false)}
          </span>
        </div>

        <div className="mt-3 overflow-x-auto scroll-slim">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-y border-white/6 bg-white/[0.018] text-[9.5px] tracking-[0.1em] text-faint uppercase">
                <th className="py-2.5 pl-4 pr-3 font-medium sm:pl-5">作品</th>
                <th className="px-3 py-2.5 text-right font-medium">销量</th>
                <th className="px-3 py-2.5 text-right font-medium">退款数量</th>
                <th className="px-3 py-2.5 text-right font-medium">毛收入</th>
                <th className="px-3 py-2.5 text-right font-medium">退款额</th>
                <th className="px-3 py-2.5 text-right font-medium">净收入</th>
                <th className="px-3 py-2.5 text-right font-medium">环比</th>
                <th className="py-2.5 pl-3 pr-4 text-right font-medium sm:pr-5">趋势</th>
              </tr>
            </thead>
            <tbody>
              {stats.entries.map((entry) => (
                <tr
                  key={entry.project.id}
                  onClick={() => onOpenProject(entry.project.id)}
                  className="group cursor-pointer border-b border-white/4 transition hover:bg-white/[0.03]"
                >
                  <td className="py-3 pl-4 pr-3 sm:pl-5">
                    <div className="flex items-center gap-3">
                      <Artwork
                        project={entry.project}
                        className="size-9 shrink-0 rounded-lg"
                        markSize={20}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[12px] font-medium text-slate-100">
                            {entry.project.title}
                          </span>
                          <StageBadge stage={entry.project.stage} />
                        </div>
                        <div className="mt-0.5 truncate text-[9.5px] text-faint">
                          AppID {entry.project.release?.appId} · {entry.project.genres[0]}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right text-[11.5px] text-slate-200 tabular">
                    {num(entry.stats.grossUnits)}
                  </td>
                  <td className="px-3 py-3 text-right text-[11.5px] text-rose-300 tabular">
                    {num(entry.stats.refundUnits)}
                  </td>
                  <td className="px-3 py-3 text-right text-[11.5px] text-slate-200 tabular">
                    {formatPrice(entry.stats.gross, currency, rate)}
                  </td>
                  <td className="px-3 py-3 text-right text-[11.5px] text-rose-400 tabular">
                    -{formatPrice(entry.stats.refunds, currency, rate)}
                  </td>
                  <td className="px-3 py-3 text-right text-[11.5px] font-medium text-mint-400 tabular">
                    {formatPrice(entry.stats.net, currency, rate)}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <Delta value={entry.stats.growth} />
                  </td>
                  <td className="py-3 pl-3 pr-4 sm:pr-5">
                    <div className="ml-auto h-6 w-[70px] opacity-70 transition group-hover:opacity-100">
                      <Sparkline data={entry.stats.series} color="#4ddcb0" height={24} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-white/[0.022] text-[11px]">
                <td className="py-3 pl-4 pr-3 font-medium text-slate-300 sm:pl-5">合计</td>
                <td className="px-3 py-3 text-right font-medium text-slate-200 tabular">
                  {num(stats.grossUnits)}
                </td>
                <td className="px-3 py-3 text-right font-medium text-rose-300 tabular">
                  {num(stats.refundUnits)}
                  <span className="ml-1 text-[9.5px] text-amber-300">
                    {percent(stats.grossUnits > 0 ? (stats.refundUnits / stats.grossUnits) * 100 : 0, 2)}
                  </span>
                </td>
                <td className="px-3 py-3 text-right font-medium text-slate-200 tabular">
                  {formatPrice(stats.gross, currency, rate)}
                </td>
                <td className="px-3 py-3 text-right font-medium text-rose-400 tabular">
                  -{formatPrice(stats.refunds, currency, rate)}
                </td>
                <td className="px-3 py-3 text-right font-medium text-mint-400 tabular">
                  {formatPrice(stats.net, currency, rate)}
                </td>
                <td className="px-3 py-3 text-right">
                  <Delta value={stats.growth} />
                </td>
                <td className="py-3 pl-3 pr-4 sm:pr-5" />
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[10px] text-faint sm:px-5">
          <span>含税口径净收入 · 币种 {currency} · 演示数据</span>
          <button
            type="button"
            onClick={() => toast('财务对账指南即将上线')}
            className="link-quiet"
          >
            对账说明 <ArrowUpRight size={11} />
          </button>
        </div>
      </section>

      <button
        type="button"
        onClick={() => onOpenProject('echoes-of-orbit')}
        className="panel panel-interactive flex w-full items-center justify-between gap-3 p-4 text-left"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-brand-400/12 text-brand-300">
            <ArrowRight size={16} />
          </span>
          <div>
            <div className="text-[12.5px] font-medium text-slate-100">查看单作品收入详情</div>
            <div className="mt-0.5 text-[10.5px] text-faint">
              以「星轨回响」为例，查看趋势、地区、转化与评测
            </div>
          </div>
        </div>
        <ChevronRight size={16} className="text-faint" />
      </button>
    </div>
  )
}
