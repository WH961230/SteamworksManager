import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Bell,
  Boxes,
  ChevronRight,
  LayoutDashboard,
  Layers,
  LifeBuoy,
  LogOut,
  Plug,
  RefreshCw,
  Search,
  Star,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import type { SteamSession, View } from '../types'
import { portfolio, totalWishlists } from '../lib/derive'
import { money, compact } from '../lib/format'
import { toast } from '../lib/toast'
import { Avatar } from './ui'
import { inDevelopment, liveProjects } from '../data/projects'
import { getDevProjects } from '../lib/devStore'
import { filterMainApps } from '../lib/steamworks'
import { steamworks } from '../lib/steamworks'

const NAV = [
  { key: 'overview', label: '总览', icon: LayoutDashboard },
  { key: 'projects', label: '已发售项目', icon: Boxes },
  { key: 'devProjects', label: '在研项目', icon: Layers },
  { key: 'steamworks', label: 'Steamworks', icon: Plug },
  { key: 'revenue', label: '收入分析', icon: TrendingUp },
] as const

const pageTitle = (view: View, projectTitle?: string) => {
  if (view.name === 'overview') return '总览'
  if (view.name === 'projects') return '已发售项目'
  if (view.name === 'devProjects') return '在研项目'
  if (view.name === 'steamworks') return 'Steamworks'
  if (view.name === 'revenue') return '收入分析'
  return projectTitle ?? '项目详情'
}

const useClickOutside = (onClose: () => void) => {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const handler = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose()
    }
    document.addEventListener('pointerdown', handler)
    return () => document.removeEventListener('pointerdown', handler)
  }, [onClose])
  return ref
}

const NOTIFICATIONS = [
  {
    id: 'n1',
    title: '星轨回响 1.2.6 构建已上线',
    detail: 'Windows / macOS · 4.8 GB',
    when: '今天 09:12',
    icon: Boxes,
    tone: 'text-mint-400',
    unread: true,
  },
  {
    id: 'n2',
    title: '星轨回响 新增 24 条评测',
    detail: '好评率 91.5% · 集中称赋牌组构筑深度',
    when: '昨天',
    icon: Star,
    tone: 'text-amber-400',
    unread: true,
  },
  {
    id: 'n3',
    title: '星轨回响 昨日毛收入 $3,142',
    detail: '比 7 日均值高 18%',
    when: '1 小时前',
    icon: Wallet,
    tone: 'text-iris-400',
    unread: false,
  },
]

export function AppShell({
  activeKey,
  view,
  onNavigate,
  session,
  onLogout,
  query,
  onQuery,
  children,
  projectTitle,
}: {
  activeKey?: string
  view: View
  onNavigate: (view: View) => void
  session: SteamSession
  onLogout: () => void
  query: string
  onQuery: (value: string) => void
  children: ReactNode
  projectTitle?: string
}) {
  const [syncing, setSyncing] = useState(false)
  const [lastSync, setLastSync] = useState('5 分钟前')
  const [notifOpen, setNotifOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [notifications, setNotifications] = useState(NOTIFICATIONS)

  const activeKeyResolved = activeKey ?? (view.name === 'project' ? 'projects' : view.name)
  const stats = portfolio(30)
  const goal = 360_000

  const notifRef = useClickOutside(() => setNotifOpen(false))
  const userRef = useClickOutside(() => setUserOpen(false))

  // 左侧「已发售项目」角标：只统计独立项目（不含 DLC / 原声带等子模块）
  const [projectCount, setProjectCount] = useState<number | null>(null)
  useEffect(() => {
    if (session.demo) return
    let cancelled = false
    void steamworks
      .apps()
      .then((payload) => {
        if (!cancelled) setProjectCount(filterMainApps(payload.apps).length)
      })
      .catch(() => {
        // 读取失败时保留 Steamworks 会话原有的授权应用数展示
      })
    return () => {
      cancelled = true
    }
  }, [session.demo])

  const sync = () => {
    if (syncing) return
    setSyncing(true)
    window.setTimeout(() => {
      setSyncing(false)
      setLastSync('刚刚')
      toast(
        session.demo
          ? '已同步 · 项目、构建与收入数据都是最新的（演示）'
          : '已刷新。真实应用与构建请在「Steamworks」页同步',
      )
    }, 1400)
  }

  const unread = notifications.filter((item) => item.unread).length

  return (
    <div className="app-canvas relative min-h-screen">
      <div className="relative z-10 flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[252px] shrink-0 flex-col border-r border-white/6 bg-[#070a11]/70 px-3.5 py-5 backdrop-blur-xl lg:flex">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'overview' })}
            className="flex items-center gap-2.5 px-2 text-left"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-300 to-brand-500 font-display text-[13px] font-bold text-[#04121d] shadow-[0_12px_24px_-14px_rgba(102,184,239,0.9)]">
              SL
            </span>
            <span className="leading-tight">
              <span className="block font-display text-[13.5px] font-semibold tracking-[0.15em] text-fg">
                STEAMLINE
              </span>
              <span className="block text-[9.5px] tracking-[0.22em] text-faint">发行中枢</span>
            </span>
          </button>

          <div className="mt-7 px-2 text-[9.5px] font-medium tracking-[0.2em] text-faint">工作台</div>
          <nav className="mt-2 space-y-0.5">
            {NAV.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigate({ name: item.key } as View)}
                className="navlink w-full"
                data-active={activeKeyResolved === item.key}
              >
                <item.icon size={16} className="navicon shrink-0" />
                {item.label}
                {item.key === 'projects' && (
                  <span className="ml-auto rounded-md bg-white/6 px-1.5 py-0.5 text-[10px] text-muted tabular">
                    {session.demo ? liveProjects.length : projectCount ?? session.level}
                  </span>
                )}
                {item.key === 'devProjects' && (
                  <span className="ml-auto rounded-md bg-white/6 px-1.5 py-0.5 text-[10px] text-muted tabular">
                    {getDevProjects().length}
                  </span>
                )}
                {item.key === 'steamworks' && !session.demo && (
                  <span className="ml-auto inline-flex items-center gap-1 text-[9.5px] text-mint-400">
                    <span className="size-1.5 rounded-full bg-mint-400" />
                    实时
                  </span>
                )}
                {item.key === 'revenue' && (
                  <span
                    className={`ml-auto text-[10px] tabular ${
                      session.demo ? 'text-mint-400' : 'text-faint'
                    }`}
                  >
                    {session.demo ? money(stats.gross, { compact: true }) : '实时'}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="mt-7 rounded-2xl border border-white/6 bg-gradient-to-b from-white/[0.045] to-transparent p-3.5">
            {session.demo ? (
              <>
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span className="font-medium text-slate-300">季度收入目标</span>
                  <span className="tabular">{Math.round((stats.gross / goal) * 100)}%</span>
                </div>
                <div className="bar mt-2.5">
                  <i style={{ width: `${Math.min(100, (stats.gross / goal) * 100)}%` }} />
                </div>
                <div className="mt-2 flex items-baseline justify-between text-[10.5px] text-faint">
                  <span className="tabular text-brand-200">{money(stats.gross)}</span>
                  <span className="tabular">目标 {money(goal, { compact: true })}</span>
                </div>
                <div className="mt-3.5 space-y-2 border-t border-white/6 pt-3 text-[10.5px]">
                  <div className="flex items-center justify-between">
                    <span className="text-faint">愿望单总量</span>
                    <span className="tabular text-slate-300">{compact(totalWishlists())}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-faint">已发售作品</span>
                    <span className="tabular text-slate-300">{liveProjects.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-faint">在研项目</span>
                    <span className="tabular text-slate-300">{inDevelopment.length}</span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-300">Steamworks 连接</span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-mint-400">
                    <span className="size-1.5 rounded-full bg-mint-400" />
                    在线
                  </span>
                </div>
                <div className="mt-3 space-y-2 border-t border-white/6 pt-3 text-[10.5px]">
                  <div className="flex items-center justify-between">
                    <span className="text-faint">已授权应用</span>
                    <span className="tabular text-slate-300">{session.level}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-faint">Publisher Key</span>
                    <span className="font-mono text-slate-300">{session.keyMasked}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-faint">财务 API</span>
                    <span className={session.hasFinancial ? 'text-mint-400' : 'text-amber-400'}>
                      {session.hasFinancial ? '已连接' : '未配置'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-faint">进度数据</span>
                    <span className="text-slate-300">本地维护</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'steamworks' })}
                  className="btn btn-ghost mt-3 h-8 w-full text-[11px]"
                >
                  <Plug size={12} />
                  查看实时应用
                </button>
              </>
            )}
          </div>

          <div className="mt-auto space-y-2">
            <button
              type="button"
              onClick={() => toast('帮助中心：演示版本暂未接入文档')}
              className="navlink w-full"
            >
              <LifeBuoy size={15} className="navicon shrink-0" />
              帮助与文档
            </button>

            <div className="rounded-2xl border border-white/6 bg-white/[0.028] p-2.5">
              <div className="flex items-center gap-2.5">
                <Avatar name={session.persona} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-medium text-fg">{session.persona}</div>
                  <div className="truncate text-[10px] text-faint">
                    {session.demo
                      ? `演示账号 · ${session.level} 个项目`
                      : `Steamworks · ${session.level} 个应用`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="grid size-7 place-items-center rounded-lg text-faint transition hover:bg-white/6 hover:text-rose-400"
                  aria-label="退出登录"
                  title="退出登录"
                >
                  <LogOut size={13} />
                </button>
              </div>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 border-b border-white/6 bg-[#070a11]/80 backdrop-blur-xl">
            <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'overview' })}
                  className="grid size-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand-300 to-brand-500 font-display text-[11px] font-bold text-[#04121d] lg:hidden"
                >
                  SL
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10.5px] text-faint">
                    <span className="hidden sm:inline">Steamline</span>
                    <ChevronRight size={10} className="hidden sm:inline opacity-60" />
                    <span>{activeKey === 'projects' ? '项目' : pageTitle(view)}</span>
                  </div>
                  <h1 className="truncate text-[14px] font-semibold tracking-tight text-fg">
                    {pageTitle(view, projectTitle)}
                  </h1>
                </div>
              </div>

              <div className="ml-auto flex items-center gap-2">
                <label className="relative hidden w-44 items-center sm:flex lg:w-64">
                  <Search size={13} className="pointer-events-none absolute left-3 text-faint" />
                  <input
                    value={query}
                    onChange={(event) => onQuery(event.target.value)}
                    placeholder="搜索项目、AppID…"
                    className="h-9 w-full rounded-xl border border-white/8 bg-white/[0.035] pl-8 pr-3 text-[12px] text-fg outline-none transition placeholder:text-faint focus:border-brand-400/40 focus:bg-white/[0.055]"
                  />
                </label>

                <button
                  type="button"
                  onClick={sync}
                  className="btn btn-ghost hidden h-9 gap-2 px-2.5 text-[11.5px] md:inline-flex"
                  title={`上次同步 ${lastSync}`}
                >
                  <RefreshCw size={13} className={syncing ? 'animate-spin' : ''} />
                  <span className="hidden lg:inline">{syncing ? '同步中…' : '同步数据'}</span>
                </button>

                <div className="relative" ref={notifRef}>
                  <button
                    type="button"
                    onClick={() => setNotifOpen((open) => !open)}
                    className="relative grid size-9 place-items-center rounded-xl border border-white/8 bg-white/[0.035] text-muted transition hover:border-white/16 hover:text-fg"
                    aria-label="通知"
                  >
                    <Bell size={15} />
                    {unread > 0 && (
                      <span className="absolute right-2 top-2 size-1.5 rounded-full bg-rose-400 shadow-[0_0_8px_#f5748d]" />
                    )}
                  </button>
                  {notifOpen && (
                    <div className="pop absolute right-0 top-11 w-[320px] overflow-hidden rounded-2xl border border-white/10 bg-[#0d121b]/97 shadow-[0_30px_60px_-24px_rgba(0,0,0,0.95)] backdrop-blur-xl">
                      <div className="flex items-center justify-between border-b border-white/6 px-4 py-3">
                        <span className="text-[12.5px] font-semibold text-fg">通知</span>
                        <button
                          type="button"
                          onClick={() =>
                            setNotifications((items) =>
                              items.map((item) => ({ ...item, unread: false })),
                            )
                          }
                          className="text-[10.5px] text-brand-300 hover:text-brand-200"
                        >
                          全部已读
                        </button>
                      </div>
                      <div className="max-h-[320px] overflow-y-auto scroll-slim">
                        {notifications.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className="flex w-full items-start gap-3 border-b border-white/4 px-4 py-3 text-left transition hover:bg-white/[0.035]"
                          >
                            <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-white/5 ${item.tone}`}>
                              <item.icon size={13} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[11.5px] text-slate-200">
                                {item.title}
                              </span>
                              <span className="mt-0.5 block truncate text-[10px] text-faint">
                                {item.detail}
                              </span>
                            </span>
                            <span className="shrink-0 text-[9.5px] text-faint">{item.when}</span>
                          </button>
                        ))}
                      </div>
                      <div className="px-4 py-2.5 text-center text-[10px] text-faint">
                        {session.demo ? '仅显示最近 7 天 · 演示事件' : '演示事件 · 真实 Steamworks 通知待接入'}
                      </div>
                    </div>
                  )}
                </div>

                <div className="relative" ref={userRef}>
                  <button
                    type="button"
                    onClick={() => setUserOpen((open) => !open)}
                    className="flex items-center gap-2 rounded-xl border border-white/8 bg-white/[0.035] py-1 pl-1 pr-2 transition hover:border-white/16"
                  >
                    <Avatar name={session.persona} size={26} />
                    <span className="hidden text-[11.5px] text-slate-300 sm:block">
                      {session.persona}
                    </span>
                  </button>
                  {userOpen && (
                    <div className="pop absolute right-0 top-11 w-[232px] overflow-hidden rounded-2xl border border-white/10 bg-[#0d121b]/97 p-1.5 shadow-[0_30px_60px_-24px_rgba(0,0,0,0.95)] backdrop-blur-xl">
                      <div className="px-2.5 py-2">
                        <div className="text-[12px] font-medium text-fg">{session.persona}</div>
                        <div className="mt-0.5 font-mono text-[10px] text-faint">
                          {session.steamId}
                        </div>
                      </div>
                      <div className="my-1 h-px bg-white/6" />
                      <div className="flex items-center justify-between px-2.5 py-2 text-[11px] text-muted">
                        数据同步
                        <span className="flex items-center gap-1 text-mint-400">
                          <span className="size-1.5 rounded-full bg-mint-400" />
                          {lastSync}
                        </span>
                      </div>
                      <div className="flex items-center justify-between px-2.5 py-2 text-[11px] text-muted">
                        授权状态
                        <span className="inline-flex items-center gap-1.5 text-slate-300">
                          {session.demo ? '演示模式' : 'Publisher Web API'}
                        </span>
                      </div>
                      {!session.demo && (
                        <div className="flex items-center justify-between px-2.5 py-2 text-[11px] text-muted">
                          财务数据
                          <span
                            className={
                              session.hasFinancial
                                ? 'inline-flex items-center gap-1.5 text-mint-400'
                                : 'text-amber-400'
                            }
                          >
                            {session.hasFinancial ? '已授权' : '未配置财务 Key'}
                          </span>
                        </div>
                      )}
                      <div className="my-1 h-px bg-white/6" />
                      <button
                        type="button"
                        onClick={onLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[11.5px] text-rose-400 transition hover:bg-rose-400/10"
                      >
                        <LogOut size={13} />
                        退出登录
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12">
            {children}
          </main>
        </div>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/8 bg-[#070a11]/92 px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-sm items-center justify-around">
          {NAV.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigate({ name: item.key } as View)}
              className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] transition ${
                activeKeyResolved === item.key ? 'text-brand-300' : 'text-faint'
              }`}
            >
              <item.icon size={18} />
              {item.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
