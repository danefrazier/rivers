import { useState } from 'react'
import { belowFlood, reachedFlood } from '../lib/stage.js'
import { formatDay, formatTime } from '../lib/time.js'
import { pieces } from './FlowChart.jsx'
import { timeTicks, useWidth } from './chartUtil.js'

const HEIGHT = 150
const M = { top: 10, right: 12, bottom: 22, left: 52 }
const FLOOD_NAME = { action: 'action stage', minor: 'minor flood stage', moderate: 'moderate flood stage', major: 'major flood stage' }
const ft = (v) => `${v.toFixed(2)} ft`

/** Round ticks covering [lo, hi]: about three steps of 0.1, 0.2, 0.25, 0.5 … times a power of ten. */
export function rangeTicks(lo, hi) {
  if (!(hi > lo)) {
    lo -= 0.5
    hi += 0.5
  }
  const raw = (hi - lo) / 3
  const p = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)
  const start = Math.floor(lo / step) * step
  const ticks = []
  for (let t = start; t < hi + step - 1e-9; t += step) ticks.push(Number(t.toFixed(6)))
  return ticks
}

/**
 * The y range for one panel: the readings and forecast, padded, plus any flood stage close enough to matter
 * (within half the readings' span above the top), so a rising river shows how near flood stage it is.
 */
export function panelDomain(values, flood, always = []) {
  if (!values.length) return { ticks: [0, 1], lo: 0, hi: 1, shown: [] }
  let lo = Math.min(...values)
  let hi = Math.max(...values)
  const span = Math.max(hi - lo, 0.5)
  const shown = Object.entries(flood)
    .filter(([k, v]) => always.includes(k) || (v >= lo - span && v <= hi + span * 0.5))
    .map(([k, v]) => ({ k, v }))
  for (const { v } of shown) {
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  const pad = Math.max((hi - lo) * 0.1, 0.1)
  const ticks = rangeTicks(lo - pad, hi + pad)
  return { ticks, lo: ticks[0], hi: ticks.at(-1), shown }
}

function Panel({ line, from, to, now }) {
  const [ref, width] = useWidth()
  const [hoverT, setHoverT] = useState(null)
  const { points, flood = {}, kind } = line
  const forecast = (line.forecast ?? []).filter((p) => p.t <= to)
  const values = [...points, ...forecast].filter((p) => p.v !== null).map((p) => p.v)
  // At a weir, NWS's action stage is the weir crest: always draw it and name it so.
  const isWeir = line.station.role === 'weir'
  const floodName = (k) => (isWeir && k === 'action' ? 'weir crest (spills above)' : FLOOD_NAME[k])
  const { ticks, lo, hi, shown } = panelDomain(values, flood, isWeir ? ['action'] : [])
  const inner = Math.max(80, width - M.left - M.right)
  const x = (t) => M.left + ((t - from) / (to - from)) * inner
  const y = (v) => M.top + ((hi - v) / (hi - lo)) * (HEIGHT - M.top - M.bottom)
  const latest = [...points].reverse().find((p) => p.v !== null) ?? null
  const flag = belowFlood(latest?.v, flood)
  const reached = reachedFlood(latest?.v, flood)
  const inFlood = reached && reached.level !== 'action' && line.station.role !== 'weir' ? reached : null
  const all = [...points, ...forecast]

  const onMove = (e) => {
    const t = from + ((e.clientX - e.currentTarget.getBoundingClientRect().left - M.left) / inner) * (to - from)
    setHoverT(Math.min(Math.max(t, from), to))
  }
  let hover = null
  if (hoverT !== null && all.length) {
    hover = all.reduce((b, p) => (Math.abs(p.t - hoverT) < Math.abs(b.t - hoverT) ? p : b), all[0])
    if (Math.abs(hover.t - hoverT) > 2 * 3600000) hover = null
  }

  const runs = pieces(points, line.dur === 'D' ? 'D' : 'H', from, now)
  const pathOf = (pts) => pts.map((p, k) => `${k ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join('')

  return (
    <div className="col">
      <div className="card h-100">
        <div className="card-body p-2">
          <div className="d-flex justify-content-between align-items-baseline gap-2 small">
            <div>
              <span className={`swatch ${line.part}`} style={{ borderColor: line.color }} />
              <strong>{line.id}</strong> {line.station.name}
            </div>
            <div className="text-end text-nowrap">
              {latest ? <strong>{ft(latest.v)}</strong> : <span>unavail</span>}
            </div>
          </div>
          <div className="small text-body-secondary">
            {kind === 'elevation' ? 'Reservoir elevation' : 'River stage'}
            {latest && ` · ${formatDay(latest.t)}, ${formatTime(latest.t)}`}
            {flag &&
              (flag.below > 0 ? (
                <> · {flag.below.toFixed(1)} ft below {floodName(flag.level)} ({flag.stage} ft)</>
              ) : (
                <span className="badge text-bg-warning ms-1">⚠ At or above {floodName(flag.level)} ({flag.stage} ft)</span>
              ))}
            {!latest && line.error && ` · ${line.error}`}
          </div>
          {inFlood && (
            <div className="text-danger">
              <strong>
                ABOVE FLOOD STAGE: {inFlood.above.toFixed(1)} ft over {FLOOD_NAME[inFlood.level]} ({inFlood.stage} ft)
              </strong>
            </div>
          )}
          {(line.station.sensors.length === 0 || line.station.role === 'weir') && line.station.note && (
            <div className={`small ${/unreliable|caution/i.test(line.station.note) ? 'text-warning-emphasis' : 'text-body-secondary'}`}>
              {/unreliable|caution/i.test(line.station.note) && '⚠ '}
              {line.station.note}
            </div>
          )}
          <div className="position-relative" ref={ref}>
            <svg
              width="100%"
              height={HEIGHT}
              role="img"
              aria-label={`${line.station.name} level over time${latest ? `, latest ${ft(latest.v)}` : ''}`}
              onPointerMove={onMove}
              onPointerDown={onMove}
              onPointerLeave={() => setHoverT(null)}
            >
              {forecast.length > 0 && <rect className="forecast-shade" x={x(now)} width={Math.max(0, x(to) - x(now))} y={M.top} height={HEIGHT - M.top - M.bottom} />}
              {ticks.map((v) => (
                <g key={v}>
                  <line className="grid" x1={M.left} x2={M.left + inner} y1={y(v)} y2={y(v)} />
                  <text x={M.left - 6} y={y(v) + 4} textAnchor="end">
                    {Number.isInteger(v) ? v : v.toFixed(v * 10 === Math.round(v * 10) ? 1 : 2)}
                  </text>
                </g>
              ))}
              {timeTicks(from, to, inner).map(({ t, label }) => (
                <text key={t} x={x(t)} y={HEIGHT - 6} textAnchor={t === from ? 'start' : 'middle'}>
                  {label}
                </text>
              ))}
              {shown.map(({ k, v }) => (
                <g key={k}>
                  <line className={`flood flood-${k}`} x1={M.left} x2={M.left + inner} y1={y(v)} y2={y(v)} />
                  <text className="flood-label" x={M.left + 4} y={y(v) - 3}>
                    {floodName(k)} {v} ft
                  </text>
                </g>
              ))}
              {runs.map((run, j) =>
                run.type === 'floor' ? (
                  <line key={j} className="floor" stroke={line.color} x1={x(run.from)} x2={Math.max(x(run.from) + 4, x(run.to))} y1={y(lo) - 2} y2={y(lo) - 2} />
                ) : run.pts.length === 1 ? (
                  <circle key={j} className="dot" fill={line.color} cx={x(run.pts[0].t)} cy={y(run.pts[0].v)} r="3" />
                ) : (
                  <path key={j} className="line" stroke={line.color} d={pathOf(run.pts)} />
                ),
              )}
              {runs.some((r) => r.type === 'floor') && (
                <text className="floor-label" x={M.left + 4} y={y(lo) - 6}>
                  unavail
                </text>
              )}
              {forecast.length > 0 && (
                <path className="line forecast" stroke={line.color} d={pathOf([...(latest ? [latest] : []), ...forecast.filter((p) => p.v !== null)])} />
              )}
              {forecast.length > 0 && <line className="axis" x1={x(now)} x2={x(now)} y1={M.top} y2={HEIGHT - M.bottom} />}
              {hover && hover.v !== null && <circle className="dot" fill={line.color} cx={x(hover.t)} cy={y(hover.v)} r="4" />}
              {hoverT !== null && <line className="axis" x1={x(hoverT)} x2={x(hoverT)} y1={M.top} y2={HEIGHT - M.bottom} />}
            </svg>
            {hoverT !== null && (
              <div className="chart-tip" style={{ left: Math.min(Math.max(x(hoverT), 110), width - 110), minWidth: 0 }}>
                <div className="text-body-secondary">
                  {formatDay(hoverT)}, {formatTime(hoverT)}
                  {hover && hover.t > now && ' · NWS forecast'}
                </div>
                <strong>{hover && hover.v !== null ? ft(hover.v) : 'unavail'}</strong>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * One small level chart per station, upstream to downstream, on a shared timeline. Each has its own scale,
 * because every gauge measures from its own datum.
 */
export default function StagePanels({ lines, from, to, now, scope, noLevel = [] }) {
  const [hidden, setHidden] = useState(() => new Set())
  const toggle = (id) =>
    setHidden((h) => {
      const next = new Set(h)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const hasForecast = lines.some((l) => l.forecast?.length)
  // Show no more forecast than the measured range is long, so the measurements keep most of the width.
  const end = hasForecast ? Math.min(to + (to - from), Math.max(to, ...lines.flatMap((l) => (l.forecast ?? []).map((p) => p.t)))) : to

  return (
    <section className="chart card card-body mb-3">
      <h3 className="h6 mb-1">
        River level (ft){scope && ` · ${scope.county} County`}
      </h3>
      {scope && (
        <p className="small mb-1">
          Showing {lines.length} of {scope.total} stations on this waterway: those in {scope.county} County. Choose “All
          counties” to see them all. The flow chart below still covers the whole waterway.
        </p>
      )}
      <p className="small text-body-secondary mb-2">
        Measured stage at each gauge, or water surface elevation at dams. Each gauge measures from its own reference
        point, so compare a station with itself over time, not with other stations.
        {hasForecast && ' Shaded: the National Weather Service forecast (dashed), not a measurement.'} Flood stage lines
        are NWS’s, drawn when the river is near them.
      </p>
      <div className="d-flex flex-wrap gap-1 mb-2 legend">
        {lines.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`btn btn-sm btn-outline-secondary${hidden.has(l.id) ? ' opacity-50' : ''}`}
            aria-pressed={!hidden.has(l.id)}
            onClick={() => toggle(l.id)}
          >
            <span className={`swatch ${l.part}`} style={{ borderColor: l.color }} />
            {l.id}
          </button>
        ))}
      </div>
      {lines.length === 0 && noLevel.length === 0 && <p className="small mb-0">No stations on this waterway in this county.</p>}
      {noLevel.length > 0 && (
        <p className="small text-body-secondary mb-2">
          No level gauge: {noLevel.map((s) => `${s.id} ${s.name}`).join('; ')}.
        </p>
      )}
      <div className="row row-cols-1 row-cols-xl-2 g-2">
        {lines
          .filter((l) => !hidden.has(l.id))
          .map((l) => (
            <Panel key={l.id} line={l} from={from} to={end} now={Math.min(now, to)} />
          ))}
      </div>
      <div className="form-text">Select a station above to hide or show its chart.</div>
    </section>
  )
}
