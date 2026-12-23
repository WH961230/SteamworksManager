import { useCallback, useEffect, useState } from 'react'
import type { SteamworksApp, SteamBuild } from './steamworks'
import { steamworks } from './steamworks'
import { isCloudWorkspace } from './workspaceStore'

type RevenueReport = Awaited<ReturnType<typeof steamworks.revenue>>

const withTimeout = <T,>(promise: Promise<T>, ms: number, message: string): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms)
    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        window.clearTimeout(timer)
        reject(error)
      },
    )
  })

export interface LiveWorkspace {
  apps: SteamworksApp[]
  builds: Record<string, SteamBuild[]>
  revenue: RevenueReport | null
  loading: boolean
  error: string | null
  refresh: () => void
}

export function useLiveWorkspace(days = 30, hasFinancial = false): LiveWorkspace {
  const [apps, setApps] = useState<SteamworksApp[]>([])
  const [builds, setBuilds] = useState<Record<string, SteamBuild[]>>({})
  const [revenue, setRevenue] = useState<RevenueReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const appPayload = await steamworks.apps()
      const appList = appPayload.apps
      setApps(appList)

      let buildMap: Record<string, SteamBuild[]> = {}
      if (appList.length > 0) {
        const buildPayload = await steamworks.builds(
          appList.slice(0, 12).map((a) => a.appid),
        )
        buildMap = buildPayload.builds
      }
      setBuilds(buildMap)

      if (hasFinancial) {
        // Cloud syncs day by day through short batched requests, so it needs a longer ceiling.
        const cloudLimit = isCloudWorkspace() ? 60 * 60_000 : 0
        setRevenue(
          await withTimeout(
            steamworks.revenue(days),
            cloudLimit || (days === 0 ? 180_000 : 60_000),
            days === 0
              ? '首次同步全部历史较慢且会分批请求。已同步的数据会被缓存，请稍后再点一次即可继续'
              : '读取收入数据超时，请稍后重试',
          ),
        )
      } else {
        setRevenue(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取 Steamworks 数据失败')
    } finally {
      setLoading(false)
    }
  }, [days, hasFinancial])

  useEffect(() => {
    void load()
  }, [load])

  return { apps, builds, revenue, loading, error, refresh: load }
}
