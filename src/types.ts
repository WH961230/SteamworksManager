export type Stage = 'concept' | 'production' | 'polish' | 'launch' | 'live'
export type Health = 'healthy' | 'watch' | 'risk'
export type MilestoneStatus = 'done' | 'active' | 'upcoming'

export interface Milestone {
  title: string
  offset: number
  status: MilestoneStatus
  note: string
}

export interface Discipline {
  name: string
  done: number
  total: number
}

export interface RegionShare {
  name: string
  share: number
}

export interface ReviewQuote {
  author: string
  source: string
  positive: boolean
  text: string
  when: string
}

export interface ReleaseInfo {
  appId: number
  releasedOffset: number
  price: number
  discount: number
  revenue: number[]
  gross: number
  units: number
  refundRate: number
  reviews: { positive: number; total: number }
  regions: RegionShare[]
  funnel: { views: number; wishlists: number; purchases: number }
  quotes: ReviewQuote[]
  platforms: string[]
}

export interface Project {
  id: string
  title: string
  en: string
  tagline: string
  genres: string[]
  stage: Stage
  progress: number
  health: Health
  art: { from: string; via: string; to: string }
  teamSize: number
  owner: string
  lastUpdate: string
  tasksDone: number
  tasksTotal: number
  milestones: Milestone[]
  disciplines: Discipline[]
  burn: number[]
  budget: { used: number; total: number }
  wishlists: number
  wishlistTrend: number[]
  build?: { version: string; branch: string; when: string; size: string }
  nextMilestone?: {
    title: string
    offset: number
    items: { label: string; done: boolean }[]
  }
  releaseInDays?: number
  release?: ReleaseInfo
  risks?: { title: string; level: 'high' | 'mid' | 'low'; note: string }[]
}

export interface SteamSession {
  /** 工作区/发行团队显示名 */
  persona: string
  /** 服务端返回的脱敏标识（密钥掩码或演示 ID） */
  steamId: string
  /** 已授权的应用数量 */
  level: number
  demo: boolean
  mode: 'steamworks' | 'demo'
  hasFinancial: boolean
  keyMasked: string
}

export type TaskStatus = 'todo' | 'doing' | 'done'

export interface DevTask {
  id: string
  title: string
  phase: string
  status: TaskStatus
  priority: 'high' | 'mid' | 'low'
  assignee?: string
  due?: string
}

export interface DevPhase {
  name: string
  status: MilestoneStatus
}

export interface DevRisk {
  title: string
  level: 'high' | 'mid' | 'low'
  note: string
}

export interface DevProject {
  id: string
  title: string
  en: string
  tagline: string
  genres: string[]
  art: { from: string; via: string; to: string }
  progress: number
  currentPhase: string
  phases: DevPhase[]
  risks: DevRisk[]
  tasks: DevTask[]
  owner: string
  teamSize: number
  lastUpdate: string
  budget?: { used: number; total: number }
  /** 用户自建的在研项目，非默认样本 */
  isCustom?: boolean
  /** 关联的已发售项目标识（"app:<appId>" 或 "id:<projectId>"） */
  linkedProjectIds?: string[]
}

export type View =
  | { name: 'overview' }
  | { name: 'projects' }
  | { name: 'devProjects' }
  | { name: 'devProject'; id: string }
  | { name: 'steamworks' }
  | { name: 'revenue' }
  | { name: 'project'; id: string }
