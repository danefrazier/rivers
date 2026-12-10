// Run the data job locally against live CDEC, storing files in a folder instead of S3.
// Usage: node service/job/local-run.js <output-folder>
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { KEEP_DAYS, missingSeries, planSeries, runJob } from './collect.js'

const out = process.argv[2]
if (!out) throw new Error('Give an output folder')
const read = async (k) => JSON.parse(await readFile(join(out, k), 'utf8').catch(() => 'null'))
const write = async (k, b) => {
  await mkdir(dirname(join(out, k)), { recursive: true })
  await writeFile(join(out, k), JSON.stringify(b))
}
let requests = 0
const fetchJson = async (url) => {
  requests++
  const res = await fetch(url, { signal: AbortSignal.timeout(120000) })
  if (!res.ok) throw new Error(`CDEC answered HTTP ${res.status}`)
  return res.json()
}
const t0 = Date.now()
const series = planSeries()
const missing = await missingSeries(series, read)
if (missing.length) await runJob({ fetchJson, read, write, series: missing, refreshDays: KEEP_DAYS, writeStatus: false })
const status = await runJob({ fetchJson, read, write, series })
console.log(JSON.stringify({ series: series.length, backfilled: missing.length, requests, seconds: Math.round((Date.now() - t0) / 1000), written: status.written, failures: status.failures.length }))
