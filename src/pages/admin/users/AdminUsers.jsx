import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import Pagination from "../../../components/admin/Pagination";
import SearchBox from "../../../components/admin/SearchBox";
import { avatarTone, initials } from "../../../components/admin/avatar";
import { useAuth } from "../../../context/AuthContext";
import { getDashboardStats, listUsers, setUserStatus, verifyUserRole } from "../../../api";
import { capitalize, splitDateTime } from "../../../utils";
import { CreateGuardDialog, UserDetailDialog } from "./UserDialogs";
import { ROLE_LABEL } from "./roleLabels";
// The table, filters and pills share the Applicants page's styles (scoped to .page-applicants).
import "../applicants/AdminApplicants.css";
import "./AdminUsers.css";

const PAGE_SIZE = 20;
// ?tab=… → API filters. "waiting" = accounts whose role an admin hasn't confirmed (new faculty).
const TABS = [
  { value: "", label: "All", query: {} },
  { value: "student", label: "Students", query: { role: "student" } },
  { value: "faculty", label: "Faculty", query: { role: "faculty" } },
  { value: "guard", label: "Guards", query: { role: "guard" } },
  { value: "admin", label: "Admins", query: { role: "admin" } },
  { value: "waiting", label: "Waiting for HR", query: { roleVerified: "false" } },
];
const STATUSES = ["active", "disabled"];
const AVATAR_TONES = ["blue", "purple", "green", "orange"];

const Svg = ({ children, size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const EyeIcon = () => <Svg><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Svg>;
const CheckIcon = () => <Svg><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
const PlusIcon = () => <Svg size={17}><path d="M12 5v14M5 12h14" /></Svg>;
const UserIcon = () => <Svg size={20}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></Svg>;

// Filter, status, search and page kept in the URL (?tab=faculty&status=active&q=reyes&page=2).
function useUserListParams() {
  const [params, setParams] = useSearchParams();
  const rawTab = params.get("tab") ?? "";
  const tab = TABS.some((t) => t.value === rawTab) ? rawTab : "";
  const rawStatus = params.get("status") ?? "";
  const status = STATUSES.includes(rawStatus) ? rawStatus : "";
  const q = (params.get("q") ?? "").slice(0, 100);
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
  function update(changes, { replace = false } = {}) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value === "" || value == null || (key === "page" && value === 1)) next.delete(key);
        else next.set(key, String(value));
      }
      return next;
    }, { replace });
  }
  return { tab, status, q, page, update };
}

export default function AdminUsers() {
  const { user: me } = useAuth();
  const { tab, status, q, page, update } = useUserListParams();
  const [result, setResult] = useState(null); // { key, users, pagination } | { key, error }
  const [waiting, setWaiting] = useState(null); // stats.users.awaitingRoleVerification
  const [version, setVersion] = useState(0);
  const [detailId, setDetailId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [rowBusy, setRowBusy] = useState("");
  const [confirmOff, setConfirmOff] = useState(""); // user id waiting for "Yes, disable"
  const [notice, setNotice] = useState({ text: "", error: false });

  const search = q.trim();
  const requestKey = `${tab}|${status}|${search}|${page}|${version}`;
  const loading = result?.key !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    const tabQuery = TABS.find((t) => t.value === tab)?.query ?? {};
    listUsers({ ...tabQuery, status, q: search, page, limit: PAGE_SIZE, sort: "createdAt", order: "desc" }, controller.signal)
      .then(({ users, pagination }) => setResult({ key: requestKey, users, pagination }))
      .catch((err) => {
        if (err.name !== "AbortError") setResult({ key: requestKey, error: err.message });
      });
    return () => controller.abort();
  }, [requestKey, tab, status, search, page]);

  useEffect(() => {
    let cancelled = false;
    getDashboardStats()
      .then((s) => !cancelled && setWaiting(s?.users?.awaitingRoleVerification ?? null))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [version]);

  // After a change in the dialog or a row: update that row now, refresh the list and counts.
  const applyUpdate = useCallback((updated) => {
    setResult((prev) =>
      prev?.users ? { ...prev, users: prev.users.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)) } : prev,
    );
  }, []);

  async function rowAction(u, run, message) {
    setRowBusy(u.id);
    setNotice({ text: "", error: false });
    try {
      const updated = await run();
      applyUpdate(updated);
      setNotice({ text: message, error: false });
      setVersion((v) => v + 1);
    } catch (err) {
      setNotice({ text: err.message, error: true });
    } finally {
      setRowBusy("");
    }
  }

  const users = loading ? result?.users ?? [] : result.users ?? [];
  const pagination = loading ? null : result.pagination;
  const error = loading ? "" : result.error;

  let summary = "Loading users…";
  if (!loading && pagination) {
    const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
    const to = Math.min(pagination.total, pagination.page * pagination.limit);
    summary = `Showing ${from}–${to} of ${pagination.total} users`;
  } else if (!loading) summary = "";

  return (
    <AdminLayout pageClass="page-applicants page-users">
      <header className="topbar">
        <div>
          <h1>Users</h1>
          <p className="subtitle">Accounts, faculty role checks and gate guards</p>
        </div>
        <div className="profile">
          <div className="profile-text">
            <strong>{me?.fullName || "Administrator"}</strong>
            <span>Administrator</span>
          </div>
          <div className="avatar"><UserIcon /></div>
        </div>
      </header>

      <section className="table-card" aria-labelledby="users-title">
        <div className="users-head">
          <h2 id="users-title">All accounts</h2>
          <button type="button" className="btn add-guard" onClick={() => setCreating(true)}>
            <PlusIcon />Create guard account
          </button>
        </div>

        <div className="toolbar">
          <SearchBox
            id="user-search"
            label="Search by name, email or ID number"
            placeholder="Search users…"
            value={q}
            onSearch={(text) => update({ q: text, page: 1 }, { replace: true })}
          />
          <div className="status-select">
            <label htmlFor="user-status">Status</label>
            <select id="user-status" value={status} onChange={(e) => update({ status: e.target.value, page: 1 })}>
              <option value="">Any status</option>
              <option value="active">Active</option>
              <option value="disabled">Disabled</option>
            </select>
          </div>
          <div className="filters user-filters" role="group" aria-label="Filter by role">
            {TABS.map((t) => (
              <button
                key={t.value || "all"}
                type="button"
                aria-pressed={tab === t.value}
                className={`filter ${tab === t.value ? "active" : ""}`}
                onClick={() => update({ tab: t.value, page: 1 })}
              >
                {t.label}
                {t.value === "waiting" && (
                  <span className="count">{waiting ?? "–"}<span className="sr-only"> accounts</span></span>
                )}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="status-msg error" role="alert">{error}</p>}
        <p className={`status-msg ${notice.error ? "error" : "ok"}`} role={notice.error ? "alert" : "status"}>
          {notice.text}
        </p>

        <div className="table-scroll">
          <div className="row head" aria-hidden="true">
            <div>USER</div>
            <div>ID NUMBER</div>
            <div>ROLE</div>
            <div>STATUS</div>
            <div className="right">ACTIONS</div>
          </div>

          {!loading && !error && users.length === 0 && (
            <p className="empty">{q || tab || status ? "No users match these filters." : "No users yet."}</p>
          )}

          <ul className="rows" aria-busy={loading}>
            {users.map((u) => {
              const name = `${u.firstName} ${u.lastName}`.trim();
              const { date } = splitDateTime(u.createdAt);
              const busy = rowBusy === u.id;
              const canToggle = u.role !== "admin";
              return (
                <li className="row body" key={u.id}>
                  <div className="person">
                    <span className={`initials ${avatarTone(name, AVATAR_TONES)}`} aria-hidden="true">{initials(name)}</span>
                    <span className="person-text">
                      <span className="person-name">{name}</span>
                      <span className="person-email">{u.email}</span>
                    </span>
                  </div>

                  <div className="submitted">
                    <span translate="no"><span className="cell-label">ID </span>{u.schoolId}</span>
                    <small>Joined {date}</small>
                  </div>

                  <div className="role-cell">
                    <span className={`pill type-${u.role}`}>{ROLE_LABEL[u.role] ?? capitalize(u.role)}</span>
                    {!u.roleVerified && <span className="pill status-pending">Not confirmed</span>}
                  </div>
                  <div>
                    <span className={`pill user-${u.status}`}>{capitalize(u.status)}</span>
                  </div>

                  <div className="actions">
                    {!u.roleVerified && (
                      <button
                        type="button"
                        className="btn approve"
                        disabled={busy}
                        title="Check the faculty ID with the HR Office first"
                        onClick={() => rowAction(u, () => verifyUserRole(u.id), `${name}'s role is confirmed.`)}
                      >
                        <CheckIcon />Confirm role<span className="sr-only"> of {name}</span>
                      </button>
                    )}
                    {canToggle && confirmOff === u.id && (
                      <>
                        {/* Disabling signs the person out at once, so it takes a second click. */}
                        <button
                          type="button"
                          className="btn reject"
                          disabled={busy}
                          autoFocus
                          onClick={() => {
                            setConfirmOff("");
                            rowAction(u, () => setUserStatus(u.id, "disabled"), `${name} is disabled and signed out.`);
                          }}
                        >
                          Yes, disable<span className="sr-only"> {name}</span>
                        </button>
                        <button type="button" className="btn view" disabled={busy} onClick={() => setConfirmOff("")}>
                          Keep<span className="sr-only"> {name} active</span>
                        </button>
                      </>
                    )}
                    {canToggle && confirmOff !== u.id && (
                      <button
                        type="button"
                        className={`btn ${u.status === "active" ? "reject" : "view"}`}
                        disabled={busy}
                        onClick={() => {
                          if (u.status === "active") setConfirmOff(u.id);
                          else rowAction(u, () => setUserStatus(u.id, "active"), `${name} can sign in again.`);
                        }}
                      >
                        {u.status === "active" ? "Disable" : "Enable"}<span className="sr-only"> {name}</span>
                      </button>
                    )}
                    <button type="button" className="btn view" onClick={() => setDetailId(u.id)}>
                      <EyeIcon />View<span className="sr-only"> {name}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <footer className="table-foot">
          <span role="status">{summary}</span>
          <Pagination page={page} totalPages={pagination?.totalPages} onPage={(p) => update({ page: p })} label="Users pages" />
        </footer>
      </section>

      {creating && (
        <CreateGuardDialog
          onClose={() => setCreating(false)}
          onCreated={(guard) => {
            setNotice({ text: `Guard account for ${guard.fullName} created. They sign in on the admin login page (/admin/login).`, error: false });
            setVersion((v) => v + 1);
          }}
        />
      )}
      {detailId && (
        <UserDetailDialog
          userId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={(updated) => {
            applyUpdate(updated);
            setVersion((v) => v + 1);
          }}
        />
      )}
    </AdminLayout>
  );
}
