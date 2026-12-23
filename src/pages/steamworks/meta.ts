export const TYPE_LABEL: Record<string, string> = {
  game: '游戏',
  application: '应用',
  tool: '工具',
  demo: 'Demo',
  dlc: 'DLC',
  music: '原声带',
}

export const typeLabel = (type: string) => TYPE_LABEL[type] ?? type

export { SUB_MODULE_TYPES, isSubModuleType, filterMainApps } from '../../lib/steamworks'

const toMs = (value: number) => (value > 1_000_000_000_000 ? value : value * 1000)

export const buildDate = (value: number) => {
  if (!value) return '—'
  return new Date(toMs(value)).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}

export const relative = (value: number) => {
  if (!value) return '—'
  const days = Math.floor((Date.now() - toMs(value)) / 86_400_000)
  if (days <= 0) return '今天'
  if (days === 1) return '昨天'
  if (days < 30) return `${days} 天前`
  if (days < 365) return `${Math.floor(days / 30)} 个月前`
  return `${Math.floor(days / 365)} 年前`
}

export const artBackground = (appid: number) => {
  const hue = (appid * 47) % 360
  return `linear-gradient(135deg, hsl(${hue} 46% 22%) 0%, hsl(${(hue + 38) % 360} 58% 38%) 54%, hsl(${(hue + 72) % 360} 40% 16%) 100%)`
}