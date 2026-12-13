import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { getMyApplications, stickerQrUrl } from '../../../api.js'
import { formatAllowedDays, formatDate, VEHICLE_TYPE_LABEL } from '../../../utils.js'
import './MyStickers.css'

// A sticker shows a "renew soon" note in its last 30 days.
const RENEW_SOON_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

const makeModel = (vehicle) => [vehicle.make, vehicle.model].filter(Boolean).join(' ') || '—'
const daysLeft = (expiresAt, now) => Math.ceil((new Date(expiresAt).getTime() - now) / DAY_MS)

// Approved and not past its date = a QR the guard will accept. Everything else is listed below it.
function splitApplications(applications, now) {
  const valid = []
  const expired = []
  const pending = []
  for (const a of applications) {
    if (a.status === 'approved' && daysLeft(a.expiresAt, now) > 0) valid.push(a)
    else if (a.status === 'expired' || a.status === 'approved') expired.push(a)
    else if (a.status === 'pending') pending.push(a)
  }
  return { valid, expired, pending }
}

export default function MyStickers() {
  const [applications, setApplications] = useState(null)
  const [error, setError] = useState('')
  const [shown, setShown] = useState(null) // the sticker open in the full-screen view
  const [now] = useState(() => Date.now()) // read the clock once, not on every render

  useEffect(() => {
    getMyApplications()
      .then(setApplications)
      .catch((err) => setError(err.message))
  }, [])

  const { valid, expired, pending } = splitApplications(applications ?? [], now)

  return (
    <>
      <header className="page-header">
        <h1>My Stickers</h1>
        <p>Show the QR code to the guard at the gate.</p>
      </header>

      {error ? (
        <p className="ms-card ms-error" role="alert">
          {error}
        </p>
      ) : !applications ? (
        <p className="ms-card ms-muted" role="status">
          Loading your stickers…
        </p>
      ) : (
        <div className="ms-stack">
          {valid.length === 0 ? (
            <section className="ms-card ms-empty">
              <h2>No valid sticker yet</h2>
              <p>
                {pending.length > 0
                  ? 'Your application is still being reviewed. Your QR code appears here as soon as it is approved.'
                  : 'Apply for a car sticker. Once an admin approves it, its QR code appears here.'}
              </p>
              <Link className="ms-button" to={pending.length > 0 ? '/application-status' : '/vehicle-registration'}>
                {pending.length > 0 ? 'View Application Status' : 'Apply for Car Sticker'}
              </Link>
            </section>
          ) : (
            valid.map((sticker) => <StickerCard key={sticker.id} sticker={sticker} now={now} onShow={setShown} />)
          )}

          {valid.length > 0 && pending.length > 0 && (
            <p className="ms-note">
              {pending.length === 1 ? '1 application is' : `${pending.length} applications are`} still
              being reviewed. <Link to="/application-status">View Application Status</Link>
            </p>
          )}

          {expired.length > 0 && (
            <section className="ms-card">
              <h2>Expired stickers</h2>
              <p className="ms-muted">These QR codes no longer work at the gate. Apply again to renew.</p>
              <ul className="ms-expired">
                {expired.map(({ id, vehicle, stickerNumber, expiresAt }) => (
                  <li key={id}>
                    <span translate="no">
                      {vehicle.plateNumber}
                      {stickerNumber && ` · ${stickerNumber}`}
                    </span>
                    <span className="ms-muted">Expired {formatDate(expiresAt)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <QrFullScreen sticker={shown} onClose={() => setShown(null)} />
    </>
  )
}

function StickerCard({ sticker, now, onShow }) {
  const { id, vehicle, stickerNumber, expiresAt, allowedDays } = sticker
  const left = daysLeft(expiresAt, now)

  return (
    <section className="ms-card ms-sticker" aria-labelledby={`sticker-${id}`}>
      <img
        className="ms-qr"
        src={stickerQrUrl(id)}
        alt={`QR code for sticker ${stickerNumber}, plate ${vehicle.plateNumber}`}
        width="220"
        height="220"
        fetchPriority="high"
      />

      <div className="ms-info">
        <div className="ms-title-row">
          <h2 id={`sticker-${id}`} translate="no">
            {vehicle.plateNumber}
          </h2>
          <span className="ms-valid">Valid</span>
        </div>

        <dl className="ms-details">
          <div>
            <dt>Sticker number</dt>
            <dd translate="no">{stickerNumber}</dd>
          </div>
          <div>
            <dt>Vehicle</dt>
            <dd>
              {makeModel(vehicle)} · {VEHICLE_TYPE_LABEL[vehicle.type]}
              {vehicle.color && ` · ${vehicle.color}`}
            </dd>
          </div>
          <div>
            <dt>Valid until</dt>
            <dd>{formatDate(expiresAt)}</dd>
          </div>
          <div>
            <dt>Entry days</dt>
            <dd>{formatAllowedDays(allowedDays)}</dd>
          </div>
        </dl>

        {left <= RENEW_SOON_DAYS && (
          <p className="ms-renew">
            Expires in {left === 1 ? '1 day' : `${left} days`}. Apply again soon to renew it.
          </p>
        )}

        <div className="ms-actions">
          <button type="button" className="ms-button" onClick={() => onShow(sticker)}>
            Show QR Full Screen
          </button>
          <a
            className="ms-button ms-button-secondary"
            href={stickerQrUrl(id)}
            download={`astik-sticker-${stickerNumber}.png`}
          >
            Download QR
          </a>
        </div>
      </div>
    </section>
  )
}

// A large QR on plain white, so the guard's camera reads it quickly. The native <dialog> keeps
// keyboard focus inside and closes with Esc.
function QrFullScreen({ sticker, onClose }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (sticker && !dialog.open) dialog.showModal()
    if (!sticker && dialog.open) dialog.close()
  }, [sticker])

  return (
    <dialog
      ref={ref}
      className="ms-dialog"
      aria-labelledby="ms-dialog-title"
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      {sticker && (
        <div className="ms-dialog-body">
          <h2 id="ms-dialog-title" translate="no">
            {sticker.vehicle.plateNumber}
          </h2>
          <img
            className="ms-dialog-qr"
            src={stickerQrUrl(sticker.id)}
            alt={`QR code for sticker ${sticker.stickerNumber}`}
            width="512"
            height="512"
          />
          <p className="ms-dialog-number" translate="no">
            {sticker.stickerNumber}
          </p>
          <p className="ms-muted">Turn up your screen brightness if the guard’s camera can’t read it.</p>
          <button type="button" className="ms-button" onClick={onClose}>
            Close
          </button>
        </div>
      )}
    </dialog>
  )
}
