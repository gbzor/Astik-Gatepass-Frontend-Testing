export function capitalize(text = "") {
  const t = String(text).toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// The API sends dates in UTC (ISO 8601). Show them in campus time (Asia/Manila).
const TZ = "Asia/Manila";

function toDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateTime(value) {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleString("en-PH", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

// "October 27, 2026 • 12:34 PM"
export function formatLongDateTime(value) {
  const d = toDate(value);
  if (!d) return "—";
  const date = d.toLocaleDateString("en-PH", { timeZone: TZ, month: "long", day: "numeric", year: "numeric" });
  const time = d.toLocaleTimeString("en-PH", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
  return `${date} • ${time}`;
}

// "Jun 30, 2027"
export function formatDate(value) {
  const d = toDate(value);
  if (!d) return "—";
  return d.toLocaleDateString("en-PH", { timeZone: TZ, month: "short", day: "numeric", year: "numeric" });
}

// { date: "Nov 2", time: "9:00 PM" } for two-line table cells
export function splitDateTime(value) {
  const d = toDate(value);
  if (!d) return { date: "—", time: "" };
  return {
    date: d.toLocaleDateString("en-PH", { timeZone: TZ, month: "short", day: "numeric" }),
    time: d.toLocaleTimeString("en-PH", { timeZone: TZ, hour: "numeric", minute: "2-digit" }),
  };
}

// 95 -> "1 h 35 min"
export function formatDuration(minutes) {
  if (minutes == null) return "—";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

// Short, readable reference for an application UUID (the first 8 characters, in capitals).
export function shortRef(uuid = "") {
  return String(uuid).slice(0, 8).toUpperCase();
}

// "Toyota Vios" from { make, model }
export function makeModel(vehicle) {
  return [vehicle?.make, vehicle?.model].filter(Boolean).join(" ") || "—";
}

// Sticker application status (backend STICKER_STATUSES) -> label shown to people.
export const APPLICATION_STATUS = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  expired: "Expired",
};

// Vehicle type (backend VEHICLE_TYPES) -> label.
export const VEHICLE_TYPE_LABEL = {
  car: "Car",
  motorcycle: "Motorcycle",
  tricycle: "Tricycle",
  van: "Van",
  other: "Other",
};

// Sticker restriction (backend WEEK_DAYS, ISO order). allowedDays null or [] = every day.
export const WEEK_DAYS = [
  { key: "mon", short: "Mon", label: "Monday" },
  { key: "tue", short: "Tue", label: "Tuesday" },
  { key: "wed", short: "Wed", label: "Wednesday" },
  { key: "thu", short: "Thu", label: "Thursday" },
  { key: "fri", short: "Fri", label: "Friday" },
  { key: "sat", short: "Sat", label: "Saturday" },
  { key: "sun", short: "Sun", label: "Sunday" },
];

// ["mon","tue","wed","thu","fri"] -> "Mon–Fri"; ["mon","wed"] -> "Mon, Wed"; null -> "Every day"
export function formatAllowedDays(days) {
  if (!days?.length || days.length >= 7) return "Every day";
  const idx = WEEK_DAYS.map((d) => d.key);
  const sorted = [...new Set(days)].sort((a, b) => idx.indexOf(a) - idx.indexOf(b));
  const positions = sorted.map((d) => idx.indexOf(d));
  const consecutive = positions.every((p, i) => i === 0 || p === positions[i - 1] + 1);
  const short = (key) => WEEK_DAYS[idx.indexOf(key)]?.short ?? key;
  if (consecutive && sorted.length > 2) return `${short(sorted[0])}–${short(sorted[sorted.length - 1])}`;
  return sorted.map(short).join(", ");
}

// The 4 documents every applicant uploads (backend DOCUMENT_TYPES). Approval needs all of them.
export const DOCUMENTS = [
  { type: "driversLicense", label: "Driver’s License" },
  { type: "officialReceipt", label: "Official Receipt (OR)" },
  { type: "schoolId", label: "School ID" },
  { type: "certificateOfRegistration", label: "Certificate of Registration (COR)" },
];
export const DOCUMENT_MAX_BYTES = 4 * 1024 * 1024; // backend DOCUMENT_MAX_BYTES
const DOCUMENT_MIN_BYTES = 100; // backend DOCUMENT_MIN_BYTES: smaller can't be a real scan or photo
export const DOCUMENT_ACCEPT = "application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png";
const DOCUMENT_MIME = ["application/pdf", "image/jpeg", "image/png"];

// Quick check before uploading (the server checks the real type from the file's bytes).
// Returns an error message, or "" if the file looks fine.
export function checkDocumentFile(file) {
  if (!file) return "Please choose a file.";
  if (file.size === 0) return "This file is empty.";
  if (file.size < DOCUMENT_MIN_BYTES) return "This file is too small to be a scan or photo.";
  if (file.size > DOCUMENT_MAX_BYTES) return `This file is ${formatBytes(file.size)}. Files can be at most 4 MB.`;
  if (file.type && !DOCUMENT_MIME.includes(file.type)) return "Use a PDF, JPG or PNG file.";
  return "";
}

// Document types not uploaded yet for an application (from its `requirements`).
export function missingDocuments(application) {
  return DOCUMENTS.filter(({ type }) => !application?.requirements?.[type]);
}

// 183221 -> "179 KB"
export function formatBytes(bytes) {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// "+639171234567" -> "0917 123 4567" (how people type it)
export function localMobile(e164) {
  const m = /^\+63(9\d{2})(\d{3})(\d{4})$/.exec(e164 ?? "");
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : "";
}

// Where each role lands after signing in.
export function homeFor(role) {
  if (role === "admin") return "/admin/dashboard";
  if (role === "guard") return "/gate";
  return "/dashboard";
}
