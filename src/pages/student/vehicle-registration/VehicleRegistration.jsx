import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  createVehicle,
  getMyApplications,
  getMyVehicles,
  submitApplication,
  updateMe,
  uploadDocument,
} from '../../../api.js'
import { useAuth } from '../../../context/AuthContext.jsx'
import {
  checkDocumentFile,
  DOCUMENT_ACCEPT,
  DOCUMENTS,
  localMobile,
  shortRef,
  VEHICLE_TYPE_LABEL,
} from '../../../utils.js'
import { LICENSE_FIELD, MOBILE_FIELD } from '../accountFields.js'
import './VehicleRegistration.css'

const REQUIRED = 'Please complete this field.'
// Same rule as the backend (VEHICLE_DETAIL_PATTERN).
const DETAIL_PATTERN = /^[\p{L}\p{N} .'&/-]*$/u
const DETAIL_MESSAGE = 'Use letters, numbers, spaces and . \' & / - only.'

const singleSpaces = (value) => value.trim().replace(/\s+/g, ' ')

// Input names match the API's field names. `clean` turns the typed text into what is sent.
const FIELDS = [
  {
    name: 'type',
    label: 'Vehicle type',
    placeholder: 'Select vehicle type',
    options: Object.entries(VEHICLE_TYPE_LABEL),
  },
  {
    name: 'plateNumber',
    label: 'Plate number',
    placeholder: 'e.g. ABC 1234',
    clean: (value) => singleSpaces(value).toUpperCase(),
    pattern: /^[A-Z0-9 -]{3,15}$/,
    message: 'Use 3 to 15 letters, numbers, spaces or hyphens.',
  },
  {
    name: 'make',
    label: 'Vehicle make',
    placeholder: 'e.g. Toyota',
    maxLength: 40,
    pattern: DETAIL_PATTERN,
    message: DETAIL_MESSAGE,
  },
  {
    name: 'model',
    label: 'Vehicle model',
    placeholder: 'e.g. Vios',
    maxLength: 40,
    pattern: DETAIL_PATTERN,
    message: DETAIL_MESSAGE,
  },
  {
    name: 'color',
    label: 'Vehicle color',
    placeholder: 'e.g. White',
    maxLength: 30,
    pattern: DETAIL_PATTERN,
    message: DETAIL_MESSAGE,
  },
  LICENSE_FIELD,
  MOBILE_FIELD,
]

// In the order they appear, so the first wrong one gets the focus.
const INPUT_NAMES = [...FIELDS, ...DOCUMENTS.map(({ type }) => ({ name: type }))].map((f) => f.name)

// Moves focus to a message or heading when it appears, so it is seen and read out.
const focusOnMount = (element) => element?.focus()

function findErrors(details, files) {
  const errors = {}
  for (const { name, pattern, message } of FIELDS) {
    if (!details[name]) errors[name] = REQUIRED
    else if (pattern && !pattern.test(details[name])) errors[name] = message
  }
  for (const { type } of DOCUMENTS) {
    const message = checkDocumentFile(files[type])
    if (message) errors[type] = message
  }
  return errors
}

export default function VehicleRegistration() {
  const { user, setUser } = useAuth()
  const [values, setValues] = useState({
    licenseNumber: user.licenseNumber ?? '',
    contactNumber: localMobile(user.contactNumber),
  })
  const [files, setFiles] = useState({})
  const [errors, setErrors] = useState({})
  const [alert, setAlert] = useState(null)
  const [progress, setProgress] = useState('')
  const [edited, setEdited] = useState(false)
  const [result, setResult] = useState(null)
  const hasErrors = Object.values(errors).some(Boolean)
  const unsent = edited && !result

  useEffect(() => {
    if (!unsent) return
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsent])

  function handleChange(event) {
    const { name, value } = event.target
    setValues({ ...values, [name]: value })
    setErrors({ ...errors, [name]: undefined })
    setEdited(true)
  }

  function handleFile(event) {
    const { name, files: chosen } = event.target
    setFiles({ ...files, [name]: chosen[0] })
    setErrors({ ...errors, [name]: checkDocumentFile(chosen[0]) })
    setEdited(true)
  }

  function showErrors(form, found, message) {
    const firstInvalid = INPUT_NAMES.find((name) => found[name])
    setErrors(found)
    setAlert({ message, focus: !firstInvalid })
    if (firstInvalid) form.elements[firstInvalid].focus()
  }

  // Returns the application and the uploads that failed. Safe to run again after an error:
  // it reuses a vehicle or pending application that an earlier try already created.
  async function send({ licenseNumber, contactNumber, ...vehicleDetails }) {
    const changes = {}
    if (contactNumber !== user.contactNumber) changes.contactNumber = contactNumber
    if (licenseNumber !== user.licenseNumber) changes.licenseNumber = licenseNumber
    if (Object.keys(changes).length > 0) {
      setProgress('Saving your details…')
      setUser(await updateMe(changes))
    }

    setProgress('Sending your application…')
    const [vehicles, pending] = await Promise.all([getMyVehicles(), getMyApplications('pending')])
    const vehicle =
      vehicles.find((v) => v.plateNumber === vehicleDetails.plateNumber) ??
      (await createVehicle(vehicleDetails))
    const application =
      pending.find((a) => a.vehicleId === vehicle.id) ?? (await submitApplication(vehicle.id))

    // One file per request: Vercel refuses requests over 4.5 MB.
    const failed = []
    for (const [index, { type, label }] of DOCUMENTS.entries()) {
      setProgress(`Uploading documents (${index + 1} of ${DOCUMENTS.length})…`)
      try {
        await uploadDocument(application.id, type, files[type])
      } catch (err) {
        failed.push(`${label}: ${err.message}`)
      }
    }
    return { reference: shortRef(application.id), plate: vehicle.plateNumber, failed }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const details = Object.fromEntries(
      FIELDS.map(({ name, clean = singleSpaces }) => [name, clean(values[name] ?? '')]),
    )
    const found = findErrors(details, files)
    if (Object.keys(found).length > 0) {
      showErrors(form, found, 'Some required information is missing or invalid.')
      return
    }

    setErrors({})
    setAlert(null)
    try {
      setResult(await send(details))
    } catch (err) {
      showErrors(form, err.fieldErrors?.() ?? {}, err.message)
    } finally {
      setProgress('')
    }
  }

  const errorProps = (name) => ({
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  })

  const errorText = (name) =>
    errors[name] && (
      <p className="vr-error" id={`${name}-error`}>
        {errors[name]}
      </p>
    )

  return (
    <div className="vr-page">
      <header className="page-header">
        <h1>Register your vehicle</h1>
        <p>Complete the required fields to apply for a car sticker.</p>
      </header>

      {result ? (
        <section className="vr-card vr-success">
          <span className="vr-success-icon" aria-hidden="true">
            ✓
          </span>
          <h2 tabIndex={-1} ref={focusOnMount}>
            Application submitted
          </h2>
          <p>Your sticker application for {result.plate} has been received.</p>
          <div className="vr-reference">
            <span>Reference number</span>
            <strong>{result.reference}</strong>
          </div>
          {result.failed.length > 0 ? (
            <div className="vr-alert vr-upload-alert" role="alert">
              <div>
                <p className="vr-alert-title">Some documents were not uploaded</p>
                <ul>
                  {result.failed.map((failure) => (
                    <li key={failure}>{failure}</li>
                  ))}
                </ul>
                <p>
                  Upload them on Application Status. Your application can’t be approved until all 4 are
                  there.
                </p>
              </div>
            </div>
          ) : (
            <p className="vr-success-note">
              All 4 documents were uploaded. You will be notified via email once it’s reviewed.
            </p>
          )}
          <Link className="vr-submit vr-success-link" to="/application-status">
            View application status
          </Link>
        </section>
      ) : user.roleVerified === false ? (
        <section className="vr-card vr-info">
          <h2>Faculty role not confirmed yet</h2>
          <p>An admin must confirm your faculty role before you can apply for a sticker.</p>
        </section>
      ) : (
        <>
          {alert && (
            <div
              className="vr-alert"
              role="alert"
              tabIndex={-1}
              ref={alert.focus ? focusOnMount : undefined}
            >
              <span className="vr-alert-icon" aria-hidden="true">
                !
              </span>
              <div>
                <p className="vr-alert-title">
                  {alert.focus ? 'Your application was not sent' : 'Please check the form'}
                </p>
                <p>{alert.message}</p>
              </div>
            </div>
          )}

          <form className="vr-card" onSubmit={handleSubmit} noValidate>
            <h2>Vehicle information</h2>
            <p className="vr-note">Fields marked with * are required. Your ID and name come from your account.</p>

            <div className="vr-grid">
              <div className="vr-field">
                <label htmlFor="accountId">Student / Faculty ID</label>
                <input id="accountId" readOnly value={user.schoolId} />
              </div>
              <div className="vr-field">
                <label htmlFor="accountName">Full name</label>
                <input id="accountName" readOnly value={user.fullName} />
              </div>

              {FIELDS.map(({ name, label, placeholder, options, type, autoComplete, maxLength }) => (
                <div className={errors[name] ? 'vr-field vr-field-error' : 'vr-field'} key={name}>
                  <label htmlFor={name}>{label} *</label>
                  {options ? (
                    <select
                      id={name}
                      name={name}
                      required
                      value={values[name] ?? ''}
                      onChange={handleChange}
                      {...errorProps(name)}
                    >
                      <option value="" disabled hidden>
                        {placeholder}
                      </option>
                      {options.map(([value, text]) => (
                        <option key={value} value={value}>
                          {text}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={name}
                      name={name}
                      type={type ?? 'text'}
                      placeholder={placeholder}
                      autoComplete={autoComplete ?? 'off'}
                      maxLength={maxLength}
                      required
                      value={values[name] ?? ''}
                      onChange={handleChange}
                      {...errorProps(name)}
                    />
                  )}
                  {errorText(name)}
                </div>
              ))}
            </div>

            <p className="vr-note vr-upload-note">
              Upload a PDF, JPG or PNG of each document, at most 4 MB per file.{' '}
              {/* New tab, so the typed details and chosen files are not lost. */}
              <a href="/help#documents" target="_blank" rel="noreferrer">
                Which documents do I need?<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </p>
            <div className="vr-uploads">
              {DOCUMENTS.map(({ type: name, label }) => (
                <div className={errors[name] ? 'vr-field vr-field-error' : 'vr-field'} key={name}>
                  <label htmlFor={name}>{label} *</label>
                  <div className="vr-upload">
                    <input
                      id={name}
                      name={name}
                      type="file"
                      accept={DOCUMENT_ACCEPT}
                      required
                      onChange={handleFile}
                      {...errorProps(name)}
                    />
                    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                      <path d="M12 16V4m0 0L7 9m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
                    </svg>
                    <span>{files[name]?.name ?? 'Choose a file'}</span>
                  </div>
                  {errorText(name)}
                </div>
              ))}
            </div>

            <div className="vr-actions">
              <button type="submit" className="vr-submit" disabled={Boolean(progress)}>
                {progress ? 'Submitting…' : 'Submit application'}
              </button>
              <p className="vr-progress" role="status" aria-live="polite">
                {progress}
              </p>
              {hasErrors && <p className="vr-footnote">Fields to fix are marked in red.</p>}
            </div>
          </form>
        </>
      )}
    </div>
  )
}
