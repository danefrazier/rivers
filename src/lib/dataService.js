// Reading CDEC data from the data service: files written hourly by service/job to S3, served by CloudFront.
// Each series is one file, cdec/<station>-<sensor>-<duration>.json, holding { generated, points: [[t, v], …] }.

/** The data service address, set at build time (VITE_DATA_SERVICE), or '' when there is none. */
export const DATA_SERVICE = (import.meta.env?.VITE_DATA_SERVICE ?? '').replace(/\/+$/, '')

export const seriesUrl = (base, { id, num, dur }) => `${base}/cdec/${id}-${num}-${dur}.json`

/** One series' readings within [from, to] as [{ t, v }]. A missing file means no data yet: empty, not an error. */
export async function fetchSeries(base, series, from, to, signal) {
  let res
  try {
    res = await fetch(seriesUrl(base, series), { signal })
  } catch {
    signal?.throwIfAborted()
    throw new Error('The data service could not be reached')
  }
  if (res.status === 403 || res.status === 404) return { points: [], generated: null }
  if (!res.ok) throw new Error(`The data service answered HTTP ${res.status}`)
  const body = await res.json()
  const points = (body.points ?? []).filter(([t]) => t >= from && t <= to).map(([t, v]) => ({ t, v }))
  return { points, generated: body.generated ?? null }
}

/** The job's last run: { generated, failures, … }, or null if it cannot be read. */
export async function fetchStatus(base, signal) {
  try {
    const res = await fetch(`${base}/status.json`, { signal })
    return res.ok ? await res.json() : null
  } catch {
    signal?.throwIfAborted()
    return null
  }
}
