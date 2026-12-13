import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { useAuth } from "../../../context/AuthContext";
import { homeFor } from "../../../utils";
import sealImg from "../../../assets/seal.png";
import "./AdminLogin.css";

// Staff sign-in (POST /auth/admin/login). The API accepts only admin and gate guard accounts here;
// students and faculty sign in on /login (and staff can't use that page).
export default function AdminLogin() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Already signed in: go to that account's own home (a guard goes to the gate, not here).
  if (user) return <Navigate to={homeFor(user.role)} replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const me = await login(email, password, "admin");
      // Admins go to the dashboard, guards to the gate scanner.
      navigate(homeFor(me.role), { replace: true });
    } catch (err) {
      setError(err.message || "Incorrect email or password.");
      setPassword("");
      setSubmitting(false);
    }
  }

  const errorId = error ? "admin-login-error" : undefined;

  return (
    <div className="login-page">
      <main className="card">
        <div className="logo">
          <img src={sealImg} alt="Ateneo de Naga University seal" width="84" height="84" />
        </div>

        <p className="school">Ateneo de Naga University</p>
        <h1>Astik GatePass</h1>
        <p className="portal">Admin and gate guard sign-in</p>

        <form onSubmit={handleSubmit} noValidate>
          {error && <div className="error" id={errorId} role="alert">{error}</div>}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              placeholder="name@example.com"
              autoComplete="username"
              inputMode="email"
              spellCheck="false"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={errorId}
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={errorId}
            />
          </div>

          <div className="row">
            {/* TODO(API backlog #11): "Remember me" needs a longer session from the API.
                Until then the box is shown switched off so it doesn't pretend to work. */}
            <label className="remember">
              <input type="checkbox" disabled aria-describedby="remember-note" />
              Remember me
            </label>
            <span id="remember-note" className="note">Coming soon</span>
          </div>

          <button type="submit" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign in"}
          </button>

          <p className="help">Forgot your password? Ask the system administrator to reset it.</p>
        </form>
      </main>
    </div>
  );
}
