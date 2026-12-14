import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import BrandPanel from '../../components/auth/BrandPanel.jsx'
import PasswordField from '../../components/auth/PasswordField.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { homeFor } from '../../utils.js'
import './Auth.css'

export default function Login() {
  const navigate = useNavigate()
  const notice = useLocation().state?.notice
  const { user, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  if (user) return <Navigate to={homeFor(user.role)} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSending(true)
    try {
      const me = await login(email, password, 'member')
      navigate(homeFor(me.role), { replace: true })
    } catch (err) {
      setError(err.message)
      setPassword('')
      setSending(false)
    }
  }

  return (
    <div className="auth-page">
      <BrandPanel text="Your digital pass to a safer, faster campus. Sign in to request and manage your gate passes." />

      <main className="form-panel">
        <form className="auth-form" onSubmit={handleSubmit}>
          <header className="form-header">
            <h1>Welcome back</h1>
            <p>Sign in with your ADNU account to manage your gate passes.</p>
          </header>

          {error && (
            <p className="form-message form-message-error" role="alert">
              {error}
            </p>
          )}
          {notice && !error && (
            <p className="form-message form-message-ok" role="status">
              {notice}
            </p>
          )}

          <div className="field">
            <label htmlFor="email">Email address</label>
            <div className="input-box">
              <input
                id="email"
                type="email"
                placeholder="name@adnu.edu.ph"
                autoComplete="email"
                spellCheck={false}
                autoFocus
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
          </div>

          <PasswordField
            label="Password"
            name="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          {/* TODO: turn these on when the API supports them (backend backlog #11 and #5). */}
          <div>
            <div className="form-options">
              <label className="check">
                <input type="checkbox" disabled aria-describedby="options-hint" />
                Remember me
              </label>
              <button type="button" className="link" disabled aria-describedby="options-hint">
                Forgot password?
              </button>
            </div>
            <p className="form-hint" id="options-hint">
              “Remember me” and password reset are not available yet.
            </p>
          </div>

          <button type="submit" className="btn btn-primary" disabled={sending}>
            {sending ? 'Signing in…' : 'Sign in'}
          </button>

          <div className="divider">or</div>

          <Link className="btn btn-secondary" to="/admin/login">
            Admin or gate guard? Sign in here
          </Link>

          <p className="register">
            Don't have an account?{' '}
            <Link className="link" to="/register">
              Create an account
            </Link>
          </p>
          <p className="register">
            Need help?{' '}
            <Link className="link" to="/help">
              See how it works
            </Link>
          </p>
        </form>
      </main>
    </div>
  )
}
