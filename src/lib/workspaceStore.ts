import type { DevProject } from '../types'
import { validWorkspace } from '../../shared/workspace.mjs'

export interface WorkspaceData { projects: DevProject[]; paidOut: number | null }
interface Snapshot { revision: number; data: WorkspaceData; pending: boolean }
export interface SyncState { cloud: boolean; pending: boolean; saving: boolean; error: string | null }
const CACHE = 'projectmanager:cloud-workspace:v1'
let snapshot: Snapshot | null = null
let saving = false
let error: string | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let generation = 0
const listeners = new Set<() => void>()
const emit = () => { for (const listener of listeners) listener() }
const persist = () => { if (snapshot) localStorage.setItem(CACHE, JSON.stringify(snapshot)) }

export async function cloudRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers }, credentials: 'same-origin' })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error ?? `请求失败 (${response.status})`)
  return result as T
}

export async function initializeCloud() {
  const remote = await cloudRequest<{ revision: number; data: WorkspaceData }>('/api/workspace')
  if (!validWorkspace(remote.data)) throw new Error('云端工作区格式错误')
  let cached: Snapshot | null = null
  try {
    const value = JSON.parse(localStorage.getItem(CACHE) ?? 'null')
    if (value && Number.isSafeInteger(value.revision) && validWorkspace(value.data) && typeof value.pending === 'boolean') cached = value
  } catch { /* A corrupt browser cache must not replace the remote workspace. */ }
  snapshot = { ...remote, pending: false }
  if (cached?.pending) {
    snapshot = cached
    if (cached.revision !== remote.revision) error = '其他设备已更新云端。当前浏览器仍有未保存修改，请先导出备份，再重新载入云端'
  }
  persist()
  emit()
  if (snapshot.pending && !error) void flushCloud()
}

export const isCloudWorkspace = () => snapshot !== null
export const cloudProjects = () => snapshot?.data.projects
export const cloudPaidOut = () => snapshot?.data.paidOut
export const syncState = (): SyncState => ({ cloud: snapshot !== null, pending: snapshot?.pending ?? false, saving, error })
export const subscribeSync = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }

function update(data: WorkspaceData) {
  if (!snapshot) return
  if (!validWorkspace(data)) throw new Error('工作区数据格式无效')
  // Write recovery data before claiming a local save succeeded.
  const next = { ...snapshot, data, pending: true }
  localStorage.setItem(CACHE, JSON.stringify(next))
  snapshot = next
  generation++
  emit()
  clearTimeout(timer)
  if (!error) timer = setTimeout(() => { void flushCloud() }, 500)
}
export function writeCloudProjects(projects: DevProject[]) { if (snapshot) update({ ...snapshot.data, projects }) }
export function writeCloudPaidOut(paidOut: number | null) { if (snapshot) update({ ...snapshot.data, paidOut }) }

export async function flushCloud() {
  if (!snapshot || saving || !snapshot.pending) return
  saving = true
  error = null
  emit()
  const currentGeneration = generation
  const sending = snapshot
  try {
    const result = await cloudRequest<{ revision: number }>('/api/workspace', { method: 'PUT', body: JSON.stringify({ revision: sending.revision, data: sending.data }) })
    snapshot = { ...snapshot, revision: result.revision, pending: generation !== currentGeneration }
    persist()
  } catch (caught) {
    error = caught instanceof Error ? caught.message : '同步失败，修改暂存在当前浏览器'
  } finally {
    saving = false
    emit()
    if (snapshot?.pending && !error) void flushCloud()
  }
}

export async function reloadCloud() {
  if (saving) throw new Error('正在保存，请稍后重试')
  const remote = await cloudRequest<{ revision: number; data: WorkspaceData }>('/api/workspace')
  if (!validWorkspace(remote.data)) throw new Error('云端数据格式错误')
  snapshot = { ...remote, pending: false }
  error = null
  generation++
  persist()
  emit()
}

export function exportWorkspace() {
  const data = snapshot?.data ?? {
    projects: JSON.parse(localStorage.getItem('steamline:devProjects') ?? '[]'),
    paidOut: localStorage.getItem('steamline:paidOut') === null ? null : Number(localStorage.getItem('steamline:paidOut')),
  }
  return JSON.stringify({ format: 'projectmanager-workspace', version: 1, exportedAt: new Date().toISOString(), data }, null, 2)
}

export function importWorkspace(text: string) {
  const file = JSON.parse(text)
  if (file.format !== 'projectmanager-workspace' || file.version !== 1 || !validWorkspace(file.data)) throw new Error('备份格式无效，仅接受本应用导出的工作区文件')
  if (new Blob([text]).size > 2 * 1024 * 1024) throw new Error('备份超过 2 MB 上限')
  if (saving) throw new Error('正在保存，请稍后重试')
  if (snapshot) {
    if (error) throw new Error('请先解决同步错误，再导入备份')
    update(file.data)
  } else {
    localStorage.setItem('steamline:devProjects', JSON.stringify(file.data.projects))
    if (file.data.paidOut === null) localStorage.removeItem('steamline:paidOut')
    else localStorage.setItem('steamline:paidOut', String(file.data.paidOut))
  }
}
