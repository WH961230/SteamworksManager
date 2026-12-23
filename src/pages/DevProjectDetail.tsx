import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  CircleDashed,
  Edit2,
  Plus,
  Trash2,
} from 'lucide-react'
import type { DevPhase, DevProject, DevTask, SteamSession, TaskStatus } from '../types'
import { deleteDevProject, saveDevProject, taskTotals } from '../lib/devStore'
import { steamworks } from '../lib/steamworks'
import { ProgressBar, SectionHeading } from '../components/ui'

const STATUS_META: Record<TaskStatus, { label: string; tone: string; icon: typeof Circle }> = {
  todo: { label: '待办', tone: 'text-faint', icon: Circle },
  doing: { label: '进行中', tone: 'text-brand-300', icon: CircleDashed },
  done: { label: '已完成', tone: 'text-mint-400', icon: CheckCircle2 },
}

const PRIORITY_TINT: Record<string, string> = {
  high: 'text-rose-400 bg-rose-400/10',
  mid: 'text-amber-400 bg-amber-400/10',
  low: 'text-faint bg-white/5',
}
const PRIORITY_LABEL: Record<string, string> = {
  high: '高优先级',
  mid: '中优先级',
  low: '低优先级',
}

const TASK_FILTERS: { key: 'all' | TaskStatus; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'todo', label: '待办' },
  { key: 'doing', label: '进行中' },
  { key: 'done', label: '已完成' },
]

const RISK_TINT: Record<string, string> = {
  high: 'text-rose-400 bg-rose-400/12',
  mid: 'text-amber-400 bg-amber-400/12',
  low: 'text-mint-400 bg-mint-400/12',
}
const RISK_LABEL: Record<string, string> = { high: '高', mid: '中', low: '低' }

const stamp = () =>
  new Date()
    .toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
    .replace(',', '')

const isOverdue = (due?: string) => {
  if (!due) return false
  const date = new Date(`${due}T23:59:59`)
  return !Number.isNaN(date.getTime()) && date.getTime() < Date.now()
}

const buildPhases = (names: string[], currentPhase: string): DevPhase[] => {
  const idx = names.indexOf(currentPhase)
  return names.map((name, i) => ({
    name,
    status: name === currentPhase ? ('active' as const) : i < idx ? ('done' as const) : ('upcoming' as const),
  }))
}

export function DevProjectDetail({
  project,
  session,
  onBack,
  releaseCandidates = [],
  onOpenRelease,
}: {
  project: DevProject
  session?: SteamSession
  onBack: () => void
  releaseCandidates?: { key: string; label: string }[]
  onOpenRelease?: (key: string) => void
}) {
  const [current, setCurrent] = useState<DevProject>(project)
  const [editing, setEditing] = useState(false)
  const [linkPick, setLinkPick] = useState('')
  const [liveApps, setLiveApps] = useState<{ key: string; label: string }[]>([])

  useEffect(() => {
    if (!session || session.demo) return
    let cancelled = false
    steamworks
      .apps()
      .then((data) => {
        if (cancelled) return
        setLiveApps(data.apps.map((app) => ({ key: `app:${app.appid}`, label: app.name })))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [session])

  const candidates = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of releaseCandidates) map.set(item.key, item.label)
    for (const item of liveApps) map.set(item.key, item.label)
    return [...map.entries()].map(([key, label]) => ({ key, label }))
  }, [releaseCandidates, liveApps])

  const linkedKeys = current.linkedProjectIds ?? []
  const linkedLabels = linkedKeys.map((key) => ({
    key,
    label: candidates.find((item) => item.key === key)?.label ?? key,
  }))
  const canLink = Boolean(current.isCustom)

  const linkProject = (key: string) => {
    if (!key) return
    persist({
      ...current,
      linkedProjectIds: Array.from(new Set([...(current.linkedProjectIds ?? []), key])),
    })
    setLinkPick('')
  }

  const unlinkProject = (key: string) => {
    persist({
      ...current,
      linkedProjectIds: (current.linkedProjectIds ?? []).filter((item) => item !== key),
    })
  }

  const persist = (next: DevProject) => {
    const doingPhase = next.tasks.find((task) => task.status === 'doing')?.phase
    const phaseName = doingPhase ?? next.currentPhase
    const names = Array.from(new Set([...next.phases.map((phase) => phase.name), phaseName]))
    const withPhase: DevProject = {
      ...next,
      currentPhase: phaseName,
      phases: buildPhases(names, phaseName),
    }
    const withStamp = { ...withPhase, lastUpdate: stamp() }
    setCurrent(withStamp)
    saveDevProject(withStamp)
  }

  /* ---------------- 编辑表单 ---------------- */
  const [form, setForm] = useState(() => ({
    title: project.title,
    en: project.en,
    tagline: project.tagline,
    genres: project.genres.join(', '),
    phasesText: project.phases.map((p) => p.name).join('\n'),
    currentPhase: project.currentPhase,
    progress: String(project.progress),
    owner: project.owner,
    teamSize: String(project.teamSize),
  }))

  const phaseNames = form.phasesText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  const phaseOptions = Array.from(new Set([...phaseNames, form.currentPhase].filter(Boolean)))

  const saveProject = () => {
    const names = Array.from(new Set([...phaseNames, form.currentPhase].filter(Boolean)))
    persist({
      ...current,
      title: form.title.trim() || current.title,
      en: form.en.trim(),
      tagline: form.tagline.trim(),
      genres: form.genres.split(/[,，]/).map((g) => g.trim()).filter(Boolean),
      phases: buildPhases(names, form.currentPhase),
      currentPhase: form.currentPhase,
      progress: Math.max(0, Math.min(100, Number(form.progress) || 0)),
      owner: form.owner.trim(),
      teamSize: Math.max(1, Number(form.teamSize) || 1),
    })
    setEditing(false)
  }

  const deleteProject = () => {
    if (!window.confirm('确定删除该在研项目？')) return
    deleteDevProject(current.id)
    onBack()
  }

  /* ---------------- 任务 ---------------- */
  const [newTask, setNewTask] = useState<{
    title: string
    phase: string
    priority: 'high' | 'mid' | 'low'
    assignee: string
  }>({ title: '', phase: project.currentPhase, priority: 'mid', assignee: '' })

  const toggleTask = (id: string) => {
    persist({
      ...current,
      tasks: current.tasks.map((t) => {
        if (t.id !== id) return t
        const next: TaskStatus =
          t.status === 'done' ? 'todo' : t.status === 'todo' ? 'doing' : 'done'
        return { ...t, status: next }
      }),
    })
  }

  const removeTask = (id: string) => {
    persist({ ...current, tasks: current.tasks.filter((t) => t.id !== id) })
  }

  const addTask = () => {
    if (!newTask.title.trim()) return
    const task: DevTask = {
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: newTask.title.trim(),
      phase: newTask.phase || current.currentPhase,
      status: 'todo',
      priority: newTask.priority,
      assignee: newTask.assignee.trim() || undefined,
    }
    persist({ ...current, tasks: [...current.tasks, task] })
    setNewTask({ title: '', phase: newTask.phase, priority: 'mid', assignee: '' })
  }

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [taskEdit, setTaskEdit] = useState<{
    title: string
    phase: string
    priority: 'high' | 'mid' | 'low'
    assignee: string
    due: string
  }>({ title: '', phase: '', priority: 'mid', assignee: '', due: '' })

  const startEditTask = (task: DevTask) => {
    setEditingTaskId(task.id)
    setTaskEdit({
      title: task.title,
      phase: task.phase,
      priority: task.priority,
      assignee: task.assignee ?? '',
      due: task.due ?? '',
    })
  }

  const saveTask = () => {
    if (!editingTaskId || !taskEdit.title.trim()) return
    persist({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === editingTaskId
          ? {
              ...task,
              title: taskEdit.title.trim(),
              phase: taskEdit.phase || task.phase,
              priority: taskEdit.priority,
              assignee: taskEdit.assignee.trim() || undefined,
              due: taskEdit.due || undefined,
            }
          : task,
      ),
    })
    setEditingTaskId(null)
  }

  const [taskFilter, setTaskFilter] = useState<'all' | TaskStatus>('all')
  const [taskQuery, setTaskQuery] = useState('')

  const [newRisk, setNewRisk] = useState<{
    title: string
    level: 'high' | 'mid' | 'low'
    note: string
  }>({ title: '', level: 'mid', note: '' })
  const [riskEditIndex, setRiskEditIndex] = useState<number | null>(null)
  const [riskEdit, setRiskEdit] = useState<{
    title: string
    level: 'high' | 'mid' | 'low'
    note: string
  }>({ title: '', level: 'mid', note: '' })

  const addRisk = () => {
    if (!newRisk.title.trim()) return
    persist({
      ...current,
      risks: [
        ...current.risks,
        { title: newRisk.title.trim(), level: newRisk.level, note: newRisk.note.trim() },
      ],
    })
    setNewRisk({ title: '', level: 'mid', note: '' })
  }

  const startEditRisk = (index: number) => {
    const risk = current.risks[index]
    if (!risk) return
    setRiskEditIndex(index)
    setRiskEdit({ title: risk.title, level: risk.level, note: risk.note })
  }

  const saveRisk = () => {
    if (riskEditIndex === null || !riskEdit.title.trim()) return
    persist({
      ...current,
      risks: current.risks.map((risk, index) =>
        index === riskEditIndex
          ? {
              ...risk,
              title: riskEdit.title.trim(),
              level: riskEdit.level,
              note: riskEdit.note.trim(),
            }
          : risk,
      ),
    })
    setRiskEditIndex(null)
  }

  const removeRisk = (index: number) => {
    persist({ ...current, risks: current.risks.filter((_, i) => i !== index) })
  }

  const doingPhase = current.tasks.find((task) => task.status === 'doing')?.phase
  const activePhase = doingPhase ?? current.currentPhase
  const totals = taskTotals(current)
  const liveProgress =
    totals.total > 0 ? Math.round((totals.done / totals.total) * 100) : current.progress

  const grouped = useMemo(() => {
    const order = current.phases.map((p) => p.name)
    const keyword = taskQuery.trim().toLowerCase()
    const map = new Map<string, DevTask[]>()
    for (const task of current.tasks) {
      if (taskFilter !== 'all' && task.status !== taskFilter) continue
      if (
        keyword &&
        !task.title.toLowerCase().includes(keyword) &&
        !(task.assignee ?? '').toLowerCase().includes(keyword)
      ) {
        continue
      }
      const list = map.get(task.phase) ?? []
      list.push(task)
      map.set(task.phase, list)
    }
    return order
      .filter((name) => map.has(name))
      .concat([...map.keys()].filter((name) => !order.includes(name)))
      .map((name) => ({ name, tasks: map.get(name) ?? [] }))
  }, [current.phases, current.tasks, taskFilter, taskQuery])

  return (
    <div className="space-y-5">
      <section className="rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <button type="button" onClick={onBack} className="link-quiet inline-flex text-[11px]">
              <ArrowLeft size={12} /> 返回在研项目
            </button>
            <button
              type="button"
              onClick={deleteProject}
              className="link-quiet inline-flex text-[11px] text-rose-400 hover:text-rose-300"
            >
              <Trash2 size={12} /> 删除
            </button>
          </div>
          <div className="flex items-center gap-3">
            <div
              className="grid size-14 shrink-0 place-items-center rounded-2xl font-display text-[16px] font-bold text-white/85"
              style={{
                background: `linear-gradient(135deg, ${current.art.from}, ${current.art.via} 55%, ${current.art.to})`,
              }}
            >
              {current.title.slice(0, 1)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-amber-400/30 bg-amber-400/12 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                  在研
                </span>
                <span className="text-[10px] tracking-[0.14em] text-faint uppercase">{current.en}</span>
                {current.isCustom && (
                  <span className="rounded border border-white/8 px-1.5 py-0.5 text-[9px] text-faint">自建</span>
                )}
              </div>
              <h1 className="mt-1 font-display text-[26px] font-semibold tracking-tight text-white sm:text-[29px]">
                {current.title}
              </h1>
              <p className="mt-0.5 text-[12px] text-muted">{current.tagline}</p>
            </div>
          </div>
        </div>
        <button type="button" onClick={() => setEditing((v) => !v)} className="btn btn-ghost h-9">
          <Edit2 size={13} /> {editing ? '收起编辑' : '编辑项目'}
        </button>
      </section>

      {editing && (
        <section className="panel panel-interactive card-sweep rise space-y-3 p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="项目名称">
              <input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className={inputCls} />
            </Field>
            <Field label="英文名">
              <input value={form.en} onChange={(e) => setForm((f) => ({ ...f, en: e.target.value }))} className={inputCls} />
            </Field>
          </div>
          <Field label="一句话简介">
            <input value={form.tagline} onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))} className={inputCls} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="类型标签（逗号分隔）">
              <input value={form.genres} onChange={(e) => setForm((f) => ({ ...f, genres: e.target.value }))} className={inputCls} />
            </Field>
            <Field label="默认阶段（无进行中任务时使用）">
              <select
                value={form.currentPhase}
                onChange={(e) => setForm((f) => ({ ...f, currentPhase: e.target.value }))}
                className={inputCls}
              >
                {phaseOptions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="阶段列表（每行一个，按先后顺序，可增删）">
            <textarea
              value={form.phasesText}
              onChange={(e) => setForm((f) => ({ ...f, phasesText: e.target.value }))}
              rows={5}
              className="w-full rounded-lg border border-white/8 bg-white/[0.035] px-2 py-1.5 text-[12px] text-fg outline-none focus:border-brand-400/40"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="总进度（%）">
              <input value={form.progress} onChange={(e) => setForm((f) => ({ ...f, progress: e.target.value }))} className={inputCls} />
            </Field>
            <Field label="团队人数">
              <input value={form.teamSize} onChange={(e) => setForm((f) => ({ ...f, teamSize: e.target.value }))} className={inputCls} />
            </Field>
            <Field label="负责人">
              <input value={form.owner} onChange={(e) => setForm((f) => ({ ...f, owner: e.target.value }))} className={inputCls} />
            </Field>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={saveProject} className="btn btn-primary h-9 px-4">保存</button>
            <button type="button" onClick={() => setEditing(false)} className="btn btn-ghost h-9 px-4">取消</button>
          </div>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="panel panel-interactive card-sweep rise p-4">
          <div className="text-[10.5px] text-muted">总进度</div>
          <div className="mt-2 flex items-end justify-between">
            <span className="font-display text-[26px] font-semibold leading-none text-white tabular">{liveProgress}%</span>
            <span className="text-[10px] text-faint tabular">{totals.done}/{totals.total} 任务</span>
          </div>
          <div className="mt-2.5">
            <ProgressBar value={liveProgress} tone="linear-gradient(90deg, #3f97db, #8ecdf6)" />
          </div>
        </div>
        <div className="panel panel-interactive card-sweep p-4 rise">
          <div className="text-[10.5px] text-muted">当前环节</div>
          <div className="mt-2 text-[17px] font-semibold text-slate-100">{activePhase}</div>
          <div className="mt-1 text-[10px] text-faint">进行中 {totals.doing} · 待办 {totals.todo}</div>
        </div>
        <div className="panel panel-interactive card-sweep p-4 rise">
          <div className="text-[10.5px] text-muted">风险点</div>
          <div className="mt-2 text-[17px] font-semibold text-slate-100">{current.risks.length} 项</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {current.risks.map((risk) => (
              <span key={risk.title} className={`rounded px-1.5 py-0.5 text-[9px] font-medium ${RISK_TINT[risk.level]}`}>
                {RISK_LABEL[risk.level]}
              </span>
            ))}
          </div>
        </div>
        <div className="panel panel-interactive card-sweep p-4 rise">
          <div className="text-[10.5px] text-muted">团队</div>
          <div className="mt-2 text-[17px] font-semibold text-slate-100">{current.teamSize} 人</div>
          <div className="mt-1 text-[10px] text-faint">{current.owner} · 更新于 {current.lastUpdate}</div>
        </div>
      </section>

      <section className="panel panel-interactive card-sweep rise overflow-hidden">
        <div className="px-4 pt-4 sm:px-5">
          <SectionHeading title="任务清单" hint="点击左侧圆圈切换：待办 → 进行中 → 已完成" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 px-4 sm:px-5">
          <div className="flex items-center gap-1 rounded-xl border border-white/7 bg-black/25 p-1">
            {TASK_FILTERS.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setTaskFilter(option.key)}
                className="tab"
                data-active={taskFilter === option.key}
              >
                {option.label}
              </button>
            ))}
          </div>
          <input
            value={taskQuery}
            onChange={(e) => setTaskQuery(e.target.value)}
            placeholder="搜索任务或负责人"
            className="h-8 min-w-[180px] flex-1 rounded-lg border border-white/8 bg-white/[0.035] px-2 text-[11.5px] text-fg outline-none placeholder:text-faint focus:border-brand-400/40"
          />
        </div>
        <div className="space-y-5 p-4 sm:p-5">
          {grouped.length === 0 && (
            <div className="py-10 text-center text-[11.5px] text-faint">
              还没有任务，在下方输入框按回车添加第一个
            </div>
          )}
          {grouped.map((group) => {
            const doneCount = group.tasks.filter((t) => t.status === 'done').length
            return (
              <div key={group.name}>
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-[12px] font-medium text-slate-200">{group.name}</span>
                  <span className="text-[10px] tabular text-faint">{doneCount}/{group.tasks.length}</span>
                </div>
                <div className="space-y-1.5">
                  {group.tasks.map((task) => {
                    const meta = STATUS_META[task.status]
                    const Icon = meta.icon
                    if (editingTaskId === task.id) {
                      return (
                        <div
                          key={task.id}
                          className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-400/30 bg-white/[0.03] px-3 py-2"
                        >
                          <input
                            value={taskEdit.title}
                            onChange={(e) => setTaskEdit((t) => ({ ...t, title: e.target.value }))}
                            className={`${inputCls} min-w-[160px] flex-1`}
                            onKeyDown={(e) => e.key === 'Enter' && saveTask()}
                          />
                          <select
                            value={taskEdit.phase}
                            onChange={(e) => setTaskEdit((t) => ({ ...t, phase: e.target.value }))}
                            className={inputCls}
                          >
                            {current.phases.map((p) => (
                              <option key={p.name} value={p.name}>{p.name}</option>
                            ))}
                          </select>
                          <select
                            value={taskEdit.priority}
                            onChange={(e) =>
                              setTaskEdit((t) => ({
                                ...t,
                                priority: e.target.value as 'high' | 'mid' | 'low',
                              }))
                            }
                            className={inputCls}
                          >
                            <option value="mid">中优先级</option>
                            <option value="high">高优先级</option>
                            <option value="low">低优先级</option>
                          </select>
                          <input
                            value={taskEdit.assignee}
                            onChange={(e) => setTaskEdit((t) => ({ ...t, assignee: e.target.value }))}
                            placeholder="负责人"
                            className={inputCls}
                          />
                          <input
                            type="date"
                            value={taskEdit.due}
                            onChange={(e) => setTaskEdit((t) => ({ ...t, due: e.target.value }))}
                            className={inputCls}
                            title="截止日期"
                          />
                          <button type="button" onClick={saveTask} className="btn btn-primary h-8 px-2.5 text-[11px]">
                            保存
                          </button>
                          <button type="button" onClick={() => setEditingTaskId(null)} className="btn btn-ghost h-8 px-2.5 text-[11px]">
                            取消
                          </button>
                        </div>
                      )
                    }
                    return (
                      <div key={task.id} className="flex items-center gap-2.5 rounded-xl border border-white/6 bg-white/[0.02] px-3 py-2">
                        <button type="button" onClick={() => toggleTask(task.id)} className={`grid size-5 shrink-0 place-items-center ${meta.tone}`} aria-label={meta.label}>
                          <Icon size={13} />
                        </button>
                        <span className={`min-w-0 flex-1 truncate text-[12px] ${task.status === 'done' ? 'text-faint line-through' : 'text-slate-200'}`}>
                          {task.title}
                        </span>
                        <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] ${PRIORITY_TINT[task.priority]}`}>
                          {PRIORITY_LABEL[task.priority]}
                        </span>
                        {task.assignee && <span className="shrink-0 text-[9.5px] text-faint">{task.assignee}</span>}
                        {task.due && (
                          <span
                            className={`shrink-0 text-[9.5px] tabular ${
                              task.status !== 'done' && isOverdue(task.due)
                                ? 'text-rose-400'
                                : 'text-faint'
                            }`}
                          >
                            {task.due}
                          </span>
                        )}
                        <button type="button" onClick={() => startEditTask(task)} className="shrink-0 text-faint/50 hover:text-brand-300" aria-label="编辑任务">
                          <Edit2 size={12} />
                        </button>
                        <button type="button" onClick={() => removeTask(task.id)} className="shrink-0 text-faint/50 hover:text-rose-400" aria-label="删除任务">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
          <div className="flex flex-wrap items-center gap-2 border-t border-white/6 pt-3">
            <input
              value={newTask.title}
              onChange={(e) => setNewTask((n) => ({ ...n, title: e.target.value }))}
              placeholder="新建任务标题…回车添加"
              className={`${inputCls} flex-1 min-w-[180px]`}
              onKeyDown={(e) => e.key === 'Enter' && addTask()}
            />
            <select value={newTask.phase} onChange={(e) => setNewTask((n) => ({ ...n, phase: e.target.value }))} className={inputCls}>
              {current.phases.map((p) => (
                <option key={p.name} value={p.name}>{p.name}</option>
              ))}
            </select>
            <select value={newTask.priority} onChange={(e) => setNewTask((n) => ({ ...n, priority: e.target.value as 'high' | 'mid' | 'low' }))} className={inputCls}>
              <option value="mid">中优先级</option>
              <option value="high">高优先级</option>
              <option value="low">低优先级</option>
            </select>
            <input
              value={newTask.assignee}
              onChange={(e) => setNewTask((n) => ({ ...n, assignee: e.target.value }))}
              placeholder="负责人（可选）"
              className={inputCls}
              onKeyDown={(e) => e.key === 'Enter' && addTask()}
            />
            <button type="button" onClick={addTask} className="btn btn-ghost h-8 px-2.5">
              <Plus size={13} />
            </button>
          </div>
        </div>
      </section>

      <section className="panel rise p-4 sm:p-5">
        <SectionHeading title="关联已发售项目" hint="绑定后可在两个详情页之间互相跳转" />
        <div className="mt-3 space-y-2">
          {linkedLabels.length === 0 ? (
            <div className="text-[11px] text-faint">暂未关联已发售项目</div>
          ) : (
            linkedLabels.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/6 bg-white/[0.02] px-3 py-2"
              >
                <button
                  type="button"
                  onClick={() => onOpenRelease?.(item.key)}
                  className="min-w-0 flex-1 truncate text-left text-[12px] text-slate-200 transition hover:text-brand-300"
                >
                  {item.label}
                </button>
                {canLink && (
                  <button
                    type="button"
                    onClick={() => unlinkProject(item.key)}
                    className="shrink-0 text-faint/60 hover:text-rose-400"
                    aria-label="解除关联"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            ))
          )}
          {canLink ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <select
                value={linkPick}
                onChange={(e) => setLinkPick(e.target.value)}
                className={`${inputCls} min-w-[180px]`}
              >
                <option value="">选择已发售项目…</option>
                {candidates
                  .filter((item) => !linkedKeys.includes(item.key))
                  .map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={() => linkProject(linkPick)}
                disabled={!linkPick}
                className="btn btn-primary h-8 px-3 text-[11px]"
              >
                绑定
              </button>
            </div>
          ) : (
            <div className="pt-1 text-[10px] text-faint">默认示例项目只读，无法绑定或解绑</div>
          )}
        </div>
      </section>

      <section className="panel panel-interactive card-sweep rise p-4 sm:p-5">
        <SectionHeading title="风险点" hint="需要持续关注的问题，可新增、编辑、删除" />
        <div className="mt-3 space-y-2.5">
          {current.risks.length === 0 ? (
            <div className="py-8 text-center text-[11px] text-faint">暂无风险项</div>
          ) : (
            current.risks.map((risk, index) =>
              riskEditIndex === index ? (
                <div
                  key={index}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-400/30 bg-white/[0.03] p-3"
                >
                  <input
                    value={riskEdit.title}
                    onChange={(e) => setRiskEdit((r) => ({ ...r, title: e.target.value }))}
                    placeholder="风险标题"
                    className={`${inputCls} min-w-[160px] flex-1`}
                  />
                  <select
                    value={riskEdit.level}
                    onChange={(e) =>
                      setRiskEdit((r) => ({ ...r, level: e.target.value as 'high' | 'mid' | 'low' }))
                    }
                    className={inputCls}
                  >
                    <option value="high">高风险</option>
                    <option value="mid">中风险</option>
                    <option value="low">低风险</option>
                  </select>
                  <input
                    value={riskEdit.note}
                    onChange={(e) => setRiskEdit((r) => ({ ...r, note: e.target.value }))}
                    placeholder="备注"
                    className={`${inputCls} min-w-[160px] flex-1`}
                  />
                  <button type="button" onClick={saveRisk} className="btn btn-primary h-8 px-2.5 text-[11px]">
                    保存
                  </button>
                  <button type="button" onClick={() => setRiskEditIndex(null)} className="btn btn-ghost h-8 px-2.5 text-[11px]">
                    取消
                  </button>
                </div>
              ) : (
                <div key={index} className="rounded-xl border border-white/6 bg-white/[0.02] p-3">
                  <div className="flex items-start gap-2">
                    <span className={`mt-0.5 rounded px-1.5 py-0.5 text-[9px] font-medium ${RISK_TINT[risk.level]}`}>
                      {RISK_LABEL[risk.level]}风险
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11.5px] leading-snug text-slate-200">{risk.title}</div>
                      <div className="mt-0.5 text-[10px] text-faint">{risk.note}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startEditRisk(index)}
                      className="shrink-0 text-faint/50 hover:text-brand-300"
                      aria-label="编辑风险"
                    >
                      <Edit2 size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRisk(index)}
                      className="shrink-0 text-faint/50 hover:text-rose-400"
                      aria-label="删除风险"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ),
            )
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/6 pt-3">
          <input
            value={newRisk.title}
            onChange={(e) => setNewRisk((r) => ({ ...r, title: e.target.value }))}
            placeholder="新增风险标题…回车添加"
            className={`${inputCls} min-w-[160px] flex-1`}
            onKeyDown={(e) => e.key === 'Enter' && addRisk()}
          />
          <select
            value={newRisk.level}
            onChange={(e) => setNewRisk((r) => ({ ...r, level: e.target.value as 'high' | 'mid' | 'low' }))}
            className={inputCls}
          >
            <option value="high">高风险</option>
            <option value="mid">中风险</option>
            <option value="low">低风险</option>
          </select>
          <input
            value={newRisk.note}
            onChange={(e) => setNewRisk((r) => ({ ...r, note: e.target.value }))}
            placeholder="备注（可选）"
            className={`${inputCls} min-w-[160px] flex-1`}
            onKeyDown={(e) => e.key === 'Enter' && addRisk()}
          />
          <button type="button" onClick={addRisk} className="btn btn-ghost h-8 px-2.5">
            <Plus size={13} />
          </button>
        </div>
      </section>
    </div>
  )
}

const inputCls =
  'h-8 rounded-lg border border-white/8 bg-white/[0.035] px-2 text-[12px] text-fg outline-none focus:border-brand-400/40'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] tracking-[0.1em] text-faint uppercase">{label}</label>
      {children}
    </div>
  )
}
