import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import Pagination from "../../../components/admin/Pagination";
import SearchBox from "../../../components/admin/SearchBox";
import { avatarTone, initials } from "../../../components/admin/avatar";
import { useAuth } from "../../../context/AuthContext";
import { listGuards, setUserStatus } from "../../../api";
import { splitDateTime } from "../../../utils";
import ConfirmDialog from "../../../components/admin/ConfirmDialog";
import { CreateGuardDialog, UserDetailDialog } from "../users/UserDialogs";
// Same table, filters, pills and buttons as the Applicants and Users pages.
import "../applicants/AdminApplicants.css";
import "../users/AdminUsers.css";
import "./AdminGuards.css";

const PAGE_SIZE = 20;
// The page watches the gates: refresh quietly every 30 s while the tab is open.
const REFRESH_MS = 30_000;
const AVATAR_TONES = ["blue", "purple", "green", "orange"];
const TABS = [
  { value: "", label: "All", countKey: "total" },
  { value: "active", label: "Active", countKey: "active" },
  { value: "disabled", label: "Disabled", countKey: "disabled" },
];

const Svg = ({ children, size = 15, className }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const EyeIcon = () => <Svg><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Svg>;
const PlusIcon = () => <Svg size={17}><path d="M12 5v14M5 12h14" /></Svg>;
const UserIcon = () => <Svg size={20}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></Svg>;
const ShieldIcon = () => <Svg size={22} className="icon"><path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6z" /><path d="M9 12l2 2 4-4" /></Svg>;
const ScanIcon = () => <Svg size={22} className="icon"><path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3" /><path d="M7 12h10" /></Svg>;
const TeamIcon = () => <Svg size={22} className="icon"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M16 4.5a3.5 3.5 0 010 7M18.5 14.3c1.9.8 3 2.7 3 5.7" /></Svg>;

const count = (n) => (typeof n === "number" ? n.toLocaleString("en-PH") : "—");
const plural = (n, one, many) => `${count(n)} ${n === 1 ? one : many}`;

// Filter, search and page live in the URL (?status=active&q=ramon&page=2), so Back works.
function useGuardListParams() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("status") ?? "";
  const status = TABS.some((t) => t.value === raw) ? raw : "";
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
  return { status, q, page, update };
}

// "On duty" (scanned recently), "Off duty" or "Disabled". Words, not only colour.
function dutyPill(g) {
  if (g.status === "disabled") return { label: "Disabled", tone: "user-disabled" };
  return g.onDuty ? { label: "On duty", tone: "duty-on" } : { label: "Off duty", tone: "duty-off" };
}

export default function AdminGuards() {
  const { user: me } = useAuth();
  const { status, q, page, update } = useGuardListParams();
  const [result, setResult] = useState(null); // { key, summary, guards, pagination } | { key, error }
  const [version, setVersion] = useState(0); // bump = reload now (shows loading)
  const [tick, setTick] = useState(0); // bump = quiet refresh (keeps the rows on screen)
  const [detailId, setDetailId] = useState(null);
  const [creating, setCreating] = useState(false);
  // The guard waiting for "Are you sure?" before being disabled or enabled: { guard, next }
  const [confirm, setConfirm] = useState(null);
  const [notice, setNotice] = useState({ text: "", error: false });

  const search = q.trim();
  const requestKey = `${status}|${search}|${page}|${version}`;
  const loading = result?.key !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    listGuards({ status, q: search, page, limit: PAGE_SIZE }, controller.signal)
      .then(({ summary, guards, pagination }) => setResult({ key: requestKey, summary, guards, pagination }))
      .catch((err) => {
        if (err.name !== "AbortError") setResult((prev) => (
          // A failed quiet refresh keeps the last good list.
          prev?.key === requestKey && prev.guards ? prev : { key: requestKey, error: err.message }
        ));
      });
    return () => controller.abort();
  }, [requestKey, status, search, page, tick]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") setTick((t) => t + 1);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const applyUpdate = useCallback((updated) => {
    setResult((prev) =>
      prev?.guards ? { ...prev, guards: prev.guards.map((g) => (g.id === updated.id ? { ...g, status: updated.status } : g)) } : prev,
    );
  }, []);

  // Runs only after the admin pressed "Yes" in the confirm dialog. An error keeps the dialog open.
  async function changeStatus(g, next) {
    setNotice({ text: "", error: false });
    applyUpdate(await setUserStatus(g.id, next));
    setNotice({
      text: next === "disabled" ? `${g.fullName} is disabled and signed out.` : `${g.fullName} can sign in again.`,
      error: false,
    });
    setVersion((v) => v + 1);
  }

  const summary = result?.summary;
  const guards = result?.guards ?? [];
  const pagination = loading ? null : result.pagination;
  const error = loading ? "" : result.error;

  let footer = "Loading guards…";
  if (!loading && pagination) {
    const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
    const to = Math.min(pagination.total, pagination.page * pagination.limit);
    footer = `Showing ${from}–${to} of ${pagination.total} guards`;
  } else if (!loading) footer = "";

  const minutes = summary?.activeWithinMinutes ?? 60;
  const cards = [
    {
      key: "onduty", label: "On Duty", tone: "approved", Icon: ShieldIcon,
      value: summary?.onDuty, note: `Scanned in the last ${minutes} min`,
    },
    {
      key: "scans", label: "Scans Today", tone: "pending", Icon: ScanIcon,
      value: summary ? summary.entriesToday + summary.exitsToday : undefined,
      note: summary ? `${plural(summary.entriesToday, "entry", "entries")} · ${plural(summary.exitsToday, "exit", "exits")}` : "Entries and exits",
    },
    {
      key: "total", label: "Total Guards", tone: "total", Icon: TeamIcon, highlight: true,
      value: summary?.total, note: summary ? `${count(summary.active)} active · ${count(summary.disabled)} disabled` : "All guard accounts",
    },
  ];

  return (
    <AdminLayout pageClass="page-applicants page-users page-guards">
      <header className="topbar">
        <div>
          <h1>Guards</h1>
          <p className="subtitle">Gate guards monitoring the campus parking</p>
        </div>
        <div className="profile">
          <div className="profile-text">
            <strong>{me?.fullName || "Administrator"}</strong>
            <span>Administrator</span>
          </div>
          <div className="avatar"><UserIcon /></div>
        </div>
      </header>

      <section className="stats" aria-label="Guard summary">
        {cards.map(({ key, label, tone, Icon, value, note, highlight }) => (
          <div key={key} className={`stat${highlight ? " stat-total" : ""}`}>
            <div className="stat-head">
              <span>{label}</span>
              <div className={`stat-icon ${tone}`}><Icon /></div>
            </div>
            <p className="stat-value">{count(value)}</p>
            <p className="stat-note">{note}</p>
          </div>
        ))}
      </section>

      <section className="table-card" aria-labelledby="guards-title">
        <div className="users-head">
          <h2 id="guards-title">Guard accounts</h2>
          <button type="button" className="btn add-guard" onClick={() => setCreating(true)}>
            <PlusIcon />Add guard
          </button>
        </div>

        <div className="toolbar">
          <SearchBox
            id="guard-search"
            label="Search guards by name, email or employee ID"
            placeholder="Search guards…"
            value={q}
            onSearch={(text) => update({ q: text, page: 1 }, { replace: true })}
          />
          <div className="filters" role="group" aria-label="Filter by account status">
            {TABS.map((t) => (
              <button
                key={t.value || "all"}
                type="button"
                aria-pressed={status === t.value}
                className={`filter ${status === t.value ? "active" : ""}`}
                onClick={() => update({ status: t.value, page: 1 })}
              >
                {t.label}
                <span className="count">{count(summary?.[t.countKey])}<span className="sr-only"> guards</span></span>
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
            <div>GUARD</div>
            <div>LAST GATE</div>
            <div>TODAY</div>
            <div>STATUS</div>
            <div className="right">ACTIONS</div>
          </div>

          {!loading && !error && guards.length === 0 && (
            <div className="guards-empty">
              <span className="empty-icon"><ShieldIcon /></span>
              <strong>{q || status ? "No guards match these filters" : "No guard accounts yet"}</strong>
              <span>{q || status ? "Try another name or filter." : "Add a guard so they can scan stickers at the gates."}</span>
            </div>
          )}

          <ul className="rows" aria-busy={loading}>
            {guards.map((g) => {
              const name = g.fullName;
              const last = splitDateTime(g.lastActiveAt);
              const pill = dutyPill(g);
              return (
                <li className="row body" key={g.id}>
                  <div className="person">
                    <span className={`initials ${avatarTone(name, AVATAR_TONES)}`} aria-hidden="true">{initials(name)}</span>
                    <span className="person-text">
                      <span className="person-name">{name}</span>
                      <span className="person-email">{g.email}</span>
                      <span className="person-email" translate="no">ID {g.employeeId}</span>
                    </span>
                  </div>

                  <div className="submitted">
                    <span><span className="cell-label">Last gate: </span>{g.lastGate?.name ?? "No gate yet"}</span>
                    <small>{g.lastActiveAt ? `Last scan ${last.date}, ${last.time}` : "No scans yet"}</small>
                  </div>

                  <div className="submitted today">
                    <span><span className="cell-label">Today: </span>{plural(g.entriesToday + g.exitsToday, "scan", "scans")}</span>
                    <small>{g.entriesToday} in · {g.exitsToday} out</small>
                  </div>

                  <div>
                    <span className={`pill ${pill.tone}`}>{pill.label}</span>
                  </div>

                  <div className="actions">
                    <button
                      type="button"
                      className={`btn ${g.status === "active" ? "reject" : "view"}`}
                      onClick={() => setConfirm({ guard: g, next: g.status === "active" ? "disabled" : "active" })}
                    >
                      {g.status === "active" ? "Disable" : "Enable"}<span className="sr-only"> {name}</span>
                    </button>
                    <button type="button" className="btn view" onClick={() => setDetailId(g.id)}>
                      <EyeIcon />View<span className="sr-only"> {name}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <footer className="table-foot">
          <span role="status">{footer}</span>
          <span className="awaiting"><i aria-hidden="true" />Updates every 30 seconds</span>
          <Pagination page={page} totalPages={pagination?.totalPages} onPage={(p) => update({ page: p })} label="Guard pages" />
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
      {confirm && (
        <ConfirmDialog
          title={confirm.next === "disabled" ? "Disable guard account?" : "Enable guard account?"}
          message={confirm.next === "disabled"
            ? `Are you sure you want to disable ${confirm.guard.fullName}'s account? They will be signed out right away and can't scan stickers until enabled again.`
            : `Are you sure you want to enable ${confirm.guard.fullName}'s account? They will be able to sign in and scan stickers again.`}
          confirmLabel={confirm.next === "disabled" ? "Yes, disable" : "Yes, enable"}
          danger={confirm.next === "disabled"}
          onConfirm={() => changeStatus(confirm.guard, confirm.next)}
          onClose={() => setConfirm(null)}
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
