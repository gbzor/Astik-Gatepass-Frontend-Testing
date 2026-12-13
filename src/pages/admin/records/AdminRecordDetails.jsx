import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import { InfoSection, RequirementsSection } from "../../../components/admin/DetailsSection";
import { applicantFields, stickerRestriction, stickerValidation, vehicleFields } from "../../../components/admin/detailsFields";
import { initials } from "../../../components/admin/avatar";
import { getApplication, stickerQrUrl } from "../../../api";
import { APPLICATION_STATUS, capitalize } from "../../../utils";
import "./AdminRecordDetails.css";

// One approved gate pass record: applicant, vehicle, documents, sticker details and the QR code to print.
export default function AdminRecordDetails() {
  const { id } = useParams();
  // { id, application } or { id, error } once GET /sticker-applications/:id answers
  const [result, setResult] = useState(null);
  const [failedQrUrl, setFailedQrUrl] = useState(""); // the QR image that did not load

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
  const error = loading ? "" : result.error;
  const applicant = app?.applicant;
  const name = applicant?.fullName || "Applicant";
  const valid = app?.status === "approved";
  const qrUrl = app ? stickerQrUrl(app.id) : "";
  const qrFailed = Boolean(qrUrl) && failedQrUrl === qrUrl;

  return (
    <AdminLayout pageClass="record-details-page">
      <Link to="/admin/records" className="back">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
        Back to records
      </Link>

      <header className="person">
        <div className="avatar" aria-hidden="true">{app ? initials(name) : ""}</div>
        <div className="person-text">
          <h1>{app ? name : "Record"}</h1>
          <div className="person-meta">
            {applicant?.role && <span className={`pill ${applicant.role}`}>{capitalize(applicant.role)}</span>}
            <span>Approved gate pass record</span>
          </div>
        </div>
        {app && (
          <span className={`status-pill ${app.status}`}>
            {valid ? "Cleared for entry" : APPLICATION_STATUS[app.status] ?? app.status}
          </span>
        )}
      </header>

      {loading && <p className="status-msg" role="status">Loading…</p>}
      {error && <p className="status-msg error" role="alert">{error}</p>}

      {app && (
        <div className="details-layout">
          <div className="col-main">
            <InfoSection title="Applicant Information" icon="person" fields={applicantFields(applicant)} />
            <InfoSection title="Vehicle Information" icon="vehicle" fields={vehicleFields(app.vehicle, app)} />
          </div>

          <div className="col-side">
            <RequirementsSection requirements={app.requirements} />

            <section className="block" data-icon="shield" aria-labelledby="sticker-title">
              <h2 id="sticker-title">Sticker details</h2>
              <dl className="grid">
                <div className="item">
                  <dt className="label">Sticker validation</dt>
                  <dd>
                    {stickerValidation(app) ? <span className="pill ok">{stickerValidation(app)}</span> : <span className="value">—</span>}
                  </dd>
                </div>
                <div className="item">
                  <dt className="label">Sticker restriction</dt>
                  <dd>
                    {stickerRestriction(app) ? <span className="pill warn">{stickerRestriction(app)}</span> : <span className="value">—</span>}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="block qr-block" data-icon="qr" aria-labelledby="qr-title">
              <h2 id="qr-title">Sticker QR code</h2>
              {valid && !qrFailed ? (
                <>
                  <img
                    className="qr-image"
                    src={qrUrl}
                    alt={`QR code for sticker ${app.stickerNumber}`}
                    width="240"
                    height="240"
                    onError={() => setFailedQrUrl(qrUrl)}
                  />
                  <p className="qr-hint">Sticker {app.stickerNumber}. Guards scan this code at any gate.</p>
                  <a className="qr-open" href={qrUrl} target="_blank" rel="noopener noreferrer">
                    Open QR to print<span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </>
              ) : (
                <p className="qr-hint" role={qrFailed ? "alert" : undefined}>
                  {qrFailed
                    ? "The QR code could not be loaded. Refresh the page to try again."
                    : "A QR code is only available while the sticker is valid."}
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
