import { useCallback, useEffect, useState } from 'react'
import type { SteamworksApp, SteamBuild } from './steamworks'
import { steamworks } from './steamworks'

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
        setRevenue(
          await withTimeout(
            steamworks.revenue(days),
            days === 0 ? 180_000 : 60_000,
            days === 0
              ? '汇总全部历史数据超时（已超过 3 分钟），请先选择 90 天，或稍后重试'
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
