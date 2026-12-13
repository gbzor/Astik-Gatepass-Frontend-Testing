import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import ReviewDialog from "../../../components/admin/ReviewDialog";
import { InfoSection, RequirementsSection } from "../../../components/admin/DetailsSection";
import { applicantFields, vehicleFields } from "../../../components/admin/detailsFields";
import { initials } from "../../../components/admin/avatar";
import { getApplication, verifyUserRole } from "../../../api";
import {
  capitalize,
  formatAllowedDays,
  formatDate,
  formatLongDateTime,
  missingDocuments,
} from "../../../utils";
import "./AdminApplicantDetails.css";

// Status pill text on this page (design: "Pending review").
const STATUS_PILL = {
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
  expired: "Expired",
};

const STATUS_HINT = {
  pending: "Check the information and uploaded requirements before deciding.",
  approved: "The sticker was issued. The car can now enter on its allowed days.",
  rejected: "This application was rejected. The applicant sees the reason below.",
  expired: "This sticker has expired. The applicant can apply again.",
};

export default function AdminApplicantDetails() {
  const { id } = useParams();
  // { id, application } or { id, error } once GET /sticker-applications/:id answers
  const [result, setResult] = useState(null);
  const [review, setReview] = useState(null); // "approve" | "reject" while the dialog is open
  const [verifying, setVerifying] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    getApplication(id)
      .then((application) => !cancelled && setResult({ id, application }))
      .catch((err) => !cancelled && setResult({ id, error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [id]);

  const loading = result?.id !== id;
  const app = loading ? null : result.application;
  const loadError = loading ? "" : result.error;

  const applicant = app?.applicant;
  const name = applicant?.fullName || "Applicant";
  const isPending = app?.status === "pending";
  const missing = app ? missingDocuments(app) : [];
  const roleUnconfirmed = applicant?.role === "faculty" && applicant?.roleVerified === false;
  const canApprove = isPending && missing.length === 0 && !roleUnconfirmed;

  function updateApp(changes) {
    setResult((prev) => ({ ...prev, application: { ...prev.application, ...changes } }));
  }

  async function confirmRole() {
    setVerifying(true);
    setActionError("");
    setNotice("");
    try {
      const user = await verifyUserRole(applicant.id);
      updateApp({ applicant: { ...applicant, roleVerified: user?.roleVerified ?? true } });
      setNotice("Faculty role confirmed.");
    } catch (err) {
      setActionError(err.message);
    } finally {
      setVerifying(false);
    }
  }

  function handleDone(updated) {
    // Keep the applicant and documents we already have if the reply leaves them out.
    updateApp(updated);
    setNotice(updated.status === "approved" ? `Approved. Sticker ${updated.stickerNumber} issued.` : "Application rejected.");
  }

  return (
    <AdminLayout pageClass="page-applicant-details">
      <Link to="/admin/applicants" className="back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Back to applicants
      </Link>

      <header className="person">
        <div className="avatar" aria-hidden="true">{app ? initials(name) : ""}</div>
        <div className="person-text">
          <h1>{app ? name : "Application"}</h1>
          <div className="person-meta">
            {applicant?.role && (
              <span className={`pill ${applicant.role}`}>{capitalize(applicant.role)}</span>
            )}
            <span>Gate pass applicant</span>
          </div>
        </div>
        {app && (
          <span className={`status-pill ${app.status}`}>{STATUS_PILL[app.status] ?? app.status}</span>
        )}
      </header>

      {loading && <p className="status-msg" role="status">Loading…</p>}
      {loadError && <p className="status-msg error" role="alert">{loadError}</p>}

      {app && (
        <div className="details-layout">
          <div className="col-main">
            <InfoSection title="Applicant Information" icon="person" fields={applicantFields(applicant)} />
            <InfoSection title="Vehicle Information" icon="vehicle" fields={vehicleFields(app.vehicle, app)} />
          </div>

          <div className="col-side">
            <RequirementsSection requirements={app.requirements} />

            <section className="decision-card" aria-labelledby="decision-title">
              <h2 id="decision-title">Review decision</h2>
              <p className={`hint ${app.status}`}>{STATUS_HINT[app.status]}</p>

              {app.status === "approved" && (
                <dl className="decision-facts">
                  <div><dt>Sticker number</dt><dd>{app.stickerNumber}</dd></div>
                  <div><dt>Valid until</dt><dd>{formatDate(app.expiresAt)}</dd></div>
                  <div><dt>Allowed days</dt><dd>{formatAllowedDays(app.allowedDays)}</dd></div>
                  <div><dt>Approved</dt><dd>{formatLongDateTime(app.reviewedAt)}{app.reviewedBy?.fullName ? ` by ${app.reviewedBy.fullName}` : ""}</dd></div>
                </dl>
              )}
              {app.status === "approved" && (
                <Link className="btn secondary" to={`/admin/records/${encodeURIComponent(app.id)}`}>
                  Open the sticker record and QR code
                </Link>
              )}

              {app.status === "rejected" && (
                <div className="reason">
                  <span className="label">Reason</span>
                  <p>{app.rejectionReason}</p>
                </div>
              )}

              {isPending && missing.length > 0 && (
                <p className="note warn" id="approve-blocked-docs">
                  Waiting for {missing.length} of 4 documents ({missing.map((d) => d.label).join(", ")}).
                  It can&apos;t be approved until they are uploaded.
                </p>
              )}

              {isPending && roleUnconfirmed && (
                <div className="note role" id="approve-blocked-role">
                  <p>
                    <strong>Faculty role not confirmed.</strong> Check the faculty ID (HR Office) first,
                    then confirm it here.
                  </p>
                  <button type="button" className="btn confirm" onClick={confirmRole} disabled={verifying}>
                    {verifying ? "Confirming…" : "Confirm faculty role"}
                  </button>
                </div>
              )}

              {actionError && <p className="status-msg error" role="alert">{actionError}</p>}
              <p className="notice" role="status">{notice}</p>

              {isPending && (
                <div className="decide">
                  <button
                    type="button"
                    className="btn approve"
                    disabled={!canApprove}
                    aria-describedby={
                      [missing.length > 0 && "approve-blocked-docs", roleUnconfirmed && "approve-blocked-role"]
                        .filter(Boolean)
                        .join(" ") || undefined
                    }
                    onClick={() => setReview("approve")}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    Approve
                  </button>
                  <button type="button" className="btn reject" onClick={() => setReview("reject")}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                    Reject
                  </button>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {review && app && (
        <ReviewDialog mode={review} application={app} onDone={handleDone} onClose={() => setReview(null)} />
      )}
    </AdminLayout>
  );
}
