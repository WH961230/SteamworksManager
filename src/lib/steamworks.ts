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
    for (let round = 0; round < 400; round += 1) {
      const step = await request<{ remaining: number; synced: number; lastError: string | null; done: boolean }>(
        `/api/steamworks/revenue-sync?days=${days}&batch=8`,
      )
      if (step.done) break
      if (step.remaining > 0 && step.synced === 0) {
        throw new Error(step.lastError ?? 'Steamworks 收入同步失败，请稍后重试')
      }
      if (round === 399) throw new Error('收入历史过多，首次同步未完成，请稍后再点一次继续（已同步部分已缓存）')
    }
    const report = await request<RevenueReport & { expected: number; synced: number }>(
      `/api/steamworks/revenue-summary?days=${days}`,
    )
    if (report.expected > report.synced) {
      throw new Error(`收入数据尚未同步完成（${report.synced}/${report.expected} 天），请再点一次重试`)
    }
    return report
  },
  wishlist: (appid: number, days = 7) => request<WishlistReport>(`/api/steamworks/wishlist?appid=${appid}&days=${days}`),
  dlc: (appid: number) => request<DlcReport>(`/api/steamworks/dlc?appid=${appid}`),
}
