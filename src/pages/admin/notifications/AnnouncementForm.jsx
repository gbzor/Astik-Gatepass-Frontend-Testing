import { useEffect, useId, useRef, useState } from "react";
import { listUsers, sendAnnouncement } from "../../../api";
import { SEARCH_PATTERN } from "../../../components/admin/SearchBox";

// Limits from the API (backend constants.js ANNOUNCEMENT_*); the server checks them again.
const TITLE_MIN = 3;
const TITLE_MAX = 150;
const MESSAGE_MIN = 5;
const MESSAGE_MAX = 2000;
const SELECTED_MAX = 100;
const TARGETS = [
  { value: "all", label: "Everyone (students and faculty)" },
  { value: "student", label: "Students only" },
  { value: "faculty", label: "Faculty only" },
  { value: "selected", label: "Selected people" },
];
const CHANNELS = [
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS (people with a mobile number)" },
];

// Picks up to 100 students/faculty by name, email or ID for target "selected".
function RecipientPicker({ uid, selected, setSelected, error }) {
  const [text, setText] = useState("");
  const [matches, setMatches] = useState([]);
  const [state, setState] = useState("idle"); // idle | loading | error
  const timer = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  function onType(e) {
    const value = e.target.value;
    setText(value);
    clearTimeout(timer.current);
    if (value.trim().length < 2 || !SEARCH_PATTERN.test(value)) {
      setMatches([]);
      return;
    }
    timer.current = setTimeout(() => {
      setState("loading");
      listUsers({ q: value.trim(), status: "active", limit: 8 })
        .then(({ users }) => {
          setMatches(users.filter((u) => u.role === "student" || u.role === "faculty"));
          setState("idle");
        })
        .catch(() => setState("error"));
    }, 300);
  }

  const add = (u) => {
    if (selected.length >= SELECTED_MAX || selected.some((s) => s.id === u.id)) return;
    setSelected([...selected, u]);
  };
  const remove = (id) => setSelected(selected.filter((s) => s.id !== id));

  return (
    <div className="rd-field">
      <label htmlFor={`${uid}-who`}>Find people</label>
      <input
        id={`${uid}-who`}
        data-field="userIds"
        type="search"
        autoComplete="off"
        spellCheck="false"
        maxLength={100}
        placeholder="Name, email or ID number…"
        value={text}
        onChange={onType}
        aria-describedby={`${uid}-who-hint${error ? ` ${uid}-userIds-error` : ""}`}
        aria-invalid={error ? true : undefined}
      />
      <p className="rd-hint" id={`${uid}-who-hint`}>
        {selected.length} of {SELECTED_MAX} selected. Only active students and faculty are listed.
      </p>
      {error && <p className="rd-field-error" id={`${uid}-userIds-error`}>{error}</p>}
      {state === "error" && <p className="rd-field-error" role="alert">Could not search. Try again.</p>}
      {matches.length > 0 && (
        <ul className="picker-results" aria-label="Matching people">
          {matches.map((u) => {
            const picked = selected.some((s) => s.id === u.id);
            return (
              <li key={u.id}>
                <span>
                  <strong>{u.firstName} {u.lastName}</strong>
                  <small>{u.email}</small>
                </span>
                <button type="button" className="rd-link" disabled={picked} onClick={() => add(u)}>
                  {picked ? "Added" : "Add"}<span className="sr-only"> {u.firstName} {u.lastName}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {selected.length > 0 && (
        <ul className="picker-chips" aria-label="Selected people">
          {selected.map((u) => (
            <li key={u.id}>
              {u.firstName} {u.lastName}
              <button type="button" onClick={() => remove(u.id)} aria-label={`Remove ${u.firstName} ${u.lastName}`}>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// POST /notifications/announcements. The API answers 202 at once and sends in the background,
// so success here means "started", not "delivered": the history below shows each result.
export default function AnnouncementForm({ onSent }) {
  const uid = useId();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState("all");
  const [channels, setChannels] = useState(["email", "sms"]);
  const [selected, setSelected] = useState([]);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [sending, setSending] = useState(false);

  // Warn before closing or reloading the tab while a written announcement is unsent.
  const unsent = title.trim() !== "" || message.trim() !== "";
  useEffect(() => {
    if (!unsent) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsent]);

  function validate() {
    const errs = {};
    const t = title.trim().length;
    const m = message.trim().length;
    if (t < TITLE_MIN || t > TITLE_MAX) errs.title = `Write ${TITLE_MIN}–${TITLE_MAX} characters.`;
    if (m < MESSAGE_MIN || m > MESSAGE_MAX) errs.message = `Write ${MESSAGE_MIN}–${MESSAGE_MAX} characters.`;
    if (channels.length === 0) errs.channels = "Tick at least one way to send it.";
    if (target === "selected" && selected.length === 0) errs.userIds = "Add at least one person.";
    return errs;
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setDone("");
    const form = e.currentTarget;
    const errs = validate();
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) {
      form.querySelector(`[data-field="${first}"]`)?.focus();
      return;
    }
    setSending(true);
    try {
      const result = await sendAnnouncement({
        title: title.trim(),
        message: message.trim(),
        target,
        channels,
        ...(target === "selected" && { userIds: selected.map((u) => u.id) }),
      });
      const n = result.totalRecipients;
      setDone(`Sending to ${n} ${n === 1 ? "person" : "people"}. Results appear in the history below.`);
      setTitle("");
      setMessage("");
      setSelected([]);
      onSent?.();
    } catch (err) {
      setErrors(typeof err.fieldErrors === "function" ? err.fieldErrors() : {});
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  const describe = (name, hint) => [hint, errors[name] ? `${uid}-${name}-error` : null].filter(Boolean).join(" ") || undefined;
  const fieldError = (name) => (errors[name] ? <p className="rd-field-error" id={`${uid}-${name}-error`}>{errors[name]}</p> : null);

  return (
    <form className="notice-card" onSubmit={submit} noValidate aria-labelledby={`${uid}-title-h`}>
      <h2 id={`${uid}-title-h`}>Send an announcement</h2>
      {error && <p className="rd-error" role="alert">{error}</p>}
      <p className="sr-only" role="status" aria-live="polite">{done}</p>
      {done && <p className="rd-ok" aria-hidden="true">{done}</p>}

      <div className="rd-field">
        <label htmlFor={`${uid}-title`}>Title</label>
        <input
          id={`${uid}-title`} data-field="title" maxLength={TITLE_MAX} autoComplete="off"
          placeholder="Gate 2 closed on Friday" value={title} onChange={(e) => setTitle(e.target.value)}
          aria-invalid={errors.title ? true : undefined} aria-describedby={describe("title")}
        />
        {fieldError("title")}
      </div>

      <div className="rd-field">
        <label htmlFor={`${uid}-msg`}>Message</label>
        <textarea
          id={`${uid}-msg`} data-field="message" rows={5} maxLength={MESSAGE_MAX}
          placeholder="Use Gate 1 or Gate 3 while the road works continue."
          value={message} onChange={(e) => setMessage(e.target.value)}
          aria-invalid={errors.message ? true : undefined} aria-describedby={describe("message", `${uid}-msg-hint`)}
        />
        <p className="rd-hint rd-count-row" id={`${uid}-msg-hint`}>
          <span>SMS is shortened to fit one text.</span>
          <span className="rd-count">{message.length} / {MESSAGE_MAX}</span>
        </p>
        {fieldError("message")}
      </div>

      <fieldset className="rd-days">
        <legend>Send to</legend>
        <div className="choice-list">
          {TARGETS.map((t) => (
            <label key={t.value} className="choice">
              <input type="radio" name={`${uid}-target`} value={t.value} checked={target === t.value}
                onChange={() => setTarget(t.value)} />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>

      {target === "selected" && (
        <RecipientPicker uid={uid} selected={selected} setSelected={setSelected} error={errors.userIds} />
      )}

      <fieldset className="rd-days" aria-describedby={errors.channels ? `${uid}-channels-error` : undefined}>
        <legend>Send by</legend>
        <div className="choice-list">
          {CHANNELS.map((c, i) => (
            <label key={c.value} className="choice">
              <input
                type="checkbox" data-field={i === 0 ? "channels" : undefined}
                checked={channels.includes(c.value)}
                onChange={() => setChannels((prev) => (prev.includes(c.value) ? prev.filter((x) => x !== c.value) : [...prev, c.value]))}
              />
              {c.label}
            </label>
          ))}
        </div>
        {fieldError("channels")}
      </fieldset>

      <div className="notice-actions">
        <button type="submit" className="rd-btn primary" disabled={sending}>{sending ? "Sending…" : "Send announcement"}</button>
      </div>
    </form>
  );
}
