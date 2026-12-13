import { useEffect, useRef, useState } from "react";
import "./AdminList.css";

// Characters the API accepts in `q` (backend docs/API.md "Lists: paging, sorting and search").
export const SEARCH_PATTERN = /^[\p{L}\p{N} @.'_-]*$/u;
const SEARCH_DELAY_MS = 350;

// Search input for the admin lists. Sends the text (after a short pause) only when the API
// would accept it; otherwise shows a hint.
export default function SearchBox({ id, label, placeholder, value, onSearch }) {
  // What the admin is typing. When `value` changes from outside (Back button), the box shows it.
  const [draft, setDraft] = useState({ value, text: value });
  const text = draft.value === value ? draft.text : value;
  const valid = SEARCH_PATTERN.test(text);
  const timer = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  function handleChange(e) {
    const next = e.target.value;
    setDraft({ value, text: next });
    clearTimeout(timer.current);
    if (SEARCH_PATTERN.test(next)) {
      timer.current = setTimeout(() => onSearch(next), SEARCH_DELAY_MS);
    }
  }

  const hintId = `${id}-hint`;
  return (
    <div className="search">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-3.5-3.5" />
      </svg>
      <label htmlFor={id} className="sr-only">{label}</label>
      <input
        id={id}
        type="search"
        placeholder={placeholder}
        autoComplete="off"
        spellCheck="false"
        enterKeyHint="search"
        maxLength={100}
        value={text}
        onChange={handleChange}
        aria-invalid={!valid || undefined}
        aria-describedby={valid ? undefined : hintId}
      />
      {!valid && (
        <p id={hintId} className="search-hint" role="alert">
          Use only letters, numbers, spaces and @ . &apos; _ -
        </p>
      )}
    </div>
  );
}
