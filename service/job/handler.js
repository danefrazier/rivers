// AWS Lambda entry point for the hourly data job. Reads and writes the bucket named in BUCKET.
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { KEEP_DAYS, missingSeries, planSeries, runJob } from './collect.js'

const s3 = new S3Client({})
const Bucket = process.env.BUCKET

async function read(Key) {
  try {
    const res = await s3.send(new GetObjectCommand({ Bucket, Key }))
    return JSON.parse(await res.Body.transformToString())
  } catch (e) {
    if (e?.name === 'NoSuchKey') return null
    throw e
  }
}

async function write(Key, body) {
  await s3.send(
    new PutObjectCommand({
      Bucket,
      Key,
      Body: JSON.stringify(body),
      ContentType: 'application/json',
      // CDEC updates hourly; browsers and CloudFront may keep a copy for 10 minutes.
      CacheControl: 'public, max-age=600',
    }),
  )
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'rivers-data-job (hourly; one request per station group)' }, signal: AbortSignal.timeout(90000) })
  if (!res.ok) throw new Error(`CDEC answered HTTP ${res.status}`)
  return res.json()
}

export async function handler() {
  const series = planSeries()
  // New series (no file yet) get a full backfill first, then everything gets the normal refresh.
  const missing = await missingSeries(series, read)
  if (missing.length) await runJob({ fetchJson, read, write, series: missing, refreshDays: KEEP_DAYS, writeStatus: false })
  const status = await runJob({ fetchJson, read, write, series })
  console.log(JSON.stringify({ ...status, backfilled: missing.length }))
  return status
}
