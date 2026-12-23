import { useEffect, useRef, useState } from 'react'
import App from '../App'
import { loadDevProjects } from '../lib/devStore'
import {
  cloudRequest, exportWorkspace, flushCloud, importWorkspace, initializeCloud,
  isCloudWorkspace, reloadCloud, subscribeSync, syncState,
} from '../lib/workspaceStore'

function downloadBackup() {
  const text = exportWorkspace()
  // Include the built-in projects when the local workspace has never been saved.
  const file = JSON.parse(text)
  if (!isCloudWorkspace()) file.data.projects = loadDevProjects()
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `projectmanager-workspace-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function WorkspaceTools({ onReload }: { onReload: () => void }) {
  const [state, setState] = useState(syncState)
  const [message, setMessage] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  useEffect(() => subscribeSync(() => setState(syncState())), [])
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (syncState().pending) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [])
  const execute = async (action: () => void | Promise<void>) => {
    setMessage('')
    try { await action() } catch (error) { setMessage(error instanceof Error ? error.message : '操作失败') }
  }
  return (
    <div className="border-b border-white/10 bg-[#0e131c] px-4 py-2 text-[11px] text-slate-300" role="region" aria-label="工作区数据管理">
      <div className="flex flex-wrap items-center gap-3">
        <span aria-live="polite">{state.cloud ? state.saving ? '正在保存到云端…' : state.error ? '云端未保存' : state.pending ? '修改暂存当前浏览器' : '已与云端同步' : '本机模式 · 数据保存在当前浏览器'}</span>
        <button className="underline" onClick={() => { void execute(downloadBackup) }}>导出备份</button>
        <button className="underline" disabled={state.saving} onClick={() => fileInput.current?.click()}>导入备份</button>
        {state.cloud && <>
          {state.pending && <button className="underline" disabled={state.saving} onClick={() => { void flushCloud() }}>重试保存</button>}
          <button className="underline" disabled={state.saving} onClick={() => { void execute(async () => {
            if (state.pending && !window.confirm('当前有未保存修改。建议先导出备份。重新载入将用云端数据替换当前修改，继续吗？')) return
            await reloadCloud()
            onReload()
          }) }}>载入云端最新数据</button>
          <button className="ml-auto underline" onClick={() => { void execute(async () => {
            if (syncState().pending && !window.confirm('还有未保存修改，请先导出备份。仍然退出吗？')) return
            await cloudRequest('/api/auth/logout', { method: 'POST', body: '{}' })
            window.location.reload()
          }) }}>退出个人账号</button>
        </>}
      </div>
      {(state.error || message) && <p className="mt-1 text-amber-300" role="alert">{state.error || message}</p>}
      <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" aria-label="选择工作区备份" onChange={(event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return
        void execute(async () => {
          if (file.size > 2 * 1024 * 1024) throw new Error('备份超过 2 MB 上限')
          if (!window.confirm('导入将替换当前工作区。请确认已经导出备份，是否继续？')) return
          importWorkspace(await file.text())
          onReload()
          if (isCloudWorkspace()) await flushCloud()
        })
      }} />
    </div>
  )
}

export function WorkspaceHost() {
  const [phase, setPhase] = useState<'loading' | 'login' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [epoch, setEpoch] = useState(0)
  useEffect(() => {
    let active = true
    const boot = async () => {
      let cloud = false
      try {
        const response = await fetch('/api/config', { cache: 'no-store' })
        if (response.ok) cloud = (await response.json()).cloud === true
      } catch { /* The local Node bridge has no cloud configuration endpoint. */ }
      if (!cloud && !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) throw new Error('云端配置不可用，已停止加载。请检查 Worker 部署和 /api/config 接口')
      if (cloud) {
        const status = await cloudRequest<{ authenticated: boolean }>('/api/auth/status')
        if (!status.authenticated) { if (active) setPhase('login'); return }
        await initializeCloud()
      }
      if (active) setPhase('ready')
    }
    void boot().catch((caught) => { if (active) { setError(caught instanceof Error ? caught.message : '启动失败'); setPhase('error') } })
    return () => { active = false }
  }, [])
  if (phase !== 'ready') return (
    <div className="grid min-h-screen place-items-center bg-[#05070c] px-6 text-slate-200">
      <main className="w-full max-w-md space-y-5 rounded-2xl border border-white/10 p-7">
        <h1 className="text-xl font-semibold">ProjectManager 个人工作区</h1>
        {phase === 'loading' && <p role="status">正在检查登录和载入工作区…</p>}
        {phase === 'login' && <>
          <p className="text-sm text-slate-400">仅允许已配置的 GitHub 账号访问。项目数据保存在云端，Steamworks 密钥由 Cloudflare Secrets 托管。</p>
          <a className="btn btn-primary" href="/api/auth/login">使用 GitHub 登录</a>
        </>}
        {phase === 'error' && <><p className="text-sm text-amber-300" role="alert">{error}</p><button className="btn btn-ghost" onClick={() => window.location.reload()}>重新加载</button></>}
      </main>
    </div>
  )
  return <><WorkspaceTools onReload={() => setEpoch((value) => value + 1)} /><App key={epoch} /></>
}
