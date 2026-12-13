import { useEffect, useId, useState } from "react";
import AdminDialog from "../../../components/admin/AdminDialog";
import { changeUserRole, createGuard, getUser, setUserStatus, verifyUserRole } from "../../../api";
import { ROLE_LABEL } from "./roleLabels";
import { VEHICLE_TYPE_LABEL, capitalize, formatDate, localMobile, makeModel } from "../../../utils";

const PASSWORD_HINT = "8–72 characters with a letter, a number and a symbol.";

// Fields with a server error: aria attributes + the message under the input.
function useFieldErrors() {
  const uid = useId();
  const [errors, setErrors] = useState({});
  const props = (name, hintId) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": [hintId, errors[name] ? `${uid}-${name}-error` : null].filter(Boolean).join(" ") || undefined,
  });
  const message = (name) =>
    errors[name] ? <p className="rd-field-error" id={`${uid}-${name}-error`}>{errors[name]}</p> : null;
  return { uid, errors, setErrors, props, message };
}

// ─── Create a gate guard account (POST /users/guards) ─────────────────────────
const EMPTY_GUARD = { firstName: "", lastName: "", email: "", employeeId: "", contactNumber: "", password: "", confirmPassword: "" };

export function CreateGuardDialog({ onCreated, onClose }) {
  const [form, setForm] = useState(EMPTY_GUARD);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // Step 2 of 2: "Are you sure you want to create a new guard account?"
  const [confirming, setConfirming] = useState(false);
  const f = useFieldErrors();

  function change(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (f.errors[name]) f.setErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function submit(e, close) {
    e.preventDefault();
    setError("");
    const formEl = e.currentTarget;
    if (!confirming) {
      // Step 1: check the form, then ask before anything is sent.
      const missing = ["firstName", "lastName", "email", "employeeId", "password", "confirmPassword"]
        .filter((name) => !form[name].trim());
      if (missing.length) {
        f.setErrors(Object.fromEntries(missing.map((name) => [name, "Required."])));
        formEl.querySelector(`[name="${missing[0]}"]`)?.focus();
        return;
      }
      if (form.password !== form.confirmPassword) {
        f.setErrors({ confirmPassword: "Passwords do not match." });
        formEl.querySelector('[name="confirmPassword"]')?.focus();
        return;
      }
      setConfirming(true);
      return;
    }
    setSaving(true);
    try {
      const user = await createGuard({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        employeeId: form.employeeId.trim(),
        ...(form.contactNumber.trim() && { contactNumber: form.contactNumber.trim() }),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      setForm(EMPTY_GUARD); // the password is not kept after sending
      onCreated(user);
      close();
    } catch (err) {
      const fields = typeof err.fieldErrors === "function" ? err.fieldErrors() : {};
      f.setErrors(fields);
      setError(err.message);
      setForm((prev) => ({ ...prev, password: "", confirmPassword: "" }));
      setSaving(false);
      setConfirming(false);
      const first = Object.keys(fields)[0];
      if (first) formEl.querySelector(`[name="${first}"]`)?.focus();
    }
  }

  const input = (name, label, props = {}) => (
    <div className="rd-field">
      <label htmlFor={`${f.uid}-${name}`}>{label}</label>
      <input id={`${f.uid}-${name}`} name={name} value={form[name]} onChange={change} {...f.props(name, props.hintId)} {...props.attrs} />
      {props.hint && <p className="rd-hint" id={props.hintId}>{props.hint}</p>}
      {f.message(name)}
    </div>
  );

  return (
    <AdminDialog
      title="Create gate guard account"
      subtitle="The guard signs in on the admin login page (/admin/login)."
      busy={saving}
      onClose={onClose}
      onSubmit={submit}
      footer={(close) => (
        <>
          {confirming ? (
            <>
              <button type="button" className="rd-btn secondary" onClick={() => setConfirming(false)} disabled={saving}>No, go back</button>
              <button type="submit" className="rd-btn primary" disabled={saving} autoFocus>{saving ? "Creating…" : "Yes, create account"}</button>
            </>
          ) : (
            <>
              <button type="button" className="rd-btn secondary" onClick={close} disabled={saving}>Cancel</button>
              <button type="submit" className="rd-btn primary" disabled={saving}>Create account</button>
            </>
          )}
        </>
      )}
    >
      {error && <p className="rd-error" role="alert">{error}</p>}
      {confirming && (
        <div className="rd-note" role="alert">
          <p className="rd-confirm-text">
            Are you sure you want to create a new guard account for <strong>{form.firstName.trim()} {form.lastName.trim()}</strong> ({form.email.trim()})?
            They will be able to sign in and scan stickers at the gates.
          </p>
        </div>
      )}
      <fieldset className="rd-fieldset" disabled={confirming || saving}>
      <div className="rd-row">
        {input("firstName", "First name", { attrs: { required: true, autoComplete: "off", maxLength: 50, autoFocus: true } })}
        {input("lastName", "Last name", { attrs: { required: true, autoComplete: "off", maxLength: 50 } })}
      </div>
      {input("email", "Email", { hintId: `${f.uid}-email-hint`, hint: "Any email address (agency guards may not have a school email).", attrs: { type: "email", required: true, autoComplete: "off", spellCheck: false } })}
      <div className="rd-row">
        {input("employeeId", "Employee ID", { attrs: { required: true, autoComplete: "off", spellCheck: false, maxLength: 30, placeholder: "GUARD-0002" } })}
        {input("contactNumber", "Mobile (optional)", { attrs: { type: "tel", inputMode: "tel", autoComplete: "off", placeholder: "0917 123 4567" } })}
      </div>
      {input("password", "Password", { hintId: `${f.uid}-pw-hint`, hint: PASSWORD_HINT, attrs: { type: "password", required: true, autoComplete: "new-password", maxLength: 72 } })}
      {input("confirmPassword", "Confirm password", { attrs: { type: "password", required: true, autoComplete: "new-password", maxLength: 72 } })}
      <p className="rd-hint">Give the password to the guard in person. It is never shown again.</p>
      </fieldset>
    </AdminDialog>
  );
}

// ─── One user: details, vehicles and actions (GET /users/:id) ─────────────────
export function UserDetailDialog({ userId, onChanged, onClose }) {
  const [data, setData] = useState(null); // { user, vehicles } | { error }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // The action waiting for "Are you sure?": { text, label, danger, run, message }
  const [pending, setPending] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getUser(userId)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setData({ error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const user = data?.user;
  const isMember = user?.role === "student" || user?.role === "faculty";
  const otherRole = user?.role === "student" ? "faculty" : "student";

  async function act(run, message) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await run();
      setData((prev) => ({ ...prev, user: { ...prev.user, ...updated } }));
      onChanged(updated);
      setNotice(message(updated));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  const details = user
    ? [
        ["Email", user.email],
        ["ID number", user.schoolId],
        ["Role", ROLE_LABEL[user.role] ?? capitalize(user.role)],
        ["Role confirmed", user.roleVerified ? "Yes" : "No, waiting for HR Office"],
        ["Status", capitalize(user.status)],
        ["Mobile", user.contactNumber ? localMobile(user.contactNumber) : "—"],
        ...(user.role === "student" ? [["Program", user.program || "—"], ["Year level", user.yearLevel || "—"]] : []),
        ...(user.role === "faculty" ? [["Department", user.department || "—"], ["Position", user.position || "—"]] : []),
        ...(isMember ? [["Driver's licence", user.licenseNumber || "—"]] : []),
        ["Signed up", formatDate(user.createdAt)],
      ]
    : [];

  return (
    <AdminDialog
      wide
      title={user?.fullName || "User details"}
      subtitle={user ? `${ROLE_LABEL[user.role] ?? user.role} · ${user.schoolId}` : undefined}
      busy={busy}
      onClose={onClose}
      footer={(close) => <button type="button" className="rd-btn secondary" onClick={close} disabled={busy}>Close</button>}
    >
      {!data && <p className="rd-hint" role="status">Loading…</p>}
      {data?.error && <p className="rd-error" role="alert">{data.error}</p>}
      {error && <p className="rd-error" role="alert">{error}</p>}
      <p className="sr-only" role="status" aria-live="polite">{notice}</p>
      {notice && <p className="rd-ok" aria-hidden="true">{notice}</p>}

      {user && (
        <>
          <dl className="rd-details">
            {details.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd translate={label === "ID number" ? "no" : undefined}>{value}</dd></div>
            ))}
          </dl>

          <h3 className="rd-section-title">Vehicles</h3>
          {data.vehicles.length === 0 ? (
            <p className="rd-hint">No vehicles registered.</p>
          ) : (
            <ul className="rd-list">
              {data.vehicles.map((v) => (
                <li key={v.id}>
                  <span className="rd-plate" translate="no">{v.plateNumber}</span>
                  <span>{[VEHICLE_TYPE_LABEL[v.type] ?? v.type, makeModel(v), v.color].filter(Boolean).join(" · ")}</span>
                  {!v.isActive && <span>(removed)</span>}
                </li>
              ))}
            </ul>
          )}

          {user.role !== "admin" && (
            <>
              <h3 className="rd-section-title">Actions</h3>
              {!user.roleVerified && (
                <p className="rd-note">Check the faculty ID with the HR Office first, then confirm the role.</p>
              )}
              {pending ? (
                <div className="rd-note" role="group" aria-label="Confirm action">
                  <p className="rd-confirm-text">{pending.text}</p>
                  <div className="rd-actions">
                    {/* Focus starts on the safe choice, so Enter never disables an account by accident. */}
                    <button type="button" className="rd-btn secondary" onClick={() => setPending(null)} disabled={busy} autoFocus>No, cancel</button>
                    <button
                      type="button"
                      className={`rd-btn ${pending.danger ? "danger" : "primary"}`}
                      disabled={busy}
                      onClick={() => act(pending.run, pending.message)}
                    >
                      {busy ? "Working…" : pending.label}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rd-actions">
                  {!user.roleVerified && (
                    <button
                      type="button"
                      className="rd-btn primary"
                      disabled={busy}
                      onClick={() => setPending({
                        text: `Are you sure you want to confirm ${user.fullName}'s ${ROLE_LABEL[user.role]?.toLowerCase()} role? Only do this after the HR Office checked their ID.`,
                        label: "Yes, confirm role",
                        run: () => verifyUserRole(user.id),
                        message: () => "Role confirmed.",
                      })}
                    >
                      Confirm {ROLE_LABEL[user.role]?.toLowerCase()} role
                    </button>
                  )}
                  {isMember && (
                    <button
                      type="button"
                      className="rd-btn secondary"
                      disabled={busy}
                      onClick={() => setPending({
                        text: `Are you sure you want to change ${user.fullName} from ${ROLE_LABEL[user.role]} to ${ROLE_LABEL[otherRole]}? Their ${user.role === "student" ? "program and year level" : "department and position"} will be cleared.`,
                        label: `Yes, change to ${ROLE_LABEL[otherRole]}`,
                        run: () => changeUserRole(user.id, otherRole),
                        message: (u) => `Role changed to ${ROLE_LABEL[u.role]}.`,
                      })}
                    >
                      Correct role to {ROLE_LABEL[otherRole]}
                    </button>
                  )}
                  <button
                    type="button"
                    className={`rd-btn ${user.status === "active" ? "danger" : "secondary"}`}
                    disabled={busy}
                    onClick={() => {
                      const next = user.status === "active" ? "disabled" : "active";
                      setPending({
                        text: next === "disabled"
                          ? `Are you sure you want to disable ${user.fullName}'s account? They will be signed out right away.`
                          : `Are you sure you want to enable ${user.fullName}'s account? They will be able to sign in again.`,
                        label: next === "disabled" ? "Yes, disable" : "Yes, enable",
                        danger: next === "disabled",
                        run: () => setUserStatus(user.id, next),
                        message: (u) => (u.status === "active" ? "Account enabled." : "Account disabled. The user is signed out."),
                      });
                    }}
                  >
                    {user.status === "active" ? "Disable account" : "Enable account"}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </AdminDialog>
  );
}
