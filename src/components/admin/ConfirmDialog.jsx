import { useState } from "react";
import AdminDialog from "./AdminDialog";

// "Are you sure?" step before an admin decision. Nothing happens until the admin presses the
// confirm button; Cancel, Esc and the X close it without doing anything.
// onConfirm() may return a promise: the dialog shows "Working…", closes when it succeeds, and
// stays open with the error if it fails.
export default function ConfirmDialog({ title, message, confirmLabel, danger = false, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm(close) {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      close();
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <AdminDialog
      title={title}
      busy={busy}
      onClose={onClose}
      footer={(close) => (
        <>
          <button type="button" className="rd-btn secondary" onClick={close} disabled={busy} autoFocus>
            Cancel
          </button>
          <button type="button" className={`rd-btn ${danger ? "danger" : "primary"}`} onClick={() => confirm(close)} disabled={busy}>
            {busy ? "Working…" : confirmLabel}
          </button>
        </>
      )}
    >
      {error && <p className="rd-error" role="alert">{error}</p>}
      <p className="rd-confirm-text">{message}</p>
    </AdminDialog>
  );
}
