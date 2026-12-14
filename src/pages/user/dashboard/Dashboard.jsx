import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getMyApplications } from '../../../api.js'
import { useAuth } from '../../../context/AuthContext.jsx'
import {
  APPLICATION_STATUS,
  formatAllowedDays,
  formatDate,
  formatLongDateTime,
  missingDocuments,
} from '../../../utils.js'
import './Dashboard.css'

const RECENT_LIMIT = 5

function getReminders(user, newest) {
  const reminders = []
  if (user.roleVerified === false) {
    reminders.push(
      'Your faculty role is waiting for confirmation by an admin. You can apply for a sticker once it is confirmed.',
    )
  }

  if (newest?.status === 'pending') {
    const missing = missingDocuments(newest).map(({ label }) => label)
    if (missing.length > 0) {
      reminders.push(`Upload these on Application Status: ${missing.join(', ')}.`)
    }
    reminders.push('Your application is currently under review.')
    reminders.push('You will be notified via email once it’s reviewed.')
  } else if (newest?.status === 'rejected') {
    reminders.push(
      'Your application was not approved. See Application Status for the reason, then apply again.',
    )
  } else if (newest?.status === 'approved') {
    reminders.push(`Your sticker ${newest.stickerNumber} is valid until ${formatDate(newest.expiresAt)}.`)
    if (newest.allowedDays?.length) {
      reminders.push(`Entry days: ${formatAllowedDays(newest.allowedDays)}.`)
    }
  } else if (newest?.status === 'expired') {
    reminders.push('Your sticker has expired. Apply again to renew it.')
  }

  if (!user.contactNumber) {
    reminders.push('Add your mobile number on My Profile to get SMS updates.')
  }
  return reminders
}

export default function Dashboard() {
  const { user } = useAuth()
  const [applications, setApplications] = useState(null)
  const [error, setError] = useState('')
  const [now] = useState(() => Date.now()) // read the clock once, not on every render

  useEffect(() => {
    getMyApplications()
      .then(setApplications)
      .catch((err) => setError(err.message))
  }, [])

  const loading = !applications && !error
  const count = (status) => applications?.filter((a) => a.status === status).length ?? '–'
  const stats = [
    { label: 'Active Stickers', value: count('approved') },
    { label: 'Pending Applications', value: count('pending') },
  ]
  const reminders = getReminders(user, applications?.[0])
  const hasSticker = applications?.some((a) => a.status === 'approved' && new Date(a.expiresAt).getTime() > now)

  return (
    <>
      <header className="page-header">
        <h1>Dashboard</h1>
        <p>Check your car sticker applications and what to do next.</p>
      </header>

      {error && (
        <p className="dash-error" role="alert">
          {error}
        </p>
      )}

      <div className="dash-grid">
        {stats.map(({ label, value }) => (
          <section className="dash-card dash-stat" key={label}>
            <h2>{label}</h2>
            <p className="dash-stat-value">{value}</p>
          </section>
        ))}

        <section className="dash-card">
          <h2>Quick Actions</h2>
          <div className="dash-actions">
            {hasSticker && (
              <Link className="dash-action dash-action-primary" to="/my-stickers">
                Show My Sticker QR
              </Link>
            )}
            <Link
              className={`dash-action${hasSticker ? '' : ' dash-action-primary'}`}
              to="/vehicle-registration"
            >
              Apply for Car Sticker
            </Link>
            <Link className="dash-action" to="/application-status">
              View Application Status
            </Link>
          </div>
        </section>

        <section className="dash-card dash-reminders">
          <h2>Important Reminders</h2>
          {reminders.length > 0 ? (
            <ul>
              {reminders.map((reminder) => (
                <li key={reminder}>{reminder}</li>
              ))}
            </ul>
          ) : (
            !error && (
              <p className="dash-empty">{loading ? 'Loading…' : 'No reminders right now.'}</p>
            )
          )}
        </section>

        <section className="dash-card dash-activity">
          <h2>Recent Activity</h2>
          {loading && (
            <p className="dash-empty" role="status">
              Loading your applications…
            </p>
          )}
          {applications?.length > 0 && (
            <ul>
              {applications.slice(0, RECENT_LIMIT).map(({ id, vehicle, createdAt, status }) => (
                <li key={id}>
                  <div>
                    <p className="dash-activity-title">Sticker application · {vehicle.plateNumber}</p>
                    <p className="dash-activity-date">Submitted on {formatLongDateTime(createdAt)}</p>
                  </div>
                  <span className={`dash-status dash-status-${status}`}>
                    {APPLICATION_STATUS[status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {applications?.length === 0 && (
            <p className="dash-empty">
              No activity yet. Apply for a car sticker to get started.
            </p>
          )}
        </section>
      </div>
    </>
  )
}
