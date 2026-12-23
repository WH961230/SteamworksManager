import { cloudPaidOut, isCloudWorkspace, writeCloudPaidOut } from './workspaceStore'

const KEY = 'steamline:paidOut'

export const getPaidOut = (): number | null => {
  if (isCloudWorkspace()) return cloudPaidOut() ?? null
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const v = Number(raw)
    return Number.isFinite(v) ? v : null
  } catch {
    return null
  }
}

export const setPaidOut = (value: number | null) => {
  if (value !== null && !Number.isFinite(value)) throw new Error('金额必须为有效数字')
  if (isCloudWorkspace()) {
    writeCloudPaidOut(value === null ? null : Math.max(0, Math.round(value)))
    return
  }
  if (value == null) {
    localStorage.removeItem(KEY)
  } else {
    localStorage.setItem(KEY, String(Math.max(0, Math.round(value))))
  }
}
