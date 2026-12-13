import { useEffect, useState } from "react";
import { Link } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import Pagination from "../../../components/admin/Pagination";
import SearchBox from "../../../components/admin/SearchBox";
import useListParams from "../../../components/admin/useListParams";
import { avatarTone, initials } from "../../../components/admin/avatar";
import { listApplications } from "../../../api";
import { capitalize } from "../../../utils";
import "./AdminRecords.css";

const PAGE_SIZE = 20;
const AVATARS = ["av-blue", "av-violet", "av-teal", "av-orange"];

// Approved applicants cleared for campus entry (approved applications), newest decision first.
export default function AdminRecords() {
  const { type, q, page, update } = useListParams();
  // The last answer for this filter/search/page: { key, applications, pagination } or { key, error }
  const [result, setResult] = useState(null);

  const search = q.trim();
  const requestKey = `${type}|${search}|${page}`;
  const loading = result?.key !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    listApplications(
      { status: "approved", applicantRole: type, q: search, page, limit: PAGE_SIZE, sort: "reviewedAt", order: "desc" },
      controller.signal,
    )
      .then(({ applications, pagination }) => setResult({ key: requestKey, applications, pagination }))
      .catch((err) => {
        if (err.name !== "AbortError") setResult({ key: requestKey, error: err.message });
      });
    return () => controller.abort();
  }, [requestKey, type, search, page]);

  const rows = loading ? [] : result.applications ?? [];
  const pagination = loading ? null : result.pagination;
  const error = loading ? "" : result.error;
  const filtered = Boolean(q || type);

  let summary = loading ? "Loading records…" : "";
  if (!loading && pagination?.total > 0) {
    const from = (pagination.page - 1) * pagination.limit + 1;
    const to = Math.min(pagination.total, pagination.page * pagination.limit);
    summary = `Showing ${from}–${to} of ${pagination.total} records`;
  }

  return (
    <AdminLayout pageClass="page-records">
      <header className="page-head">
        <h1>Records</h1>
        <p>Approved applicants cleared for campus entry</p>
      </header>

      <section className="records-card" aria-labelledby="records-title">
        <h2 id="records-title" className="sr-only">Approved applicants</h2>
        <div className="toolbar">
          <SearchBox
            id="record-search"
            label="Search records by name, ID number, plate or sticker number"
            placeholder="Search records"
            value={q}
            onSearch={(text) => update({ q: text, page: 1 }, { replace: true })}
          />

          <div className="category-wrap">
            <svg className="icon-left" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            <label htmlFor="record-role" className="sr-only">Category</label>
            <select
              id="record-role"
              className="category"
              value={type}
              onChange={(e) => update({ type: e.target.value, page: 1 })}
            >
              <option value="">Category</option>
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
            </select>
            <svg className="icon-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </div>
        </div>

        {error && <p className="status-msg error" role="alert">{error}</p>}

        <div className="table-scroll">
          <div className="table">
            <div className="tr head" aria-hidden="true">
              <span>Applicant</span>
              <span>Type</span>
              <span>Status</span>
              <span className="end">Details</span>
            </div>

            <ul className="tbody" aria-busy={loading}>
              {rows.map((a) => {
                const name = a.applicant?.fullName || "Unknown applicant";
                const role = a.applicant?.role ?? "";
                return (
                  <li className="tr record" key={a.id}>
                    <div className="who">
                      <span className={`avatar ${avatarTone(name, AVATARS)}`} aria-hidden="true">{initials(name)}</span>
                      <span className="name">{name}</span>
                    </div>
                    <div>
                      <span className={`pill ${role === "faculty" ? "faculty" : "student"}`}>{capitalize(role) || "—"}</span>
                    </div>
                    <div>
                      <span className="pill cleared">Cleared</span>
                    </div>
                    <div className="end">
                      <Link className="view" to={`/admin/records/${encodeURIComponent(a.id)}`}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                        View<span className="sr-only"> {name}</span>
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>

            {!loading && !error && rows.length === 0 && (
              <div className="empty">
                <span className="empty-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 3h8l5 5v13H6z" />
                    <path d="M14 3v5h5M9 13h7M9 17h4" />
                  </svg>
                </span>
                <strong>{filtered ? "No matching records" : "No approved applicants yet"}</strong>
                <span>
                  {filtered
                    ? "Try a different name or category."
                    : "Approved gate pass applicants will show up here as soon as they are cleared."}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="foot">
          <span role="status">{summary}</span>
          <Pagination
            page={page}
            totalPages={pagination?.totalPages}
            onPage={(p) => update({ page: p })}
            label="Records pages"
          />
        </div>
      </section>
    </AdminLayout>
  );
}
