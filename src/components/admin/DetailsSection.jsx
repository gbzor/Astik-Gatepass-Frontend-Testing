import { DOCUMENTS, formatBytes } from "../../utils";

const NONE = "—";

// A titled card of label/value pairs. `icon` picks the heading icon in the page CSS
// (person, vehicle, sticker, qr). A field with `href` becomes a link (e.g. mailto:).
export function InfoSection({ title, icon, fields, children }) {
  return (
    <section className="block" data-icon={icon}>
      <h2>{title}</h2>
      <dl className="grid">
        {fields.map((f) => (
          <div className="item" key={f.label}>
            <dt className="label">{f.label}</dt>
            <dd className="value">
              {f.value && f.href ? (
                <a className="value-link" href={f.href}>{f.value}</a>
              ) : (
                f.value || NONE
              )}
            </dd>
          </div>
        ))}
      </dl>
      {children}
    </section>
  );
}

// Files the browser may show in a tab. Anything else is only downloaded (never opened as a page).
const VIEWABLE = ["application/pdf", "image/jpeg", "image/png"];

// "View": the API always sends documents as downloads, so fetch the file (with the sign-in
// cookie) and show it from a temporary blob: URL in a new tab.
async function viewDocument(url, tab) {
  try {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) throw new Error(String(res.status));
    const blob = await res.blob();
    const type = blob.type.split(";")[0].trim().toLowerCase();
    if (!VIEWABLE.includes(type)) throw new Error("type");
    const objectUrl = URL.createObjectURL(new Blob([blob], { type }));
    tab.location.href = objectUrl;
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  } catch {
    tab.close();
    window.alert("This document could not be opened. Use Download instead.");
  }
}

function openDocument(url) {
  // Opened right away (inside the click), so pop-up blockers allow it.
  const tab = window.open("", "_blank");
  if (!tab) {
    window.alert("Allow pop-ups for this site to view documents, or use Download.");
    return;
  }
  tab.opener = null;
  viewDocument(url, tab);
}

// "Driver’s License", "Official Receipt", … (the design's names, without "(OR)" / "(COR)")
const shortLabel = (label) => label.replace(/\s*\(.*\)$/, "");

// The 4 required documents of an application (`application.requirements`): View and Download.
export function RequirementsSection({ requirements }) {
  return (
    <section className="block requirements" data-icon="paperclip">
      <h2>Uploaded Requirements</h2>
      <ul className="grid">
        {DOCUMENTS.map(({ type, label }) => {
          const doc = requirements?.[type];
          const name = shortLabel(label);
          return (
            <li className="item" key={type}>
              <span className="req-title">{name}</span>
              {doc ? (
                <>
                  <button type="button" className="req-link" onClick={() => openDocument(doc.url)}>
                    View<span className="sr-only"> {name} (opens in a new tab)</span>
                  </button>
                  <a className="req-link" href={doc.url} download>
                    Download<span className="sr-only"> {name}, {formatBytes(doc.sizeBytes)}</span>
                  </a>
                </>
              ) : (
                <span className="req-missing">Missing</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
