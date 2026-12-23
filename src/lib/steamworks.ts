import type { SteamSession } from '../types'
import { cloudRequest, isCloudWorkspace } from './workspaceStore'

export const SUB_MODULE_TYPES: readonly string[] = ['dlc', 'music']
export const isSubModuleType = (type: string) => SUB_MODULE_TYPES.includes(type)
export const filterMainApps = <T extends { type: string }>(apps: T[]) => apps.filter((app) => !isSubModuleType(app.type))

export interface SteamworksApp { appid: number; name: string; type: string }
export interface SteamBuild { buildId: number; branch: string; createdAt: number; description: string }
export interface RevenueDay { date: string; gross: number; net: number; units: number; grossUnits: number; refunds: number; refundUnits: number; tax: number }
export interface RevenueApp extends Omit<RevenueDay, 'date'> { appid: number; name: string }
export interface RevenueReport {
  days: number; dates: string[]; series: RevenueDay[]; apps: RevenueApp[]
  totals: Omit<RevenueDay, 'date'>
}
export interface WishlistDay { date: string; adds: number; deletes: number; purchases: number; gifts: number }
export interface WishlistReport { appid: number; days: number; series: WishlistDay[]; totals: { adds: number; deletes: number; purchases: number; gifts: number } }
export interface DlcReport { appid: number; available: boolean; dlc: number[] }

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  try { return await cloudRequest<T>(path, init) }
  catch (error) {
    if (error instanceof Error && error.message === 'Failed to fetch') throw new Error('无法连接 Steamworks 后端，请检查网络或重新登录')
    throw error
  }
}
export const steamworks = {
  status: () => request<{ connected: boolean; session?: SteamSession }>('/api/steamworks/status'),
  connect: (body: { publisherKey: string; financialKey?: string; workspaceName?: string }) => request<{ session: SteamSession }>('/api/steamworks/connect', { method: 'POST', body: JSON.stringify(body) }),
  disconnect: () => request<{ ok: boolean }>('/api/steamworks/disconnect', { method: 'POST', body: '{}' }),
  apps: (refresh = false) => request<{ apps: SteamworksApp[] }>(`/api/steamworks/apps${refresh ? '?refresh=1' : ''}`),
  builds: (appids: number[]) => request<{ builds: Record<string, SteamBuild[]>; errors: string[] }>(`/api/steamworks/builds?appids=${appids.join(',')}`),
  revenue: async (days: number): Promise<RevenueReport> => {
    if (!isCloudWorkspace()) return request<RevenueReport>(`/api/steamworks/revenue?days=${days}`)
    const dates: string[] = []
    let mark = '0'
    for (let page = 0; page < 100; page++) {
      const result = await request<{ dates: string[]; next: string | null }>(`/api/steamworks/revenue-dates?mark=${encodeURIComponent(mark)}`)
      dates.push(...result.dates)
      if (!result.next) break
      if (page === 99) throw new Error('历史日期超过同步分页上限，未返回部分汇总')
      mark = result.next
    }
    const sortedDates = [...new Set(dates)].sort((a, b) => a.replaceAll('/', '-').localeCompare(b.replaceAll('/', '-')))
    if (days <= 0 && sortedDates.length > 1500) throw new Error('历史数据超过 1500 天上限，请选择较短区间，未返回部分汇总')
    const unique = days > 0 ? sortedDates.slice(-Math.min(days, 90)) : sortedDates
    const series: RevenueDay[] = []
    const appMap = new Map<number, RevenueApp>()
    for (const date of unique) {
      const day = await request<{ date: string; apps: RevenueApp[]; gross: number; net: number; units: number; grossUnits: number; refunds: number; refundUnits: number; tax: number }>(`/api/steamworks/revenue-day?date=${encodeURIComponent(date)}`)
      series.push({ date: day.date, gross: day.gross, net: day.net, units: day.units, grossUnits: day.grossUnits, refunds: day.refunds, refundUnits: day.refundUnits, tax: day.tax })
      for (const app of day.apps) {
        const current = appMap.get(app.appid) ?? { appid: app.appid, name: app.name, gross: 0, net: 0, units: 0, grossUnits: 0, refunds: 0, refundUnits: 0, tax: 0 }
        for (const key of ['gross', 'net', 'units', 'grossUnits', 'refunds', 'refundUnits', 'tax'] as const) current[key] += app[key]
        appMap.set(app.appid, current)
      }
    }
    const totals = series.reduce((total, day) => {
      for (const key of ['gross', 'net', 'units', 'grossUnits', 'refunds', 'refundUnits', 'tax'] as const) total[key] += day[key]
      return total
    }, { gross: 0, net: 0, units: 0, grossUnits: 0, refunds: 0, refundUnits: 0, tax: 0 })
    for (const key of ['gross', 'net', 'refunds', 'tax'] as const) totals[key] = Math.round(totals[key] * 100) / 100
    return { days, dates: series.map((day) => day.date), series, apps: [...appMap.values()].sort((a, b) => b.gross - a.gross), totals }
  },
  wishlist: (appid: number, days = 7) => request<WishlistReport>(`/api/steamworks/wishlist?appid=${appid}&days=${days}`),
  dlc: (appid: number) => request<DlcReport>(`/api/steamworks/dlc?appid=${appid}`),
}
