import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import Pagination from "../../../components/admin/Pagination";
import { useAuth } from "../../../context/AuthContext";
import { getNotificationStats, listNotifications, retryNotification, sendRenewalReminders } from "../../../api";
import { capitalize, splitDateTime } from "../../../utils";
import AnnouncementForm from "./AnnouncementForm";
// Table, pills and buttons share the Applicants page's styles; form fields share the dialog's.
import "../applicants/AdminApplicants.css";
import "../../../components/admin/ReviewDialog.css";
import "../../../components/admin/AdminDialog.css";
import "./AdminNotifications.css";

const PAGE_SIZE = 20;
const STATUS_TABS = [
  { value: "", label: "All" },
  { value: "sent", label: "Sent" },
  { value: "failed", label: "Failed" },
  { value: "pending", label: "Pending" },
];
const RECIPIENT_MAX = 254;
const REFRESH_AFTER_SEND_MS = 4000; // the API sends in the background; look again shortly after

const UserIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
  </svg>
);

function useHistoryParams() {
  const [params, setParams] = useSearchParams();
  const rawStatus = params.get("status") ?? "";
  const status = STATUS_TABS.some((t) => t.value === rawStatus) ? rawStatus : "";
  const rawChannel = params.get("channel") ?? "";
  const channel = ["email", "sms"].includes(rawChannel) ? rawChannel : "";
  const recipient = (params.get("recipient") ?? "").slice(0, RECIPIENT_MAX);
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
  return { status, channel, recipient, page, update };
}

// POST /sticker-applications/reminders: emails/SMS to stickers expiring in 3 or 1 month(s).
function RemindersCard({ onSent }) {
  const [months, setMonths] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState({ text: "", error: false });

  async function send() {
    setBusy(true);
    setResult({ text: "", error: false });
    try {
      const r = await sendRenewalReminders(months ? Number(months) : undefined);
      const n = r?.sentCount ?? 0;
      setResult({ text: n === 0 ? "No stickers need a reminder right now." : `Sent ${n} renewal ${n === 1 ? "reminder" : "reminders"}.`, error: false });
      onSent?.();
    } catch (err) {
      setResult({ text: err.message, error: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="notice-card" aria-labelledby="reminders-title">
      <h2 id="reminders-title">Renewal reminders</h2>
      <p className="rd-hint">
        Reminds owners whose sticker expires in 3 months or in 1 month. The system also does this every day, and never
        sends the same reminder twice.
      </p>
      <div className="rd-field">
        <label htmlFor="reminder-months">Which stickers</label>
        <select id="reminder-months" value={months} onChange={(e) => setMonths(e.target.value)}>
          <option value="">Both (3 months and 1 month left)</option>
          <option value="3">3 months left</option>
          <option value="1">1 month left</option>
        </select>
      </div>
      {result.error && <p className="rd-error" role="alert">{result.text}</p>}
      <p className="sr-only" role="status" aria-live="polite">{result.error ? "" : result.text}</p>
      {!result.error && result.text && <p className="rd-ok" aria-hidden="true">{result.text}</p>}
      <div className="notice-actions">
        <button type="button" className="rd-btn secondary" onClick={send} disabled={busy}>
          {busy ? "Sending…" : "Send renewal reminders"}
        </button>
      </div>
    </section>
  );
}

export default function AdminNotifications() {
  const { user } = useAuth();
  const { status, channel, recipient, page, update } = useHistoryParams();
  const [version, setVersion] = useState(0);
  const [stats, setStats] = useState(null);
  const [result, setResult] = useState(null); // { key, notifications, pagination } | { key, error }
  const [recipientDraft, setRecipientDraft] = useState({ value: recipient, text: recipient });
  const [retrying, setRetrying] = useState("");
  const [retryMsg, setRetryMsg] = useState({ text: "", error: false });
  const refreshTimer = useRef(0);

  const recipientText = recipientDraft.value === recipient ? recipientDraft.text : recipient;
  const requestKey = `${status}|${channel}|${recipient}|${page}|${version}`;
  const loading = result?.key !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    listNotifications({ status, channel, recipient: recipient.trim(), page, limit: PAGE_SIZE }, controller.signal)
      .then(({ notifications, pagination }) => setResult({ key: requestKey, notifications, pagination }))
      .catch((err) => {
        if (err.name !== "AbortError") setResult({ key: requestKey, error: err.message });
      });
    return () => controller.abort();
  }, [requestKey, status, channel, recipient, page]);

  useEffect(() => {
    let cancelled = false;
    getNotificationStats().then((s) => !cancelled && setStats(s)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [version]);

  // After an announcement or reminders: refresh now, and again once the background sending had time.
  useEffect(() => () => clearTimeout(refreshTimer.current), []);
  function refreshSoon() {
    setVersion((v) => v + 1);
    clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => setVersion((v) => v + 1), REFRESH_AFTER_SEND_MS);
  }

  async function retry(n) {
    setRetrying(n.id);
    setRetryMsg({ text: "", error: false });
    try {
      const updated = await retryNotification(n.id);
      setResult((prev) => (prev?.notifications ? { ...prev, notifications: prev.notifications.map((x) => (x.id === n.id ? updated : x)) } : prev));
      setRetryMsg({ text: updated.status === "sent" ? "Sent on retry." : "Still failing. Check the error and the provider settings.", error: updated.status !== "sent" });
      setVersion((v) => v + 1);
    } catch (err) {
      setRetryMsg({ text: err.message, error: true });
    } finally {
      setRetrying("");
    }
  }

  const notifications = loading ? result?.notifications ?? [] : result.notifications ?? [];
  const pagination = loading ? null : result.pagination;
  const error = loading ? "" : result.error;
  const tiles = [
    { key: "total", label: "All messages", value: stats?.total, note: stats ? `${stats.byChannel.email} email · ${stats.byChannel.sms} SMS` : "" },
    { key: "sent", label: "Sent", value: stats?.byStatus.sent },
    { key: "failed", label: "Failed", value: stats?.byStatus.failed, note: "Retry them below" },
    { key: "pending", label: "Sending now", value: stats?.byStatus.pending },
  ];

  return (
    <AdminLayout pageClass="page-applicants page-notifications">
      <header className="topbar">
        <div>
          <h1>Notifications</h1>
          <p className="subtitle">Announcements, renewal reminders and every email and SMS sent</p>
        </div>
        <div className="profile">
          <div className="profile-text">
            <strong>{user?.fullName || "Administrator"}</strong>
            <span>Administrator</span>
          </div>
          <div className="avatar"><UserIcon /></div>
        </div>
      </header>

      <section className="notif-stats" aria-label="Message totals">
        {tiles.map((t) => (
          <div key={t.key} className={`notif-stat ${t.key}`}>
            <span className="notif-stat-label">{t.label}</span>
            <strong className="notif-stat-value">{t.value ?? "–"}</strong>
            {t.note && <span className="notif-stat-note">{t.note}</span>}
          </div>
        ))}
      </section>

      <div className="notice-grid">
        <AnnouncementForm onSent={refreshSoon} />
        <RemindersCard onSent={refreshSoon} />
      </div>

      <section className="table-card" aria-labelledby="history-title">
        <div className="users-head">
          <h2 id="history-title">History</h2>
          <button type="button" className="btn view" onClick={() => setVersion((v) => v + 1)}>Refresh</button>
        </div>
        <div className="toolbar">
          <form className="search recipient-search" role="search" onSubmit={(e) => { e.preventDefault(); update({ recipient: recipientText.trim(), page: 1 }); }}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
            </svg>
            <label htmlFor="recipient-filter" className="sr-only">Filter by recipient email or mobile number (press Enter)</label>
            <input
              id="recipient-filter" type="search" autoComplete="off" spellCheck="false" enterKeyHint="search"
              maxLength={RECIPIENT_MAX} placeholder="Recipient email or number…"
              value={recipientText}
              onChange={(e) => {
                setRecipientDraft({ value: recipient, text: e.target.value });
                if (e.target.value === "") update({ recipient: "", page: 1 }, { replace: true });
              }}
            />
          </form>
          <div className="status-select">
            <label htmlFor="channel-filter">Channel</label>
            <select id="channel-filter" value={channel} onChange={(e) => update({ channel: e.target.value, page: 1 })}>
              <option value="">Email and SMS</option>
              <option value="email">Email</option>
              <option value="sms">SMS</option>
            </select>
          </div>
          <div className="filters" role="group" aria-label="Filter by result">
            {STATUS_TABS.map((t) => (
              <button key={t.value || "all"} type="button" aria-pressed={status === t.value}
                className={`filter ${status === t.value ? "active" : ""}`} onClick={() => update({ status: t.value, page: 1 })}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="status-msg error" role="alert">{error}</p>}
        <p className={`status-msg ${retryMsg.error ? "error" : "ok"}`} role={retryMsg.error ? "alert" : "status"}>{retryMsg.text}</p>

        <div className="table-scroll">
          <div className="row head" aria-hidden="true">
            <div>RECIPIENT</div>
            <div>MESSAGE</div>
            <div>SENT</div>
            <div>RESULT</div>
            <div className="right">ACTIONS</div>
          </div>
          {!loading && !error && notifications.length === 0 && (
            <p className="empty">{status || channel || recipient ? "No messages match these filters." : "No messages sent yet."}</p>
          )}
          <ul className="rows" aria-busy={loading}>
            {notifications.map((n) => {
              const { date, time } = splitDateTime(n.createdAt);
              return (
                <li className="row body" key={n.id}>
                  <div className="person-text">
                    <span className={`pill channel-${n.channel}`}>{n.channel === "sms" ? "SMS" : "Email"}</span>
                    <span className="person-name recipient" translate="no">{n.recipient}</span>
                  </div>
                  <div className="message-cell">
                    {n.subject && <strong>{n.subject}</strong>}
                    <span>{n.message}</span>
                    {n.error && <small className="msg-error">Error: {n.error}</small>}
                  </div>
                  <div className="submitted">
                    <span><span className="cell-label">Created </span>{date}</span>
                    <small>{time}{n.attempts > 1 ? ` · ${n.attempts} tries` : ""}</small>
                  </div>
                  <div><span className={`pill notif-${n.status}`}>{capitalize(n.status)}</span></div>
                  <div className="actions">
                    {n.status === "failed" && (
                      <button type="button" className="btn view" disabled={retrying === n.id} onClick={() => retry(n)}>
                        {retrying === n.id ? "Retrying…" : "Retry"}<span className="sr-only"> message to {n.recipient}</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <footer className="table-foot">
          <span role="status">
            {pagination ? `${pagination.total} ${pagination.total === 1 ? "message" : "messages"}` : loading ? "Loading messages…" : ""}
          </span>
          <Pagination page={page} totalPages={pagination?.totalPages} onPage={(p) => update({ page: p })} label="History pages" />
        </footer>
      </section>
    </AdminLayout>
  );
}

