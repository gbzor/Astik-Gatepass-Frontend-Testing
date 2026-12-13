import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import Pagination from "../../../components/admin/Pagination";
import ReviewDialog from "../../../components/admin/ReviewDialog";
import SearchBox from "../../../components/admin/SearchBox";
import useListParams from "../../../components/admin/useListParams";
import { avatarTone, initials } from "../../../components/admin/avatar";
import { useAuth } from "../../../context/AuthContext";
import { getApplicationCounts, listApplications } from "../../../api";
import { APPLICATION_STATUS, capitalize, missingDocuments, splitDateTime } from "../../../utils";
import "./AdminApplicants.css";

const PAGE_SIZE = 20;
const FILTERS = [
  { value: "", label: "All" },
  { value: "student", label: "Student" },
  { value: "faculty", label: "Faculty" },
];
const AVATAR_TONES = ["blue", "purple", "green", "orange"];

const Svg = ({ children, size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const CheckIcon = () => <Svg><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
const XIcon = () => <Svg><path d="M6 6l12 12M18 6L6 18" /></Svg>;
const EyeIcon = () => <Svg><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Svg>;
const UserIcon = () => <Svg size={20}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></Svg>;

// Why a pending application can't be approved yet (empty = it can).
function approveBlockers(app) {
  const reasons = [];
  const missing = missingDocuments(app).length;
  if (missing > 0) reasons.push(`Missing ${missing} of 4 documents`);
  if (app.applicant?.role === "faculty" && app.applicant?.roleVerified === false) {
    reasons.push("Faculty role not confirmed");
  }
  return reasons;
}

// Tab totals: one request for the status counts, two tiny ones for the per-role totals.
function useTabCounts(version) {
  const [counts, setCounts] = useState(null);
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getApplicationCounts(),
      listApplications({ applicantRole: "student", limit: 1 }),
      listApplications({ applicantRole: "faculty", limit: 1 }),
    ])
      .then(([status, students, faculty]) => {
        if (!cancelled) {
          setCounts({
            pending: status.pending,
            "": status.total,
            student: students.pagination.total,
            faculty: faculty.pagination.total,
          });
        }
      })
      .catch(() => {
        // The counts are extra information; the list itself shows any error.
      });
    return () => {
      cancelled = true;
    };
  }, [version]);
  return counts;
}

export default function AdminApplicants() {
  const { user } = useAuth();
  const { type, q, page, update } = useListParams();
  // The last answer for this filter/search/page: { key, applications, pagination } or { key, error }
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0); // bumped after a decision, to refresh the counts
  const [review, setReview] = useState(null); // { mode, application } while the dialog is open
  const counts = useTabCounts(version);

  const search = q.trim();
  const requestKey = `${type}|${search}|${page}`;
  const loading = result?.key !== requestKey;

  useEffect(() => {
    // A new filter cancels the previous request, so an old answer can't replace a newer one.
    const controller = new AbortController();
    listApplications(
      { applicantRole: type, q: search, page, limit: PAGE_SIZE, sort: "createdAt", order: "desc" },
      controller.signal,
    )
      .then(({ applications, pagination }) => setResult({ key: requestKey, applications, pagination }))
      .catch((err) => {
        if (err.name !== "AbortError") setResult({ key: requestKey, error: err.message });
      });
    return () => controller.abort();
  }, [requestKey, type, search, page]);

  const handleDone = useCallback((updated) => {
    setResult((prev) =>
      prev?.applications
        ? { ...prev, applications: prev.applications.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)) }
        : prev,
    );
    setVersion((v) => v + 1);
  }, []);

  const applications = loading ? [] : result.applications ?? [];
  const pagination = loading ? null : result.pagination;
  const error = loading ? "" : result.error;

  let summary = "Loading applications…";
  if (!loading && pagination) {
    const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
    const to = Math.min(pagination.total, pagination.page * pagination.limit);
    summary = `Showing ${from}–${to} of ${pagination.total} applications`;
  } else if (!loading) summary = "";

  return (
    <AdminLayout pageClass="page-applicants">
      <header className="topbar">
        <div>
          <h1>Applicants</h1>
          <p className="subtitle">Review and manage gate pass applications</p>
        </div>

        <div className="profile">
          <div className="profile-text">
            <strong>{user?.fullName || "Administrator"}</strong>
            <span>Administrator</span>
          </div>
          <div className="avatar"><UserIcon /></div>
        </div>
      </header>

      <section className="table-card" aria-labelledby="applicants-title">
        <h2 id="applicants-title" className="sr-only">Applications</h2>
        <div className="toolbar">
          <SearchBox
            id="applicant-search"
            label="Search by name, ID number, plate or sticker number"
            placeholder="Search applicants"
            value={q}
            onSearch={(text) => update({ q: text, page: 1 }, { replace: true })}
          />

          <div className="filters" role="group" aria-label="Filter by role">
            {FILTERS.map((f) => (
              <button
                key={f.label}
                type="button"
                aria-pressed={type === f.value}
                className={`filter ${type === f.value ? "active" : ""}`}
                onClick={() => update({ type: f.value, page: 1 })}
              >
                {f.label}
                <span className="count">
                  {counts ? counts[f.value] : "–"}
                  <span className="sr-only"> applications</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {error && <p className="status-msg error" role="alert">{error}</p>}

        <div className="table-scroll">
          <div className="row head" aria-hidden="true">
            <div>APPLICANT</div>
            <div>SUBMITTED</div>
            <div>TYPE</div>
            <div>STATUS</div>
            <div className="right">ACTIONS</div>
          </div>

          {!loading && !error && applications.length === 0 && (
            <p className="empty">
              {q || type ? "No applications match this search." : "No applications yet."}
            </p>
          )}

          <ul className="rows" aria-busy={loading}>
            {applications.map((a) => {
              const name = a.applicant?.fullName || "Unknown applicant";
              const role = a.applicant?.role ?? "";
              const { date, time } = splitDateTime(a.createdAt);
              const pending = a.status === "pending";
              const blockers = pending ? approveBlockers(a) : [];
              const hintId = `blockers-${a.id}`;
              return (
                <li className="row body" key={a.id}>
                  <div className="person">
                    <span className={`initials ${avatarTone(name, AVATAR_TONES)}`} aria-hidden="true">{initials(name)}</span>
                    <span className="person-name">{name}</span>
                    {/* Why Approve is greyed out: read by screen readers and shown on hover. */}
                    {blockers.length > 0 && (
                      <span className="sr-only" id={hintId}>{blockers.join(". ")}</span>
                    )}
                  </div>

                  <div className="submitted">
                    <span><span className="cell-label">Submitted </span>{date}</span>
                    <small>{time}</small>
                  </div>

                  <div><span className={`pill type-${role}`}>{capitalize(role) || "—"}</span></div>
                  <div><span className={`pill status-${a.status}`}>{APPLICATION_STATUS[a.status] ?? a.status}</span></div>

                  <div className="actions">
                    {pending && (
                      <>
                        <button
                          type="button"
                          className="btn approve"
                          disabled={blockers.length > 0}
                          title={blockers.length > 0 ? blockers.join(" · ") : undefined}
                          aria-describedby={blockers.length > 0 ? hintId : undefined}
                          onClick={() => setReview({ mode: "approve", application: a })}
                        >
                          <CheckIcon />Approve<span className="sr-only"> {name}</span>
                        </button>
                        <button
                          type="button"
                          className="btn reject"
                          onClick={() => setReview({ mode: "reject", application: a })}
                        >
                          <XIcon />Reject<span className="sr-only"> {name}</span>
                        </button>
                      </>
                    )}
                    <Link className="btn view" to={`/admin/applicants/${encodeURIComponent(a.id)}`}>
                      <EyeIcon />View<span className="sr-only"> {name}</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <footer className="table-foot">
          <span role="status">{summary}</span>
          {counts && (
            <span className="awaiting"><i aria-hidden="true" />{counts.pending} awaiting review</span>
          )}
          <Pagination
            page={page}
            totalPages={pagination?.totalPages}
            onPage={(p) => update({ page: p })}
            label="Applications pages"
          />
        </footer>
      </section>

      {review && (
        <ReviewDialog
          mode={review.mode}
          application={review.application}
          onDone={handleDone}
          onClose={() => setReview(null)}
        />
      )}
    </AdminLayout>
  );
}
