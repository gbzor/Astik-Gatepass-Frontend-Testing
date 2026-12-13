import { useState } from 'react'
import { updateMe } from '../../../api.js'
import { useAuth } from '../../../context/AuthContext.jsx'
import { localMobile } from '../../../utils.js'
import { ROLE_FIELDS } from '../../auth/roleFields.js'
import { LICENSE_FIELD, MOBILE_FIELD } from '../accountFields.js'
// My Profile uses the same card, form and alert styles as the sticker application.
import '../vehicle-registration/VehicleRegistration.css'

const ROLE_LABELS = { student: 'Student', faculty: 'Faculty' }

const NAME_FIELDS = [
  { name: 'firstName', label: 'First name', autoComplete: 'given-name', maxLength: 60 },
  { name: 'lastName', label: 'Last name', autoComplete: 'family-name', maxLength: 60 },
]

const focusOnMount = (element) => element?.focus()
const trim = (value) => value.trim()

// What the inputs show for a saved account.
function toValues(user, fields) {
  return {
    ...Object.fromEntries(fields.map(({ name }) => [name, user[name] ?? ''])),
    contactNumber: localMobile(user.contactNumber),
  }
}

export default function Profile() {
  const { user, setUser } = useAuth()
  const fields = [...NAME_FIELDS, MOBILE_FIELD, LICENSE_FIELD, ...ROLE_FIELDS[user.role]]
  const [values, setValues] = useState(() => toValues(user, fields))
  const [errors, setErrors] = useState({})
  const [alert, setAlert] = useState(null)
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)

  const account = [
    { id: 'accountEmail', label: 'Email address', value: user.email },
    { id: 'accountId', label: 'Student / Faculty ID', value: user.schoolId },
    {
      id: 'accountRole',
      label: 'Role',
      value: ROLE_LABELS[user.role],
      note: user.roleVerified === false && 'Waiting for HR Office confirmation.',
    },
  ]

  function handleChange(event) {
    const { name, value } = event.target
    setValues({ ...values, [name]: value })
    setErrors({ ...errors, [name]: undefined })
    setStatus('')
  }

  function showErrors(form, found, message) {
    const firstInvalid = fields.find(({ name }) => found[name])?.name
    setErrors(found)
    setAlert({ message, focus: !firstInvalid })
    if (firstInvalid) form.elements[firstInvalid].focus()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    setErrors({})
    setAlert(null)
    setStatus('')

    // Only what changed is sent.
    const changes = {}
    const found = {}
    for (const { name, clean = trim, pattern, message } of fields) {
      const value = clean(values[name]) || null
      if (value === (user[name] ?? null)) continue
      if (value === null && name !== MOBILE_FIELD.name) found[name] = 'Please complete this field.'
      else if (value && pattern && !pattern.test(value)) found[name] = message
      else changes[name] = value
    }
    if (Object.keys(found).length > 0) {
      showErrors(form, found, 'Some information is missing or invalid.')
      return
    }
    if (Object.keys(changes).length === 0) {
      setStatus('There are no changes to save.')
      return
    }

    setSaving(true)
    try {
      const updated = await updateMe(changes)
      setUser(updated)
      setValues(toValues(updated, fields))
      setStatus('Your profile was saved.')
    } catch (err) {
      showErrors(form, err.fieldErrors?.() ?? {}, err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="vr-page">
      <header className="page-header">
        <h1>My Profile</h1>
        <p>Check your account and keep your details up to date.</p>
      </header>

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
            <p className="vr-alert-title">Your profile was not saved</p>
            <p>{alert.message}</p>
          </div>
        </div>
      )}

      <form className="vr-card" onSubmit={handleSubmit} noValidate>
        <h2>Account details</h2>
        <p className="vr-note">Your email, ID and role can’t be changed here.</p>

        <div className="vr-grid">
          {account.map(({ id, label, value, note }) => (
            <div className="vr-field" key={id}>
              <label htmlFor={id}>{label}</label>
              <input
                id={id}
                readOnly
                value={value}
                aria-describedby={note ? `${id}-note` : undefined}
              />
              {note && (
                <p className="vr-note" id={`${id}-note`}>
                  {note}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="vr-grid">
          {fields.map(({ name, label, options, placeholder, type, autoComplete, maxLength }) => {
            const inputProps = {
              id: name,
              name,
              value: values[name],
              onChange: handleChange,
              'aria-invalid': Boolean(errors[name]),
              'aria-describedby': errors[name] ? `${name}-error` : undefined,
            }
            return (
              <div className={errors[name] ? 'vr-field vr-field-error' : 'vr-field'} key={name}>
                <label htmlFor={name}>
                  {label}
                  {name === MOBILE_FIELD.name && ' (optional, for SMS updates)'}
                </label>
                {options ? (
                  <select {...inputProps}>
                    <option value="" disabled hidden>
                      {placeholder}
                    </option>
                    {options.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    {...inputProps}
                    type={type ?? 'text'}
                    placeholder={placeholder}
                    autoComplete={autoComplete ?? 'off'}
                    maxLength={maxLength}
                  />
                )}
                {errors[name] && (
                  <p className="vr-error" id={`${name}-error`}>
                    {errors[name]}
                  </p>
                )}
              </div>
            )
          })}
        </div>

        <div className="vr-actions">
          <button type="submit" className="vr-submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <p className="vr-progress" role="status" aria-live="polite">
            {status}
          </p>
        </div>
      </form>
    </div>
  )
}
