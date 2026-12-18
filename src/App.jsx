import { useEffect, useMemo, useState } from 'react'
import FlowChart from './components/FlowChart.jsx'
import FlowTable from './components/FlowTable.jsx'
import StagePanels from './components/StagePanels.jsx'
import { loadStages } from './lib/stage.js'
import { DATA_SERVICE, fetchStatus } from './lib/dataService.js'
import { formatDay, formatTime } from './lib/time.js'
import { byCounty, byRiver, countiesOf } from './lib/stations.js'
import { addDays, daysInRange, today } from './lib/time.js'
import { assignColors, joinsOf, loadWaterway, RIVERS, waterwayLines } from './lib/waterway.js'

const DEFAULT_RIVER = 'Upper Feather River'
const MAX_DAYS = 31
const PRESETS = [
  ['Today', 1],
  ['3 days', 3],
  ['7 days', 7],
  ['30 days', 30],
]
// On localhost the Vite dev server forwards /cdec to CDEC (see vite.config.js).
// The deployed site has no CDEC access until the data service exists.
const CDEC_BASE = import.meta.env.VITE_CDEC_BASE || (import.meta.env.DEV ? '/cdec' : '')
// The data service (hourly CDEC files on CloudFront) is used ahead of the localhost forwarder when configured.
const STALE_MS = 3 * 3600000

const titleCase = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
const RIVER_LIST = byRiver()
const COUNTY_LIST = byCounty()

export default function App() {
  const [county, setCounty] = useState('')
  // Which filter comes first: 'county' (county, then waterway) or 'waterway' (waterway, then county).
  const [order, setOrder] = useState('county')
  const [river, setRiver] = useState(DEFAULT_RIVER)
  const [end, setEnd] = useState(() => today())
  const [start, setStart] = useState(() => addDays(today(), -2))
  const [result, setResult] = useState({})
  const [stages, setStages] = useState({})
  const [serviceStatus, setServiceStatus] = useState(null)
  useEffect(() => {
    if (!DATA_SERVICE) return
    const controller = new AbortController()
    fetchStatus(DATA_SERVICE, controller.signal).then((st) => st && setServiceStatus(st), () => {})
    return () => controller.abort()
  }, [])

  const waterwayFirst = order === 'waterway'
  const rivers = useMemo(
    () =>
      county && !waterwayFirst
        ? COUNTY_LIST.find((c) => c.county === county).rivers.map((r) => r.river)
        : RIVER_LIST.map((r) => r.river),
    [county, waterwayFirst],
  )
  // Waterway first: the county list is only the counties this waterway runs through.
  // The county list is alphabetical: with 40 or so counties, north to south was hard to scan.
  const counties = useMemo(
    () => (waterwayFirst ? countiesOf(river) : COUNTY_LIST.map((c) => c.county)).sort((a, b) => a.localeCompare(b)),
    [waterwayFirst, river],
  )
  const lines = useMemo(() => {
    const list = waterwayLines(river)
    const colors = assignColors(list)
    return list.map((l, i) => ({ ...l, color: colors[i] }))
  }, [river])
  // Level-only stations (no flow sensor) appear in the level cards but not on the flow chart.
  const flowLines = useMemo(() => lines.filter((l) => l.station.sensors.length > 0), [lines])
  const days = start && end ? daysInRange(start, end) : 0
  const rangeError =
    days < 1 ? 'Choose an end date on or after the start date.'
    : days > MAX_DAYS ? `Choose a range of ${MAX_DAYS} days or fewer.`
    : start > today() ? 'Flows are measured, so the range must start today or earlier.'
    : null
  const key = `${river} ${start} ${end}`

  useEffect(() => {
    if (rangeError) return
    const controller = new AbortController()
    loadWaterway(
      flowLines.map((l) => l.station),
      start,
      end,
      { cdecBase: CDEC_BASE, serviceBase: DATA_SERVICE, signal: controller.signal },
    ).then(
      (data) => setResult({ key, data }),
      (error) => !controller.signal.aborted && setResult({ key, error: error.message }),
    )
    return () => controller.abort()
  }, [key, flowLines, start, end, rangeError])

  // Level cards: with a county chosen, only that county's stations, to keep the page readable.
  const inCounty = useMemo(() => (county ? lines.filter((l) => l.station.county === county) : lines), [lines, county])
  // Stations with no level gauge get no card, only a one-line mention.
  const levelLines = useMemo(() => inCounty.filter((l) => l.station.stage), [inCounty])
  const noLevel = useMemo(() => inCounty.filter((l) => !l.station.stage).map((l) => l.station), [inCounty])
  const stageKey = `${key} ${county}`

  // Levels load separately (NOAA answers one gauge at a time), so the flow chart never waits on them.
  useEffect(() => {
    if (rangeError) return
    const controller = new AbortController()
    const now = Date.now()
    loadStages(
      levelLines.map((l) => l.station),
      start,
      end,
      { cdecBase: CDEC_BASE, serviceBase: DATA_SERVICE, signal: controller.signal, now },
    ).then(
      (data) => setStages({ key: stageKey, data, now }),
      (error) => !controller.signal.aborted && setStages({ key: stageKey, error: error.message }),
    )
    return () => controller.abort()
  }, [stageKey, levelLines, start, end, rangeError])

  // Never show another waterway's or range's numbers while the next ones load.
  const current = !rangeError && result.key === key ? result : {}
  const stageNow = !rangeError && stages.key === stageKey ? stages : {}
  const stageLines = stageNow.data ? levelLines.map((l, i) => ({ ...l, ...stageNow.data[i], id: l.station.id })) : []
  const chartLines = current.data
    ? flowLines.map((l, i) => ({ ...l, ...current.data.series[i], id: l.station.id }))
    : []

  const pickCounty = (c) => {
    setCounty(c)
    if (!c || waterwayFirst) return
    const list = COUNTY_LIST.find((x) => x.county === c).rivers.map((r) => r.river)
    if (!list.includes(river)) setRiver(list[0])
  }
  const pickRiver = (r) => {
    setRiver(r)
    if (waterwayFirst && county && !countiesOf(r).includes(county)) setCounty('')
  }
  const pickOrder = (o) => {
    setOrder(o)
    setCounty('')
  }
  const setRange = (n) => {
    const last = today()
    setEnd(last)
    setStart(addDays(last, -(n - 1)))
  }
  const info = RIVERS[river]

  const countyPicker = (
    <>
      <label className="form-label small mb-1" htmlFor="county">County</label>
      <select id="county" className={`form-select ${waterwayFirst ? '' : 'mb-3'}`} value={county} onChange={(e) => pickCounty(e.target.value)}>
        <option value="">{waterwayFirst ? 'All counties on this waterway' : 'All counties'}</option>
        {counties.map((c) => (
          <option key={c} value={c}>
            {titleCase(c)}
          </option>
        ))}
      </select>
    </>
  )
  const riverPicker = (
    <>
      <label className="form-label small mb-1" htmlFor="river">Waterway</label>
      <select id="river" className={`form-select ${waterwayFirst ? 'mb-3' : ''}`} value={river} onChange={(e) => pickRiver(e.target.value)}>
        {rivers.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
    </>
  )

  return (
    <>
      <nav className="navbar bg-greenline mb-3" data-bs-theme="dark">
        <div className="container-xxl justify-content-start align-items-baseline column-gap-3">
          <h1 className="navbar-brand fs-4 fw-semibold m-0">California Rivers</h1>
          <span className="navbar-text">Measured flows on California rivers, growing north from the San Joaquin Valley and Central Coast</span>
        </div>
      </nav>

      <div className="container-xxl">
        <div className="row g-3">
          <aside className="col-md-4 col-lg-3">
            <div className="card card-body mb-3">
              <label className="form-label small mb-1" htmlFor="order">Filter by</label>
              <select id="order" className="form-select mb-3" value={order} onChange={(e) => pickOrder(e.target.value)}>
                <option value="county">County, then waterway</option>
                <option value="waterway">Waterway, then county</option>
              </select>

              {waterwayFirst ? <>{riverPicker}{countyPicker}</> : <>{countyPicker}{riverPicker}</>}
              <div className="form-text">
                {waterwayFirst
                  ? 'Waterways north to south; the county list shows only the counties the waterway runs through.'
                  : county
                    ? `Waterways with a station in ${titleCase(county)} County, north to south.`
                    : 'North to south.'}
              </div>
            </div>
          </aside>

          <main className="col-md-8 col-lg-9">
            <div className="card mb-3">
              <div className="card-body">
                <h2 className="h5 mb-1">{river}</h2>
                <p className="text-body-secondary mb-3">
                  Counties: {RIVER_LIST.find((r) => r.river === river).counties.map(titleCase).join(', ')}
                  {joinsOf(info).length > 0 && <> · flows to the {joinsOf(info).map((j) => j.river).join(' and the ')}</>}
                </p>

                <div className="row g-2 align-items-end">
                  <div className="col-6 col-sm-auto">
                    <label className="form-label small mb-1" htmlFor="from">From</label>
                    <input id="from" className="form-control" type="date" value={start} max={end} onChange={(e) => setStart(e.target.value)} />
                  </div>
                  <div className="col-6 col-sm-auto">
                    <label className="form-label small mb-1" htmlFor="to">To</label>
                    <input id="to" className="form-control" type="date" value={end} min={start} max={today()} onChange={(e) => setEnd(e.target.value)} />
                  </div>
                  <div className="col-12 col-sm-auto">
                    <div className="btn-group w-100" role="group" aria-label="Range length">
                      {PRESETS.map(([label, n]) => (
                        <button
                          key={n}
                          type="button"
                          className={`btn btn-outline-primary ${days === n && end === today() ? 'active' : ''}`}
                          aria-pressed={days === n && end === today()}
                          onClick={() => setRange(n)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {info?.note && <div className="alert alert-light small">{info.note}</div>}
            {!DATA_SERVICE && !CDEC_BASE && (
              <div className="alert alert-warning small">
                CDEC readings are not available here (no data service configured). Stations with a USGS or NOAA gauge
                still show; the rest show unavail.
              </div>
            )}
            {serviceStatus && Date.now() - serviceStatus.generated > STALE_MS && (
              <div className="alert alert-warning small">
                CDEC readings were last updated {formatDay(serviceStatus.generated)}, {formatTime(serviceStatus.generated)}; the hourly update
                is late, so recent CDEC values may be missing.
              </div>
            )}
            {rangeError && <div className="alert alert-warning">{rangeError}</div>}
            {current.error && <div className="alert alert-danger" role="alert">{current.error}</div>}
            {!rangeError && !current.data && !current.error && (
              <div className="text-body-secondary mb-3" role="status">
                <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                Loading flows… (USGS can take 5 to 20 seconds)
              </div>
            )}

            {stageNow.error && <div className="alert alert-danger" role="alert">{stageNow.error}</div>}
            {!rangeError && !stageNow.data && !stageNow.error && (
              <div className="text-body-secondary mb-3" role="status">
                <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                Loading river levels…
              </div>
            )}
            {stageNow.data && current.data && (
              <StagePanels
                key={`${river} ${county}`}
                lines={stageLines}
                from={current.data.from}
                to={current.data.to}
                now={stageNow.now}
                scope={county ? { county: titleCase(county), total: lines.length } : null}
                noLevel={noLevel}
              />
            )}

            {current.data && (
              <>
                <FlowChart key={river} from={current.data.from} to={current.data.to} lines={chartLines} />
                <FlowTable lines={chartLines} county={county} />
              </>
            )}

            <footer className="small text-body-secondary mb-4">
              Measured readings from DWR’s CDEC, USGS and NOAA’s National Water Prediction Service; recent values are
              provisional and may be revised. Forecasts and flood stages are the National Weather Service’s. Reservoir
              releases are as reported by the operator. Times are Pacific. Not for navigation or flood decisions.
            </footer>
          </main>
        </div>
      </div>
    </>
  )
}
