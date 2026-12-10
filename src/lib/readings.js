// Parsing for CDEC and USGS readings into one shape: { t: epoch ms, v: number | null, kind }.
// v === null means "unavail": never plot a placeholder as a number.

/** CDEC placeholder values for missing or dry readings. -9997 seen at LGN (Tuolumne below La Grange) on 2026-12-09. */
export const CDEC_MISSING = new Set([-9997, -9998, -9999])

/** USGS noDataValue. */
export const USGS_MISSING = -999999

// CDEC sensor numbers checked on station pages 2026-12-09.
// 7 scheduled release, 23 reservoir outflow, 76 reservoir inflow, 85 control regulating discharge (release to river).
export const CDEC_KIND = { 1: 'stage', 7: 'scheduled', 20: 'flow', 23: 'outflow', 76: 'inflow', 85: 'release' }
const USGS_KIND = { '00060': 'flow', '00065': 'stage' }

const pacificParts = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles',
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
})

/** Minutes Pacific time is ahead of UTC at instant t (e.g. -480 in winter, -420 in summer). */
function pacificOffsetMinutes(t) {
  const p = Object.fromEntries(pacificParts.formatToParts(new Date(t)).map((x) => [x.type, x.value]))
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  return Math.round((asUtc - Math.floor(t / 1000) * 1000) / 60000)
}

/**
 * Convert a CDEC date string such as "2026-12-9 0:00" to epoch ms.
 * CDEC dates carry no zone; this treats them as Pacific local time.
 * [VERIFY] CDEC's time zone (Pacific with DST, or Pacific standard all year) is unconfirmed.
 * Returns null if the string can't be read.
 */
export function cdecDateToEpoch(s) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2}) (\d{1,2}):(\d{2})$/.exec(String(s ?? '').trim())
  if (!m) return null
  const [y, mo, d, h, mi] = m.slice(1).map(Number)
  const wall = Date.UTC(y, mo - 1, d, h, mi)
  let t = wall - pacificOffsetMinutes(wall) * 60000
  const second = pacificOffsetMinutes(t)
  if (second !== pacificOffsetMinutes(wall)) t = wall - second * 60000
  return t
}

/** Turn a raw value into a number, or null for missing/placeholder/non-numeric. */
function cleanValue(raw, isMissing) {
  if (raw === null || raw === undefined || raw === '') return null
  const v = Number(raw)
  if (!Number.isFinite(v) || isMissing(v)) return null
  return v
}

/**
 * Parse rows from CDEC's JSONDataServlet.
 * Returns { [stationId]: Reading[] } with readings sorted by time. Rows with unreadable dates are dropped.
 */
export function parseCdec(rows) {
  const out = {}
  for (const r of Array.isArray(rows) ? rows : []) {
    // `date` is the time the value applies to. For daily values `obsDate` is the next day (when it was
    // recorded), so it must not be used; for hourly and event values the two are equal.
    const t = cdecDateToEpoch(r.date ?? r.obsDate)
    if (t === null || !r.stationId) continue
    const kind = CDEC_KIND[r.SENSOR_NUM] ?? `sensor${r.SENSOR_NUM}`
    const v = cleanValue(r.value, (x) => CDEC_MISSING.has(x))
    ;(out[r.stationId] ??= []).push({ t, v, kind, sensor: r.SENSOR_NUM })
  }
  for (const list of Object.values(out)) list.sort((a, b) => a.t - b.t)
  return out
}

/**
 * Parse a USGS instantaneous-values JSON response (waterservices.usgs.gov/nwis/iv, format=json).
 * Returns { [siteCode]: Reading[] }. Sites with no readings are simply absent, as in USGS's answer.
 */
export function parseUsgs(json) {
  const out = {}
  for (const ts of json?.value?.timeSeries ?? []) {
    const site = ts.sourceInfo?.siteCode?.[0]?.value
    const code = ts.variable?.variableCode?.[0]?.value
    if (!site) continue
    const noData = Number(ts.variable?.noDataValue ?? USGS_MISSING)
    const kind = USGS_KIND[code] ?? `param${code}`
    for (const block of ts.values ?? []) {
      for (const p of block.value ?? []) {
        const t = Date.parse(p.dateTime)
        if (Number.isNaN(t)) continue
        const v = cleanValue(p.value, (x) => x === noData || x === USGS_MISSING)
        ;(out[site] ??= []).push({ t, v, kind })
      }
    }
  }
  for (const list of Object.values(out)) list.sort((a, b) => a.t - b.t)
  return out
}

/** Most recent reading that has a value, or null if every reading is unavail. */
export function latestValue(readings) {
  for (let i = (readings?.length ?? 0) - 1; i >= 0; i--) {
    if (readings[i].v !== null) return readings[i]
  }
  return null
}

/** Display text for a value: the number with grouping, or "unavail". */
export function formatValue(v, units = '') {
  if (v === null || v === undefined) return 'unavail'
  return `${v.toLocaleString('en-US')}${units ? ` ${units}` : ''}`
}
