import { useMemo, useState } from 'react'
import { KeyRound, Plug, ArrowRight, ChevronRight, Search, AlertCircle } from 'lucide-react'
import { useLiveWorkspace } from '../../lib/useLiveWorkspace'
import { money } from '../../lib/format'
import {
  artBackground,
  buildDate,
  filterMainApps,
  relative,
  typeLabel,
} from '../steamworks/meta'

export function LiveProjects({
  query,
  hasFinancial,
  onOpenProject,
  onOpenSteamworks,
}: {
  query: string
  hasFinancial: boolean
  onOpenProject: (id: string) => void
  onOpenSteamworks: () => void
}) {
  const { apps, builds, revenue, loading, error, refresh } = useLiveWorkspace(30, hasFinancial)
  const [localQuery, setLocalQuery] = useState(query)
  const [typeFilter, setTypeFilter] = useState('all')

  const keyword = (query || localQuery).trim().toLowerCase()

  const types = useMemo(() => {
    const counts = new Map<string, number>()
    for (const app of apps) counts.set(app.type, (counts.get(app.type) ?? 0) + 1)
    return [...counts.entries()]
  }, [apps])

  // DLC、原声带等子模块隶属于主应用，不计为独立项目
  const projectCount = useMemo(() => filterMainApps(apps).length, [apps])

  const filtered = useMemo(() => {
    const base =
      typeFilter === 'all'
        ? filterMainApps(apps)
        : apps.filter((app) => app.type === typeFilter)
    return base
      .filter(
        (app) =>
          keyword.length === 0 ||
          app.name.toLowerCase().includes(keyword) ||
          String(app.appid).includes(keyword),
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'))
  }, [apps, keyword, typeFilter])

  const revenueByApp = useMemo(
    () => new Map((revenue?.apps ?? []).map((a) => [a.appid, a])),
    [revenue],
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center py-40 text-[11px] text-faint">
        <span className="flex items-center gap-2">
          <span className="size-4 animate-pulse rounded-full bg-white/6" /> 正在从 Steamworks 读取应用…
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
            项目
          </h1>
          <p className="mt-1.5 text-[12.5px] text-muted">
            来自 Steamworks 的真实应用列表 · 点击应用查看构建历史、收入与愿望单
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

      <section
        className="rise panel panel-interactive card-sweep flex flex-wrap items-center justify-between gap-3 p-2.5 sm:p-3"
        style={{ animationDelay: '60ms' }}
      >
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/6 bg-black/25 p-1">
          <button
            type="button"
            onClick={() => setTypeFilter('all')}
            className="tab"
            data-active={typeFilter === 'all'}
          >
            全部
            <span className="ml-1 rounded bg-white/6 px-1 text-[9.5px] text-faint tabular">
              {projectCount}
            </span>
          </button>
          {types.map(([type, count]) => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className="tab"
              data-active={typeFilter === type}
            >
              {typeLabel(type)}
              <span className="ml-1 rounded bg-white/6 px-1 text-[9.5px] text-faint tabular">
                {count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-[10.5px] text-faint sm:inline">共 {filtered.length} 个结果</span>
          <label className="relative flex items-center">
            <Search size={12} className="pointer-events-none absolute left-2.5 text-faint" />
            <input
              value={localQuery}
              onChange={(event) => setLocalQuery(event.target.value)}
              placeholder="搜索名称或 AppID"
              className="h-8 w-[200px] rounded-lg border border-white/8 bg-white/[0.035] pl-7 pr-2.5 text-[11.5px] text-fg outline-none transition placeholder:text-faint focus:border-brand-400/40"
            />
          </label>
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="panel grid place-items-center py-20 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-white/5 text-faint">
            <Search size={20} />
          </span>
          <div className="mt-3 text-[13px] font-medium text-slate-200">
            {keyword || typeFilter !== 'all' ? '没有匹配的应用' : '该密钥下暂无应用'}
          </div>
          <div className="mt-1 text-[11.5px] text-faint">
            {keyword || typeFilter !== 'all'
              ? '换个关键词，或切换到「全部」'
              : apps.length > 0
                ? '应用均为 DLC 等子模块，已归入所属作品，可按类型查看'
                : '请到 Steamworks 群组页勾选应用后再连接'}
          </div>
        </div>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((app, index) => {
            const appRevenue = revenueByApp.get(app.appid)
            const appBuilds = builds[app.appid] ?? []
            const latest = appBuilds[0]
            return (
              <button
                key={app.appid}
                type="button"
                onClick={() => onOpenProject(String(app.appid))}
                className="rise panel panel-interactive group flex flex-col overflow-hidden text-left"
                style={{ animationDelay: `${80 + index * 45}ms` }}
              >
                <div
                  className="relative flex h-[118px] w-full items-end justify-between p-3"
                  style={{ background: artBackground(app.appid) }}
                >
                  <span className="rounded-full border border-white/12 bg-black/35 px-2 py-[3px] text-[10px] font-medium text-white/85 backdrop-blur">
                    {typeLabel(app.type)}
                  </span>
                  <span className="font-mono text-[26px] font-bold leading-none text-white/22 tabular">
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
                        AppID {app.appid} · {appBuilds.length} 个构建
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
                        {latest ? (
                          <>
                            <div>{relative(latest.createdAt)}更新</div>
                            <div className="mt-0.5">#{latest.buildId} · {latest.branch}</div>
                          </>
                        ) : (
                          <div>暂无构建</div>
                        )}
                      </div>
                    </div>
                    {latest && (
                      <div className="mt-2 text-[9px] text-faint">
                        最近构建 {buildDate(latest.createdAt)}
                        {latest.description ? ` · ${latest.description}` : ''}
                      </div>
                    )}
                  </div>
                </div>
              </button>
            )
          })}
        </section>
      )}
    </div>
  )
}
