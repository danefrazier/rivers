import { useState } from 'react'
import { formatDay, formatTime } from '../lib/time.js'
import { timeTicks, useWidth } from './chartUtil.js'

const HEIGHT = 340
const M = { top: 16, right: 44, bottom: 26, left: 56 }
const HOUR = 3600000
export const fmt = (v) => Math.round(v).toLocaleString('en-US')

/** Round axis ticks from 0 to at least v: about four steps of 1, 2, 2.5 or 5 times a power of ten. */
export function niceTicks(v) {
  const top = v > 0 ? v : 100
  const raw = top / 4
  const p = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)
  const ticks = []
  for (let t = 0; t < top + step; t += step) ticks.push(t)
  return ticks
}

/**
 * Axis ticks for flow that may run below zero (reversing tidal flow): the same round steps as niceTicks, with
 * ticks down below zero as far as the lowest reading. With nothing below zero it is niceTicks(top).
 */
export function axisTicks(top, bottom = 0) {
  if (bottom >= 0) return niceTicks(top)
  const base = niceTicks(Math.max(top, -bottom))
  const step = base[1] - base[0]
  const lo = -Math.ceil(-bottom / step) * step
  const hi = top > 0 ? Math.ceil(top / step) * step : step
  const ticks = []
  for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Math.abs(t) < step / 1e6 ? 0 : t)
  return ticks
}

/** Longest gap between readings that is still drawn as a joined line. */
const maxGap = (dur) => (dur === 'D' ? 2 * 24 * HOUR : 3 * HOUR)

/**
 * Split a series into drawn pieces: runs with values (joined lines) and unavail runs, drawn on the floor
 * per the project's missing-data rule. An unavail run spans from the last good reading before it to the
 * next one after it, and a long gap with no readings at all is an unavail run too, so nothing is hidden.
 * Returns [{ type: 'line', pts }] and [{ type: 'floor', from, to }].
 */
export function pieces(points, dur, from = null, to = null) {
  const runs = []
  let cur = null
  let prevT = from
  for (const p of points) {
    if (prevT !== null && p.t - prevT > maxGap(dur)) {
      runs.push({ type: 'floor', from: prevT, to: p.t })
      cur = null
    }
    if (p.v === null) {
      if (!cur || cur.type !== 'floor') {
        // A daily value covers its own day, so the gap starts the day after it.
        const start = prevT === null ? p.t : cur && cur.type === 'line' && dur === 'D' ? Math.min(prevT + 24 * HOUR, p.t) : prevT
        cur = { type: 'floor', from: start, to: p.t }
        runs.push(cur)
      }
      cur.to = p.t
    } else {
      if (cur && cur.type === 'floor') cur.to = p.t
      if (!cur || cur.type !== 'line') {
        cur = { type: 'line', pts: [] }
        runs.push(cur)
      }
      cur.pts.push(p)
    }
    prevT = p.t
  }
  // Nothing at the end of the range is unavail too. A daily value covers its whole day.
  if (to !== null && cur && cur.type === 'floor') cur.to = Math.max(cur.to, to)
  else if (to !== null && prevT !== null) {
    const covered = prevT + (dur === 'D' && points.length ? 24 * HOUR : 0)
    if (to - covered > maxGap(dur)) runs.push({ type: 'floor', from: points.length ? covered : prevT, to })
  }
  return runs
}

/**
 * Station IDs at the right edge, beside each line's last reading, nudged apart so they never overlap.
 * They name every line directly, so lines can be told apart without relying on color alone.
 */
export function endLabels(lines, y, floorY, gap = 12) {
  const labs = []
  for (const l of lines) {
    const last = [...l.points].reverse().find((p) => p.v !== null)
    if (last) labs.push({ id: l.id, color: l.color, t: last.t, v: last.v, y: y(last.v) })
  }
  labs.sort((a, b) => a.y - b.y)
  for (let i = 1; i < labs.length; i++) labs[i].y = Math.max(labs[i].y, labs[i - 1].y + gap)
  // If the stack runs past the floor, push it back up.
  const over = labs.length ? labs.at(-1).y - floorY : 0
  if (over > 0) for (const lab of labs) lab.y -= over
  for (let i = labs.length - 2; i >= 0; i--) labs[i].y = Math.min(labs[i].y, labs[i + 1].y - gap)
  return labs
}

function nearest(points, t, tolerance) {
  let best = null
  for (const p of points) if (!best || Math.abs(p.t - t) < Math.abs(best.t - t)) best = p
  return best && Math.abs(best.t - t) <= tolerance ? best : null
}

export default function FlowChart({ from, to, lines: allLines }) {
  const [ref, width] = useWidth()
  const [hoverT, setHoverT] = useState(null)
  const [hidden, setHidden] = useState(() => new Set())
  // Colors come with each line (assignColors), so hiding a line never repaints the others.
  const indexed = allLines
  const lines = indexed.filter((l) => !hidden.has(l.id))
  const toggle = (id) =>
    setHidden((h) => {
      const next = new Set(h)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const values = lines.flatMap((l) => l.points.filter((p) => p.v !== null).map((p) => p.v))
  const yTicks = axisTicks(Math.max(0, ...values), Math.min(0, ...values))
  const max = yTicks.at(-1)
  const min = yTicks[0]
  const tidal = lines.some((l) => l.station?.tidal)

  const inner = Math.max(100, width - M.left - M.right)
  const x = (t) => M.left + ((t - from) / (to - from)) * inner
  const y = (v) => M.top + ((max - v) / (max - min)) * (HEIGHT - M.top - M.bottom)

  const onMove = (e) => {
    const t = from + ((e.clientX - e.currentTarget.getBoundingClientRect().left - M.left) / inner) * (to - from)
    setHoverT(Math.min(Math.max(t, from), to))
  }

  const hover =
    hoverT === null
      ? null
      : lines.map((l) => ({ ...l, point: nearest(l.points, hoverT, l.dur === 'D' ? 12 * HOUR : 2 * HOUR) }))

  return (
    <figure className="chart card card-body mb-3">
      <figcaption className="mb-1">
        Flow (cubic feet per second), measured. Dashed lines are tributaries where they join; the dotted line is the
        river below the confluence. Missing readings drop to the floor, marked “unavail”.
        {lines.some((l) => l.station?.tidal) && (
          <>
            {' '}
            <strong className="text-danger">REVERSING TIDAL FLOW:</strong> these channels are tidal, so flow runs both
            ways. Flow below zero (upstream) is drawn in red.
          </>
        )}
      </figcaption>
      <div className="position-relative" ref={ref}>
        <svg
          width="100%"
          height={HEIGHT}
          role="img"
          aria-label="Flow over time for each station on this waterway. The values are in the table below."
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHoverT(null)}
        >
          {tidal && (
            <defs>
              <clipPath id="below-zero">
                <rect x="0" y={y(0)} width={M.left + inner + M.right} height={HEIGHT} />
              </clipPath>
            </defs>
          )}
          {yTicks.map((v) => (
            <g key={v}>
              <line className={v === 0 ? 'axis' : 'grid'} x1={M.left} x2={M.left + inner} y1={y(v)} y2={y(v)} />
              <text x={M.left - 6} y={y(v) + 4} textAnchor="end">
                {fmt(v)}
              </text>
            </g>
          ))}
          {timeTicks(from, to, inner).map(({ t, label }) => (
            <text key={t} x={x(t)} y={HEIGHT - 8} textAnchor={t === from ? 'start' : 'middle'}>
              {label}
            </text>
          ))}
          {lines.map((l) =>
            pieces(l.points, l.dur, from, to).map((run, j) => {
              const color = l.color
              if (run.type === 'floor') {
                const x1 = x(run.from)
                const x2 = Math.max(x1 + 4, x(run.to))
                return <line key={`${l.id}-${j}`} className="floor" stroke={color} x1={x1} x2={x2} y1={y(0) - 2} y2={y(0) - 2} />
              }
              const step = l.dur === 'D'
              let d = ''
              run.pts.forEach((p, k) => {
                const px = x(p.t).toFixed(1)
                const py = y(p.v).toFixed(1)
                if (k === 0) d += `M${px},${py}`
                else d += step ? `H${px}V${py}` : `L${px},${py}`
              })
              if (step) d += `H${x(Math.min(run.pts.at(-1).t + 24 * HOUR, to)).toFixed(1)}`
              return run.pts.length === 1 && !step ? (
                <circle key={`${l.id}-${j}`} className="dot" fill={l.station?.tidal && run.pts[0].v < 0 ? 'var(--bs-danger)' : color} cx={x(run.pts[0].t)} cy={y(run.pts[0].v)} r="4" />
              ) : (
                <g key={`${l.id}-${j}`}>
                  <path className={`line ${l.part}`} stroke={color} d={d} />
                  {l.station?.tidal && <path className={`line line-reverse ${l.part}`} d={d} clipPath="url(#below-zero)" />}
                </g>
              )
            }),
          )}
          {endLabels(lines, y, HEIGHT - M.bottom - 4).map((lab) => (
            <g key={`end-${lab.id}`}>
              <line stroke={lab.color} strokeWidth="1" x1={x(lab.t) + 2} x2={M.left + inner + 4} y1={y(lab.v)} y2={lab.y} />
              <text className="end-label" x={M.left + inner + 6} y={lab.y + 4}>
                {lab.id}
              </text>
            </g>
          ))}
          {lines.some((l) => l.points.length === 0 || l.points.some((p) => p.v === null)) && (
            <text className="floor-label" x={M.left + 4} y={y(0) - 8} textAnchor="start">
              unavail
            </text>
          )}
          {hover && (
            <g>
              <line className="axis" x1={x(hoverT)} x2={x(hoverT)} y1={M.top} y2={HEIGHT - M.bottom} />
              {hover.map(
                (l) =>
                  l.point &&
                  l.point.v !== null && <circle key={l.id} className="dot" fill={l.color} cx={x(l.point.t)} cy={y(l.point.v)} r="4" />,
              )}
            </g>
          )}
        </svg>
        {hover && (
          <div className="chart-tip" style={{ left: Math.min(Math.max(x(hoverT), 130), width - 130) }}>
            <div className="text-body-secondary">
              {formatDay(hoverT)}, {formatTime(hoverT)}
            </div>
            <table>
              <tbody>
                {hover.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <span className={`swatch ${l.part}`} style={{ borderColor: l.color }} />
                      {l.id}
                    </td>
                    <td className="text-end">
                      {l.point && l.point.v !== null && l.point.v < 0 && l.station?.tidal ? (
                        <strong className="text-danger">{fmt(l.point.v)} reversing</strong>
                      ) : (
                        <strong>{l.point && l.point.v !== null ? fmt(l.point.v) : 'unavail'}</strong>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <ul className="legend list-unstyled mb-0 mt-2">
        {indexed.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              className={`btn btn-link btn-sm p-0 text-start text-reset text-decoration-none${hidden.has(l.id) ? ' opacity-50' : ''}`}
              aria-pressed={!hidden.has(l.id)}
              onClick={() => toggle(l.id)}
            >
              <span className={`swatch ${l.part}`} style={{ borderColor: l.color }} />
              <strong>{l.id}</strong> {l.label}
              {l.station?.tidal && <strong className="text-danger"> REVERSING TIDAL FLOW</strong>}
              {hidden.has(l.id) && <span className="text-body-secondary"> (hidden)</span>}
            </button>
          </li>
        ))}
      </ul>
      <div className="form-text">Select a station in the list to hide or show its line; the scale adjusts.</div>
    </figure>
  )
}
