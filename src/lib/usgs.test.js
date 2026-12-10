import { afterEach, describe, expect, it, vi } from 'vitest'
import { continuousUrl, fetchContinuous, parseContinuous } from './usgs.js'

// Shape copied from api.waterdata.usgs.gov/ogcapi/v1/collections/continuous on 2026-12-09.
const feature = (site, code, time, value) => ({
  type: 'Feature',
  properties: { monitoring_location_id: `USGS-${site}`, parameter_code: code, statistic_id: '00011', time, value, unit_of_measure: code === '00060' ? 'ft^3/s' : 'ft', approval_status: 'Provisional' },
})

describe('continuousUrl', () => {
  it('asks for several sites and parameter codes in one request, in UTC without milliseconds', () => {
    const url = new URL(continuousUrl(['11447650', '11454000'], ['00060', '00065'], Date.parse('2026-12-09T08:00:00Z'), Date.parse('2026-12-09T09:00:00.500Z')))
    expect(url.origin + url.pathname).toBe('https://api.waterdata.usgs.gov/ogcapi/v1/collections/continuous/items')
    expect(url.searchParams.get('monitoring_location_id')).toBe('USGS-11447650,USGS-11454000')
    expect(url.searchParams.get('parameter_code')).toBe('00060,00065')
    expect(url.searchParams.get('datetime')).toBe('2026-12-09T08:00:00Z/2026-12-09T09:00:00Z')
    expect(url.searchParams.get('f')).toBe('json')
  })
})

describe('parseContinuous', () => {
  it('keys by site number, sorts by time, reads strings as numbers, null as unavail, kind from the code', () => {
    const out = parseContinuous([
      feature('11447650', '00060', '2026-12-09T08:15:00+00:00', '7210'),
      feature('11447650', '00060', '2026-12-09T08:00:00+00:00', '7200'),
      feature('11447650', '00065', '2026-12-09T08:00:00+00:00', '103.26'),
      feature('11454000', '00060', '2026-12-09T08:00:00+00:00', null),
    ])
    expect(out['11447650'].filter((r) => r.kind === 'flow').map((r) => r.v)).toEqual([7200, 7210])
    expect(out['11447650'].find((r) => r.kind === 'stage').v).toBe(103.26)
    expect(out['11454000'][0].v).toBeNull()
    expect(parseContinuous(undefined)).toEqual({})
    expect(parseContinuous([{ properties: { time: 'garbage' } }])).toEqual({})
  })
})

describe('fetchContinuous', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('follows next links and joins the pages', async () => {
    const calls = []
    vi.stubGlobal('fetch', async (url) => {
      calls.push(url)
      return calls.length === 1
        ? Response.json({ features: [feature('11447650', '00060', '2026-12-09T08:00:00+00:00', '1')], links: [{ rel: 'next', href: 'https://next.page/2' }] })
        : Response.json({ features: [feature('11447650', '00060', '2026-12-09T08:15:00+00:00', '2')], links: [] })
    })
    const out = await fetchContinuous(['11447650'], ['00060'], 0, 1)
    expect(calls).toHaveLength(2)
    expect(out['11447650'].map((r) => r.v)).toEqual([1, 2])
  })
  it('says so plainly when USGS limits requests', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 429 }))
    await expect(fetchContinuous(['1'], ['00060'], 0, 1)).rejects.toThrow(/limiting requests/)
  })
})
