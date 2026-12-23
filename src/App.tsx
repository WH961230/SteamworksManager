import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthScreen, DEMO_SESSION } from './components/AuthScreen'
import { AppShell } from './components/AppShell'
import { Overview } from './pages/Overview'
import { Projects } from './pages/Projects'
import { ProjectDetail } from './pages/ProjectDetail'
import { Revenue } from './pages/Revenue'
import { Steamworks } from './pages/Steamworks'
import { LiveAppDetail } from './pages/live/LiveAppDetail'
import { DevProjectDetail } from './pages/DevProjectDetail'
import { DevProjects } from './pages/DevProjects'
import { getProject, liveProjects } from './data/projects'
import { getDevProject, devProjectsLinkedTo, releaseLinkKey } from './lib/devStore'
import type { SteamSession, View } from './types'
import { Toaster, toast } from './lib/toast'
import { steamworks } from './lib/steamworks'
import { isCloudWorkspace } from './lib/workspaceStore'

const DEMO_FLAG = 'steamline:demo'

const initialView = (): View => {
  const params = new URLSearchParams(window.location.search)
  const target = params.get('view')
  if (target === 'projects') return { name: 'projects' }
  if (target === 'devprojects') return { name: 'devProjects' }
  if (target === 'steamworks') return { name: 'steamworks' }
  if (target === 'revenue') return { name: 'revenue' }
  if (target === 'devproject') {
    const id = params.get('id')
    if (id && getDevProject(id)) return { name: 'devProject', id }
  }
  if (target === 'project') {
    const id = params.get('id')
    if (id && (getProject(id) || getDevProject(id))) return { name: 'project', id }
  }
  return { name: 'overview' }
}

const demoFromUrl = () => new URLSearchParams(window.location.search).get('demo') === '1'

function BootSplash() {
  return (
    <div className="app-canvas grid min-h-screen place-items-center">
      <div className="flex flex-col items-center gap-3">
        <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-300 to-brand-500 font-display text-[15px] font-bold text-[#04121d] shadow-[0_16px_32px_-16px_rgba(102,184,239,0.9)]">
          SL
        </span>
        <div className="text-[11.5px] tracking-[0.2em] text-faint">CHECKING STEAMWORKS</div>
      </div>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState<SteamSession | null>(null)
  const [booting, setBooting] = useState(true)
  const [view, setView] = useState<View>(initialView)
  const [query, setQuery] = useState('')
  const [hasBackend, setHasBackend] = useState(false)

  useEffect(() => {
    let cancelled = false

    fetch('/api/health')
      .then((response) => {
        if (!cancelled) setHasBackend(response.ok)
      })
      .catch(() => {
        if (!cancelled) setHasBackend(false)
      })

    const fallbackToDemo = () => {
      if (demoFromUrl() || window.localStorage.getItem(DEMO_FLAG) === '1') {
        setSession(DEMO_SESSION)
      }
    }

    steamworks
      .status()
      .then((data) => {
        if (cancelled) return
        if (data?.connected && data.session) setSession({ ...data.session, mode: 'steamworks' })
        else if (!isCloudWorkspace()) fallbackToDemo()
      })
      .catch(() => {
        if (!cancelled && !isCloudWorkspace()) fallbackToDemo()
      })
      .finally(() => {
        if (!cancelled) setBooting(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const selector =
      'button, a[href], [role="button"], .btn, .tab, .link-quiet, .panel-interactive'
    let active: HTMLElement | null = null

    const onMove = (event: PointerEvent) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(selector)
      if (!target) return
      const rect = target.getBoundingClientRect()
      target.style.setProperty('--mx', `${event.clientX - rect.left}px`)
      target.style.setProperty('--my', `${event.clientY - rect.top}px`)
      active = target
    }

    const onLeave = () => {
      if (!active) return
      active.style.setProperty('--mx', '50%')
      active.style.setProperty('--my', '50%')
      active = null
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerout', onLeave, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerout', onLeave)
    }
  }, [])

  const navigate = useCallback((next: View) => {
    setView(next)
    setQuery('')
    window.scrollTo({ top: 0 })
  }, [])

  const openProject = useCallback((id: string) => navigate({ name: 'project', id }), [navigate])

  const openLinkedProject = useCallback(
    (key: string) => {
      if (key.startsWith('id:')) {
        openProject(key.slice(3))
        return
      }
      const appId = Number(key.slice(4))
      if (!Number.isFinite(appId)) return
      const demoMatch = liveProjects.find((p) => p.release?.appId === appId)
      openProject(demoMatch ? demoMatch.id : String(appId))
    },
    [openProject],
  )

  const authenticate = useCallback((next: SteamSession) => {
    setSession(next)
    if (next.demo) {
      window.localStorage.setItem(DEMO_FLAG, '1')
    } else {
      window.localStorage.removeItem(DEMO_FLAG)
    }
    setView({ name: 'overview' })
    window.scrollTo({ top: 0 })
    toast(
      next.demo
        ? '已进入演示工作区 · 数据为本地示例'
        : `已连接 Steamworks · ${next.level} 个应用`,
    )
  }, [])

  const disconnect = useCallback((silent = false) => {
    if (isCloudWorkspace()) {
      void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' })
        .finally(() => window.location.reload())
      return
    }
    steamworks.disconnect().catch(() => undefined)
    window.localStorage.removeItem(DEMO_FLAG)
    setSession(null)
    setView({ name: 'overview' })
    setHasBackend(true)
    if (!silent) toast('已断开 Steamworks 连接，密钥已从内存清除')
  }, [])

  const onSearch = useCallback(
    (value: string) => {
      setQuery(value)
      if (value.trim().length > 0 && view.name !== 'projects') {
        setView({ name: 'projects' })
      }
    },
    [view.name],
  )

  useEffect(() => {
    const title =
      view.name === 'project'
        ? `${getProject(view.id)?.title ?? getDevProject(view.id)?.title ?? '项目'} · Steamline`
        : view.name === 'revenue'
          ? '收入分析 · Steamline'
          : view.name === 'steamworks'
            ? 'Steamworks · Steamline'
            : view.name === 'projects'
              ? '项目 · Steamline'
              : '总览 · Steamline'
    document.title = title
  }, [view])

  useEffect(() => {
    if (view.name !== 'project') return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setView({ name: 'projects' })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [view.name])

  const project = view.name === 'project' ? getProject(view.id) : undefined
  const devProject =
    view.name === 'project' || view.name === 'devProject' ? getDevProject(view.id) : undefined
  const activeKey =
    view.name === 'devProjects' ||
    view.name === 'devProject' ||
    (view.name === 'project' && !!devProject)
      ? 'devProjects'
      : view.name === 'project'
        ? 'projects'
        : view.name

  const page = useMemo(() => {
    if (!session) return null
    const projectLinkKey = project?.release
      ? releaseLinkKey({ id: project.id, appId: project.release.appId })
      : !session.demo && view.name === 'project' && !Number.isNaN(Number(view.id))
        ? `app:${Number(view.id)}`
        : undefined
    const linkedDevProjects = projectLinkKey
      ? devProjectsLinkedTo(projectLinkKey).map((p) => ({
          id: p.id,
          title: p.title,
          progress: p.progress,
          currentPhase: p.currentPhase,
        }))
      : []
    const releaseCandidates = liveProjects.map((p) => ({
      key: releaseLinkKey({ id: p.id, appId: p.release!.appId }),
      label: p.title,
    }))
    if (view.name === 'project') {
      if (project) {
        return (
          <ProjectDetail
            project={project}
            onBack={() => navigate({ name: 'projects' })}
            linkedDevProjects={linkedDevProjects}
            onOpenDevProject={(id) => navigate({ name: 'devProject', id })}
          />
        )
      }
      if (devProject) {
        return (
          <DevProjectDetail
            project={devProject}
            session={session}
            onBack={() => navigate({ name: 'devProjects' })}
            releaseCandidates={releaseCandidates}
            onOpenRelease={openLinkedProject}
          />
        )
      }
      if (!session.demo) {
        const appid = Number(view.id)
        if (!Number.isNaN(appid)) {
          return (
            <LiveAppDetail
              session={session}
              appid={appid}
              onBack={() => navigate({ name: 'projects' })}
              onOpenSteamworks={() => navigate({ name: 'steamworks' })}
              linkedDevProjects={linkedDevProjects}
              onOpenDevProject={(id) => navigate({ name: 'devProject', id })}
              onOpenApp={(id) => openProject(String(id))}
            />
          )
        }
      }
      return (
        <div className="panel grid place-items-center py-24 text-center text-[12.5px] text-faint">
          项目不存在，返回项目列表
          <button
            type="button"
            onClick={() => navigate({ name: 'projects' })}
            className="btn btn-ghost mt-4 h-8"
          >
            返回项目
          </button>
        </div>
      )
    }
    if (view.name === 'projects') {
      return (
        <Projects
          query={query}
          session={session}
          onOpenProject={openProject}
          onOpenSteamworks={() => navigate({ name: 'steamworks' })}
        />
      )
    }
    if (view.name === 'devProjects') {
      return (
        <DevProjects
          onOpenDevProject={(id) => navigate({ name: 'devProject', id })}
        />
      )
    }
    if (view.name === 'devProject') {
      if (devProject) {
        return (
          <DevProjectDetail
            project={devProject}
            session={session}
            onBack={() => navigate({ name: 'devProjects' })}
            releaseCandidates={releaseCandidates}
            onOpenRelease={openLinkedProject}
          />
        )
      }
      return (
        <div className="panel grid place-items-center py-24 text-center text-[12.5px] text-faint">
          项目不存在，返回在研项目
          <button
            type="button"
            onClick={() => navigate({ name: 'devProjects' })}
            className="btn btn-ghost mt-4 h-8"
          >
            返回在研项目
          </button>
        </div>
      )
    }
    if (view.name === 'steamworks') {
      return (
        <Steamworks
          session={session}
          onReconnect={() => disconnect(true)}
          onDisconnect={() => disconnect()}
          hasBackend={hasBackend}
        />
      )
    }
    if (view.name === 'revenue') {
      return (
        <Revenue
          demo={session.demo}
          hasFinancial={session.hasFinancial}
          onOpenProject={openProject}
          onOpenSteamworks={() => navigate({ name: 'steamworks' })}
        />
      )
    }
    return <Overview session={session} onNavigate={navigate} onOpenProject={openProject} onOpenSteamworks={() => navigate({ name: 'steamworks' })} />
  }, [devProject, disconnect, hasBackend, navigate, openProject, openLinkedProject, project, query, session, view])

  if (booting) return <BootSplash />

  if (!session) {
    return (
      <>
        <AuthScreen onAuthenticated={authenticate} hasBackend={hasBackend} />
        <Toaster />
      </>
    )
  }

  return (
    <>
      <AppShell
        activeKey={activeKey}
        view={view}
        onNavigate={navigate}
        session={session}
        onLogout={() => disconnect()}
        query={query}
        onQuery={onSearch}
        projectTitle={project?.title ?? devProject?.title ?? '项目'}
      >
        <div
          key={view.name === 'project' ? (project?.id ?? devProject?.id ?? view.id) : view.name}
          className="page-fade"
        >
          {page}
        </div>
      </AppShell>
      <Toaster />
    </>
  )
}
