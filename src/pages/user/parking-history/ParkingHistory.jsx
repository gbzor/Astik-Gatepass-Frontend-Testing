import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { getMyParkingHistory } from '../../../api.js'
import { formatDateTime, formatDuration } from '../../../utils.js'
import './ParkingHistory.css'

const PAGE_SIZE = 10

export default function ParkingHistory() {
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Math.max(1, Math.floor(Number(searchParams.get('page'))) || 1)
  // The last answer: { page, records, pagination } or { page, error }
  const [result, setResult] = useState(null)
  const summaryRef = useRef(null)
  const loading = result?.page !== page

  useEffect(() => {
    const controller = new AbortController()
    getMyParkingHistory({ page, limit: PAGE_SIZE }, controller.signal)
      .then(({ records, pagination }) => setResult({ page, records, pagination }))
      .catch((err) => {
        if (err.name !== 'AbortError') setResult({ page, error: err.message })
      })
    return () => controller.abort()
  }, [page])

  function goTo(nextPage) {
    setSearchParams({ page: nextPage })
    summaryRef.current.focus() // back to the top of the list
  }

  const { records = [], pagination, error } = result ?? {}
  let summary = ''
  if (loading) summary = 'Loading your parking history…'
  else if (pagination?.total > 0) {
    summary = `Page ${page} of ${pagination.totalPages} · ${pagination.total} ${pagination.total === 1 ? 'visit' : 'visits'}`
  }

  return (
    <>
      <header className="page-header">
        <h1>Parking History</h1>
        <p>See when and where your vehicles were parked on campus.</p>
      </header>

      <p className="ph-summary" role="status" tabIndex={-1} ref={summaryRef}>
        {summary}
      </p>

      {error && !loading && (
        <p className="ph-card ph-error" role="alert">
          {error}
        </p>
      )}

      {pagination && records.length === 0 && !loading && (
        <p className="ph-card ph-empty">
          {pagination.total > 0
            ? 'There are no visits on this page.'
            : 'No visits yet. Your visits appear here after a guard records your entry.'}
        </p>
      )}

      <ul className="ph-list" aria-busy={loading}>
        {records.map((record) => (
          <li className="ph-card" key={record.id}>
            <div className="ph-top">
              <div>
                <h2 translate="no">{record.vehicle.plateNumber}</h2>
                <p>{record.parkingArea?.name ?? '—'}</p>
              </div>
              <span className={record.exitedAt ? 'ph-status' : 'ph-status ph-status-parked'}>
                {record.exitedAt ? 'Exited' : 'Parked'}
              </span>
            </div>
            <dl className="ph-details">
              <div>
                <dt>Entered</dt>
                <dd>{formatDateTime(record.enteredAt)}</dd>
              </div>
              <div>
                <dt>Exited</dt>
                <dd>{formatDateTime(record.exitedAt)}</dd>
              </div>
              <div>
                <dt>Duration</dt>
                <dd>{formatDuration(record.durationMinutes)}</dd>
              </div>
              <div>
                <dt>Entry gate</dt>
                <dd>{record.entryGate?.name ?? '—'}</dd>
              </div>
              <div>
                <dt>Exit gate</dt>
                <dd>{record.exitGate?.name ?? '—'}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>

      {pagination && (pagination.totalPages > 1 || page > 1) && (
        <nav className="ph-paging" aria-label="Parking history pages">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => goTo(Math.min(page - 1, pagination.totalPages))}
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => goTo(page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </>
  )
}
