import type { DevProject } from '../types'
import { cloudProjects, isCloudWorkspace, writeCloudProjects } from './workspaceStore'

const KEY = 'steamline:devProjects'

const DEFAULT: DevProject[] = [
  {
    id: 'nightfall-protocol',
    title: '极夜协议',
    en: 'Nightfall Protocol',
    tagline: '永夜雪原上，为最后一座监听站守住信号',
    genres: ['生存', '叙事', '合作'],
    art: { from: '#0d2440', via: '#2f6f9e', to: '#050a12' },
    progress: 42,
    currentPhase: '垂直切片',
    phases: [
      { name: '立项', status: 'done' },
      { name: '原型', status: 'done' },
      { name: '垂直切片', status: 'active' },
      { name: 'Alpha', status: 'upcoming' },
      { name: '发售准备', status: 'upcoming' },
    ],
    risks: [
      { title: '雪暴天气系统在 Steam Deck 上掉到 41fps', level: 'high', note: '本周内决定是否降级粒子与体积雾方案' },
      { title: '联机同步尚未通过 4 人稳定性测试', level: 'mid', note: '依赖网络库升级，排期可能挤压垂直切片' },
      { title: '主美术产能偏紧', level: 'low', note: '外包第二批交付延后约 1 周' },
    ],
    tasks: [
      { id: 't1', title: '世界观设定集初稿', phase: '立项', status: 'done', priority: 'mid', assignee: 'Lin' },
      { id: 't2', title: '核心循环纸面推演', phase: '立项', status: 'done', priority: 'high', assignee: 'Kai' },
      { id: 't3', title: '雪原场景灰盒搭建', phase: '原型', status: 'done', priority: 'high', assignee: 'Momo' },
      { id: 't4', title: '日志播报与语音系统原型', phase: '原型', status: 'done', priority: 'mid', assignee: 'Yuu' },
      { id: 't5', title: '逐日天气循环系统', phase: '垂直切片', status: 'doing', priority: 'high', assignee: 'Kai' },
      { id: 't6', title: '监听站建造与升级界面', phase: '垂直切片', status: 'doing', priority: 'high', assignee: 'Lin' },
      { id: 't7', title: '四人联机同步压力测试', phase: '垂直切片', status: 'todo', priority: 'high', assignee: 'Kai' },
      { id: 't8', title: '第二区域「冰裂隙」白模', phase: '垂直切片', status: 'todo', priority: 'mid', assignee: 'Momo' },
      { id: 't9', title: '环境音景第一版混音', phase: '垂直切片', status: 'todo', priority: 'low', assignee: 'Yuu' },
      { id: 't10', title: '垂直切片试玩会', phase: '垂直切片', status: 'todo', priority: 'mid', assignee: 'Evore' },
      { id: 't11', title: '全关卡流程串通（Alpha）', phase: 'Alpha', status: 'todo', priority: 'high' },
      { id: 't12', title: '成就与创意工坊接入', phase: 'Alpha', status: 'todo', priority: 'mid' },
      { id: 't13', title: '商店页与预告片定稿', phase: '发售准备', status: 'todo', priority: 'mid' },
    ],
    owner: 'Kai',
    teamSize: 7,
    lastUpdate: '刚才',
    budget: { used: 168_000, total: 320_000 },
  },
]

const makeDevId = (title: string, used: Set<string>) => {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'dev'
  let id = base
  let n = 2
  while (used.has(id)) {
    id = `${base}-${n}`
    n += 1
  }
  return id
}

export const loadDevProjects = (): DevProject[] => {
  if (isCloudWorkspace()) return structuredClone(cloudProjects() ?? [])
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return DEFAULT

    const used = new Set<string>()
    let changed = false
    const fixed = arr.map((item: DevProject) => {
      if (!item || typeof item !== 'object') {
        changed = true
        return item
      }
      if (!item.id || used.has(item.id)) {
        changed = true
        const id = makeDevId(item.title ?? 'dev', used)
        used.add(id)
        return { ...item, id }
      }
      used.add(item.id)
      return item
    })
    if (changed) saveDevProjects(fixed as DevProject[])
    return fixed as DevProject[]
  } catch {
    return DEFAULT
  }
}

export const saveDevProjects = (arr: DevProject[]) => {
  if (isCloudWorkspace()) writeCloudProjects(arr)
  else localStorage.setItem(KEY, JSON.stringify(arr))
}

export const getDevProjects = (): DevProject[] => loadDevProjects()

export const getDevProject = (id: string): DevProject | undefined =>
  loadDevProjects().find((p) => p.id === id)

export const saveDevProject = (project: DevProject) => {
  const arr = loadDevProjects()
  const index = arr.findIndex((p) => p.id === project.id)
  if (index >= 0) arr[index] = project
  else arr.push(project)
  saveDevProjects(arr)
}

export const deleteDevProject = (id: string) => {
  const arr = loadDevProjects().filter((p) => p.id !== id)
  saveDevProjects(arr)
}

export const isDevProject = (id: string) => loadDevProjects().some((p) => p.id === id)

export const newDevId = (title: string) => {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'dev'
  let id = base
  let n = 2
  while (loadDevProjects().some((p) => p.id === id)) {
    id = `${base}-${n}`
    n += 1
  }
  return id
}

export const taskTotals = (project: DevProject) => {
  const total = project.tasks.length
  const done = project.tasks.filter((task) => task.status === 'done').length
  const doing = project.tasks.filter((task) => task.status === 'doing').length
  return { total, done, doing, todo: total - done - doing }
}

/** 已发售项目的绑定标识：优先 appId，回退项目 id */
export const releaseLinkKey = (project: { id: string; appId?: number }) =>
  project.appId ? `app:${project.appId}` : `id:${project.id}`

/** 找出所有关联到某个已发售项目 key 的在研项目 */
export const devProjectsLinkedTo = (key: string) =>
  loadDevProjects().filter((project) => (project.linkedProjectIds ?? []).includes(key))
