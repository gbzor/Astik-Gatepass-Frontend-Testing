import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getMyApplications, stickerQrUrl, uploadDocument } from '../../../api.js'
import {
  APPLICATION_STATUS,
  checkDocumentFile,
  DOCUMENT_ACCEPT,
  DOCUMENTS,
  formatAllowedDays,
  formatBytes,
  formatDate,
  formatLongDateTime,
  makeModel,
  shortRef,
  VEHICLE_TYPE_LABEL,
} from '../../../utils.js'
import './ApplicationStatus.css'

const STEPS = [
  { title: 'Submitted', text: 'Your application was received.' },
  { title: 'Under review', text: 'The Security Office is checking your documents.' },
  { title: 'Approved', text: 'Your application has been approved.' },
  { title: 'Sticker released', text: 'Claim your sticker at the Security Office.' },
]
const REJECTED_STEP = {
  title: 'Not approved',
  text: 'The Security Office did not approve this application.',
}

// The step each status is on now (4 = all steps are done).
const CURRENT_STEP = { pending: 1, approved: 3, rejected: 1, expired: 4 }

const NEXT_TEXT = {
  pending:
    'The Security Office is reviewing your application. You will be notified via email once it’s reviewed. Bring your school ID when you claim your sticker.',
  approved: 'Claim your sticker at the Security Office. Bring your school ID.',
  rejected: 'Fix the problem described above, then apply again.',
  expired: 'Your sticker has expired. Apply again to renew it.',
}

function stepState(index, current) {
  if (index < current) return 'done'
  if (index === current) return 'current'
  return 'upcoming'
}

function Requirements({ application, onUploaded }) {
  const [busy, setBusy] = useState('')
  const [errors, setErrors] = useState({})
  const [announcement, setAnnouncement] = useState('')
  const canUpload = application.status === 'pending'

  async function handleFile(event, type, label) {
    const input = event.target
    const file = input.files[0]
    if (!file) return
    setAnnouncement('')

    const problem = checkDocumentFile(file)
    setErrors({ ...errors, [type]: problem })
    if (!problem) {
      setBusy(type)
      try {
        onUploaded(type, await uploadDocument(application.id, type, file))
        setAnnouncement(`${label} uploaded.`)
      } catch (err) {
        setErrors({ ...errors, [type]: err.message })
      }
      setBusy('')
    }
    input.value = '' // so choosing the same file again still counts as a change
  }

  return (
    <section className="as-card">
      <h2>Requirements</h2>
      <ul className="as-requirements">
        {DOCUMENTS.map(({ type, label }) => {
          const document = application.requirements?.[type]
          const error = errors[type]
          return (
            <li key={type}>
              <div className="as-req-row">
                <span>{label}</span>
                <span className={document ? 'as-req as-req-ok' : 'as-req as-req-missing'}>
                  {document ? 'Uploaded' : 'Missing'}
                </span>
              </div>
              <div className="as-req-actions">
                {document && (
                  <a className="as-req-link" href={document.url} download>
                    Download<span className="sr-only"> {label}</span> ({formatBytes(document.sizeBytes)})
                  </a>
                )}
                {canUpload && (
                  <>
                    <input
                      id={`upload-${type}`}
                      className="sr-only as-req-input"
                      type="file"
                      accept={DOCUMENT_ACCEPT}
                      disabled={Boolean(busy)}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? `${type}-error` : undefined}
                      onChange={(event) => handleFile(event, type, label)}
                    />
                    <label className="as-req-button" htmlFor={`upload-${type}`}>
                      {busy === type ? 'Uploading…' : document ? 'Replace' : 'Upload'}
                      <span className="sr-only"> {label}</span>
                    </label>
                  </>
                )}
              </div>
              {error && (
                <p className="as-req-error" id={`${type}-error`} role="alert">
                  {error}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      {canUpload && <p className="as-req-hint">PDF, JPG or PNG, at most 4 MB per file.</p>}
      <p className="as-req-announcement" role="status" aria-live="polite">
        {announcement}
      </p>
    </section>
  )
}

export default function ApplicationStatus() {
  // undefined while loading, null when there is no application yet
  const [application, setApplication] = useState()
  const [error, setError] = useState('')

  useEffect(() => {
    getMyApplications()
      .then(([newest = null]) => setApplication(newest))
      .catch((err) => setError(err.message))
  }, [])

  function handleUploaded(type, document) {
    setApplication((current) => ({
      ...current,
      requirements: { ...current.requirements, [type]: document },
    }))
  }

  return (
    <>
      <header className="page-header">
        <h1>Application Status</h1>
        <p>Track the progress of your car sticker application.</p>
      </header>

      {error ? (
        <p className="as-card as-error" role="alert">
          {error}
        </p>
      ) : application === undefined ? (
        <p className="as-card as-label" role="status">
          Loading your application…
        </p>
      ) : application === null ? (
        <section className="as-card as-empty">
          <h2>No application yet</h2>
          <p>Apply for a car sticker to see its status here.</p>
          <Link className="as-button" to="/vehicle-registration">
            Apply for Car Sticker
          </Link>
        </section>
      ) : (
        <ApplicationDetails application={application} onUploaded={handleUploaded} />
      )}
    </>
  )
}

function ApplicationDetails({ application, onUploaded }) {
  const { id, status, vehicle, stickerNumber, expiresAt, allowedDays } = application
  const approved = status === 'approved'
  const rejected = status === 'rejected'
  const steps = rejected ? [STEPS[0], REJECTED_STEP, STEPS[2], STEPS[3]] : STEPS

  return (
    <div className="as-stack">
      <section className="as-card as-summary">
        <div>
          <p className="as-label">Reference number</p>
          <p className="as-reference" translate="no">
            {shortRef(id)}
          </p>
          <p className="as-date">Submitted on {formatLongDateTime(application.createdAt)}</p>
        </div>
        <span className={`as-status as-status-${status}`}>{APPLICATION_STATUS[status]}</span>
      </section>

      {rejected && (
        <section className="as-card as-rejection">
          <h2>Why it wasn’t approved</h2>
          <p>{application.rejectionReason}</p>
          <Link className="as-button" to="/vehicle-registration">
            Apply again
          </Link>
        </section>
      )}

      <section className="as-card">
        <h2>Progress</h2>
        <ol className="as-steps">
          {steps.map((step, index) => {
            const state = stepState(index, CURRENT_STEP[status])
            const marker = step === REJECTED_STEP ? '!' : state === 'done' ? '✓' : index + 1
            return (
              <li
                key={step.title}
                className={`as-step as-step-${state}`}
                aria-current={state === 'current' ? 'step' : undefined}
              >
                <span className="as-step-marker" aria-hidden="true">
                  {marker}
                </span>
                <div>
                  <p className="as-step-title">{step.title}</p>
                  <p className="as-step-text">{step.text}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      <div className="as-grid">
        <section className="as-card">
          <h2>Vehicle details</h2>
          <dl className="as-details">
            <div>
              <dt>Vehicle type</dt>
              <dd>{VEHICLE_TYPE_LABEL[vehicle.type]}</dd>
            </div>
            <div>
              <dt>Plate number</dt>
              <dd translate="no">{vehicle.plateNumber}</dd>
            </div>
            <div>
              <dt>Make and model</dt>
              <dd>{makeModel(vehicle)}</dd>
            </div>
            <div>
              <dt>Color</dt>
              <dd>{vehicle.color || '—'}</dd>
            </div>
            <div>
              <dt>Sticker restriction</dt>
              <dd>{approved ? formatAllowedDays(allowedDays) : '—'}</dd>
            </div>
            <div>
              <dt>Sticker number</dt>
              <dd translate="no">{stickerNumber || '—'}</dd>
            </div>
            <div>
              <dt>Sticker validity</dt>
              <dd>{expiresAt ? `Until ${formatDate(expiresAt)}` : '—'}</dd>
            </div>
          </dl>
        </section>

        {approved ? (
          <section className="as-card">
            <h2>Sticker QR code</h2>
            <img
              className="as-qr"
              src={stickerQrUrl(id)}
              alt={`QR code for sticker ${stickerNumber}`}
              width="200"
              height="200"
              loading="lazy"
            />
            <p className="as-label">
              The guard scans this at the gate. It is also printed on your sticker.
            </p>
          </section>
        ) : (
          <Requirements application={application} onUploaded={onUploaded} />
        )}
      </div>

      <section className="as-card as-next">
        <h2>What happens next</h2>
        <p>{NEXT_TEXT[status]}</p>
        <p>
          <Link to="/help">Questions? See Help</Link>
        </p>
      </section>
    </div>
  )
}
