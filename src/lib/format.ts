export const DAY = 86_400_000

const startOfToday = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export const TODAY = startOfToday()

export const dateFromOffset = (offset: number) => new Date(TODAY + offset * DAY)

export const formatDate = (offset: number, withYear = true) => {
  const d = dateFromOffset(offset)
  const month = `${d.getMonth() + 1}月${d.getDate()}日`
  return withYear ? `${d.getFullYear()}年${month}` : month
}

export const formatShortDate = (offset: number) => {
  const d = dateFromOffset(offset)
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
}

export const countdown = (offset: number) => {
  const diff = Math.round((dateFromOffset(offset).getTime() - TODAY) / DAY)
  if (diff < 0) return { label: `已过去 ${Math.abs(diff)} 天`, days: diff }
  if (diff === 0) return { label: '就是今天', days: 0 }
  return { label: `还有 ${diff} 天`, days: diff }
}

export const money = (value: number, opts: { digits?: number; compact?: boolean } = {}) => {
  const { digits = 0, compact = false } = opts
  if (compact && value >= 1000) {
    return `$${(value / 1000).toFixed(value >= 100_000 ? 0 : 1)}k`
  }
  return `$${value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`
}

export const num = (value: number) => value.toLocaleString('en-US')

export const compact = (value: number, locale: 'zh-CN' | 'en-US' = 'zh-CN') =>
  new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(value)

export const percent = (value: number, digits = 1) => `${value.toFixed(digits)}%`

export const signedPercent = (value: number, digits = 1) =>
  `${value >= 0 ? '+' : ''}${value.toFixed(digits)}%`

export const rating = (value: number, max = 5, digits = 1) => `${value.toFixed(digits)}/${max}`

export const initialsOf = (text: string) =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2)

export const greeting = () => {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export const todayLabel = () => {
  const d = new Date()
  const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()]
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 · ${weekday}`
}
