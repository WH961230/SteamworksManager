import { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Gauge,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  ServerCog,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import type { SteamSession } from '../types'
import { steamworks } from '../lib/steamworks'
import { isCloudWorkspace } from '../lib/workspaceStore'

export const DEMO_SESSION: SteamSession = {
  persona: 'Evore',
  steamId: 'DEMO-0001',
  level: 6,
  demo: true,
  mode: 'demo',
  hasFinancial: false,
  keyMasked: '演示密钥',
}

const STEP_LABELS = [
  { key: 'redirect', label: '创建演示工作区', detail: '本地示例数据 · 无需联网' },
  { key: 'verify', label: '载入 6 个示例项目', detail: '进度 · 里程碑 · 收入' },
  { key: 'sync', label: '准备工作台视图', detail: 'overview.steamline.local' },
] as const

const KEY_HELP = [
  {
    title: '打开 Steamworks，进入「用户与权限」',
    detail: '用你的合作方账号登录，找到 Manage Web API Keys。',
  },
  {
    title: '创建一个 Publisher Web API Key',
    detail: '勾选需要读取的应用权限，复制 32 位十六进制密钥。',
  },
  {
    title: '需要收入与愿望单？再建财务 API 组',
    detail: '在 Manage Groups 新建 Financial API Group，取该组专属密钥。',
  },
] as const

export function AuthScreen({
  onAuthenticated,
  hasBackend,
}: {
  onAuthenticated: (session: SteamSession) => void
  hasBackend: boolean
}) {
  const [phase, setPhase] = useState<'idle' | 'redirect' | 'verify' | 'sync'>('idle')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [workspaceName, setWorkspaceName] = useState('')
  const [publisherKey, setPublisherKey] = useState('')
  const [financialKey, setFinancialKey] = useState('')
  const [showKeys, setShowKeys] = useState(false)
  const [financialOpen, setFinancialOpen] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (phase === 'idle') return
    const timers: number[] = []
    if (phase === 'redirect') timers.push(window.setTimeout(() => setPhase('verify'), 850))
    if (phase === 'verify') timers.push(window.setTimeout(() => setPhase('sync'), 1000))
    if (phase === 'sync') timers.push(window.setTimeout(() => onAuthenticated(DEMO_SESSION), 850))
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [phase, onAuthenticated])

  useEffect(() => {
    if (!dialogOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !connecting) setDialogOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [connecting, dialogOpen])

  const activeIndex = phase === 'idle' ? -1 : STEP_LABELS.findIndex((step) => step.key === phase)

  const cloudMode = isCloudWorkspace()

  const connect = async () => {
    if (connecting) return
    setError(null)
    if (!cloudMode && !publisherKey.trim()) {
      setError('请填写 Publisher Web API Key')
      return
    }
    setConnecting(true)
    try {
      const { session } = await steamworks.connect(cloudMode ? {
        publisherKey: '',
        workspaceName: workspaceName.trim() || undefined,
      } : {
        publisherKey: publisherKey.trim(),
        financialKey: financialKey.trim() || undefined,
        workspaceName: workspaceName.trim() || undefined,
      })
      onAuthenticated({ ...session, mode: 'steamworks' })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '连接失败，请稍后重试')
      setConnecting(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#05070c]">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 -top-40 size-[620px] rounded-full bg-brand-500/16 blur-[120px]" />
        <div className="absolute -right-32 top-1/4 size-[540px] rounded-full bg-iris-400/12 blur-[130px]" />
        <div className="absolute bottom-[-20%] left-1/3 size-[520px] rounded-full bg-mint-400/8 blur-[140px]" />
        <div
          className="absolute inset-0 opacity-[0.55]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.028) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.028) 1px, transparent 1px)',
            backgroundSize: '72px 72px',
            maskImage: 'radial-gradient(circle at 30% 20%, #000 0%, transparent 72%)',
          }}
        />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1240px] flex-col px-6 py-8 lg:px-10">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-300 to-brand-500 font-display text-[13px] font-bold text-[#04121d] shadow-[0_12px_26px_-12px_rgba(102,184,239,0.9)]">
              SL
            </span>
            <div className="leading-tight">
              <div className="font-display text-[15px] font-semibold tracking-[0.16em] text-fg">
                STEAMLINE
              </div>
              <div className="text-[10px] tracking-[0.22em] text-faint">发行中枢</div>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-white/8 bg-white/3 px-3 py-1.5 text-[11px] text-muted sm:flex">
            <span
              className={`size-1.5 rounded-full ${hasBackend ? 'animate-pulse bg-mint-400' : 'bg-amber-400'}`}
            />
            {hasBackend ? '本地 Steamworks 桥接已就绪' : '本地服务未启动 · 演示可用'}
          </div>
        </header>

        <main className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1.15fr_minmax(380px,420px)] lg:gap-16 lg:py-0">
          <section className="rise max-w-[560px]">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-400/20 bg-brand-400/8 px-3 py-1.5 text-[11px] font-medium tracking-wide text-brand-200">
              <Sparkles size={12} />
              STEAMWORKS 团队工作台
            </div>
            <h1 className="font-display text-[40px] leading-[1.1] font-semibold tracking-tight text-balance text-white sm:text-[52px]">
              从一个原型，
              <br />
              到每一笔
              <span className="bg-gradient-to-r from-brand-300 via-brand-200 to-iris-400 bg-clip-text text-transparent">
                收入。
              </span>
            </h1>
            <p className="mt-5 max-w-[480px] text-[14.5px] leading-relaxed text-muted">
              用 Steamworks Publisher Web API Key 连接后台，把你名下的应用、构建与财务数据放进同一块屏幕。
            </p>

            <div className="mt-9 grid gap-2.5 sm:grid-cols-3">
              {[
                { icon: Gauge, title: '进度监控', detail: '里程碑 · 燃尽 · 风险' },
                { icon: BarChart3, title: '收入统计', detail: '销量 · 分成 · 地区' },
                { icon: Layers, title: '真实应用', detail: '应用 · 构建 · 愿望单' },
              ].map((feature, index) => (
                <div
                  key={feature.title}
                  className="rise rounded-2xl border border-white/7 bg-white/[0.028] p-3.5"
                  style={{ animationDelay: `${120 + index * 90}ms` }}
                >
                  <feature.icon size={16} className="text-brand-300" />
                  <div className="mt-2.5 text-[12.5px] font-medium text-fg">{feature.title}</div>
                  <div className="mt-0.5 text-[10.5px] text-faint">{feature.detail}</div>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-faint">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-mint-400/80" /> 官方 Web API 授权
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock size={12} className="text-brand-300/80" /> 不接触你的密码与 Steam Guard
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check size={13} className="text-mint-400/80" /> 随时吊销密钥即可断开
              </span>
            </div>
          </section>

          <section className="rise w-full" style={{ animationDelay: '160ms' }}>
            <div className="panel panel-interactive card-sweep relative overflow-hidden p-6 sm:p-7">
              <div className="absolute -right-16 -top-20 size-48 rounded-full bg-brand-500/18 blur-3xl" />
              <div className="relative">
                <div className="text-[10px] font-medium tracking-[0.24em] text-faint">
                  STEAMWORKS CONSOLE
                </div>
                <h2 className="mt-3 font-display text-[22px] font-semibold tracking-tight text-white">
                  连接 Steamworks
                </h2>
                <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
                  {cloudMode ? 'Steamworks 密钥已在个人 Cloudflare Worker Secrets 中配置。点击连接只会验证该后端配置，不会从此网页上传密钥。' : <>Valve 不提供第三方网页登录，因此这里用 Publisher Web API Key 直连
                  <code className="mx-1 rounded bg-white/6 px-1 py-0.5 text-[10.5px] text-slate-300">
                    partner.steam-api.com
                  </code>
                  ，读取你名下全部应用。</>}
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setError(null)
                    setDialogOpen(true)
                  }}
                  className="btn btn-steam mt-6 w-full"
                >
                  <KeyRound className="size-5" />
                  {cloudMode ? '连接已配置的 Steamworks' : '连接 Steamworks'}
                  <ArrowRight size={14} className="ml-auto opacity-60" />
                </button>

                <a
                  href="https://partner.steampowered.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost mt-2.5 w-full"
                >
                  <ExternalLink size={14} />
                  在浏览器中打开 Steamworks
                </a>

                <div className="my-4 flex items-center gap-3 text-[10.5px] text-faint">
                  <span className="h-px flex-1 bg-white/8" />
                  或
                  <span className="h-px flex-1 bg-white/8" />
                </div>

                <button
                  type="button"
                  onClick={() => setPhase('redirect')}
                  className="btn btn-ghost w-full"
                >
                  以演示数据查看
                </button>

                <div className="mt-6 rounded-xl border border-white/6 bg-black/25 p-3.5">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-slate-300">
                    <span className="grid size-6 place-items-center rounded-md bg-white/6">
                      <ServerCog size={12} className="text-brand-300" />
                    </span>
                    {cloudMode ? '密钥由 Cloudflare 安全托管' : '密钥只留在本机'}
                  </div>
                  <p className="mt-2 text-[10.5px] leading-relaxed text-faint">
                    {cloudMode ? '云端使用 Cloudflare Worker Secret 调用 Steamworks。密钥不会保存在 GitHub 仓库或浏览器，但 Steamworks 请求经过你的 Cloudflare 账号。' : <>连接请求发给本机 Node 服务（默认
                    <code className="mx-1 rounded bg-white/6 px-1 py-0.5 text-[10px] text-slate-300">127.0.0.1:8787</code>
                    ），密钥仅保存在服务进程内存，不写入磁盘、不下发到浏览器。</>}
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-5 text-center text-[10.5px] leading-relaxed text-faint">
              继续即表示你同意 Steamline 的服务条款与隐私政策。
              <br />
              本项目为演示原型，与 Valve Corporation 无隶属关系。
            </p>
          </section>
        </main>
      </div>

      {dialogOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#04060b]/85 px-5 py-8 backdrop-blur-md sm:items-center">
          <div className="pop w-full max-w-[520px] rounded-2xl border border-white/10 bg-[#0e131c] p-6 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)]">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-brand-300 to-brand-500 text-[#04121d]">
                  <KeyRound className="size-5" />
                </span>
                <div>
                  <div className="text-[13.5px] font-semibold text-fg">连接 Steamworks</div>
                  <div className="text-[10.5px] text-faint">
                    Publisher Web API · 服务器端调用
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !connecting && setDialogOpen(false)}
                className="grid size-8 place-items-center rounded-lg text-faint transition hover:bg-white/6 hover:text-slate-200"
                aria-label="关闭"
              >
                <X size={15} />
              </button>
            </div>

            <ol className="mt-5 space-y-2.5 rounded-xl border border-white/6 bg-black/25 p-3.5">
              {KEY_HELP.map((item, index) => (
                <li key={item.title} className="flex gap-2.5">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border border-brand-400/40 bg-brand-400/12 text-[10px] font-semibold text-brand-200">
                    {index + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11.5px] font-medium text-slate-200">
                      {item.title}
                    </span>
                    <span className="block text-[10.5px] leading-relaxed text-faint">
                      {item.detail}
                    </span>
                  </span>
                </li>
              ))}
            </ol>

            <div className="mt-4 space-y-3">
              {!cloudMode && <label className="block">
                <span className="text-[11px] text-muted">工作区名称（可选）</span>
                <input
                  value={workspaceName}
                  onChange={(event) => setWorkspaceName(event.target.value)}
                  placeholder="例如：星河互动"
                  maxLength={40}
                  className="mt-1 h-10 w-full rounded-xl border border-white/8 bg-white/[0.035] px-3 text-[12.5px] text-fg outline-none transition placeholder:text-faint focus:border-brand-400/40"
                />
              </label>}

              {!cloudMode && <label className="block">
                <span className="flex items-center justify-between text-[11px] text-muted">
                  Publisher Web API Key
                  <button
                    type="button"
                    onClick={() => setShowKeys((value) => !value)}
                    className="inline-flex items-center gap-1 text-[10.5px] text-faint transition hover:text-brand-200"
                  >
                    {showKeys ? <EyeOff size={11} /> : <Eye size={11} />}
                    {showKeys ? '隐藏' : '显示'}
                  </button>
                </span>
                <input
                  value={publisherKey}
                  onChange={(event) => setPublisherKey(event.target.value)}
                  type={showKeys ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="32 位十六进制密钥"
                  className="mt-1 h-10 w-full rounded-xl border border-white/8 bg-white/[0.035] px-3 font-mono text-[12px] tracking-[0.08em] text-fg outline-none transition placeholder:font-sans placeholder:tracking-normal placeholder:text-faint focus:border-brand-400/40"
                />
              </label>}

              {!cloudMode && (financialOpen ? (
                <label className="block">
                  <span className="text-[11px] text-muted">
                    财务 API Key（可选，用于收入与愿望单）
                  </span>
                  <input
                    value={financialKey}
                    onChange={(event) => setFinancialKey(event.target.value)}
                    type={showKeys ? 'text' : 'password'}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Financial API Group 的专属密钥"
                    className="mt-1 h-10 w-full rounded-xl border border-white/8 bg-white/[0.035] px-3 font-mono text-[12px] tracking-[0.08em] text-fg outline-none transition placeholder:font-sans placeholder:tracking-normal placeholder:text-faint focus:border-brand-400/40"
                  />
                </label>
              ) : (
                <button
                  type="button"
                  onClick={() => setFinancialOpen(true)}
                  className="text-[11px] text-brand-300 transition hover:text-brand-200"
                >
                  + 添加财务 API Key，读取收入与愿望单数据
                </button>
              ))}
            </div>

            {error && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-400/10 px-3 py-2.5 text-[11px] leading-relaxed text-rose-200">
                <AlertCircle size={13} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {!hasBackend && !cloudMode && (
              <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2.5 text-[11px] leading-relaxed text-amber-100">
                本地服务未响应。请先运行
                <code className="mx-1 rounded bg-black/35 px-1 py-0.5 text-[10.5px]">
                  npm run server
                </code>
                ，再回来连接。
              </div>
            )}

            <div className="mt-5 flex items-center justify-between gap-3">
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px]">
                <a
                  href="https://partner.steampowered.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="link-quiet !text-[10.5px]"
                >
                  密钥管理 <ExternalLink size={10} />
                </a>
                <a
                  href="https://partner.steampowered.com/pub/groups/"
                  target="_blank"
                  rel="noreferrer"
                  className="link-quiet !text-[10.5px]"
                >
                  财务 API 组 <ExternalLink size={10} />
                </a>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDialogOpen(false)}
                  disabled={connecting}
                  className="btn btn-ghost h-9"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={connect}
                  disabled={connecting}
                  className="btn btn-primary h-9 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {connecting ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                  {connecting ? '正在验证…' : '连接'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {phase !== 'idle' && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#04060b]/85 px-5 backdrop-blur-md">
          <div className="pop w-full max-w-[380px] rounded-2xl border border-white/10 bg-[#0e131c] p-6 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)]">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-300 to-brand-500 font-display text-[12px] font-bold text-[#04121d]">
                SL
              </span>
              <div>
                <div className="text-[13px] font-medium text-fg">演示工作区</div>
                <div className="text-[10.5px] text-faint">不会向 Valve 发送任何请求</div>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {STEP_LABELS.map((step, index) => {
                const done = index < activeIndex
                const active = index === activeIndex
                return (
                  <div key={step.key} className="flex items-center gap-3">
                    <span
                      className={`grid size-6 place-items-center rounded-full border text-[10px] ${
                        done
                          ? 'border-mint-400/40 bg-mint-400/15 text-mint-400'
                          : active
                            ? 'border-brand-400/50 bg-brand-400/15 text-brand-200'
                            : 'border-white/8 bg-white/3 text-faint'
                      }`}
                    >
                      {done ? (
                        <Check size={12} strokeWidth={3} />
                      ) : active ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className={`text-[12px] ${active || done ? 'text-slate-200' : 'text-faint'}`}>
                        {step.label}
                      </div>
                      <div className="truncate text-[10px] text-faint">{step.detail}</div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-5 h-1 overflow-hidden rounded-full bg-white/6">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-400 to-iris-400 transition-all duration-700"
                style={{
                  width: phase === 'redirect' ? '34%' : phase === 'verify' ? '68%' : '100%',
                }}
              />
            </div>

            <button
              type="button"
              onClick={() => setPhase('idle')}
              className="mt-4 text-[11px] text-faint transition hover:text-slate-300"
            >
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
