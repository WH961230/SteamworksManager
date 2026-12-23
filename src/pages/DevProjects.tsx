import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  CalendarClock,
  ChevronRight,
  ExternalLink,
  Plus,
  Search,
  Users,
} from 'lucide-react'
import type { DevProject } from '../types'
import { getDevProjects, newDevId, saveDevProject, taskTotals } from '../lib/devStore'
import { ProgressBar } from '../components/ui'

function DevCard({
  project,
  onOpen,
}: {
  project: DevProject
  onOpen: () => void
}) {
  const totals = taskTotals(project)
  const highRisk = project.risks.filter((risk) => risk.level === 'high').length
  const liveProgress =
    totals.total > 0 ? Math.round((totals.done / totals.total) * 100) : project.progress

  return (
    <button
      type="button"
      onClick={onOpen}
      className="panel panel-interactive card-sweep group flex h-full w-full flex-col overflow-hidden text-left"
    >
      <div
        className="relative flex h-[118px] w-full items-end justify-between p-3"
        style={{
          background: `linear-gradient(135deg, ${project.art.from}, ${project.art.via} 55%, ${project.art.to})`,
        }}
      >
        <span className="rounded-full border border-white/12 bg-black/35 px-2 py-[3px] text-[10px] font-medium text-white/85 backdrop-blur">
          在研
        </span>
        <span className="rounded-full border border-brand-400/30 bg-brand-400/15 px-2 py-[3px] text-[10px] font-medium text-brand-200 backdrop-blur">
          {project.currentPhase}
        </span>
      </div>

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
          {project.risks.length > 0 && (
            <span className={`chip ${highRisk > 0 ? '!text-rose-300' : ''}`}>
              风险 {project.risks.length}
            </span>
          )}
        </div>

        <div className="mt-auto border-t border-white/6 pt-3">
          <div className="flex items-center justify-between text-[10.5px]">
            <span className="text-muted">总进度</span>
            <span className="font-medium text-slate-200 tabular">{liveProgress}%</span>
          </div>
          <div className="mt-1.5">
            <ProgressBar
              value={liveProgress}
              tone="linear-gradient(90deg, #3f97db, #8ecdf6)"
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[9.5px] text-faint">
            <span className="inline-flex items-center gap-1">
              <CalendarClock size={10} />
              当前 {project.currentPhase}
            </span>
            <span className="tabular">{totals.done}/{totals.total} 任务</span>
          </div>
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

function DevCreateForm({
  onCreated,
  onCancel,
}: {
  onCreated: (project: DevProject) => void
  onCancel: () => void
}) {
  const [title, setTitle] = useState('')
  const [en, setEn] = useState('')
  const [tagline, setTagline] = useState('')
  const [genres, setGenres] = useState<string>('')
  const [currentPhase, setCurrentPhase] = useState('立项')
  const [phasesText, setPhasesText] = useState('立项')
  const [owner, setOwner] = useState('')
  const [teamSize, setTeamSize] = useState('1')
  const [progress, setProgress] = useState('0')

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    const id = newDevId(title.trim())
    const phaseList = phasesText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    if (!phaseList.includes(currentPhase)) phaseList.push(currentPhase)
    const phases = phaseList.map((name) => ({
      name,
      status: name === currentPhase ? ('active' as const) : ('upcoming' as const),
    }))
    const project: DevProject = {
      id,
      title: title.trim(),
      en: en.trim(),
      tagline: tagline.trim(),
      genres: genres.split(/[,，]/).map((g) => g.trim()).filter(Boolean),
      art: { from: '#0d2440', via: '#2f6f9e', to: '#050a12' },
      progress: Math.max(0, Math.min(100, Number(progress) || 0)),
      currentPhase,
      phases,
      risks: [],
      tasks: [],
      owner: owner.trim(),
      teamSize: Math.max(1, Number(teamSize) || 1),
      lastUpdate: '刚才',
      isCustom: true,
    }
    saveDevProject(project)
    onCreated(project)
  }

  return (
    <form onSubmit={submit} className="space-y-3 panel panel-interactive card-sweep p-4 sm:p-5 rise">
      <div className="text-[10px] font-medium tracking-[0.1em] text-slate-300 uppercase mb-1">
        新建在研项目
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="text-[10.5px] text-faint">项目名称</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：极夜协议"
            className="h-8 rounded-lg border border-white/8 bg-white/[0.035] pl-2 pr-2 text-[11.5px] text-fg outline-none focus:border-brand-400/40"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10.5px] text-faint">英文名</label>
          <input
            value={en}
            onChange={(e) => setEn(e.target.value)}
            placeholder="例如：Nightfall Protocol"
            className="h-8 rounded-lg border border-white/8 bg-white/[0.035] pl-2 pr-2 text-[11.5px] text-fg outline-none focus:border-brand-400/40"
          />
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-[10.5px] text-faint">一句话简介</label>
        <input
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="简要描述项目……"
          className="h-8 rounded-lg border border-white/8 bg-white/[0.035] pl-2 pr-2 text-[11.5px] text-fg outline-none focus:border-brand-400/40"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="text-[10.5px] text-faint">类型标签（逗号分隔）</label>
          <input
            value={genres}
            onChange={(e) => setGenres(e.target.value)}
            placeholder="例如：生存, 叙事, 合作"
            className="h-8 rounded-lg border border-white/8 bg-white/[0.035] pl-2 pr-2 text-[11.5px] text-fg outline-none focus:border-brand-400/40"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10.5px] text-faint">当前阶段</label>
          <input
            value={currentPhase}
            onChange={(e) => setCurrentPhase(e.target.value)}
            placeholder="例如：垂直切片"
            className="h-8 rounded-lg border border-white/8 bg-white/[0.035] pl-2 pr-2 text-[11.5px] text-fg outline-none focus:border-brand-400/40"
          />
        </div>
      </div>
      <div className="space-y-1">
        <label className="text-[10.5px] text-faint">阶段列表（每行一个，先后顺序）</label>
        <textarea
          value={phasesText}
          onChange={(e) => setPhasesText(e.target.value)}
          rows={4}
          placeholder="立项\n原型\n垂直切片\nAlpha\n发售准备"
          className="rounded-lg border border-white/8 bg-white/[0.035] pl-2 pr-2 text-[11.5px] text-fg outline-none focus:border-brand-400/40"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <label className="text-[10.5px] text-faint">总进度（%）</label>
          <input
            value={progress}
            onChange={(e) => setProgress(e.target.value)}
            placeholder="0"
            className="h-8 rounded-lg border border-white/8 bg-white/[0.035] pl-2 pr-2 text-[11.5px] text-fg outline-none focus:border-brand-400/40"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10.5px] text-faint">团队人数</label>
          <input
            value={teamSize}
            onChange={(e) => setTeamSize(e.target.value)}
            placeholder="1"
            className="h-8 rounded-lg border border-white/8 bg-white/[0.035] pl-2 pr-2 text-[11.5px] text-fg outline-none focus:border-brand-400/40"
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10.5px] text-faint">负责人</label>
          <input
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            placeholder="例如：Kai"
            className="h-8 rounded-lg border border-white/8 bg-white/[0.035] pl-2 pr-2 text-[11.5px] text-fg outline-none focus:border-brand-400/40"
          />
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="submit"
          className="btn btn-primary h-9 px-3"
          disabled={!title.trim()}
        >
          <Plus size={13} />
          创建
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="btn btn-ghost h-9 px-3 text-[11px]"
        >
          取消
        </button>
      </div>
    </form>
  )
}

export function DevProjects({
  onOpenDevProject,
}: {
  onOpenDevProject: (id: string) => void
}) {
  const [localQuery, setLocalQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const keyword = localQuery.trim().toLowerCase()

  const projects = useMemo(
    () =>
      getDevProjects().filter(
        (p) =>
          keyword.length === 0 ||
          p.title.toLowerCase().includes(keyword) ||
          p.en.toLowerCase().includes(keyword) ||
          p.genres.some((g) => g.toLowerCase().includes(keyword)),
      ),
    [keyword],
  )

  if (creating) {
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setCreating(false)}
          className="link-quiet mb-2 inline-flex text-[11px]"
        >
          <ArrowLeft size={12} /> 返回在研项目
        </button>
        <DevCreateForm
          onCreated={(project) => {
            setCreating(false)
            onOpenDevProject(project.id)
          }}
          onCancel={() => setCreating(false)}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <section className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10.5px] font-medium tracking-[0.18em] text-faint uppercase">
            STEAMWORKS · 在研
          </div>
          <h1 className="mt-1.5 font-display text-[27px] font-semibold tracking-tight text-white sm:text-[30px]">
            在研项目
          </h1>
          <p className="mt-1.5 text-[12.5px] text-muted">
            独立于 Steamworks AppID 管理开发进度，可自定义阶段与任务。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="relative flex items-center">
            <Search size={13} className="pointer-events-none absolute left-3 text-faint" />
            <input
              value={localQuery}
              onChange={(event) => setLocalQuery(event.target.value)}
              placeholder="搜索项目名称或标签"
              className="h-9 w-[220px] rounded-xl border border-white/8 bg-white/[0.035] pl-8 pr-3 text-[12px] text-fg outline-none transition placeholder:text-faint focus:border-brand-400/40"
            />
          </label>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="btn btn-primary h-9"
          >
            <Plus size={14} />
            新建在研项目
          </button>
        </div>
      </section>

      {projects.length === 0 ? (
        <div className="panel grid place-items-center py-16 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-white/5 text-faint">
            <ExternalLink size={20} />
          </span>
          <div className="mt-3 text-[13px] font-medium text-slate-200">
            没有匹配的在研项目
          </div>
          <div className="mt-1 text-[11.5px] text-faint">点击「新建在研项目」创建第一个</div>
        </div>
      ) : (
        <div className="grid auto-rows-[340px] gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {projects.map((project, index) => (
            <div
              key={project.id}
              className="rise h-full"
              style={{ animationDelay: `${60 + index * 50}ms` }}
            >
              <DevCard
                project={project}
                onOpen={() => onOpenDevProject(project.id)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
