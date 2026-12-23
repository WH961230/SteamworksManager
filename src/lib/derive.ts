import type { ReleaseInfo } from '../types'
import { PROJECTS, liveProjects } from '../data/projects'
import { formatShortDate } from './format'

/** 退款率风险阈值（%），超过即视为存在退款风险 */
export const REFUND_RISK_RATE = 50

export const isRefundRisk = (rate: number | null) =>
  rate !== null && rate > REFUND_RISK_RATE

export const sum = (values: number[]) => values.reduce((acc, value) => acc + value, 0)

export const tail = (values: number[], length: number) => values.slice(-length)

export const growth = (current: number, previous: number) =>
  previous === 0 ? 0 : ((current - previous) / previous) * 100

export const reviewScore = (release: ReleaseInfo) =>
  release.reviews.total === 0 ? 0 : (release.reviews.positive / release.reviews.total) * 100

export interface RangeStats {
  gross: number
  previousGross: number
  growth: number
  units: number
  grossUnits: number
  refunds: number
  refundUnits: number
  netUnits: number
  steamCut: number
  tax: number
  net: number
  refundRate: number
  series: number[]
}

export const rangeStats = (release: ReleaseInfo, range: number): RangeStats => {
  const all = release.revenue
  const series = all.slice(-range)
  const gross = sum(series)

  const previous =
    all.length >= range * 2
      ? sum(all.slice(-range * 2, -range))
      : sum(all.slice(0, Math.max(1, Math.floor(all.length / 2))))

  const realizedPrice = release.gross / release.units
  const refunds = (gross * release.refundRate) / 100
  const steamCut = gross * 0.3
  const tax = (gross - steamCut - refunds) * 0.1
  const grossUnits = Math.round(gross / realizedPrice)
  const refundUnits = Math.round((grossUnits * release.refundRate) / 100)
  const netUnits = grossUnits - refundUnits

  return {
    gross,
    previousGross: previous,
    growth: growth(gross, previous),
    units: grossUnits,
    grossUnits,
    refunds,
    refundUnits,
    netUnits,
    steamCut,
    tax,
    net: gross - steamCut - refunds - tax,
    refundRate: release.refundRate,
    series,
  }
}

export const projectRevenue = (projectId: string, range = 30) => {
  const project = PROJECTS.find((item) => item.id === projectId)
  if (!project?.release) return null
  return rangeStats(project.release, range)
}

export const combinedSeries = (range: number) =>
  Array.from({ length: range }, (_, index) =>
    liveProjects.reduce((acc, project) => acc + (project.release?.revenue.slice(-range)[index] ?? 0), 0),
  )

export const seriesLabels = (range: number) =>
  Array.from({ length: range }, (_, index) => formatShortDate(-(range - 1 - index)))

export const portfolio = (range: number) => {
  const entries = liveProjects.map((project) => ({
    project,
    stats: rangeStats(project.release!, range),
  }))

  const gross = entries.reduce((acc, entry) => acc + entry.stats.gross, 0)
  const previousGross = entries.reduce((acc, entry) => acc + entry.stats.previousGross, 0)
  const units = entries.reduce((acc, entry) => acc + entry.stats.units, 0)
  const grossUnits = entries.reduce((acc, entry) => acc + entry.stats.grossUnits, 0)
  const refundUnits = entries.reduce((acc, entry) => acc + entry.stats.refundUnits, 0)
  const netUnits = entries.reduce((acc, entry) => acc + entry.stats.netUnits, 0)
  const net = entries.reduce((acc, entry) => acc + entry.stats.net, 0)
  const refunds = entries.reduce((acc, entry) => acc + entry.stats.refunds, 0)
  const steamCut = entries.reduce((acc, entry) => acc + entry.stats.steamCut, 0)
  const tax = entries.reduce((acc, entry) => acc + entry.stats.tax, 0)

  return {
    entries,
    gross,
    previousGross,
    growth: growth(gross, previousGross),
    units,
    grossUnits,
    refunds,
    refundUnits,
    netUnits,
    net,
    steamCut,
    tax,
    series: combinedSeries(range),
  }
}

export const mergedRegions = () => {
  const totals = new Map<string, number>()
  let allGross = 0
  for (const project of liveProjects) {
    const release = project.release!
    allGross += release.gross
    for (const region of release.regions) {
      totals.set(region.name, (totals.get(region.name) ?? 0) + (region.share / 100) * release.gross)
    }
  }
  const sorted = [...totals.entries()]
    .map(([name, value]) => ({ name, share: (value / allGross) * 100 }))
    .sort((a, b) => b.share - a.share)

  const named = sorted.filter((region) => region.name !== '其他')
  const other = sorted.find((region) => region.name === '其他')
  const top = named.slice(0, 4)
  const rest = named.slice(4).reduce((acc, region) => acc + region.share, 0)
  const otherShare = (other?.share ?? 0) + rest

  return [...top, { name: '其他地区', share: otherShare }]
}

export const totalWishlists = () =>
  PROJECTS.filter((project) => !project.release).reduce((acc, project) => acc + project.wishlists, 0)

export const totalUnits = () =>
  liveProjects.reduce((acc, project) => acc + project.release!.units, 0)

export const totalNet = () =>
  liveProjects.reduce((acc, project) => {
    const stats = rangeStats(project.release!, 90)
    return acc + stats.net
  }, 0)

/** 所有已发售作品的累计毛收入（演示/本地口径） */
export const totalGrossAllTime = () =>
  liveProjects.reduce((acc, project) => acc + project.release!.gross, 0)
