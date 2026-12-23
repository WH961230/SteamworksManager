import type { Project, ReleaseInfo } from '../types'

/** Deterministic revenue curve so the demo numbers stay stable between reloads. */
const revenueSeries = (
  seed: number,
  base: number,
  options: { saleAt?: number } = {},
): number[] => {
  let state = seed
  const random = () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }

  const weekendCurve = [1, 1.01, 1.02, 1.04, 1.12, 1.3, 1.22]
  const days = 365
  const values: number[] = []

  for (let i = 0; i < days; i += 1) {
    const season = 1 + 0.12 * Math.sin((i / days) * Math.PI * 2.2 + seed)
    const weekday = weekendCurve[(i + 3) % 7]
    const trend = 0.96 + 0.06 * Math.sin((i / days) * Math.PI)
    const sale =
      options.saleAt !== undefined && Math.abs(i - options.saleAt) <= 1
        ? 2.2 - Math.abs(i - options.saleAt) * 0.4
        : 1
    const noise = 0.82 + random() * 0.36
    values.push(Math.round(base * season * weekday * trend * sale * noise))
  }

  return values
}

const makeRelease = (
  config: Omit<ReleaseInfo, 'gross' | 'units' | 'funnel'>,
): ReleaseInfo => {
  const gross = config.revenue.reduce((acc, value) => acc + value, 0)
  const units = Math.round(gross / (config.price * 0.82))
  const wishlists = Math.round(units / 0.14)
  return {
    ...config,
    gross,
    units,
    funnel: { purchases: units, wishlists, views: Math.round(wishlists / 0.12) },
  }
}

const orbit = makeRelease({
  appId: 2314080,
  releasedOffset: -447,
  price: 19.99,
  discount: 20,
  revenue: revenueSeries(7, 2480, { saleAt: 348 }),
  refundRate: 2.4,
  reviews: { positive: 1842, total: 2014 },
  regions: [
    { name: '美国', share: 28.4 },
    { name: '中国', share: 19.8 },
    { name: '日本', share: 11.2 },
    { name: '德国', share: 7.4 },
    { name: '英国', share: 6.1 },
    { name: '其他', share: 27.1 },
  ],
  quotes: [
    {
      author: '空山',
      source: 'Steam 评测 · 42 小时',
      positive: true,
      text: '每张卡都像一段星区记忆。第一次构建出“回响轴”套牌时，我直接把整晚都搭进去了。',
      when: '3 天前',
    },
    {
      author: 'Marrow',
      source: 'Steam 评测 · 9 小时',
      positive: false,
      text: '第三幕的难度曲线断档明显，希望后续补丁能给出难度选项。',
      when: '1 周前',
    },
  ],
  platforms: ['Windows', 'macOS', 'Steam Deck'],
})

export const PROJECTS: Project[] = [
  {
    id: 'echoes-of-orbit',
    title: '星轨回响',
    en: 'Echoes of Orbit',
    tagline: '在坍缩星系里打捞记忆的牌组构筑 Roguelike',
    genres: ['Roguelike', '卡牌构筑', '剧情驱动'],
    stage: 'live',
    progress: 100,
    health: 'healthy',
    art: { from: '#241a5e', via: '#5b46cf', to: '#0a0c22' },
    teamSize: 14,
    owner: 'Evore',
    lastUpdate: '2 小时前',
    tasksDone: 412,
    tasksTotal: 412,
    milestones: [
      { title: '概念验证', offset: -790, status: 'done', note: '6 周做出可玩循环' },
      { title: 'Steam 页面公开', offset: -612, status: 'done', note: '首周积累 18,000 愿望单' },
      { title: '新品节 Demo', offset: -520, status: 'done', note: '同时在线峰值 4,200' },
      { title: '正式发售', offset: -447, status: 'done', note: '首月售出 6,400 份' },
      { title: '1.0 大版本更新', offset: -118, status: 'done', note: '新增无尽模式与创意工坊' },
    ],
    disciplines: [
      { name: '程序', done: 118, total: 118 },
      { name: '美术', done: 96, total: 96 },
      { name: '关卡', done: 54, total: 54 },
      { name: '音频', done: 28, total: 28 },
      { name: 'QA', done: 116, total: 116 },
    ],
    burn: [],
    budget: { used: 1_240_000, total: 1_300_000 },
    wishlists: 84_600,
    wishlistTrend: [84_600],
    build: { version: '1.2.6', branch: 'public', when: '今天 09:12', size: '4.8 GB' },
    release: orbit,
  },
]

export const getProject = (id: string) => PROJECTS.find((project) => project.id === id)

export const liveProjects = PROJECTS.filter((project) => project.release)
export const inDevelopment = PROJECTS.filter(
  (project) => project.stage === 'concept' || project.stage === 'production' || project.stage === 'polish',
)
export const upcoming = PROJECTS.filter((project) => project.stage === 'launch')

export type ActivityIcon = 'build' | 'milestone' | 'review' | 'revenue' | 'wishlist'

export interface ActivityItem {
  icon: ActivityIcon
  title: string
  detail: string
  when: string
  tone: 'brand' | 'mint' | 'amber' | 'iris'
}

export const ACTIVITY: ActivityItem[] = [
  {
    icon: 'build',
    title: '星轨回响 · 1.2.6 构建已上线',
    detail: 'Windows / macOS · 4.8 GB',
    when: '今天 09:12',
    tone: 'brand',
  },
  {
    icon: 'revenue',
    title: '星轨回响 · 昨日毛收入 $3,142',
    detail: '比 7 日均值高 18%，冬季特卖第 4 天',
    when: '1 小时前',
    tone: 'mint',
  },
  {
    icon: 'review',
    title: '星轨回响 · 新增 24 条评测',
    detail: '好评率 91.5%，集中称赋牌组构筑深度',
    when: '昨天',
    tone: 'amber',
  },
]
