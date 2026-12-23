import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { Health, Project, Stage } from '../types'
import { initialsOf, signedPercent } from '../lib/format'

export const STAGE_META: Record<Stage, { label: string; className: string }> = {
  concept: { label: '立项构思', className: 'chip' },
  production: { label: '开发中', className: 'chip chip-brand' },
  polish: { label: '打磨期', className: 'chip chip-amber' },
  launch: { label: '待发布', className: 'chip chip-amber' },
  live: { label: '已发售', className: 'chip chip-live' },
}

export const HEALTH_META: Record<Health, { label: string; color: string; className: string }> = {
  healthy: { label: '状态健康', color: '#4ddcb0', className: 'text-mint-400' },
  watch: { label: '需要关注', color: '#f6bb6c', className: 'text-amber-400' },
  risk: { label: '存在风险', color: '#f5748d', className: 'text-rose-400' },
}

export function StageBadge({ stage }: { stage: Stage }) {
  const meta = STAGE_META[stage]
  return (
    <span className={meta.className}>
      {stage === 'live' && <span className="size-1.5 rounded-full bg-mint-400" />}
      {meta.label}
    </span>
  )
}

export function HealthTag({ health, compact = false }: { health: Health; compact?: boolean }) {
  const meta = HEALTH_META[health]
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${meta.className}`}>
      <span
        className="size-1.5 rounded-full"
        style={{ background: meta.color, boxShadow: `0 0 8px ${meta.color}` }}
      />
      {!compact && meta.label}
    </span>
  )
}

export function ProgressBar({
  value,
  tone = 'linear-gradient(90deg, #3f97db, #8ecdf6)',
  height = 6,
}: {
  value: number
  tone?: string
  height?: number
}) {
  return (
    <div className="bar" style={{ height }}>
      <i style={{ width: `${Math.max(2, Math.min(100, value))}%`, background: tone }} />
    </div>
  )
}

export function SectionHeading({
  title,
  hint,
  action,
  className = '',
}: {
  title: string
  hint?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={`flex items-start justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        <h2 className="text-[14.5px] font-semibold tracking-tight text-fg">{title}</h2>
        {hint && <p className="mt-0.5 text-[11.5px] text-faint">{hint}</p>}
      </div>
      {action}
    </div>
  )
}

export function Artwork({
  project,
  className = '',
  markSize = 76,
  children,
}: {
  project: Project
  className?: string
  markSize?: number
  children?: ReactNode
}) {
  return (
    <div
      className={`art ${className}`}
      style={{
        background: `linear-gradient(135deg, ${project.art.from} 0%, ${project.art.via} 52%, ${project.art.to} 100%)`,
      }}
    >
      <div className="art-glow" />
      <div className="art-weave" />
      <div className="art-shade" />
      <span className="art-mark" style={{ fontSize: markSize }}>
        {initialsOf(project.en)}
      </span>
      {children}
    </div>
  )
}

export function Delta({ value, className = '' }: { value: number; className?: string }) {
  const positive = value >= 0.05
  const negative = value <= -0.05
  const Icon = positive ? ArrowUpRight : negative ? ArrowDownRight : Minus
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular ${
        positive
          ? 'bg-mint-400/10 text-mint-400'
          : negative
            ? 'bg-rose-400/10 text-rose-400'
            : 'bg-white/5 text-faint'
      } ${className}`}
    >
      <Icon size={11} strokeWidth={2.4} />
      {signedPercent(Math.abs(value) < 0.05 ? 0 : value, 1)}
    </span>
  )
}

export function Avatar({
  name,
  size = 32,
  className = '',
}: {
  name: string
  size?: number
  className?: string
}) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full border border-white/15 font-semibold text-white/90 ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background:
          'radial-gradient(120% 120% at 25% 15%, #8ecdf6 0%, #3f6fae 45%, #1c2740 100%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)',
      }}
    >
      {initialsOf(name)}
    </span>
  )
}

export function AvatarStack({ names, size = 22 }: { names: string[]; size?: number }) {
  return (
    <div className="flex items-center">
      {names.map((name, index) => (
        <span key={name} style={{ marginLeft: index === 0 ? 0 : -size * 0.32 }}>
          <Avatar name={name} size={size} className="ring-2 ring-[#0b0f17]" />
        </span>
      ))}
    </div>
  )
}
