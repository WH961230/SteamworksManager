import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'

const EVENT = 'steamline:toast'

export const toast = (message: string) => {
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: message }))
}

interface ToastItem {
  id: number
  message: string
}

export const Toaster = () => {
  const [items, setItems] = useState<ToastItem[]>([])

  useEffect(() => {
    const handler = (event: Event) => {
      const message = (event as CustomEvent<string>).detail
      const id = Date.now() + Math.random()
      setItems((current) => [...current.slice(-2), { id, message }])
      window.setTimeout(() => {
        setItems((current) => current.filter((item) => item.id !== id))
      }, 2800)
    }
    window.addEventListener(EVENT, handler)
    return () => window.removeEventListener(EVENT, handler)
  }, [])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex flex-col items-center gap-2 px-4 sm:bottom-8">
      {items.map((item) => (
        <div
          key={item.id}
          className="pop flex items-center gap-2.5 rounded-full border border-white/10 bg-[#131a26]/95 py-2.5 pl-3 pr-4 text-[12.5px] text-slate-200 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)] backdrop-blur"
        >
          <span className="grid size-5 place-items-center rounded-full bg-mint-400/15 text-mint-400">
            <Check size={12} strokeWidth={3} />
          </span>
          {item.message}
        </div>
      ))}
    </div>
  )
}
