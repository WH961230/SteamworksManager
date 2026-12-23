import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowRight, ChevronRight, Download, Plug, Plus, Search, Star, Users } from 'lucide-react'
import type { Project, SteamSession } from '../types'
import { PROJECTS } from '../data/projects'
import { isRefundRisk, projectRevenue, reviewScore } from '../lib/derive'
import { money, num, percent } from '../lib/format'
import { toast } from '../lib/toast'
import { useLiveWorkspace } from '../lib/useLiveWorkspace'
import { artBackground, filterMainApps, typeLabel } from './steamworks/meta'
import { Sparkline } from '../components/charts'
import { Artwork, Delta, HealthTag, SectionHeading } from '../components/ui'

/* --------------------------- released: demo -------------------------- */

function DemoProjectCard({ project, onOpen }: { project: Project; onOpen: () => void }) {
  const release = project.release
  const revenue = useMemo(() => (release ? projectRevenue(project.id, 30) : null), [
    project.id,
    release,
  ])

  return (
    <button
      type="button"
      onClick={onOpen}
      className="panel panel-interactive group flex flex-col overflow-hidden text-left"
    >
      <Artwork project={project} className="h-[128px] w-full" markSize={96}>
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <span className="rounded-full border border-white/12 bg-black/35 px-2 py-[3px] text-[10px] font-medium text-white/85 backdrop-blur">
            已发售
          </span>
          <HealthTag health={project.health} compact />
        </div>
      </Artwork>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[14px] font-semibold tracking-tight text-slate-100">
              {project.title}
            </h3>
            <div className="mt-0.5 truncate text-[10px] tracking-[0.12em] text-faint uppercase">
              {project.en}
            </div>
          </div>
          <ChevronRight
            size={15}
            className="mt-1 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-brand-300"
          />
        </div>

        <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-muted">{project.tagline}</p>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {project.genres.slice(0, 2).map((genre) => (
            <span key={genre} className="chip">{genre}</span>
          ))}
        </div>

        <div className="mt-auto border-t border-white/6 pt-3">
          {release && revenue ? (
            <div className="space-y-2">
              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="text-[9.5px] text-faint">近 30 天毛收入</div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="text-[15px] font-semibold text-slate-100 tabular">
                      {money(revenue.gross)}
                    </span>
                    <Delta value={revenue.growth} />
                  </div>
                </div>
                <div className="h-8 w-[84px] opacity-70 transition group-hover:opacity-100">
                  <Sparkline data={release.revenue.slice(-30)} color="#4ddcb0" height={32} />
                </div>
              </div>
              <div className="flex items-center justify-between text-[10px] text-faint">
                <span className="inline-flex items-center gap-1">
                  <Star size={10} className="text-amber-400" />
                  {reviewScore(release).toFixed(1)}% 好评
                </span>
                <span className="tabular">{num(revenue.units)} 份销量</span>
              </div>
            </div>
          ) : (
            <div className="text-[10.5px] text-faint">暂无收入数据</div>
          )}
          <div className="mt-2.5 flex items-center justify-between text-[9.5px] text-faint">
            <span className="inline-flex items-center gap-1">
              <Users size={10} />
              {project.teamSize} 人 · {project.owner}
            </span>
            <span>更新于 {project.lastUpdate}</span>
          </div>
        </div>
      </div>
    </button>
  )
}

/* --------------------------- released: live -------------------------- */

function LiveReleasedGrid({
  query,
  hasFinancial,
  onOpen,
}: {
  query: string
  hasFinancial: boolean
  onOpen: (id: string) => void
}) {
  const { apps, builds, revenue, loading, error } = useLiveWorkspace(30, hasFinancial)
  const revenueByApp = useMemo(
    () => new Map((revenue?.apps ?? []).map((a) => [a.appid, a])),
    [revenue],
  )

  const keyword = query.trim().toLowerCase()
  const mainApps = filterMainApps(apps)
  const subModuleCount = apps.length - mainApps.length

  const filtered = mainApps.filter(
    (app) =>
      keyword.length === 0 ||
      app.name.toLowerCase().includes(keyword) ||
      String(app.appid).includes(keyword),
  )

  if (loading) {
    return (
      <div className="grid place-items-center py-16 text-[11px] text-faint">
        <span className="animate-pulse">正在读取 Steamworks 应用…</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-400/25 bg-rose-400/10 p-4 text-[11px] text-rose-200">
        读取 Steamworks 应用失败：{error}
      </div>
    )
  }

  if (filtered.length === 0) {
    return (
      <div className="panel grid place-items-center py-14 text-center text-[11.5px] text-faint">
        {keyword ? '没有匹配的应用' : '该密钥下暂无已发售应用'}
      </div>
    )
  }

  return (
    <>
      {subModuleCount > 0 && (
        <div className="px-1 text-[10px] text-faint">
          另有 {subModuleCount} 个 DLC / 原声带等子模块已归入所属作品，不计为独立项目
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {filtered.map((app, index) => {
          const appRevenue = revenueByApp.get(app.appid)
          const appBuilds = builds[app.appid] ?? []
          const latest = appBuilds[0]
          const refundRate =
            appRevenue && appRevenue.grossUnits > 0
              ? (appRevenue.refundUnits / appRevenue.grossUnits) * 100
              : null
          const refundRisk = isRefundRisk(refundRate)
          return (
            <button
              key={app.appid}
              type="button"
              onClick={() => onOpen(String(app.appid))}
              className={`rise panel panel-interactive group flex flex-col overflow-hidden text-left ${
                refundRisk ? 'ring-1 ring-rose-400/50' : ''
              }`}
              style={{ animationDelay: `${60 + index * 45}ms` }}
            >
              <div
                className="relative flex h-[118px] w-full items-end justify-between p-3"
                style={{ background: artBackground(app.appid) }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full border border-white/12 bg-black/35 px-2 py-[3px] text-[10px] font-medium text-white/85 backdrop-blur">
                    已发售
                  </span>
                  {refundRisk && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/50 bg-rose-500/85 px-2 py-[3px] text-[10px] font-semibold text-white backdrop-blur">
                      <AlertTriangle size={9} />
                      退款风险
                    </span>
                  )}
                </div>
                <span className="font-mono text-[26px] font-bold leading-none text-white/20 tabular">
                  {app.appid}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[14px] font-semibold tracking-tight text-slate-100">
                      {app.name}
                    </h3>
                    <div className="mt-0.5 truncate text-[10px] tracking-[0.12em] text-faint">
                      {typeLabel(app.type)} · {appBuilds.length} 个构建
                    </div>
                  </div>
                  <ChevronRight
                    size={15}
                    className="mt-1 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-brand-300"
                  />
                </div>
                <div className="mt-auto border-t border-white/6 pt-3">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <div className="text-[9.5px] text-faint">近 30 天毛收入</div>
                      <div className="mt-0.5 text-[15px] font-semibold text-slate-100 tabular">
                        {appRevenue ? money(Math.round(appRevenue.gross)) : '—'}
                      </div>
                    </div>
                    <div className="text-right text-[10px] text-faint">
                      {latest ? `#${latest.buildId}` : '暂无构建'}
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[9.5px]">
                    {refundRate !== null ? (
                      <span
                        className={
                          refundRisk
                            ? 'inline-flex items-center gap-1 rounded bg-rose-400/15 px-1.5 py-0.5 font-medium text-rose-300'
                            : 'text-faint'
                        }
                      >
                        {refundRisk && <AlertTriangle size={9} />}
                        退款率 {percent(refundRate, 1)}
                        {refundRisk && ` · 超过 ${percent(50, 0)}`}
                      </span>
                    ) : (
                      <span className="text-faint">退款率 —</span>
                    )}
                  </div>
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </>
  )
}

/* ------------------------------- page -------------------------------- */

export function Projects({
  query,
  session,
  onOpenProject,
  onOpenSteamworks,
}: {
  query: string
  session: SteamSession
  onOpenProject: (id: string) => void
  onOpenSteamworks: () => void
}) {
  const [localQuery, setLocalQuery] = useState('')
  const keyword = (query || localQuery).trim().toLowerCase()

  const demoReleased = PROJECTS.filter((project) => project.release)

  return (
    <div className="space-y-6">
      <section className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10.5px] font-medium tracking-[0.18em] text-faint uppercase">
            {session.demo ? 'LIBRARY · DEMO' : 'STEAMWORKS · LIVE'}
          </div>
          <h1 className="mt-1.5 font-display text-[27px] font-semibold tracking-tight text-white sm:text-[30px]">
            已发售项目
          </h1>
          <p className="mt-1.5 text-[12.5px] text-muted">
            来自 Steamworks 的真实已发售应用 · 点击查看构建、收入与愿望单
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="relative flex items-center">
            <Search size={13} className="pointer-events-none absolute left-3 text-faint" />
            <input
              value={localQuery}
              onChange={(event) => setLocalQuery(event.target.value)}
              placeholder="搜索项目 / AppID"
              className="h-9 w-[200px] rounded-xl border border-white/8 bg-white/[0.035] pl-8 pr-3 text-[12px] text-fg outline-none transition placeholder:text-faint focus:border-brand-400/40"
            />
          </label>
          <button
            type="button"
            onClick={() => toast('报表导出已排队，完成后会通知你（演示）')}
            className="btn btn-ghost h-9"
          >
            <Download size={13.5} />
            导出报表
          </button>
          <button
            type="button"
            onClick={() =>
              toast('新建项目：请先在 Steamworks 创建 App，再回填到这里')}
            className="btn btn-primary h-9"
          >
            <Plus size={14} />
            新建项目
          </button>
        </div>
      </section>

      <section className="space-y-3">
        <SectionHeading
          title="已发售 Steamworks 项目"
          hint="点击查看构建、收入与愿望单"
          action={
            <button type="button" onClick={onOpenSteamworks} className="link-quiet text-[10.5px]">
              <Plug size={11} /> 管理
            </button>
          }
        />
        {session.demo ? (
          demoReleased.length === 0 ? (
            <div className="panel grid place-items-center py-14 text-center text-[11.5px] text-faint">
              暂无已发售项目
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {demoReleased.map((project, index) => (
                <div
                  key={project.id}
                  className="rise"
                  style={{ animationDelay: `${60 + index * 50}ms` }}
                >
                  <DemoProjectCard project={project} onOpen={() => onOpenProject(project.id)} />
                </div>
              ))}
            </div>
          )
        ) : (
          <LiveReleasedGrid query={keyword} hasFinancial={session.hasFinancial} onOpen={onOpenProject} />
        )}
      </section>

      <footer className="flex items-center justify-between gap-2 px-1 text-[10px] text-faint">
        <span>
          {session.demo
            ? '演示数据 · 已发售收入来自本地示例'
            : '已发售数据来自 Steamworks Publisher Web API'}
        </span>
        <button type="button" onClick={onOpenSteamworks} className="link-quiet">
          打开 Steamworks <ArrowRight size={11} />
        </button>
      </footer>
    </div>
  )
}
