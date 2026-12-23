import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'

export const CHART_COLORS = ['#66b8ef', '#9d8dff', '#4ddcb0', '#f6bb6c', '#f5748d', '#7c8aa0']

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const smoothPath = (points: [number, number][]) => {
  if (points.length === 0) return ''
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`
  let path = `M ${points[0][0]} ${points[0][1]}`
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(points.length - 1, i + 2)]
    const t = 0.17
    const c1x = p1[0] + (p2[0] - p0[0]) * t
    const c1y = p1[1] + (p2[1] - p0[1]) * t
    const c2x = p2[0] - (p3[0] - p1[0]) * t
    const c2y = p2[1] - (p3[1] - p1[1]) * t
    path += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`
  }
  return path
}

const niceMax = (value: number) => {
  if (value <= 0) return 10
  const exponent = Math.floor(Math.log10(value))
  const base = Math.pow(10, exponent)
  const normalized = value / base
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10
  return step * base
}

const useWidth = () => {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    setWidth(element.clientWidth)
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) setWidth(entry.contentRect.width)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return { ref, width }
}

const tickText = (value: number) => {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`
  if (Math.abs(value) >= 1000) return `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`
  return `${Math.round(value)}`
}

/* ------------------------------------------------------------------ */
/* Sparkline                                                          */
/* ------------------------------------------------------------------ */

export function Sparkline({
  data,
  color = '#66b8ef',
  height = 36,
  strokeWidth = 1.6,
  fill = true,
}: {
  data: number[]
  color?: string
  height?: number
  strokeWidth?: number
  fill?: boolean
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const width = 120

  if (data.length < 2) return <div style={{ height }} />

  const min = Math.min(...data)
  const max = Math.max(...data)
  const span = max - min || 1
  const points = data.map(
    (value, index) =>
      [
        (index / (data.length - 1)) * width,
        height - 4 - ((value - min) / span) * (height - 10),
      ] as [number, number],
  )
  const line = smoothPath(points)

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="block h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && (
        <path
          d={`${line} L ${width} ${height} L 0 ${height} Z`}
          fill={`url(#spark-${id})`}
        />
      )}
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Area chart                                                         */
/* ------------------------------------------------------------------ */

export interface ChartSeries {
  name: string
  color: string
  data: number[]
}

export function AreaChart({
  series,
  labels,
  height = 230,
  format = (value: number) => `$${tickText(value)}`,
  curve = true,
  area = true,
}: {
  series: ChartSeries[]
  labels?: string[]
  height?: number
  format?: (value: number) => string
  curve?: boolean
  area?: boolean
}) {
  const { ref, width } = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const gradientId = `area-${useId().replace(/[^a-zA-Z0-9]/g, '')}`

  const length = Math.max(...series.map((item) => item.data.length), 0)
  const max = niceMax(Math.max(1, ...series.flatMap((item) => item.data)))
  const pad = { top: 14, right: 10, bottom: 24, left: 46 }
  const innerW = Math.max(10, width - pad.left - pad.right)
  const innerH = Math.max(10, height - pad.top - pad.bottom)

  const xAt = (index: number) =>
    pad.left + (length <= 1 ? innerW / 2 : (index / (length - 1)) * innerW)
  const yAt = (value: number) => pad.top + innerH - (value / max) * innerH

  const ticks = useMemo(() => [0, 0.25, 0.5, 0.75, 1], [])
  const labelStep = Math.max(1, Math.ceil((length - 1) / (width < 520 ? 3 : 6)))

  const handleMove = (clientX: number, rect: DOMRect) => {
    if (length === 0) return
    const relative = ((clientX - rect.left) / rect.width) * width
    const index = Math.round(((relative - pad.left) / innerW) * (length - 1))
    setHover(clamp(index, 0, length - 1))
  }

  return (
    <div
      ref={ref}
      className="relative w-full select-none"
      style={{ height }}
      onMouseMove={(event) => handleMove(event.clientX, event.currentTarget.getBoundingClientRect())}
      onMouseLeave={() => setHover(null)}
      onTouchStart={(event) => handleMove(event.touches[0].clientX, event.currentTarget.getBoundingClientRect())}
      onTouchMove={(event) => handleMove(event.touches[0].clientX, event.currentTarget.getBoundingClientRect())}
    >
      {width > 0 && (
        <svg width={width} height={height} className="block overflow-visible">
          <defs>
            {series.map((item, index) => (
              <linearGradient
                key={item.name}
                id={`${gradientId}-${index}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor={item.color} stopOpacity="0.28" />
                <stop offset="100%" stopColor={item.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>

          {ticks.map((tick) => {
            const value = max * tick
            const y = yAt(value)
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,255,255,0.055)"
                  strokeDasharray={tick === 0 ? undefined : '3 6'}
                />
                <text
                  x={pad.left - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#5f6a7e"
                  className="tabular"
                >
                  {tick === 0 ? '0' : format(value)}
                </text>
              </g>
            )
          })}

          {series.map((item, seriesIndex) => {
            const points = item.data.map((value, index) => [xAt(index), yAt(value)] as [number, number])
            const line = curve ? smoothPath(points) : `M ${points.map((point) => point.join(' ')).join(' L ')}`
            return (
              <g key={item.name} className="fade">
                {area && (
                  <path
                    d={`${line} L ${xAt(item.data.length - 1)} ${pad.top + innerH} L ${xAt(0)} ${pad.top + innerH} Z`}
                    fill={`url(#${gradientId}-${seriesIndex})`}
                  />
                )}
                <path
                  d={line}
                  fill="none"
                  stroke={item.color}
                  strokeWidth={seriesIndex === 0 ? 2 : 1.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={seriesIndex === 0 ? 1 : 0.85}
                />
                {item.data.length > 0 && (
                  <circle
                    cx={xAt(item.data.length - 1)}
                    cy={yAt(item.data[item.data.length - 1])}
                    r={2.6}
                    fill={item.color}
                    stroke="#0b0f17"
                    strokeWidth={2}
                  />
                )}
              </g>
            )
          })}

          {labels &&
            labels.map((label, index) =>
              index % labelStep === 0 || index === labels.length - 1 ? (
                <text
                  key={`${label}-${index}`}
                  x={xAt(index)}
                  y={height - 6}
                  textAnchor={index === 0 ? 'start' : index === labels.length - 1 ? 'end' : 'middle'}
                  fontSize="9.5"
                  fill="#5f6a7e"
                  className="tabular"
                >
                  {label}
                </text>
              ) : null,
            )}

          {hover !== null && (
            <g>
              <line
                x1={xAt(hover)}
                x2={xAt(hover)}
                y1={pad.top}
                y2={pad.top + innerH}
                stroke="rgba(255,255,255,0.18)"
                strokeDasharray="3 4"
              />
              {series.map((item) =>
                item.data[hover] === undefined ? null : (
                  <circle
                    key={item.name}
                    cx={xAt(hover)}
                    cy={yAt(item.data[hover])}
                    r={3.5}
                    fill={item.color}
                    stroke="#0b0f17"
                    strokeWidth={2}
                  />
                ),
              )}
            </g>
          )}
        </svg>
      )}

      {hover !== null && (
        <div
          className="pointer-events-none absolute top-1 z-10 min-w-[132px] rounded-xl border border-white/10 bg-[#0d1219]/95 px-3 py-2 shadow-[0_16px_36px_-16px_rgba(0,0,0,0.9)] backdrop-blur"
          style={{
            left: `${(xAt(hover) / Math.max(width, 1)) * 100}%`,
            transform: `translateX(${xAt(hover) > width * 0.62 ? '-108%' : '8px'})`,
          }}
        >
          {labels?.[hover] && (
            <div className="mb-1 text-[10px] tracking-wide text-faint">{labels[hover]}</div>
          )}
          <div className="space-y-1">
            {series.map((item) => (
              <div key={item.name} className="flex items-center justify-between gap-4 text-[11.5px]">
                <span className="flex items-center gap-1.5 text-muted">
                  <span className="size-1.5 rounded-full" style={{ background: item.color }} />
                  {item.name}
                </span>
                <span className="tabular font-medium text-fg">
                  {format(item.data[hover] ?? 0)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Donut + Ring                                                       */
/* ------------------------------------------------------------------ */

export function Donut({
  data,
  size = 176,
  thickness = 15,
  center,
}: {
  data: { name: string; value: number; color: string }[]
  size?: number
  thickness?: number
  center?: ReactNode
}) {
  const totalValue = data.reduce((acc, item) => acc + item.value, 0) || 1
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  const gap = data.length > 1 ? circumference * 0.014 : 0
  let offset = 0

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.055)"
          strokeWidth={thickness}
        />
        {data.map((item) => {
          const length = (item.value / totalValue) * circumference
          const dash = Math.max(length - gap, 0.5)
          const element = (
            <circle
              key={item.name}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={item.color}
              strokeWidth={thickness}
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              className="transition-all duration-500"
            />
          )
          offset += length
          return element
        })}
      </svg>
      {center && (
        <div className="absolute inset-0 grid place-items-center text-center">{center}</div>
      )}
    </div>
  )
}

export function Ring({
  value,
  size = 132,
  thickness = 10,
  color = '#66b8ef',
  track = 'rgba(255,255,255,0.07)',
  children,
}: {
  value: number
  size?: number
  thickness?: number
  color?: string
  track?: string
  children?: ReactNode
}) {
  const safe = clamp(value, 0, 100)
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  const gradientId = `ring-${useId().replace(/[^a-zA-Z0-9]/g, '')}`

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor="#9d8dff" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={track}
          strokeWidth={thickness}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={`${(safe / 100) * circumference} ${circumference}`}
          className="transition-[stroke-dasharray] duration-700"
          style={{ filter: `drop-shadow(0 0 8px ${color}55)` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}
