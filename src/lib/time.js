// All instants are epoch milliseconds. Dates ('YYYY-MM-DD') are Pacific calendar
// days, whatever time zone the browser is in.
const ZONE = 'America/Los_Angeles'
const DAY = 86400000

const partsFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

function parts(ms) {
  return Object.fromEntries(partsFormat.formatToParts(ms).map((p) => [p.type, p.value]))
}

function offset(ms) {
  const p = parts(ms)
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(ms / 60000) * 60000
}

export function startOfDay(date) {
  const utc = Date.parse(`${date}T00:00:00Z`)
  return utc - offset(utc - offset(utc))
}

export function today(now = Date.now()) {
  const p = parts(now)
  return `${p.year}-${p.month}-${p.day}`
}

export function addDays(date, n) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)
}

export function daysInRange(start, end) {
  return Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY) + 1
}

const formatter = (options) => {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, ...options })
  return (ms) => f.format(ms)
}

export const formatTime = formatter({ hour: 'numeric', minute: '2-digit' })
export const formatHour = formatter({ hour: 'numeric' })
export const formatDay = formatter({ weekday: 'short', month: 'short', day: 'numeric' })
export const formatShortDay = formatter({ month: 'numeric', day: 'numeric' })

/** Hours and days for the chart's x axis: 1 day is hourly, longer ranges show days. */
export const DAY_MS = DAY
