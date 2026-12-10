// Parsing for CDEC readings into the shared shape (USGS: see usgs.js): { t: epoch ms, v: number | null, kind }.
// v === null means "unavail": never plot a placeholder as a number.

/** CDEC placeholder values for missing or dry readings. -9997 seen at LGN (Tuolumne below La Grange) on 2026-12-09. */
export const CDEC_MISSING = new Set([-9997, -9998, -9999])


// CDEC sensor numbers checked on station pages 2026-12-09.
// 7 scheduled release, 23 reservoir outflow, 76 reservoir inflow, 85 control regulating discharge (release to river).
export const CDEC_KIND = { 1: 'stage', 7: 'scheduled', 20: 'flow', 23: 'outflow', 76: 'inflow', 85: 'release' }

/**
 * Convert a CDEC date string such as "2026-12-9 0:00" to epoch ms.
 * CDEC dates carry no zone and are **Pacific Standard Time all year (UTC-8), with no daylight saving**.
 * Checked 2026-12-09: in July 2026, hour-to-hour flow changes at Keswick (KWK) matched USGS 11370500
 * only at UTC-8 (correlation 0.987; UTC-7 gave -0.37). In winter, CDEC also matched USGS at UTC-8.
 * Returns null if the string can't be read.
 */
export function cdecDateToEpoch(s) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2}) (\d{1,2}):(\d{2})$/.exec(String(s ?? '').trim())
  if (!m) return null
  const [y, mo, d, h, mi] = m.slice(1).map(Number)
  return Date.UTC(y, mo - 1, d, h + 8, mi)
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
