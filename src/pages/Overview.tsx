import { useMemo, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  ChevronRight,
  CircleDot,
  Flame,
  Heart,
  Radio,
  Rocket,
  ShoppingBag,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Wallet,
  Zap,
} from 'lucide-react'
import type { SteamSession, View } from '../types'
import { ACTIVITY, PROJECTS, inDevelopment, upcoming } from '../data/projects'
import { getDevProjects, taskTotals } from '../lib/devStore'
import { getPaidOut } from '../lib/settingsStore'
import { LiveOverview } from './live/LiveOverview'
import {
  mergedRegions,
  portfolio,
  reviewScore,
  seriesLabels,
  totalGrossAllTime,
  totalUnits,
  totalWishlists,
} from '../lib/derive'
import {
  compact,
  countdown,
  greeting,
  money,
  num,
  percent,
  todayLabel,
} from '../lib/format'
import { toast } from '../lib/toast'
import { AreaChart, CHART_COLORS, Donut, Sparkline } from '../components/charts'
import {
  Artwork,
  AvatarStack,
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

const ACTIVITY_TINT: Record<string, string> = {
  brand: 'bg-brand-400/12 text-brand-300',
  mint: 'bg-mint-400/12 text-mint-400',
  amber: 'bg-amber-400/12 text-amber-400',
  iris: 'bg-iris-400/12 text-iris-400',
}

const ACTIVITY_ICON = {
  build: Boxes,
  milestone: Rocket,
  review: Star,
  revenue: Wallet,
  wishlist: Heart,
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  delta,
  spark,
  sparkColor,
  children,
}: {
  label: string
  value: string
  hint: string
  icon: typeof Wallet
  delta?: number
  spark?: number[]
  sparkColor?: string
  children?: ReactNode
}) {
  return (
    <div className="panel panel-interactive card-sweep group relative overflow-hidden p-4">
      <div
        className="pointer-events-none absolute -right-6 -top-10 size-24 rounded-full opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: `${sparkColor ?? '#66b8ef'}22` }}
      />
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-wide text-muted">{label}</span>
        <span className="grid size-7 place-items-center rounded-lg bg-white/5 text-brand-300">
          <Icon size={13.5} />
        </span>
      </div>
      <div className="mt-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="font-display text-[25px] font-semibold leading-none tracking-tight text-white tabular">
            {value}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-[10.5px] text-faint">
            {delta !== undefined && <Delta value={delta} />}
            <span className="truncate">{hint}</span>
          </div>
        </div>
        {spark && spark.length > 1 && (
          <div className="h-8 w-[72px] shrink-0 opacity-80 transition-opacity group-hover:opacity-100">
            <Sparkline data={spark} color={sparkColor} height={32} />
          </div>
        )}
      </div>
      {children}
    </div>
  )
}

export function Overview({
  session,
  onNavigate,
  onOpenProject,
  onOpenSteamworks,
}: {
  session: SteamSession
  onNavigate: (view: View) => void
  onOpenProject: (id: string) => void
  onOpenSteamworks: () => void
}) {
  if (!session.demo) {
    return (
      <LiveOverview
        hasFinancial={session.hasFinancial}
        onOpenProject={onOpenProject}
        onOpenSteamworks={onOpenSteamworks}
      />
    )
  }

  const [range, setRange] = useState<number>(30)
  const [filter, setFilter] = useState<'all' | 'dev' | 'live'>('all')

  const stats = useMemo(() => portfolio(range), [range])
  const stats30 = useMemo(() => portfolio(30), [])
  const regions = useMemo(() => mergedRegions(), [])
  const nextRelease = PROJECTS.find((project) => !project.release && project.stage === 'launch')
  const releaseCountdown = nextRelease?.releaseInDays ? countdown(nextRelease.releaseInDays) : null

  const devProjects = inDevelopment
  const unreleased = PROJECTS.filter((project) => !project.release)
  const live = PROJECTS.filter((project) => project.release)
  const visible = PROJECTS.filter((project) =>
    filter === 'live'
      ? Boolean(project.release)
      : filter === 'dev'
        ? inDevelopment.includes(project)
        : true,
  )

  const wishlistDelta =
    totalWishlists() === 0
      ? 0
      : unreleased.reduce((acc, project) => {
          const trend = project.wishlistTrend
          return acc + (trend[trend.length - 1] - trend[trend.length - 2])
        }, 0)

  const wishlistSpark = Array.from({ length: 12 }, (_, index) =>
    unreleased.reduce((acc, project) => acc + (project.wishlistTrend[index] ?? 0), 0),
  )

  const paidOutValue = getPaidOut()
  const ticker = [
    { label: '昨日全站毛收入', value: money(Math.round(stats.gross / range)), tone: 'text-mint-400' },
    {
      label: '在研项目平均进度',
      value: devProjects.length > 0
        ? percent(devProjects.reduce((a, p) => a + p.progress, 0) / devProjects.length, 0)
        : '—',
      tone: 'text-brand-200',
    },
    { label: '最近构建', value: 'Echoes of Orbit 1.2.6', tone: 'text-iris-400' },
    { label: '累计销售收入', value: money(Math.round(totalGrossAllTime())), tone: 'text-brand-200' },
    { label: '已打款金额', value: paidOutValue != null ? money(Math.round(paidOutValue)) : '—', tone: 'text-mint-400' },
  ]

  return (
    <div className="space-y-5">
      <section className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10.5px] font-medium tracking-[0.18em] text-faint uppercase">
            {todayLabel()}
          </div>
          <h1 className="mt-1.5 font-display text-[27px] font-semibold tracking-tight text-white sm:text-[30px]">
            {greeting()}，{session.persona}
          </h1>
          <p className="mt-1.5 text-[12.5px] text-muted">
            {devProjects.length > 0
              ? `${devProjects.length} 个项目在推进`
              : '全部作品已发售'}
            {nextRelease && releaseCountdown ? (
              <>
                ，<span className="text-brand-200">{nextRelease.title}</span>将在{' '}
                {releaseCountdown.days} 天后发售。
              </>
            ) : (
              '，Steamworks 实时数据已接入。'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 rounded-xl border border-white/7 bg-white/[0.03] px-3 py-2 text-[10.5px] text-muted lg:flex">
            <Radio size={12} className="text-mint-400" />
            数据流运行中
          </div>
          <button
            type="button"
            onClick={() => toast('周报已生成，可在通知中心查看（演示）')}
            className="btn btn-ghost h-9"
          >
            <CalendarClock size={13.5} />
            本周周报
          </button>
          <button
            type="button"
            onClick={() => toast('新建项目流程将在正式版开放')}
            className="btn btn-primary h-9"
          >
            <Zap size={13.5} />
            新建项目
          </button>
        </div>
      </section>

      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rise" style={{ animationDelay: '40ms' }}>
          <StatCard
            label="近 30 天毛收入"
            value={money(stats30.gross)}
            delta={stats30.growth}
            hint={`净收入 ${money(Math.round(stats30.net))}`}
            icon={Wallet}
            spark={stats30.series}
            sparkColor="#66b8ef"
          />
        </div>
        <div className="rise" style={{ animationDelay: '90ms' }}>
          <StatCard
            label="累计销量"
            value={compact(totalUnits())}
            delta={stats.growth}
            hint={`本周期 ${num(stats.units)} 份`}
            icon={ShoppingBag}
            spark={stats.series}
            sparkColor="#4ddcb0"
          />
        </div>
        <div className="rise" style={{ animationDelay: '140ms' }}>
          <StatCard
            label="未发售作品愿望单"
            value={compact(totalWishlists())}
            delta={(wishlistDelta / Math.max(1, totalWishlists() - wishlistDelta)) * 100}
            hint={`本周 +${num(wishlistDelta)}`}
            icon={Heart}
            spark={wishlistSpark}
            sparkColor="#f5748d"
          />
        </div>
        <div className="rise" style={{ animationDelay: '190ms' }}>
          <StatCard
            label="项目管理中"
            value={`${PROJECTS.length}`}
            hint={`在研 ${devProjects.length} · 待发布 ${upcoming.length} · 已发售 ${live.length}`}
            icon={Boxes}
            sparkColor="#9d8dff"
          >
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="chip">
                <span className="size-1.5 rounded-full bg-brand-400" /> 在研 {devProjects.length}
              </span>
              <span className="chip chip-amber">
                <span className="size-1.5 rounded-full bg-amber-400" /> 待发布 {upcoming.length}
              </span>
              <span className="chip chip-live">
                <span className="size-1.5 rounded-full bg-mint-400" /> 已发售 {live.length}
              </span>
            </div>
          </StatCard>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
        <div className="panel panel-interactive card-sweep rise overflow-hidden" style={{ animationDelay: '220ms' }}>
          <div className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5">
            <SectionHeading
              title="项目进度监控"
              hint="所有作品的实时状态，点击任意一行查看详情"
            />
            <div className="flex items-center gap-1 rounded-xl border border-white/7 bg-black/25 p-1">
              {[
                { key: 'all', label: '全部' },
                { key: 'dev', label: '在研' },
                { key: 'live', label: '已发售' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key as typeof filter)}
                  className="tab"
                  data-active={filter === tab.key}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 divide-y divide-white/[0.045]">
            {visible.map((project) => {
              const release = project.release
              const rev = release ? stats.entries.find((entry) => entry.project.id === project.id) : null
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onOpenProject(project.id)}
                  className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 text-left transition hover:bg-white/[0.032] sm:px-5 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_136px_16px]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Artwork project={project} className="size-10 shrink-0 rounded-lg" markSize={24} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[12.5px] font-medium text-slate-100">
                          {project.title}
                        </span>
                        <StageBadge stage={project.stage} />
                      </div>
                      <div className="mt-0.5 truncate text-[10.5px] text-faint">
                        {project.en} · {project.genres.slice(0, 2).join(' / ')}
                      </div>
                    </div>
                  </div>

                  {release ? (
                    <div className="col-span-2 flex items-center gap-2 md:col-span-1">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-[12.5px] font-medium text-slate-100 tabular">
                            {money(Math.round(rev?.stats.gross ?? 0))}
                          </span>
                          <span className="text-[9.5px] text-faint">近 30 天</span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-faint">
                          <Delta value={rev?.stats.growth ?? 0} />
                          净 {money(Math.round(rev?.stats.net ?? 0), { compact: true })}
                        </div>
                      </div>
                      <div className="h-7 w-16 shrink-0 opacity-70 group-hover:opacity-100">
                        <Sparkline data={release.revenue.slice(-30)} color="#4ddcb0" height={28} />
                      </div>
                    </div>
                  ) : (
                    <div className="col-span-2 md:col-span-1">
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="text-muted tabular">{project.progress}%</span>
                        <span className="text-faint tabular">
                          {project.tasksDone}/{project.tasksTotal} 任务
                        </span>
                      </div>
                      <div className="mt-1.5">
                        <ProgressBar
                          value={project.progress}
                          tone={
                            project.progress > 85
                              ? 'linear-gradient(90deg, #f6bb6c, #f5748d)'
                              : 'linear-gradient(90deg, #3f97db, #8ecdf6)'
                          }
                        />
                      </div>
                    </div>
                  )}

                  <div className="hidden md:block">
                    {project.nextMilestone ? (
                      <>
                        <div className="truncate text-[11px] text-slate-300">
                          {project.nextMilestone.title}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-[9.5px] text-faint">
                          <CircleDot size={9} />
                          {countdown(project.nextMilestone.offset).label}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-[11px] text-slate-300">
                          {release ? reviewScore(release).toFixed(0) : 0}% 好评率
                        </div>
                        <div className="mt-0.5 flex items-center gap-1 text-[9.5px] text-faint">
                          <Star size={9} />
                          {release ? num(release.reviews.total) : 0} 条评测
                        </div>
                      </>
                    )}
                  </div>

                  <ChevronRight
                    size={15}
                    className="hidden text-faint transition group-hover:translate-x-0.5 group-hover:text-brand-300 md:block"
                  />
                </button>
              )
            })}
          </div>

          <div className="flex items-center justify-between border-t border-white/5 px-4 py-2.5 sm:px-5">
            <div className="text-[10px] text-faint">同步于 5 分钟前 · 数据来自 Steamworks</div>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'projects' })}
              className="link-quiet"
            >
              查看全部项目 <ArrowRight size={12} />
            </button>
          </div>

          {/* 在研项目汇总 */}
          {getDevProjects().length > 0 && (
            <div className="mt-4 border-t border-white/6 pt-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[10px] font-medium tracking-[0.1em] text-slate-300 uppercase">
                  在研项目
                </span>
                <span className="text-[10px] tabular text-faint">{getDevProjects().length} 个</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {getDevProjects().map((project) => {
                  const totals = taskTotals(project)
                  const highRisk = project.risks.filter((r) => r.level === 'high').length
                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="panel-quiet group rounded-xl border border-white/6 p-3 text-left transition hover:border-white/14"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[12px] font-medium text-slate-100">
                              {project.title}
                            </span>
                            <span className="shrink-0 rounded border border-white/8 px-1.5 py-0.5 text-[9px] text-faint">
                              {project.currentPhase}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[9.5px] text-faint">
                            <span className="tabular">{project.progress}%</span>
                            <span>·</span>
                            <span className="tabular">
                              {totals.done}/{totals.total} 任务
                            </span>
                          </div>
                        </div>
                        {highRisk > 0 && (
                          <span className="shrink-0 text-[9px] font-medium text-rose-400">
                            ⚠ {highRisk}
                          </span>
                        )}
                      </div>
                      <div className="mt-2.5">
                        <ProgressBar
                          value={project.progress}
                          tone="linear-gradient(90deg, #3f97db, #8ecdf6)"
                        />
                      </div>
                      <div className="mt-2 flex items-center gap-2 text-[9.5px] text-faint">
                        <span className="inline-flex items-center gap-1">
                          <Users size={10} />
                          {project.teamSize} 人
                        </span>
                        <span className="ml-auto">更新于 {project.lastUpdate}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-5">
          {nextRelease && (
          <div className="panel rise overflow-hidden" style={{ animationDelay: '260ms' }}>
            <Artwork project={nextRelease} className="h-[132px]" markSize={92}>
              <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1 text-[9.5px] font-medium tracking-[0.16em] text-white/80 backdrop-blur">
                  <Flame size={11} className="text-amber-400" />
                  NEXT RELEASE
                </span>
                <HealthTag health={nextRelease.health} compact />
              </div>
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                <div>
                  <div className="font-display text-[17px] font-semibold text-white">
                    {nextRelease.title}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-white/60">{nextRelease.en}</div>
                </div>
                <div className="rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 text-center backdrop-blur-md">
                  <div className="font-display text-[19px] leading-none font-semibold text-white tabular">
                    {releaseCountdown?.days ?? 0}
                  </div>
                  <div className="mt-0.5 text-[8.5px] tracking-wider text-white/60">天后发售</div>
                </div>
              </div>
            </Artwork>

            <div className="space-y-3 p-4">
              <div className="grid grid-cols-2 gap-2">
                <div className="panel-quiet p-2.5">
                  <div className="text-[9.5px] text-faint">愿望单</div>
                  <div className="mt-0.5 text-[13px] font-medium text-slate-100 tabular">
                    {num(nextRelease.wishlists)}
                  </div>
                  <div className="mt-0.5 text-[9px] text-mint-400">+9% / 周</div>
                </div>
                <div className="panel-quiet p-2.5">
                  <div className="text-[9.5px] text-faint">发售准备</div>
                  <div className="mt-0.5 text-[13px] font-medium text-slate-100 tabular">
                    {nextRelease.progress}%
                  </div>
                  <div className="mt-0.5 text-[9px] text-amber-400">清单 2/4</div>
                </div>
              </div>

              <div className="space-y-1.5">
                {nextRelease.nextMilestone?.items.slice(0, 3).map((item) => (
                  <div key={item.label} className="flex items-center gap-2 text-[10.5px]">
                    <span
                      className={`grid size-3.5 shrink-0 place-items-center rounded-full border ${
                        item.done
                          ? 'border-mint-400/40 bg-mint-400/15 text-mint-400'
                          : 'border-white/12 text-transparent'
                      }`}
                    >
                      <span className="size-1 rounded-full bg-current" />
                    </span>
                    <span className={item.done ? 'text-faint line-through' : 'text-slate-300'}>
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onOpenProject(nextRelease.id)}
                className="btn btn-ghost h-8 w-full text-[11.5px]"
              >
                打开发售看板
                <ArrowRight size={12} />
              </button>
            </div>
          </div>
          )}

          <div className="panel panel-interactive card-sweep rise p-4" style={{ animationDelay: '300ms' }}>
            <SectionHeading
              title="团队动态"
              action={
                <span className="chip">
                  <span className="size-1.5 animate-pulse rounded-full bg-mint-400" /> 实时
                </span>
              }
            />
            <div className="mt-3.5 space-y-3.5">
              {ACTIVITY.map((item) => {
                const Icon = ACTIVITY_ICON[item.icon]
                return (
                  <div key={item.title} className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg ${ACTIVITY_TINT[item.tone]}`}
                    >
                      <Icon size={12} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] leading-snug text-slate-200">{item.title}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-faint">
                        <span className="truncate">{item.detail}</span>
                      </div>
                    </div>
                    <span className="shrink-0 text-[9px] text-faint">{item.when}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
        <div className="panel panel-interactive card-sweep rise p-4 sm:p-5" style={{ animationDelay: '340ms' }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionHeading
              title="收入趋势"
              hint={`已发售作品合并 · ${money(stats.gross)} 毛收入`}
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

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[10.5px]">
            <span className="inline-flex items-center gap-1.5 text-muted">
              <span className="size-1.5 rounded-full bg-brand-400" /> 合并毛收入
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted">
              <span className="size-1.5 rounded-full bg-mint-400" /> 净收入 {money(Math.round(stats.net))}
            </span>
            <span className="ml-auto inline-flex items-center gap-1.5 text-faint">
              <TrendingUp size={11} className="text-mint-400" /> 环比
              <Delta value={stats.growth} />
            </span>
          </div>

          <div className="mt-2">
            <AreaChart
              series={[{ name: '毛收入', color: '#66b8ef', data: stats.series }]}
              labels={seriesLabels(range)}
              height={216}
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { label: '毛收入', value: money(stats.gross), tone: 'text-slate-100' },
              { label: 'Steam 分成', value: `-${money(Math.round(stats.steamCut))}`, tone: 'text-muted' },
              { label: '退款', value: `-${money(Math.round(stats.refunds))}`, tone: 'text-rose-400' },
              { label: '净收入', value: money(Math.round(stats.net)), tone: 'text-mint-400' },
            ].map((item) => (
              <div key={item.label} className="panel-quiet px-3 py-2">
                <div className="text-[9.5px] text-faint">{item.label}</div>
                <div className={`mt-1 text-[12.5px] font-medium tabular ${item.tone}`}>{item.value}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel rise p-4 sm:p-5" style={{ animationDelay: '380ms' }}>
          <SectionHeading title="地区构成" hint="按累计毛收入拆分" />
          <div className="mt-4 flex items-center gap-5">
            <Donut
              size={150}
              thickness={13}
              data={regions.map((region, index) => ({
                name: region.name,
                value: region.share,
                color: CHART_COLORS[index % CHART_COLORS.length],
              }))}
              center={
                <div>
                  <div className="font-display text-[17px] font-semibold text-white tabular">
                    {percent(regions[0]?.share ?? 0, 0)}
                  </div>
                  <div className="text-[9px] text-faint">{regions[0]?.name ?? '—'}</div>
                </div>
              }
            />
            <div className="min-w-0 flex-1 space-y-2.5">
              {regions.map((region, index) => (
                <div key={region.name} className="flex items-center gap-2 text-[11px]">
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ background: CHART_COLORS[index % CHART_COLORS.length] }}
                  />
                  <span className="min-w-0 flex-1 truncate text-muted">{region.name}</span>
                  <span className="text-slate-200 tabular">{percent(region.share)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl border border-white/6 bg-white/[0.025] px-3 py-2.5">
            <div className="flex items-center gap-2">
              <AvatarStack names={['Evore', 'Lin', 'Momo']} />
              <div className="text-[10px] leading-tight text-faint">
                <div className="text-slate-300">发行团队 · 6 人协作中</div>
                <div>最近更新 5 分钟前</div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] text-mint-400">
              <ArrowUpRight size={11} />
              {compact(totalUnits())} 累计
            </span>
          </div>
        </div>
      </section>

      <section className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {ticker.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between rounded-xl border border-white/6 bg-white/[0.022] px-3.5 py-2.5"
          >
            <span className="inline-flex items-center gap-1.5 text-[10.5px] text-faint">
              <Sparkles size={11} className="text-brand-300/70" />
              {item.label}
            </span>
            <span className={`text-[11.5px] font-medium tabular ${item.tone}`}>{item.value}</span>
          </div>
        ))}
      </section>
    </div>
  )
}
