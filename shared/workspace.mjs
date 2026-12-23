const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const text = (v, max = 10000) => typeof v === 'string' && v.length <= max
const finite = (v) => typeof v === 'number' && Number.isFinite(v)
const strings = (v) => Array.isArray(v) && v.length <= 1000 && v.every((x) => text(x))

export function validWorkspace(data) {
  if (!object(data) || !Array.isArray(data.projects) || data.projects.length > 500) return false
  if (Object.keys(data).some((key) => !['projects', 'paidOut'].includes(key))) return false
  if (data.paidOut !== null && (!finite(data.paidOut) || data.paidOut < 0)) return false
  const ids = new Set()
  return data.projects.every((p) => {
    if (!object(p) || !text(p.id, 200) || !p.id || ids.has(p.id)) return false
    ids.add(p.id)
    if (!['title', 'en', 'tagline', 'currentPhase', 'owner', 'lastUpdate'].every((key) => text(p[key]))) return false
    if (!finite(p.progress) || p.progress < 0 || p.progress > 100 || !finite(p.teamSize) || p.teamSize < 1) return false
    if (!strings(p.genres) || !object(p.art) || !['from', 'via', 'to'].every((key) => text(p.art[key], 200))) return false
    if (!Array.isArray(p.phases) || p.phases.length > 1000 || !p.phases.every((v) => object(v) && text(v.name) && ['done', 'active', 'upcoming'].includes(v.status))) return false
    if (!Array.isArray(p.risks) || p.risks.length > 10000 || !p.risks.every((v) => object(v) && text(v.title) && text(v.note) && ['high', 'mid', 'low'].includes(v.level))) return false
    if (!Array.isArray(p.tasks) || p.tasks.length > 10000) return false
    const tasks = new Set()
    if (!p.tasks.every((t) => {
      if (!object(t) || !text(t.id, 200) || !t.id || tasks.has(t.id)) return false
      tasks.add(t.id)
      return text(t.title) && text(t.phase) && ['todo', 'doing', 'done'].includes(t.status) && ['high', 'mid', 'low'].includes(t.priority) && (t.assignee === undefined || text(t.assignee)) && (t.due === undefined || (text(t.due, 10) && /^\d{4}-\d{2}-\d{2}$/.test(t.due)))
    })) return false
    if (p.linkedProjectIds !== undefined && !strings(p.linkedProjectIds)) return false
    if (p.budget !== undefined && (!object(p.budget) || !finite(p.budget.used) || !finite(p.budget.total))) return false
    return p.isCustom === undefined || typeof p.isCustom === 'boolean'
  })
}

export const EMPTY_WORKSPACE = { projects: [], paidOut: null }
