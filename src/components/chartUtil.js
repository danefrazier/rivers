import { useEffect, useRef, useState } from 'react'
import { addDays, formatHour, formatShortDay, startOfDay, today } from '../lib/time.js'

export function useWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(640)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}

export function timeTicks(from, to, width) {
  const days = Math.round((to - from) / 86400000)
  if (days <= 2) {
    const hours = (width < 500 ? 6 : 3) * days
    const ticks = []
    for (let t = from; t <= to; t += hours * 3600000) ticks.push({ t, label: formatHour(t) })
    return ticks
  }
  const every = Math.ceil(days / Math.max(1, Math.floor(width / 70)))
  const ticks = []
  for (let day = today(from); startOfDay(day) < to; day = addDays(day, every)) {
    const t = startOfDay(day)
    ticks.push({ t, label: formatShortDay(t) })
  }
  return ticks
}
