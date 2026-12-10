// USGS readings from the Water Data API (api.waterdata.usgs.gov), which replaces the legacy
// waterservices.usgs.gov "nwis/iv" service. USGS is throttling the legacy service from 2026-11-16 and
// shuts it down on 2027-02-22. The new API sends Access-Control-Allow-Origin: *, so browsers may call it.
// Without an API key USGS allows only a modest number of requests per hour; the data service should
// fetch USGS server-side with a key (see TODO.md).

export const USGS_CONTINUOUS = 'https://api.waterdata.usgs.gov/ogcapi/v1/collections/continuous/items'
const KIND = { '00060': 'flow', '00065': 'stage' }
const MAX_PAGES = 20

/** USGS site number from a monitoring location ID ("USGS-11447650" → "11447650"). */
const siteOf = (id) => String(id ?? '').replace(/^USGS-/, '')

/** The query URL for continuous (15 minute) readings. Times are epoch ms. */
export function continuousUrl(sites, params, from, to, limit = 10000) {
  const iso = (t) => new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z')
  const q = new URLSearchParams({
    f: 'json',
    limit: String(limit),
    monitoring_location_id: sites.map((s) => `USGS-${s}`).join(','),
    parameter_code: params.join(','),
    datetime: `${iso(from)}/${iso(to)}`,
  })
  return `${USGS_CONTINUOUS}?${q}`
}

/**
 * GeoJSON features → { [siteNumber]: [{ t, v, kind }] }, sorted by time.
 * A null or unreadable value is unavail (null), never a number.
 */
export function parseContinuous(features) {
  const out = {}
  for (const f of features ?? []) {
    const p = f?.properties ?? {}
    const t = Date.parse(p.time)
    if (Number.isNaN(t)) continue
    const n = p.value === null || p.value === undefined || p.value === '' ? NaN : Number(p.value)
    const site = siteOf(p.monitoring_location_id)
    if (!site) continue
    ;(out[site] ??= []).push({ t, v: Number.isFinite(n) ? n : null, kind: KIND[p.parameter_code] ?? `param${p.parameter_code}` })
  }
  for (const list of Object.values(out)) list.sort((a, b) => a.t - b.t)
  return out
}

/**
 * Fetch continuous readings for several sites and parameter codes over [from, to], following the API's
 * "next" links (at most MAX_PAGES pages). Returns the parsed map from parseContinuous.
 */
export async function fetchContinuous(sites, params, from, to, signal) {
  let url = continuousUrl(sites, params, from, to)
  const features = []
  for (let page = 0; url && page < MAX_PAGES; page++) {
    let res
    try {
      res = await fetch(url, { signal })
    } catch {
      signal?.throwIfAborted()
      throw new Error('USGS could not be reached')
    }
    if (res.status === 429) throw new Error('USGS is limiting requests right now (too many requests); try again later')
    if (!res.ok) throw new Error(`USGS answered HTTP ${res.status}`)
    let body
    try {
      body = await res.json()
    } catch {
      signal?.throwIfAborted()
      throw new Error('USGS sent something other than data')
    }
    features.push(...(body.features ?? []))
    url = (body.links ?? []).find((l) => l.rel === 'next')?.href ?? null
  }
  return parseContinuous(features)
}
