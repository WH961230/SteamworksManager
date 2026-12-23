import {
  Banknote,
  Boxes,
  Landmark,
  Percent,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
  Undo2,
  Wallet,
} from 'lucide-react'
import type { Currency } from '../lib/currency'
import { formatPrice } from '../lib/currency'
import { num, percent } from '../lib/format'
import { REFUND_RISK_RATE, isRefundRisk } from '../lib/derive'

export interface SalesData {
  gross: number
  grossUnits: number
  refunds: number
  refundUnits: number
  refundRate: number
  net: number
  netUnits: number
}

export function CurrencyToggle({
  currency,
  rate,
  onCurrency,
  onRate,
}: {
  currency: Currency
  rate: number
  onCurrency: (currency: Currency) => void
  onRate: (rate: number) => void
}) {
  return (
    <div className="flex items-center gap-1 rounded-xl border border-white/7 bg-black/25 p-1">
      <button
        type="button"
        onClick={() => onCurrency('USD')}
        className="tab"
        data-active={currency === 'USD'}
      >
        USD $
      </button>
      <button
        type="button"
        onClick={() => onCurrency('CNY')}
        className="tab"
        data-active={currency === 'CNY'}
      >
        CNY ¥
      </button>
      {currency === 'CNY' && (
        <label className="flex items-center gap-1 pl-1.5 pr-1 text-[10px] text-faint">
          1$ =
          <input
            value={rate}
            onChange={(event) => onRate(Number(event.target.value))}
            inputMode="decimal"
            className="h-6 w-12 rounded bg-white/5 px-1 text-[10px] text-fg outline-none focus:bg-white/8"
          />
        </label>
      )}
    </div>
  )
}

export function SalesMetrics({
  data,
  currency,
  rate,
  steamCut,
  payout,
}: {
  data: SalesData
  currency: Currency
  rate: number
  steamCut?: number
  payout?: number
}) {
  const price = (value: number) => formatPrice(value, currency, rate)
  const refundAmount = data.refunds > 0 ? data.refunds : Math.max(0, data.gross - data.net)
  const cut = steamCut ?? data.net * 0.3
  const takeHome = payout ?? data.net - cut

  const cards = [
    { label: '总销售额', value: price(data.gross), icon: Wallet, tone: 'text-white', hint: '玩家支付总额（含税）' },
    { label: '总销量', value: num(data.grossUnits), icon: ShoppingBag, tone: 'text-white', hint: '卖出份数' },
    {
      label: '总退款额',
      value: price(refundAmount),
      icon: RotateCcw,
      tone: 'text-rose-300',
      hint: data.refunds > 0 ? '退款金额' : '毛收入 − 净收入',
    },
    { label: '总退款数量', value: num(data.refundUnits), icon: Undo2, tone: 'text-rose-300', hint: '退款份数' },
    { label: '总退款率', value: percent(data.refundRate, 2), icon: Percent, tone: isRefundRisk(data.refundRate) ? 'text-rose-400' : 'text-amber-300', hint: isRefundRisk(data.refundRate) ? `超过 ${percent(REFUND_RISK_RATE, 0)} 风险阈值，存在退款风险` : '退款份数 ÷ 卖出份数' },
    { label: '总净收入', value: price(data.net), icon: TrendingUp, tone: 'text-mint-400', hint: '毛收入 − 退款 − 税' },
    { label: '总净售出', value: num(data.netUnits), icon: Boxes, tone: 'text-mint-400', hint: '卖出 − 退款' },
    { label: 'Steam 分成', value: price(cut), icon: Landmark, tone: 'text-brand-200', hint: '净收入 × 30%（估算）' },
    { label: '到手收入', value: price(takeHome), icon: Banknote, tone: 'text-mint-400', hint: '净收入 − 分成（估算）' },
  ]

  return (
    <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
      {cards.map((card, index) => (
        <div
          key={card.label}
          className="panel panel-interactive card-sweep rise p-4"
          style={{ animationDelay: `${40 + index * 40}ms` }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] text-muted">{card.label}</span>
            <span className="grid size-7 place-items-center rounded-lg bg-white/5 text-brand-300">
              <card.icon size={12.5} />
            </span>
          </div>
          <div className={`mt-2.5 font-display text-[23px] font-semibold leading-none tabular ${card.tone}`}>
            {card.value}
          </div>
          <div className="mt-2 text-[10px] text-faint">{card.hint}</div>
        </div>
      ))}
    </section>
  )
}
