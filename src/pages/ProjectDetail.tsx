import { useMemo, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  CalendarClock,
  ChevronRight,
  CircleDot,
  Clock,
  Download,
  ExternalLink,
  FileCode2,
  Flag,
  Gauge,
  Globe2,
  Layers,
  Package,
  ShieldCheck,
  ShoppingBag,
  Star,
  Target,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import type { Project } from '../types'
import { formatDate, money, num, percent } from '../lib/format'
import { rangeStats, reviewScore, seriesLabels, isRefundRisk, REFUND_RISK_RATE } from '../lib/derive'
import { toast } from '../lib/toast'
import { AreaChart, CHART_COLORS, Donut, Ring } from '../components/charts'
import {
  Artwork,
  Delta,
  HealthTag,
  ProgressBar,
  SectionHeading,
  StageBadge,
} from '../components/ui'

const RANGES = [
  { key: 7, label: '7 天' },
  { key: 30, label: '30 天' },
  { key: 90, label: '90 天' },
] as const

function BackBar({ project, onBack }: { project: Project; onBack: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="btn btn-ghost h-8 px-2.5 text-[11.5px]">
          <ArrowLeft size={13} />
          返回
        </button>
        <div className="hidden items-center gap-1.5 text-[10.5px] text-faint sm:flex">
          <span>项目</span>
          <ChevronRight size={10} />
          <span className="text-muted">{project.title}</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => toast('已生成分享链接（演示）')}
          className="btn btn-ghost h-8 text-[11.5px]"
        >
          <ArrowUpRight size={13} />
          分享
        </button>
        <button
          type="button"
          onClick={() => toast('正在打开 Steamworks 后台（演示）')}
          className="btn btn-ghost h-8 text-[11.5px]"
        >
          <ExternalLink size={13} />
          Steamworks
        </button>
      </div>
    </div>
  )
}

function Hero({ project, onBack }: { project: Project; onBack: () => void }) {
  const release = project.release
  const stats = useMemo(() => (release ? rangeStats(release, 90) : null), [release])

  return (
    <div className="space-y-4">
      <BackBar project={project} onBack={onBack} />

      <section className="rise panel panel-interactive card-sweep relative overflow-hidden">
        <Artwork project={project} className="absolute inset-0" markSize={260} />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070a10]/96 via-[#070a10]/78 to-[#070a10]/30" />
        <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StageBadge stage={project.stage} />
              <HealthTag health={project.health} />
              {project.releaseInDays !== undefined && (
                <span className="chip chip-amber">
                  <Clock size={10} />
                  {project.releaseInDays} 天后发售
                </span>
              )}
            </div>
            <h1 className="mt-3 font-display text-[28px] leading-tight font-semibold tracking-tight text-white sm:text-[34px]">
              {project.title}
            </h1>
            <div className="mt-1 text-[10.5px] font-medium tracking-[0.22em] text-white/45 uppercase">
              {project.en}
            </div>
            <p className="mt-2.5 max-w-xl text-[12.5px] leading-relaxed text-slate-300/90">
              {project.tagline}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-white/65">
              <span className="inline-flex items-center gap-1.5">
                <Users size={12} />
                {project.teamSize} 人团队
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Flag size={12} />
                主导 {project.owner}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Package size={12} />
                {release ? `AppID ${release.appId}` : 'AppID 待分配'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock size={12} />
                {release
                  ? `${formatDate(release.releasedOffset)} 发售`
                  : project.nextMilestone
                    ? `下一里程碑 ${formatDate(project.nextMilestone.offset, false)}`
                    : '排期中'}
              </span>
            </div>
          </div>

          <div className="w-full shrink-0 rounded-2xl border border-white/12 bg-black/45 p-4 backdrop-blur-xl lg:w-[248px]">
            {release && stats ? (
              <>
                <div className="text-[9.5px] tracking-[0.16em] text-white/45">近 90 天净收入</div>
                <div className="mt-1 font-display text-[26px] font-semibold leading-none text-white tabular">
                  {money(Math.round(stats.net))}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-white/55">
                  <Delta value={stats.growth} />
                  毛收入 {money(stats.gross)}
                </div>
                <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-[10px]">
                  <div>
                    <div className="text-white/40">销量</div>
                    <div className="mt-0.5 text-[12px] text-white/90 tabular">{num(stats.units)}</div>
                  </div>
                  <div>
                    <div className="text-white/40">好评率</div>
                    <div className="mt-0.5 text-[12px] text-white/90 tabular">
                      {reviewScore(release).toFixed(1)}%
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-4">
                <Ring value={project.progress} size={72} thickness={7}>
                  <span className="font-display text-[15px] font-semibold text-white tabular">
                    {project.progress}%
                  </span>
                </Ring>
                <div className="min-w-0">
                  <div className="text-[9.5px] tracking-[0.16em] text-white/45">开发进度</div>
                  <div className="mt-1 text-[11.5px] text-white/85">
                    {project.tasksDone}/{project.tasksTotal} 任务
                  </div>
                  <div className="mt-1 text-[10px] text-white/45">
                    {project.build?.version ?? '—'} · {project.build?.branch ?? '—'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

function KpiTile({
  label,
  value,
  hint,
  hintTone,
  icon: Icon,
  children,
  tone = 'text-slate-100',
}: {
  label: string
  value: string
  hint?: string
  hintTone?: string
  icon: typeof Wallet
  children?: ReactNode
  tone?: string
}) {
  return (
    <div className="panel panel-interactive card-sweep p-4">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-medium text-muted">{label}</span>
        <span className="grid size-7 place-items-center rounded-lg bg-white/5 text-brand-300">
          <Icon size={12.5} />
        </span>
      </div>
      <div className={`mt-2.5 font-display text-[21px] leading-none font-semibold tracking-tight tabular ${tone}`}>
        {value}
      </div>
      {hint && (
        <div className={`mt-2 flex items-center gap-1.5 text-[10px] ${hintTone ?? 'text-faint'}`}>
          {hint}
        </div>
      )}
      {children}
    </div>
  )
}

function ThanksNote() {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/6 bg-white/[0.025] px-3 py-2.5 text-[10px] text-faint">
      <ShieldCheck size={12} className="text-mint-400" />
      数据由 Steamworks 财务接口同步，结算日期与 Valve 账期一致。
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Published project view                                             */
/* ------------------------------------------------------------------ */

function LiveDetail({ project }: { project: Project }) {
  const release = project.release!
  const [range, setRange] = useState<number>(30)
  const stats = useMemo(() => rangeStats(release, range), [release, range])
  const total = rangeStats(release, 90)

  const netRatio = total.gross === 0 ? 0 : total.net / total.gross
  const allTimeNet = release.gross * netRatio
  const netSeries = stats.series.map((value) => Math.round(value * netRatio))
  const score = reviewScore(release)

  const breakdown = [
    { name: '到手净收入', value: stats.net, color: '#4ddcb0' },
    { name: 'Steam 分成 30%', value: stats.steamCut, color: '#66b8ef' },
    { name: '退款', value: stats.refunds, color: '#f5748d' },
    { name: '预扣税', value: stats.tax, color: '#9d8dff' },
  ]

  const funnel = [
    { label: '商店页曝光', value: release.funnel.views, tone: 'from-brand-500 to-brand-300' },
    { label: '加入愿望单', value: release.funnel.wishlists, tone: 'from-iris-400 to-brand-300' },
    { label: '完成购买', value: release.funnel.purchases, tone: 'from-mint-400 to-brand-300' },
  ]

  return (
    <div className="space-y-5">
      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label="累计毛收入"
          value={money(release.gross)}
          icon={Wallet}
          hint={`近 90 天 ${money(total.gross)}`}
        />
        <KpiTile
          label="累计净收入"
          value={money(Math.round(allTimeNet))}
          icon={TrendingUp}
          tone="text-mint-400"
          hint={`Steam 分成 ${money(Math.round(release.gross * 0.3), { compact: true })}`}
        />
        <KpiTile
          label="累计销量"
          value={num(release.units)}
          icon={ShoppingBag}
          hint={
            isRefundRisk(release.refundRate)
              ? `退款率 ${percent(release.refundRate)} · 超过 ${percent(REFUND_RISK_RATE, 0)} 风险阈值`
              : `退款率 ${percent(release.refundRate)}`
          }
          hintTone={isRefundRisk(release.refundRate) ? 'text-rose-400 font-medium' : undefined}
        />
        <KpiTile
          label="好评率"
          value={percent(score)}
          icon={Star}
          tone={score >= 90 ? 'text-mint-400' : 'text-amber-400'}
          hint={`${num(release.reviews.positive)} 好评 · 共 ${num(release.reviews.total)} 条`}
        />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionHeading
              title="收入趋势"
              hint={`毛收入 ${money(stats.gross)} · 净收入 ${money(Math.round(stats.net))}`}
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
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[10.5px]">
            <span className="inline-flex items-center gap-1.5 text-muted">
              <span className="size-1.5 rounded-full bg-brand-400" /> 毛收入
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted">
              <span className="size-1.5 rounded-full bg-mint-400" /> 净收入
            </span>
            <span className="ml-auto inline-flex items-center gap-1.5 text-faint">
              环比 <Delta value={stats.growth} />
            </span>
          </div>

          <div className="mt-2">
            <AreaChart
              series={[
                { name: '毛收入', color: '#66b8ef', data: stats.series },
                { name: '净收入', color: '#4ddcb0', data: netSeries },
              ]}
              labels={seriesLabels(range)}
              height={244}
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { label: '毛收入', value: money(stats.gross), tone: 'text-slate-100' },
              { label: 'Steam 分成', value: `-${money(Math.round(stats.steamCut))}`, tone: 'text-muted' },
              { label: '退款', value: `-${money(Math.round(stats.refunds))}`, tone: 'text-rose-400' },
              { label: '到手', value: money(Math.round(stats.net)), tone: 'text-mint-400' },
            ].map((item) => (
              <div key={item.label} className="panel-quiet px-3 py-2">
                <div className="text-[9.5px] text-faint">{item.label}</div>
                <div className={`mt-1 text-[12px] font-medium tabular ${item.tone}`}>{item.value}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel panel-interactive card-sweep flex flex-col p-4 sm:p-5">
          <SectionHeading title="收入构成" hint="按本周期毛收入拆分" />
          <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row xl:flex-col">
            <Donut
              size={158}
              thickness={14}
              data={breakdown.map((item) => ({
                name: item.name,
                value: Math.max(item.value, 0.001),
                color: item.color,
              }))}
              center={
                <div>
                  <div className="font-display text-[17px] font-semibold text-white tabular">
                    {money(Math.round(stats.net), { compact: true })}
                  </div>
                  <div className="text-[9px] text-faint">到手净收入</div>
                </div>
              }
            />
            <div className="w-full space-y-2.5">
              {breakdown.map((item) => (
                <div key={item.name} className="flex items-center gap-2 text-[11px]">
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ background: item.color }}
                  />
                  <span className="min-w-0 flex-1 truncate text-muted">{item.name}</span>
                  <span className="text-slate-200 tabular">
                    {money(Math.round(item.value))}
                  </span>
                  <span className="w-10 text-right text-[9.5px] text-faint tabular">
                    {percent((item.value / Math.max(stats.gross, 1)) * 100, 0)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-auto pt-4">
            <ThanksNote />
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading title="地区分布" hint="按累计毛收入拆分，前 6 个市场" />
          <div className="mt-4 space-y-3">
            {release.regions.map((region, index) => (
              <div key={region.name} className="flex items-center gap-3">
                <span className="w-16 shrink-0 truncate text-[11px] text-muted">{region.name}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/6">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${region.share}%`,
                      background: CHART_COLORS[index % CHART_COLORS.length],
                      opacity: 0.85,
                    }}
                  />
                </div>
                <span className="w-12 shrink-0 text-right text-[11px] text-slate-200 tabular">
                  {percent(region.share)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/6 bg-white/[0.025] px-3 py-2.5 text-[10px] text-faint">
            <Globe2 size={12} className="text-brand-300" />
            美国与中国合计贡献 {percent((release.regions[0]?.share ?? 0) + (release.regions[1]?.share ?? 0), 1)} 的毛收入
          </div>
        </div>

        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading title="愿望单转化" hint="发售以来累计" />
          <div className="mt-5 space-y-4">
            {funnel.map((step, index) => {
              const ratio = step.value / release.funnel.views
              return (
                <div key={step.label}>
                  <div className="flex items-baseline justify-between text-[11px]">
                    <span className="text-muted">{step.label}</span>
                    <span className="text-slate-200 tabular">{num(step.value)}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/6">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${step.tone} transition-all duration-700`}
                      style={{ width: `${Math.max(2, ratio * 100)}%` }}
                    />
                  </div>
                  {index > 0 && (
                    <div className="mt-1 text-right text-[9.5px] text-faint tabular">
                      转化率 {percent((step.value / funnel[index - 1].value) * 100, 1)}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="panel-quiet px-3 py-2">
              <div className="text-[9px] text-faint">愿望单 → 购买</div>
              <div className="mt-0.5 text-[12px] text-slate-100 tabular">
                {percent((release.funnel.purchases / release.funnel.wishlists) * 100, 1)}
              </div>
            </div>
            <div className="panel-quiet px-3 py-2">
              <div className="text-[9px] text-faint">曝光 → 愿望单</div>
              <div className="mt-0.5 text-[12px] text-slate-100 tabular">
                {percent((release.funnel.wishlists / release.funnel.views) * 100, 1)}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <div className="flex items-start justify-between gap-4">
            <SectionHeading title="玩家评测" hint="最近 30 天 · Steam 商店" />
            <div className="text-right">
              <div
                className={`font-display text-[19px] font-semibold tabular ${
                  score >= 90 ? 'text-mint-400' : 'text-amber-400'
                }`}
              >
                {percent(score)}
              </div>
              <div className="text-[9.5px] text-faint">好评率</div>
            </div>
          </div>

          <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-white/6">
            <div className="h-full bg-mint-400" style={{ width: `${score}%` }} />
            <div className="h-full flex-1 bg-rose-400/70" />
          </div>
          <div className="mt-1.5 flex justify-between text-[9.5px] text-faint">
            <span className="inline-flex items-center gap-1">
              <ThumbsUp size={10} className="text-mint-400" /> {num(release.reviews.positive)}
            </span>
            <span className="inline-flex items-center gap-1">
              {num(release.reviews.total - release.reviews.positive)}
              <ThumbsDown size={10} className="text-rose-400" />
            </span>
          </div>

          <div className="mt-4 grid gap-2.5 md:grid-cols-2">
            {release.quotes.map((quote) => (
              <div
                key={quote.author}
                className={`rounded-xl border p-3 ${
                  quote.positive
                    ? 'border-white/7 bg-white/[0.028]'
                    : 'border-rose-400/15 bg-rose-400/[0.045]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`grid size-5 place-items-center rounded-full ${
                      quote.positive
                        ? 'bg-mint-400/12 text-mint-400'
                        : 'bg-rose-400/12 text-rose-400'
                    }`}
                  >
                    {quote.positive ? <ThumbsUp size={10} /> : <ThumbsDown size={10} />}
                  </span>
                  <span className="text-[11px] font-medium text-slate-200">{quote.author}</span>
                  <span className="ml-auto text-[9px] text-faint">{quote.when}</span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-muted">{quote.text}</p>
                <div className="mt-2 text-[9px] text-faint">{quote.source}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading title="商品信息" hint="Steam 商店页" />
          <dl className="mt-4 space-y-2.5 text-[11px]">
            {[
              ['AppID', String(release.appId)],
              ['发售日期', formatDate(release.releasedOffset)],
              ['基础定价', `$${release.price.toFixed(2)} USD`],
              ['当前折扣', `-${release.discount}% · $${(release.price * (1 - release.discount / 100)).toFixed(2)}`],
              ['退款率', percent(release.refundRate)],
              ['支持平台', release.platforms.join(' / ')],
              ['最近更新', project.lastUpdate],
            ].map(([label, value]) => {
              const risk = label === '退款率' && isRefundRisk(release.refundRate)
              return (
                <div
                  key={label}
                  className="flex items-center justify-between gap-3 border-b border-white/4 pb-2 last:border-0 last:pb-0"
                >
                  <dt className="text-faint">{label}</dt>
                  <dd className={`text-right tabular ${risk ? 'text-rose-400 font-medium' : 'text-slate-200'}`}>
                    {value}
                  </dd>
                </div>
              )
            })}
          </dl>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={() => toast('已复制商店链接（演示）')}
              className="btn btn-ghost h-8 w-full text-[11.5px]"
            >
              <ExternalLink size={12} />
              打开商店页面
            </button>
            <button
              type="button"
              onClick={() => toast('结算报表已生成，可在收入分析中查看')}
              className="btn btn-primary h-8 w-full text-[11.5px]"
            >
              <Download size={12} />
              下载结算明细
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* In-development view                                                */
/* ------------------------------------------------------------------ */

const MILESTONE_STYLE = {
  done: {
    dot: 'border-mint-400/45 bg-mint-400/15 text-mint-400',
    label: '已完成',
    text: 'text-faint',
  },
  active: {
    dot: 'border-brand-400/60 bg-brand-400/20 text-brand-200',
    label: '进行中',
    text: 'text-slate-100',
  },
  upcoming: {
    dot: 'border-white/10 bg-white/[0.03] text-faint',
    label: '未开始',
    text: 'text-muted',
  },
} as const

const RISK_STYLE = {
  high: { label: '高', className: 'chip', color: '#f5748d' },
  mid: { label: '中', className: 'chip', color: '#f6bb6c' },
  low: { label: '低', className: 'chip', color: '#66b8ef' },
} as const

function DevDetail({ project }: { project: Project }) {
  const next = project.nextMilestone
  const budgetUsed = Math.round((project.budget.used / project.budget.total) * 100)
  const weekLabels = project.burn.map((_, index) =>
    index === project.burn.length - 1 ? '本周' : `-${project.burn.length - 1 - index}w`,
  )

  return (
    <div className="space-y-5">
      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile
          label="开发进度"
          value={`${project.progress}%`}
          icon={Gauge}
          hint={`${project.tasksDone}/${project.tasksTotal} 任务完成`}
        >
          <div className="mt-3">
            <ProgressBar value={project.progress} height={4} />
          </div>
        </KpiTile>
        <KpiTile
          label="下一里程碑"
          value={next ? `${Math.max(0, next.offset)} 天` : '—'}
          icon={Target}
          tone="text-brand-200"
          hint={next?.title ?? '未排期'}
        />
        <KpiTile
          label="愿望单"
          value={num(project.wishlists)}
          icon={TrendingUp}
          hint="过去 30 天 +12.4%"
        />
        <KpiTile
          label="预算使用"
          value={`${budgetUsed}%`}
          icon={Wallet}
          hint={`${money(project.budget.used, { compact: true })} / ${money(project.budget.total, { compact: true })}`}
        >
          <div className="mt-3">
            <ProgressBar
              value={budgetUsed}
              height={4}
              tone={
                budgetUsed > 80
                  ? 'linear-gradient(90deg, #f6bb6c, #f5748d)'
                  : 'linear-gradient(90deg, #9d8dff, #66b8ef)'
              }
            />
          </div>
        </KpiTile>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading
            title="燃尽图"
            hint="剩余工作量百分比 · 按周统计"
            action={<span className="chip">14 周</span>}
          />
          <div className="mt-2">
            <AreaChart
              series={[{ name: '剩余工作量', color: '#9d8dff', data: project.burn }]}
              labels={weekLabels}
              height={224}
              format={(value) => `${Math.round(value)}%`}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[10px] text-faint">
            <span>
              团队速度 <span className="text-slate-300">18.4 点 / 周</span>
            </span>
            <span>
              预计完成 <span className="text-slate-300">{formatDate(next?.offset ?? 0)}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Delta value={6.2} /> 较上季度
            </span>
          </div>
        </div>

        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading title="专业线进度" hint="按职能拆分的任务完成度" />
          <div className="mt-4 space-y-3.5">
            {project.disciplines.map((discipline) => {
              const ratio = (discipline.done / discipline.total) * 100
              return (
                <div key={discipline.name}>
                  <div className="flex items-baseline justify-between text-[11px]">
                    <span className="text-muted">{discipline.name}</span>
                    <span className="text-faint tabular">
                      {discipline.done}/{discipline.total} · {percent(ratio, 0)}
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar value={ratio} height={5} />
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl border border-white/6 bg-white/[0.025] px-3 py-2.5">
            <div className="flex items-center gap-2 text-[10px] text-faint">
              <Users size={12} className="text-brand-300" />
              {project.teamSize} 人 · {project.owner} 主导
            </div>
            <span className="text-[10px] text-mint-400">产出稳定</span>
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading
            title="里程碑"
            hint="从立项到发售的完整路径"
            action={
              <button
                type="button"
                onClick={() => toast('里程碑编辑将在正式版开放')}
                className="link-quiet"
              >
                编辑 <ChevronRight size={11} />
              </button>
            }
          />
          <ol className="relative mt-4 space-y-4 border-l border-white/8 pl-5">
            {project.milestones.map((milestone) => {
              const style = MILESTONE_STYLE[milestone.status]
              return (
                <li key={milestone.title} className="relative">
                  <span
                    className={`absolute -left-[30px] top-0.5 grid size-4 place-items-center rounded-full border ${style.dot}`}
                  >
                    {milestone.status === 'done' ? (
                      <BadgeCheck size={9} />
                    ) : milestone.status === 'active' ? (
                      <span className="size-1.5 animate-pulse rounded-full bg-current" />
                    ) : (
                      <span className="size-1.5 rounded-full bg-current opacity-50" />
                    )}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[12px] font-medium ${style.text}`}>{milestone.title}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] ${
                        milestone.status === 'active'
                          ? 'bg-brand-400/12 text-brand-200'
                          : 'bg-white/5 text-faint'
                      }`}
                    >
                      {style.label}
                    </span>
                    <span className="ml-auto text-[9.5px] text-faint tabular">
                      {formatDate(milestone.offset, false)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-faint">{milestone.note}</div>
                </li>
              )
            })}
          </ol>
        </div>

        <div className="space-y-5">
          {next && (
            <div className="panel panel-interactive card-sweep p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <SectionHeading title="下一个里程碑" hint={next.title} />
                <div className="text-right">
                  <div className="font-display text-[22px] font-semibold leading-none text-white tabular">
                    {Math.max(0, next.offset)}
                  </div>
                  <div className="mt-0.5 text-[9px] text-faint">天后</div>
                </div>
              </div>
              <div className="mt-3.5 space-y-2">
                {next.items.map((item) => (
                  <div key={item.label} className="flex items-center gap-2.5 text-[11px]">
                    <span
                      className={`grid size-4 shrink-0 place-items-center rounded-full border ${
                        item.done
                          ? 'border-mint-400/40 bg-mint-400/15 text-mint-400'
                          : 'border-white/12 text-transparent'
                      }`}
                    >
                      {item.done ? <BadgeCheck size={9} /> : <span className="size-1 rounded-full bg-white/20" />}
                    </span>
                    <span className={item.done ? 'text-faint line-through' : 'text-slate-200'}>
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3.5">
                <ProgressBar
                  value={(next.items.filter((item) => item.done).length / next.items.length) * 100}
                  height={4}
                />
              </div>
            </div>
          )}

          <div className="panel panel-interactive card-sweep p-4 sm:p-5">
            <SectionHeading title="最新构建" hint="Steamworks 构建账号" />
            <div className="mt-3.5 flex items-center gap-3 rounded-xl border border-white/6 bg-black/25 p-3">
              <span className="grid size-8 place-items-center rounded-lg bg-brand-400/12 text-brand-300">
                <Boxes size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12px] font-medium text-slate-100">
                  {project.build?.version}
                </div>
                <div className="mt-0.5 text-[9.5px] text-faint">
                  {project.build?.branch} · {project.build?.size}
                </div>
              </div>
              <span className="chip chip-live">已上传</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[9.5px] text-faint">
              <span className="inline-flex items-center gap-1">
                <Clock size={10} /> {project.build?.when}
              </span>
              <button
                type="button"
                onClick={() => toast('构建记录：共 128 个历史版本（演示）')}
                className="link-quiet"
              >
                构建记录 <ChevronRight size={10} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading
            title="风险与阻塞"
            hint="需要在本周内做出决定的事项"
            action={
              <span className="chip">
                <AlertTriangle size={10} className="text-amber-400" />
                {(project.risks ?? []).length} 条
              </span>
            }
          />
          <div className="mt-3.5 space-y-2.5">
            {(project.risks ?? []).length === 0 && (
              <div className="rounded-xl border border-white/6 bg-white/[0.025] px-3 py-6 text-center text-[11px] text-faint">
                当前没有需要关注的风险
              </div>
            )}
            {(project.risks ?? []).map((risk) => {
              const style = RISK_STYLE[risk.level]
              return (
                <div
                  key={risk.title}
                  className="flex items-start gap-3 rounded-xl border border-white/6 bg-white/[0.025] p-3"
                >
                  <span
                    className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg"
                    style={{ background: `${style.color}1f`, color: style.color }}
                  >
                    <AlertTriangle size={12} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11.5px] font-medium text-slate-200">{risk.title}</div>
                    <div className="mt-0.5 text-[10px] text-faint">{risk.note}</div>
                  </div>
                  <span className={`${style.className} shrink-0`}>{style.label}风险</span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="panel panel-interactive card-sweep p-4 sm:p-5">
          <SectionHeading title="预算与产能" hint="开发投入跟踪" />
          <div className="mt-4 space-y-3">
            <div>
              <div className="flex items-baseline justify-between text-[11px]">
                <span className="text-muted">已使用</span>
                <span className="text-slate-200 tabular">
                  {money(project.budget.used)} / {money(project.budget.total)}
                </span>
              </div>
              <div className="mt-2">
                <ProgressBar
                  value={budgetUsed}
                  tone="linear-gradient(90deg, #9d8dff, #66b8ef)"
                  height={6}
                />
              </div>
              <div className="mt-1.5 text-[9.5px] text-faint">
                剩余 {money(project.budget.total - project.budget.used)} · 覆盖约{' '}
                {Math.round((project.budget.total - project.budget.used) / 34_000)} 个月
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="panel-quiet px-3 py-2">
                <div className="text-[9px] text-faint">本月投入</div>
                <div className="mt-0.5 text-[12px] text-slate-100 tabular">
                  {money(Math.round(project.budget.used / 9), { compact: true })}
                </div>
              </div>
              <div className="panel-quiet px-3 py-2">
                <div className="text-[9px] text-faint">剩余周期</div>
                <div className="mt-0.5 text-[12px] text-slate-100 tabular">
                  {next ? `${Math.max(1, Math.round(next.offset / 7))} 周` : '—'}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl border border-white/6 bg-white/[0.025] px-3 py-2.5 text-[10px] text-faint">
            <span className="inline-flex items-center gap-1.5">
              <FileCode2 size={11} className="text-brand-300" />
              构建分支 {project.build?.branch}
            </span>
            <span className="text-mint-400">同步正常</span>
          </div>
        </div>
      </section>
    </div>
  )
}

export function ProjectDetail({
  project,
  onBack,
  linkedDevProjects = [],
  onOpenDevProject,
}: {
  project: Project
  onBack: () => void
  linkedDevProjects?: { id: string; title: string; progress: number; currentPhase: string }[]
  onOpenDevProject?: (id: string) => void
}) {
  return (
    <div className="space-y-5">
      <Hero project={project} onBack={onBack} />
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
                <div className="text-[11px] font-medium text-slate-200 truncate">{dev.title}</div>
                <div className="flex items-center gap-1 mt-1 text-[9.5px] text-faint">
                  <span className="rounded px-1 py-0.5 text-[9px] bg-white/[0.05] text-brand-300">
                    {dev.currentPhase}
                  </span>
                  <span className="text-slate-400">{dev.progress}%</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
      {project.release ? <LiveDetail project={project} /> : <DevDetail project={project} />}
      <footer className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2 text-[10px] text-faint">
        <span className="inline-flex items-center gap-1.5">
          <Layers size={11} />
          {project.genres.join(' · ')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CircleDot size={10} />
          最后更新 {project.lastUpdate} · 数据每 15 分钟同步
        </span>
      </footer>
    </div>
  )
}
