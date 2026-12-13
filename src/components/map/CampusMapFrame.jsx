import { useMemo } from 'react'
import { BUILDINGS } from '../../data/campusBuildings'
import { CAMPUS, STATUS, ruleLabel } from '../../data/campusMap'
import './CampusMapFrame.css'

// CAMPUS MAP FRAME
// The shared map for the student/faculty, guard and admin Campus Parking pages. It draws the campus
// outline, the campus buildings (OpenStreetMap), sections A–E (coloured by status, with "x free"),
// the gates, a section list and a legend.
//
//   campus     map settings from GET /api/parking/map -> map (name, fitBounds, boundary, attribution).
//              Falls back to the copy in data/campusMap.js while it loads.
//   sections   GET /api/parking/map -> sections, updated from /api/parking/live (see hooks/useParkingMap)
//   gates      GET /api/parking/map -> gates
//   state      'loading' | 'live' | 'reconnecting' | 'error'
//   updatedAt  the `updatedAt` of the latest live event
//   children   optional: a MapLibre <div> later. It fills the same frame, so the layout stays.

const ASPECT_LAT = 13.6309 // campus latitude: corrects longitude so shapes aren't stretched
const LNG_SCALE = Math.cos((ASPECT_LAT * Math.PI) / 180)
const PAD = 0.06 // breathing room around the campus, as a share of the frame

function projection([[west, south], [east, north]]) {
  const scale = 1000 / (north - south)
  const width = (east - west) * LNG_SCALE * scale
  const padX = width * PAD
  const padY = 1000 * PAD
  const xy = ([lng, lat]) => [(lng - west) * LNG_SCALE * scale + padX, (north - lat) * scale + padY]
  return { xy, viewW: width + padX * 2, viewH: 1000 + padY * 2 }
}

const points = (ring, xy) => ring.map((p) => xy(p).map((v) => v.toFixed(1)).join(',')).join(' ')

// Buildings big enough (m²) to carry a printed name; smaller named ones show it on hover.
const LABEL_MIN_AREA = 400
// "Dolan Building" -> "Dolan", "James O'Brien Library" -> "Library": short labels fit the map.
const SHORT_NAMES = {
  "James O'Brien Library": 'Library',
  'Christ the King Church': 'Church',
  'University Gymnasium': 'Gymnasium',
  'Physical Plant Administration': 'Physical Plant',
}
const shortName = (name) => SHORT_NAMES[name] ?? name.replace(/ Building$/, '')
// A building name is hidden when it would sit under a section's "x free" label (map units).
const LABEL_CLEAR_X = 90
const LABEL_CLEAR_Y = 30

// Is [lng, lat] inside the campus outline? (ray casting)
function insideRing([x, y], ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

const TIME = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit' })

const STATE_TEXT = {
  sample: 'Sample data',
  loading: 'Loading map…',
  reconnecting: 'Reconnecting…',
  error: 'Map unavailable',
}

function stateLabel(state, updatedAt) {
  if (state !== 'live') return STATE_TEXT[state] ?? STATE_TEXT.sample
  const time = updatedAt ? TIME.format(new Date(updatedAt)) : null
  return time ? `Live · updated ${time}` : 'Live'
}

export default function CampusMapFrame({
  campus,
  sections = [],
  gates = [],
  landmarks = [],
  selectedCode = null,
  onSelect,
  state = 'sample',
  updatedAt,
  onRetry,
  listLabel = 'Parking Sections',
  children,
}) {
  const shape = campus?.boundary ? campus : CAMPUS
  const { xy, viewW, viewH } = useMemo(() => projection(shape.fitBounds), [shape.fitBounds])
  const buildings = useMemo(() => {
    const sectionLabels = sections.filter((s) => s.labelAt).map((s) => xy(s.labelAt))
    const underSectionLabel = ([x, y]) =>
      sectionLabels.some(([sx, sy]) => Math.abs(sx - x) < LABEL_CLEAR_X && Math.abs(sy - y) < LABEL_CLEAR_Y)
    return BUILDINGS.filter((b) => insideRing(b.at, shape.boundary)).map((b, i) => {
      const at = xy(b.at)
      const named = b.name && b.area >= LABEL_MIN_AREA && !underSectionLabel(at)
      return {
        key: `${b.name ?? 'building'}-${i}`,
        name: b.name,
        label: named ? shortName(b.name) : null,
        points: points(b.ring, xy),
        at,
      }
    })
  }, [xy, shape.boundary, sections])
  const select = (code) => onSelect?.(code === selectedCode ? null : code)
  const busy = state === 'loading'

  return (
    <div className="cmf-host">
    <div className="cmf">
      <figure className="cmf-viewport" style={{ aspectRatio: `${viewW.toFixed(0)} / ${viewH.toFixed(0)}` }}>
        <p className={`cmf-state cmf-state-${state}`} role="status">
          <span className="cmf-state-dot" aria-hidden="true" />
          {stateLabel(state, updatedAt)}
        </p>

        {children ?? (
          <svg
            className="cmf-svg"
            viewBox={`0 0 ${viewW.toFixed(0)} ${viewH.toFixed(0)}`}
            role="img"
            aria-label={`Map of ${shape.name} showing campus buildings and parking sections ${sections.map((s) => s.code).join(', ')}`}
          >
            <polygon className="cmf-campus" points={points(shape.boundary, xy)} />

            <g className="cmf-buildings">
              {buildings.map((b) => (
                <polygon key={b.key} points={b.points}>
                  {b.name && <title>{b.name}</title>}
                </polygon>
              ))}
            </g>
            <g className="cmf-building-labels" aria-hidden="true">
              {buildings.filter((b) => b.label).map((b) => (
                <text key={b.key} x={b.at[0]} y={b.at[1]}>{b.label}</text>
              ))}
            </g>

            {landmarks.map((l) => {
              const [x, y] = xy(l.location)
              return <text key={l.name} className="cmf-landmark" x={x} y={y}>{l.name}</text>
            })}

            {!busy && state !== 'error' && sections.map((s) => {
              const [x, y] = xy(s.labelAt)
              const selected = s.code === selectedCode
              return (
                <g
                  key={s.code}
                  className={`cmf-section cmf-${s.status}${selected ? ' is-selected' : ''}`}
                  onClick={() => select(s.code)}
                  aria-hidden="true"
                >
                  {/* Mouse/touch shortcut only: the section buttons in the list are the
                      keyboard and screen-reader way to do the same thing. */}
                  <polygon points={points(s.boundary, xy)} />
                  <text className="cmf-label" x={x} y={y}>
                    {s.code} · {s.available} free
                  </text>
                </g>
              )
            })}

            {gates.map((g) => {
              const [x, y] = xy(g.location)
              return (
                <g key={g.code} className="cmf-gate" aria-hidden="true">
                  <rect x={x - 14} y={y - 14} width="28" height="28" rx="6" />
                  <text x={x} y={y}>{g.code}</text>
                </g>
              )
            })}
          </svg>
        )}

        {state === 'error' && (
          <div className="cmf-message">
            <p>The parking map couldn&apos;t load. Check your connection and try again.</p>
            {onRetry && <button type="button" className="cmf-retry" onClick={onRetry}>Try Again</button>}
          </div>
        )}

        {/* The SVG preview draws only OpenStreetMap outlines (no OpenFreeMap tiles), so it credits OSM.
            When a MapLibre map is passed as children, credit the API's map.attribution instead. */}
        <figcaption className="cmf-credit">{children ? shape.attribution : CAMPUS.attribution}</figcaption>
      </figure>

      <div className="cmf-side">
        <h3 className="cmf-side-title">{listLabel}</h3>
        {!busy && sections.length === 0 && (
          <p className="cmf-empty">No parking sections to show yet.</p>
        )}
        <ul className="cmf-list" aria-busy={busy}>
          {(busy ? Array.from({ length: 5 }, (_, i) => ({ code: `skeleton-${i}` })) : sections).map((s) => {
            if (busy) return <li key={s.code} className="cmf-skeleton" aria-hidden="true" />
            const selected = s.code === selectedCode
            const share = s.capacity ? Math.min(100, Math.round((s.occupied / s.capacity) * 100)) : 0
            return (
              <li key={s.code}>
                <button
                  type="button"
                  className={`cmf-item cmf-${s.status}`}
                  aria-pressed={selected}
                  onClick={() => select(s.code)}
                  disabled={state === 'error'}
                >
                  <span className="cmf-code" aria-hidden="true">{s.code}</span>
                  <span className="cmf-item-text">
                    <span className="cmf-item-name">
                      {s.name}
                      <span className="cmf-rule">{ruleLabel(s.allowedRoles)}</span>
                    </span>
                    <span className="cmf-bar" aria-hidden="true"><span style={{ transform: `scaleX(${share / 100})` }} /></span>
                    <span className="cmf-count">
                      <strong>{s.available}</strong> of {s.capacity} free · {STATUS[s.status]}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>

        <ul className="cmf-legend" aria-label="Map colours">
          {Object.entries(STATUS).map(([key, label]) => (
            <li key={key}><span className={`cmf-swatch cmf-${key}`} aria-hidden="true" />{label}</li>
          ))}
          {gates.length > 0 && (
            <li><span className="cmf-swatch cmf-swatch-gate" aria-hidden="true" />Gate</li>
          )}
        </ul>
      </div>
    </div>
    </div>
  )
}
