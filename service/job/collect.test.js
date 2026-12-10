import { describe, expect, it } from 'vitest'
import { KEEP_DAYS, mergePoints, missingSeries, planSeries, requestUrls, runJob, seriesKey } from './collect.js'

const DAY = 86400000

describe('planSeries', () => {
  const series = planSeries()
  const has = (id, num, dur) => series.some((s) => s.id === id && s.num === num && s.dur === dur)
  it('covers flow sensors and CDEC level sensors, without duplicates', () => {
    expect(has('ORO', 85, 'H')).toBe(true) // Feather release
    expect(has('ORO', 6, 'H')).toBe(true) // Oroville elevation
    expect(has('FLO', 1, 'H')).toBe(true) // level-only station
    expect(has('TOE', 327, 'H')).toBe(true) // tidally filtered flow
    const keys = series.map(seriesKey)
    expect(new Set(keys).size).toBe(keys.length)
  })
  it('leaves out USGS-sourced flows (they are not CDEC)', () => {
    expect(series.some((s) => s.id === 'PUT' && s.num === 20)).toBe(false)
  })
})

describe('requestUrls', () => {
  it('groups by duration code and chunks stations, with a day of slack on the dates', () => {
    const series = Array.from({ length: 45 }, (_, i) => ({ id: `S${String(i).padStart(2, '0')}`, num: 1, dur: 'E' })).concat([{ id: 'ORO', num: 85, dur: 'H' }])
    const urls = requestUrls(series, Date.parse('2026-12-07T12:00:00Z'), Date.parse('2026-12-09T12:00:00Z'))
    expect(urls.filter((u) => u.dur === 'E')).toHaveLength(3)
    const q = new URL(urls.find((u) => u.dur === 'H').url).searchParams
    expect(q.get('Stations')).toBe('ORO')
    expect(q.get('Start')).toBe('2026-12-06')
    expect(q.get('End')).toBe('2026-12-10')
  })
})

describe('mergePoints', () => {
  it('new readings win, old ones past the window drop off, result sorted', () => {
    expect(mergePoints([[1, 5], [2, 6], [3, 7]], [[3, 8], [4, null]], 2)).toEqual([[2, 6], [3, 8], [4, null]])
  })
})

describe('runJob', () => {
  const now = Date.parse('2026-12-09T20:00:00Z')
  const series = [
    { id: 'ORO', num: 85, dur: 'H' },
    { id: 'GRL', num: 20, dur: 'H' },
    { id: 'FLO', num: 1, dur: 'E' },
  ]
  const store = () => {
    const files = new Map()
    return { files, read: async (k) => files.get(k) ?? null, write: async (k, b) => void files.set(k, b) }
  }

  it('writes one file per series with [time, value] points and a status file', async () => {
    const { files, read, write } = store()
    files.set('cdec/ORO-85-H.json', { points: [[now - 40 * DAY, 1], [Date.parse('2026-12-09T15:00:00Z'), 1200]] })
    const fetchJson = async (url) =>
      url.includes('dur_code=H')
        ? [
            { stationId: 'ORO', SENSOR_NUM: 85, date: '2026-12-9 8:00', value: 1294 },
            { stationId: 'GRL', SENSOR_NUM: 20, date: '2026-12-9 8:00', value: -9999 },
          ]
        : (() => {
            throw new Error('CDEC answered HTTP 503')
          })()
    const status = await runJob({ fetchJson, read, write, now, series })
    // 8:00 PST = 16:00 UTC. The 40-day-old point is dropped, the stored one kept.
    expect(files.get('cdec/ORO-85-H.json').points).toEqual([
      [Date.parse('2026-12-09T15:00:00Z'), 1200],
      [Date.parse('2026-12-09T16:00:00Z'), 1294],
    ])
    expect(files.get('cdec/GRL-20-H.json').points).toEqual([[Date.parse('2026-12-09T16:00:00Z'), null]])
    expect(files.has('cdec/FLO-1-E.json')).toBe(false) // its request failed: left as it was
    expect(status).toMatchObject({ written: 2, keepDays: KEEP_DAYS })
    expect(status.failures).toHaveLength(1)
    expect(files.get('status.json').generated).toBe(now)
  })

  it('finds series with no file yet, for a full backfill', async () => {
    const { files, read } = store()
    files.set('cdec/ORO-85-H.json', { points: [] })
    expect((await missingSeries(series, read)).map((s) => s.id)).toEqual(['GRL', 'FLO'])
  })
})
