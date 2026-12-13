import { useEffect, useState } from "react";
import { Link } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import { useAuth } from "../../../context/AuthContext";
import { getDashboardStats, listActivities } from "../../../api";
import { formatDateTime } from "../../../utils";
import "./AdminDashboard.css";

const ACTIVITY_LIMIT = 10;

const Svg = ({ children }) => (
  <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const ClockIcon = () => <Svg><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>;
const CheckIcon = () => <Svg><circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" /></Svg>;
const UsersIcon = () => <Svg><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M16 4.5a3.5 3.5 0 010 7M18.5 14.3c1.9.8 3 2.7 3 5.7" /></Svg>;
const PulseIcon = () => <Svg><path d="M3 12h4l2-6 4 12 2-6h6" /></Svg>;
const UserIcon = () => <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></Svg>;

// Activity types from GET /admin/activities -> badge label (always words, not only colour).
const ACTIVITY_BADGE = {
  user_registered: "Signed up",
  vehicle_registered: "Vehicle",
  sticker_submitted: "Applied",
  sticker_approved: "Approved",
  sticker_rejected: "Rejected",
};

// One plain-text line per activity. React escapes it, so names can't inject HTML.
function activityText(a) {
  const who = a.actor?.fullName || "Someone";
  const applicant = a.applicant?.fullName || "an applicant";
  const plate = a.plateNumber ? ` (${a.plateNumber})` : "";
  const sticker = a.stickerNumber ? ` ${a.stickerNumber}` : "";
  switch (a.type) {
    case "user_registered":
      return `${who} created a ${a.actor?.role || "new"} account`;
    case "vehicle_registered":
      return `${who} registered vehicle ${a.plateNumber || ""}`.trim();
    case "sticker_submitted":
      return `${who} applied for a campus sticker${plate}`;
    case "sticker_approved":
      return `${who} approved sticker${sticker} for ${applicant}${plate}`;
    case "sticker_rejected":
      return `${who} rejected the application of ${applicant}${plate}`;
    default:
      return who;
  }
}

const count = (n) => (typeof n === "number" ? n.toLocaleString("en-PH") : "—");

export default function AdminDashboard() {
  const { user } = useAuth();
  // { stats } or { error } once GET /admin/dashboard answers
  const [statsResult, setStatsResult] = useState(null);
  // { activities } or { error } once GET /admin/activities answers
  const [feed, setFeed] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getDashboardStats()
      .then((stats) => !controller.signal.aborted && setStatsResult({ stats }))
      .catch((err) => !controller.signal.aborted && setStatsResult({ error: err.message }));
    listActivities({ page: 1, limit: ACTIVITY_LIMIT }, controller.signal)
      .then(({ activities }) => setFeed({ activities }))
      .catch((err) => {
        if (err.name !== "AbortError") setFeed({ error: err.message });
      });
    return () => controller.abort();
  }, []);

  const stats = statsResult?.stats;
  const apps = stats?.stickerApplications;
  const activities = feed?.activities ?? [];

  // The three cards of the design: Pending, Approved, Total Applicants.
  const cards = [
    {
      key: "pending", label: "Pending", tone: "pending", Icon: ClockIcon,
      value: apps?.byStatus?.pending, note: "Awaiting review", to: "/admin/applicants",
    },
    {
      key: "approved", label: "Approved", tone: "approved", Icon: CheckIcon,
      value: apps?.validStickers, note: "Cleared for entry", to: "/admin/records",
    },
    {
      key: "total", label: "Total Applicants", tone: "total", Icon: UsersIcon, highlight: true,
      value: apps?.total, note: "All registrations", to: "/admin/applicants",
    },
  ];

  return (
    <AdminLayout pageClass="page-dashboard">
      <header className="topbar">
        <div>
          <h1>Dashboard</h1>
          <p className="subtitle">Overview of gate pass applications</p>
        </div>

        <div className="profile">
          <div className="profile-text">
            <strong>{user?.fullName || "Administrator"}</strong>
            <span>Administrator</span>
          </div>
          <div className="avatar"><UserIcon /></div>
        </div>
      </header>

      {!statsResult && <p className="status-msg" role="status">Loading the numbers…</p>}
      {statsResult?.error && <p className="status-msg error" role="alert">{statsResult.error}</p>}

      <section className="stats" aria-label="Summary">
        {cards.map(({ key, label, tone, Icon, value, note, to, highlight }) => {
          const body = (
            <>
              <div className="stat-head">
                <span>{label}</span>
                <div className={`stat-icon ${tone}`}><Icon /></div>
              </div>
              <p className="stat-value">{count(value)}</p>
              <p className="stat-note">{note}</p>
            </>
          );
          const className = `stat${highlight ? " stat-total" : ""}`;
          return to ? (
            <Link key={key} to={to} className={`${className} stat-link`}>{body}</Link>
          ) : (
            <div key={key} className={className}>{body}</div>
          );
        })}
      </section>

      <section className="activity" aria-labelledby="activity-title">
        <div className="activity-head">
          <h2 id="activity-title">Recent Activity</h2>
          <Link to="/admin/applicants" className="view-all">View all</Link>
        </div>

        {!feed && <p className="status-msg" role="status">Loading recent activity…</p>}
        {feed?.error && <p className="status-msg error" role="alert">{feed.error}</p>}

        {feed?.activities && activities.length === 0 && (
          <div className="activity-empty">
            <div className="empty-icon"><PulseIcon /></div>
            <strong>No activity yet</strong>
            <span>New applications and approvals will show up here as they happen.</span>
          </div>
        )}

        {activities.length > 0 && (
          <ul className="activity-list">
            {activities.map((a) => (
              <li className="activity-item" key={a.id}>
                <span className="activity-text">
                  <span className={`badge ${a.type}`}>{ACTIVITY_BADGE[a.type] || "Update"}</span>
                  {activityText(a)}
                </span>
                <time className="activity-time" dateTime={a.occurredAt}>{formatDateTime(a.occurredAt)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminLayout>
  );
}
