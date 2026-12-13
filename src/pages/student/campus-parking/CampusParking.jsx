import { useSearchParams } from 'react-router'
import CampusMapFrame from '../../../components/map/CampusMapFrame'
import { LANDMARKS, ruleLabel } from '../../../data/campusMap'
import useParkingMap from '../../../hooks/useParkingMap'
import './CampusParking.css'

function StatCard({ label, value, tone }) {
  return (
    <section className="cp-stat">
      <h2>{label}</h2>
      <p className={tone ? `cp-stat-value cp-stat-${tone}` : 'cp-stat-value'}>{value}</p>
    </section>
  )
}

// Live campus parking map for students, faculty and gate guards (counts only, no names or plates).
export default function CampusParking() {
  const { map, sections, gates, updatedAt, state, retry } = useParkingMap()
  const [searchParams, setSearchParams] = useSearchParams()
  const selected = sections.find((s) => s.code === searchParams.get('section')?.toUpperCase())
  const ready = state === 'live' || state === 'reconnecting'

  const shown = selected ? [selected] : sections
  const total = shown.reduce((sum, s) => sum + s.capacity, 0)
  const occupied = shown.reduce((sum, s) => sum + s.occupied, 0)
  const vacant = Math.max(0, total - occupied)
  const show = (n) => (ready ? n : '–')

  function selectSection(code) {
    setSearchParams(code ? { section: code } : {})
  }

  return (
    <>
      <header className="page-header cp-header">
        <h1>{selected ? selected.name : 'Campus Parking'}</h1>
        <p>
          {selected
            ? `${selected.description} · ${ruleLabel(selected.allowedRoles)}`
            : 'Free spaces in each parking section, updated as cars enter and leave'}
        </p>
      </header>

      <section className="cp-card" aria-labelledby="cp-map-title">
        <div className="cp-card-head">
          <h2 id="cp-map-title">Campus Parking Map</h2>
          <p>{map?.name ?? 'Ateneo de Naga University'} · select a section to see its spaces</p>
        </div>

        <CampusMapFrame
          campus={map}
          sections={sections}
          gates={gates}
          landmarks={LANDMARKS}
          selectedCode={selected?.code ?? null}
          onSelect={selectSection}
          state={state}
          updatedAt={updatedAt}
          onRetry={retry}
        />

        {selected && (
          <button type="button" className="cp-back" onClick={() => selectSection(null)}>
            ← Show All Sections
          </button>
        )}
      </section>

      <div className="cp-stats" aria-live="polite">
        <StatCard label={selected ? `${selected.name} spaces` : 'Total spaces'} value={show(total)} />
        <StatCard label={selected ? `${selected.name} free spaces` : 'Free spaces'} value={show(vacant)} tone="vacant" />
        <StatCard label={selected ? `${selected.name} cars parked` : 'Cars parked'} value={show(occupied)} />
      </div>
    </>
  )
}
