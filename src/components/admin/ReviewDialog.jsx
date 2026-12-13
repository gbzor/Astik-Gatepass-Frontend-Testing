import { useEffect, useId, useRef, useState } from "react";
import { approveApplication, rejectApplication } from "../../api";
import { WEEK_DAYS } from "../../utils";
import "./ReviewDialog.css";

// Rules from the API (docs/API.md "approve" / "reject"); the server checks them again.
const STICKER_PATTERN = "[A-Za-z0-9\\-]{1,20}";
const STICKER_RE = new RegExp(`^${STICKER_PATTERN}$`);
const MAX_EXPIRY_DAYS = 729; // the API allows at most 730 days ahead
const REASON_MIN = 3;
const REASON_MAX = 500;
const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri"];
const ALL_DAYS = WEEK_DAYS.map((d) => d.key);

// "YYYY-MM-DD" in campus time (Asia/Manila), for <input type="date"> min/max.
// Where to put the cursor when a field is wrong.
const FIELD_SELECTOR = {
  stickerNumber: '[name="stickerNumber"]',
  expiresAt: '[name="expiresAt"]',
  allowedDays: '.rd-day input',
  reason: '[name="reason"]',
};
const manilaDate = (date) => date.toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

// Approve or reject one pending application in a modal <dialog>.
// mode: "approve" | "reject". onDone(updatedApplication) after the API accepts it.
// onClose() when the dialog has closed (Cancel, Esc, or after onDone).
export default function ReviewDialog({ mode, application, onDone, onClose }) {
  const dialogRef = useRef(null);
  const uid = useId();
  const isApprove = mode === "approve";

  const [stickerNumber, setStickerNumber] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [days, setDays] = useState(ALL_DAYS);
  const [reason, setReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Open as a modal: the rest of the page becomes inert, focus stays inside, Esc closes it.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  // Expiry date limits, worked out once when the dialog opens.
  const [{ minDate, maxDate }] = useState(() => {
    const now = Date.now();
    return { minDate: manilaDate(new Date(now)), maxDate: manilaDate(new Date(now + MAX_EXPIRY_DAYS * 86_400_000)) };
  });

  const name = application?.applicant?.fullName || "this applicant";
  const plate = application?.vehicle?.plateNumber;
  const titleId = `${uid}-title`;

  function toggleDay(key) {
    setDays((prev) => (prev.includes(key) ? prev.filter((d) => d !== key) : ALL_DAYS.filter((d) => d === key || prev.includes(d))));
  }

  function validate() {
    const errs = {};
    if (isApprove) {
      if (!STICKER_RE.test(stickerNumber.trim())) {
        errs.stickerNumber = "Use 1–20 letters, numbers or hyphens, e.g. 2026-0001.";
      }
      if (expiresAt && (expiresAt < minDate || expiresAt > maxDate)) {
        errs.expiresAt = "Pick a date from today up to 2 years ahead, or leave it empty.";
      }
      if (days.length === 0) errs.allowedDays = "Tick at least one day.";
    } else {
      const length = reason.trim().length;
      if (length < REASON_MIN || length > REASON_MAX) {
        errs.reason = `Write ${REASON_MIN}–${REASON_MAX} characters.`;
      }
    }
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    const errs = validate();
    setFieldErrors(errs);
    const firstError = Object.keys(errs)[0];
    if (firstError) {
      dialogRef.current?.querySelector(FIELD_SELECTOR[firstError])?.focus();
      return;
    }

    setSaving(true);
    try {
      const updated = isApprove
        ? await approveApplication(application.id, {
            stickerNumber: stickerNumber.trim(),
            ...(expiresAt && { expiresAt }),
            // All 7 days = no restriction, so the API's default (every day) is used.
            ...(days.length < ALL_DAYS.length && { allowedDays: days }),
          })
        : await rejectApplication(application.id, reason.trim());
      onDone(updated);
      dialogRef.current?.close();
    } catch (err) {
      setFieldErrors(typeof err.fieldErrors === "function" ? err.fieldErrors() : {});
      setError(err.message || "Something went wrong. Please try again.");
      setSaving(false);
    }
  }

  // Esc while saving would hide a request that is still running.
  function handleCancel(e) {
    if (saving) e.preventDefault();
  }

  const describe = (field, hintId) =>
    [hintId, fieldErrors[field] ? `${uid}-${field}-error` : null].filter(Boolean).join(" ") || undefined;
  const fieldError = (field) =>
    fieldErrors[field] ? (
      <p className="rd-field-error" id={`${uid}-${field}-error`}>{fieldErrors[field]}</p>
    ) : null;

  return (
    <dialog
      ref={dialogRef}
      className={`review-dialog ${isApprove ? "is-approve" : "is-reject"}`}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      // The close event arrives a moment later; in React's development double-run the dialog is
      // already open again by then, so only report a close that really left it closed.
      onClose={() => {
        if (!dialogRef.current?.open) onClose();
      }}
    >
      <form onSubmit={handleSubmit} noValidate>
        <header className="rd-head">
          <div>
            <h2 id={titleId}>{isApprove ? "Approve sticker" : "Reject application"}</h2>
            <p className="rd-sub">
              {name}
              {plate && <> · <span className="rd-plate">{plate}</span></>}
            </p>
          </div>
          <button
            type="button"
            className="rd-close"
            onClick={() => dialogRef.current?.close()}
            disabled={saving}
            aria-label="Close"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="rd-body">
          {error && <p className="rd-error" role="alert">{error}</p>}

          {isApprove ? (
            <>
              <div className="rd-field">
                <label htmlFor={`${uid}-sticker`}>Sticker number</label>
                <input
                  id={`${uid}-sticker`}
                  name="stickerNumber"
                  required
                  autoFocus
                  autoComplete="off"
                  spellCheck="false"
                  pattern={STICKER_PATTERN}
                  maxLength={20}
                  placeholder="2026-0001"
                  value={stickerNumber}
                  onChange={(e) => setStickerNumber(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.stickerNumber) || undefined}
                  aria-describedby={describe("stickerNumber", `${uid}-sticker-hint`)}
                />
                <p className="rd-hint" id={`${uid}-sticker-hint`}>Printed on the sticker. Letters, numbers and hyphens.</p>
                {fieldError("stickerNumber")}
              </div>

              <div className="rd-field">
                <label htmlFor={`${uid}-expiry`}>Valid until <span className="rd-optional">(optional)</span></label>
                <input
                  id={`${uid}-expiry`}
                  name="expiresAt"
                  type="date"
                  min={minDate}
                  max={maxDate}
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.expiresAt) || undefined}
                  aria-describedby={describe("expiresAt", `${uid}-expiry-hint`)}
                />
                <p className="rd-hint" id={`${uid}-expiry-hint`}>Leave empty for 2 years from today.</p>
                {fieldError("expiresAt")}
              </div>

              <fieldset className="rd-days" aria-describedby={describe("allowedDays", `${uid}-days-hint`)}>
                <legend>Allowed days</legend>
                <p className="rd-hint" id={`${uid}-days-hint`}>Days the car may enter campus. Exits are never blocked.</p>
                <div className="rd-day-grid">
                  {WEEK_DAYS.map((d) => (
                    <label key={d.key} className="rd-day">
                      <input type="checkbox" checked={days.includes(d.key)} onChange={() => toggleDay(d.key)} />
                      <span aria-hidden="true">{d.short}</span>
                      <span className="sr-only">{d.label}</span>
                    </label>
                  ))}
                </div>
                <div className="rd-presets">
                  <button type="button" className="rd-link" onClick={() => setDays(ALL_DAYS)}>Every Day</button>
                  <button type="button" className="rd-link" onClick={() => setDays(WEEKDAYS)}>Mon–Fri</button>
                </div>
                {fieldError("allowedDays")}
              </fieldset>
            </>
          ) : (
            <div className="rd-field">
              <label htmlFor={`${uid}-reason`}>Reason</label>
              <textarea
                id={`${uid}-reason`}
                name="reason"
                required
                autoFocus
                rows={5}
                minLength={REASON_MIN}
                maxLength={REASON_MAX}
                placeholder="The OR/CR photo is unreadable. Please apply again."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                aria-invalid={Boolean(fieldErrors.reason) || undefined}
                aria-describedby={describe("reason", `${uid}-reason-hint`)}
              />
              <p className="rd-hint rd-count-row" id={`${uid}-reason-hint`}>
                <span>The applicant will see this text.</span>
                <span className="rd-count">{reason.length} / {REASON_MAX}</span>
              </p>
              {fieldError("reason")}
            </div>
          )}
        </div>

        <footer className="rd-foot">
          <button type="button" className="rd-btn secondary" onClick={() => dialogRef.current?.close()} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className={`rd-btn ${isApprove ? "approve" : "reject"}`} disabled={saving}>
            {saving
              ? isApprove ? "Approving…" : "Rejecting…"
              : isApprove ? "Approve & Issue Sticker" : "Reject Application"}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
