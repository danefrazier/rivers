// Compare src/data/stations.json with CDEC's station pages and report drift.
// Checks county, operator, position (unless hand-corrected: positionSource) and that each CDEC sensor we use
// is still listed. Read-only; it never edits stations.json. Run: npm run stations:check
// Polite: one request at a time, half a second apart (about a minute for all stations).
import data from '../src/data/stations.json' with { type: 'json' }

const page = async (id) => {
  const res = await fetch(`https://cdec.water.ca.gov/dynamicapp/staMeta?station_id=${id}`, { signal: AbortSignal.timeout(60000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.text())
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<[^>]+>/g, '|')
    .replace(/&amp;/g, '&')
    .replace(/&deg;/g, '°')
    .replace(/\s+/g, ' ')
    .replace(/(\| ?)+/g, '|')
}
const field = (text, name) => new RegExp(`\\|${name}\\|([^|]+)`).exec(text)?.[1]?.trim()
const sensorsListed = (text) => new Set([...text.matchAll(/\|, ?[A-Z/% ]+\|(\d+)\|\(\|(\w+)\|\)/g)].map((m) => `${m[1]}${m[2][0].toUpperCase()}`))

const problems = []
for (const s of data.stations) {
  if (s.usgsOnly) continue // USGS gauge with no CDEC page
  let text
  try {
    text = await page(s.id)
  } catch (e) {
    problems.push(`${s.id}: page could not be read (${e.message})`)
    continue
  }
  const county = field(text, 'County')
  const operator = field(text, 'Operator')
  const lat = Number.parseFloat(field(text, 'Latitude'))
  const lng = Number.parseFloat(field(text, 'Longitude'))
  if (county && county !== s.county) problems.push(`${s.id}: county ${s.county} → CDEC says ${county}`)
  if (operator && operator !== s.operator) problems.push(`${s.id}: operator "${s.operator}" → CDEC says "${operator}"`)
  if (!s.positionSource && Number.isFinite(lat) && (Math.abs(lat - s.lat) > 0.01 || Math.abs(lng - s.lng) > 0.01))
    problems.push(`${s.id}: position ${s.lat}, ${s.lng} → CDEC says ${lat}, ${lng}`)
  const listed = sensorsListed(text)
  const used = [...(s.source === 'cdec' ? s.sensors : []), ...(s.stage?.cdec ? [s.stage.cdec] : [])]
  for (const x of used) if (!listed.has(`${x.num}${x.dur}`)) problems.push(`${s.id}: sensor ${x.num} (${x.dur}) is not listed on CDEC's page`)
  await new Promise((r) => setTimeout(r, 500))
}
console.log(problems.length ? problems.join('\n') : `All ${data.stations.filter((s) => !s.usgsOnly).length} CDEC stations match (${data.stations.filter((s) => s.usgsOnly).length} USGS-only skipped).`)
process.exitCode = problems.length ? 1 : 0
