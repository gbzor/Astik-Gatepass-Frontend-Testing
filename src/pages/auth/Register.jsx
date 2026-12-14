import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import BrandPanel from '../../components/auth/BrandPanel.jsx'
import PasswordField from '../../components/auth/PasswordField.jsx'
import { register } from '../../api.js'
import dotActive from '../../assets/dot-active.svg'
import dotInactive from '../../assets/dot-inactive.svg'
import { ROLE_FIELDS } from './roleFields.js'
import './Auth.css'

const ROLES = {
  student: {
    path: '/register',
    name: 'Student',
    idLabel: 'Student ID number',
    idPlaceholder: 'e.g. 2023-01234',
    selects: ROLE_FIELDS.student,
  },
  faculty: {
    path: '/register/faculty',
    name: 'Faculty',
    note: 'An admin confirms faculty accounts with the HR Office before you can apply for a sticker.',
    idLabel: 'Employee ID number',
    idPlaceholder: 'e.g. FAC-2019-045',
    selects: ROLE_FIELDS.faculty,
  },
}

// Inputs described by a hint line (id = "<name>-hint").
const HINTS = ['email', 'password']

// Moves focus to the message when it appears, because the button is far below it.
const focusOnMount = (element) => element?.focus()

export default function Register({ role }) {
  const navigate = useNavigate()
  const details = ROLES[role]
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    idNumber: '',
    email: '',
    program: '',
    yearLevel: '',
    department: '',
    position: '',
    password: '',
    confirmPassword: '',
  })
  const [agreed, setAgreed] = useState(false)
  const [alert, setAlert] = useState(null)
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setForm({ ...form, [name]: value })
    setErrors({ ...errors, [name]: undefined })
  }

  function showErrors(formElement, found) {
    setErrors(found)
    const firstInvalid = [...formElement.elements].find(({ name }) => found[name])
    firstInvalid?.focus()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const formElement = event.currentTarget
    setAlert(null)

    if (form.password !== form.confirmPassword) {
      showErrors(formElement, { confirmPassword: 'Passwords do not match.' })
      return
    }

    const body = {
      role,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      schoolId: form.idNumber.trim(),
      password: form.password,
      confirmPassword: form.confirmPassword,
    }
    // Only this role's fields: the API refuses the other role's.
    for (const { name } of details.selects) body[name] = form[name]

    setSending(true)
    try {
      const response = await register(body)
      navigate('/login', { replace: true, state: { notice: response.message } })
    } catch (err) {
      const { schoolId, ...found } = err.fieldErrors()
      if (schoolId) found.idNumber = schoolId
      setAlert({ message: err.message, focus: Object.keys(found).length === 0 })
      showErrors(formElement, found)
      setSending(false)
    }
  }

  const errorProps = (name) => ({
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby':
      [errors[name] && `${name}-error`, HINTS.includes(name) && `${name}-hint`]
        .filter(Boolean)
        .join(' ') || undefined,
  })

  const errorText = (name) =>
    errors[name] && (
      <p className="field-error" id={`${name}-error`}>
        {errors[name]}
      </p>
    )

  return (
    <div className="auth-page">
      <BrandPanel text="Create your account to start requesting gate passes — it only takes a minute." />

      <main className="form-panel form-panel-compact">
        <form className="auth-form auth-form-compact" onSubmit={handleSubmit}>
          <header className="form-header">
            <h1>Create your account</h1>
            <p>Choose your role, then fill in your details.</p>
          </header>

          {alert && (
            <p
              className="form-message form-message-error"
              role="alert"
              tabIndex={-1}
              ref={alert.focus ? focusOnMount : undefined}
            >
              {alert.message}
            </p>
          )}

          <div className="field">
            <p className="field-label">I am registering as</p>
            <div className="role-toggle">
              {Object.entries(ROLES).map(([key, { path, name }]) =>
                key === role ? (
                  <span key={key} className="role-option role-option-active" aria-current="true">
                    <img src={dotActive} alt="" width="8" height="8" />
                    {name}
                  </span>
                ) : (
                  <Link key={key} className="role-option" to={path}>
                    <img src={dotInactive} alt="" width="8" height="8" />
                    {name}
                  </Link>
                ),
              )}
            </div>
          </div>

          {details.note && <p className="form-note">{details.note}</p>}

          <div className="field-row">
            <div className="field">
              <label htmlFor="firstName">First name</label>
              <div className="input-box">
                <input
                  id="firstName"
                  name="firstName"
                  placeholder="e.g. Juan"
                  autoComplete="given-name"
                  required
                  value={form.firstName}
                  onChange={handleChange}
                  {...errorProps('firstName')}
                />
              </div>
              {errorText('firstName')}
            </div>
            <div className="field">
              <label htmlFor="lastName">Last name</label>
              <div className="input-box">
                <input
                  id="lastName"
                  name="lastName"
                  placeholder="e.g. Dela Cruz"
                  autoComplete="family-name"
                  required
                  value={form.lastName}
                  onChange={handleChange}
                  {...errorProps('lastName')}
                />
              </div>
              {errorText('lastName')}
            </div>
          </div>

          <div className="field">
            <label htmlFor="idNumber">{details.idLabel}</label>
            <div className="input-box">
              <input
                id="idNumber"
                name="idNumber"
                placeholder={details.idPlaceholder}
                required
                value={form.idNumber}
                onChange={handleChange}
                {...errorProps('idNumber')}
              />
            </div>
            {errorText('idNumber')}
          </div>

          <div className="field">
            <label htmlFor="email">ADNU email address</label>
            <div className="input-box">
              <input
                id="email"
                name="email"
                type="email"
                placeholder="name@adnu.edu.ph"
                autoComplete="email"
                spellCheck={false}
                pattern=".+@(.+\.)?adnu\.edu\.ph"
                title="Use your ADNU email address, such as name@adnu.edu.ph"
                required
                value={form.email}
                onChange={handleChange}
                {...errorProps('email')}
              />
            </div>
            <p className="form-hint" id="email-hint">
              School email only: @adnu.edu.ph or a subdomain such as @gbox.adnu.edu.ph.
            </p>
            {errorText('email')}
          </div>

          <div className="field-row">
            {details.selects.map(({ name, label, placeholder, options }) => (
              <div className="field" key={name}>
                <label htmlFor={name}>{label}</label>
                <div className="input-box select-box">
                  <select
                    id={name}
                    name={name}
                    required
                    value={form[name]}
                    onChange={handleChange}
                    {...errorProps(name)}
                  >
                    <option value="" disabled hidden>
                      {placeholder}
                    </option>
                    {options.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </div>
                {errorText(name)}
              </div>
            ))}
          </div>

          <div className="field-row">
            <PasswordField
              label="Password"
              name="password"
              placeholder="Create password"
              autoComplete="new-password"
              pattern="(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,72}"
              title="Use 8 to 72 characters with a mix of letters, numbers and symbols"
              value={form.password}
              onChange={handleChange}
              error={errors.password}
              {...errorProps('password')}
            />
            <PasswordField
              label="Confirm password"
              name="confirmPassword"
              placeholder="Re-enter password"
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={handleChange}
              error={errors.confirmPassword}
              {...errorProps('confirmPassword')}
            />
          </div>

          <p className="form-hint" id="password-hint">
            Use 8 to 72 characters with at least one letter, one number and one symbol.
          </p>

          <label className="check">
            <input
              type="checkbox"
              required
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
            />
            <span>
              I agree to the{' '}
              <a className="link" href="/terms" target="_blank" rel="noreferrer">
                Terms of Use
              </a>{' '}
              and{' '}
              <a className="link" href="/privacy" target="_blank" rel="noreferrer">
                Privacy Policy
              </a>
              .
            </span>
          </label>

          <button type="submit" className="btn btn-primary" disabled={sending}>
            {sending ? 'Creating account…' : `Create ${details.name.toLowerCase()} account`}
          </button>

          <p className="register">
            Already have an account?{' '}
            <Link className="link" to="/login">
              Sign in
            </Link>
          </p>
          <p className="register">
            Need help?{' '}
            {/* New tab, so the typed details are not lost. */}
            <a className="link" href="/help" target="_blank" rel="noreferrer">
              See how it works<span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </form>
      </main>
    </div>
  )
}
