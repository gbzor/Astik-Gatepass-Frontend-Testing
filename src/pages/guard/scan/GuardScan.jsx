import { useCallback, useEffect, useRef, useState } from "react";
import AdminLayout from "../../../components/admin/AdminLayout";
import { initials } from "../../../components/admin/avatar";
import { useAuth } from "../../../context/AuthContext";
import { getParkingMap, recordEntry, recordExit, scanVehicle } from "../../../api";
import { capitalize, formatDate, formatDateTime, formatDuration, VEHICLE_TYPE_LABEL } from "../../../utils";
import QrCamera from "./QrCamera";
import { cameraSupported } from "./camera";
import "./GuardScan.css";

// The gate this device is at (optional). Not personal data, so it may stay in localStorage.
const GATE_KEY = "astik_gate_code";
// Plate rule of the API (3–15 letters, numbers, spaces or hyphens).
const PLATE_RE = /^[A-Za-z0-9 -]{3,15}$/;

function readStoredGate() {
  try {
    return localStorage.getItem(GATE_KEY) || "";
  } catch {
    return "";
  }
}

function storeGate(code) {
  try {
    if (code) localStorage.setItem(GATE_KEY, code);
    else localStorage.removeItem(GATE_KEY);
  } catch {
    // Private mode: the gate is simply not remembered.
  }
}

// Suggested area first, then the others in the API's order (space first, nearest first).
function orderAreas(scan) {
  const areas = scan.areas ?? [];
  const suggested = scan.suggestedArea;
  if (!suggested) return areas;
  return [suggested, ...areas.filter((a) => a.id !== suggested.id)];
}

function firstFreeArea(areas) {
  return areas.find((a) => a.available > 0)?.id ?? "";
}

// "6 of 8 free" pill colour: same thresholds as the map (80% taken = almost full).
function areaTone(area) {
  if (!(area.available > 0)) return "full";
  return area.available / area.capacity <= 0.2 ? "almost" : "free";
}

// What the scan means, in the words of the admin pages' status pills.
const VERDICT = {
  enter: { pill: "Cleared for entry", tone: "approved", hint: "Check that the car matches, then choose the parking area the driver wants." },
  exit: { pill: "Parked inside", tone: "parked", hint: "This car is leaving campus: record its exit." },
  refuse: { pill: "Not allowed", tone: "rejected", hint: "" },
};

const Svg = ({ children, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const UserIcon = () => <Svg size={20}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></Svg>;
const SearchIcon = () => <Svg size={17}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></Svg>;
const CheckIcon = () => <Svg><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
const ExitIcon = () => <Svg><path d="M14 4h5a1 1 0 011 1v14a1 1 0 01-1 1h-5" /><path d="M9 8l-4 4 4 4M5 12h11" /></Svg>;
const CameraIcon = () => <Svg><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></Svg>;
const ScanIcon = () => <Svg size={26}><path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3" /><path d="M7 12h10" /></Svg>;

// Guards only: scan a campus sticker at any gate (or type the plate), check the car,
// pick the parking area the driver wants, then record the entry (or the exit).
// The scan saves nothing; the API checks every rule again when the entry is recorded.
export default function GuardScan() {
  const { user } = useAuth();
  const [gates, setGates] = useState([]);
  const [storedGate, setStoredGate] = useState(readStoredGate);
  const [mode, setMode] = useState("qr"); // "qr" | "plate"
  const [qrText, setQrText] = useState("");
  const [plateText, setPlateText] = useState("");
  const [inputError, setInputError] = useState("");
  const [checking, setChecking] = useState(false);
  const [scan, setScan] = useState(null); // { result, identifier, areas }
  const [areaId, setAreaId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [round, setRound] = useState(0); // a new car: focus the input again
  const inputRef = useRef(null);
  const showCamera = cameraSupported();

  // The gate list is only for the optional "Your gate" choice: a sticker works at every gate.
  const fetchGates = useCallback(() => {
    getParkingMap()
      .then((data) => setGates(data.gates ?? []))
      .catch(() => setGates([]));
  }, []);

  useEffect(() => {
    fetchGates();
  }, [fetchGates]);

  // An old saved gate that no longer exists is ignored.
  const gateCode = gates.some((g) => g.code === storedGate) ? storedGate : "";
  const gateBody = gateCode ? { gateCode } : {};

  // Desktops with a USB scanner: keep the cursor in the input. Not on phones, where it
  // would open the on-screen keyboard over the page.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  }, [mode, round]);

  function chooseGate(code) {
    setStoredGate(code);
    storeGate(code);
  }

  function switchMode(next) {
    setMode(next);
    setInputError("");
    setCameraOpen(false);
  }

  function nextCar(message = "") {
    setScan(null);
    setAreaId("");
    setQrText("");
    setPlateText("");
    setInputError("");
    setError("");
    setSuccess(message);
    setRound((r) => r + 1);
  }

  async function check(e, scannedText) {
    e?.preventDefault();
    setError("");
    setSuccess("");
    setInputError("");

    let identifier;
    if (scannedText !== undefined || mode === "qr") {
      // Sent exactly as read (only stray spaces or a scanner's Enter removed).
      const qrCode = (scannedText ?? qrText).trim();
      if (!qrCode) {
        setInputError("Scan the sticker's QR code first.");
        inputRef.current?.focus();
        return;
      }
      identifier = { qrCode };
    } else {
      const plateNumber = plateText.trim().replace(/\s+/g, " ");
      if (!PLATE_RE.test(plateNumber)) {
        setInputError("Type the plate: 3–15 letters, numbers, spaces or hyphens.");
        inputRef.current?.focus();
        return;
      }
      identifier = { plateNumber };
    }

    setChecking(true);
    setScan(null);
    try {
      const result = await scanVehicle({ ...identifier, ...gateBody });
      const areas = orderAreas(result);
      setScan({ result, identifier, areas });
      const suggested = result.suggestedArea;
      setAreaId(suggested?.available > 0 ? suggested.id : firstFreeArea(areas));
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  }

  const result = scan?.result;
  const action = result?.action;
  const openRecord = result?.record;
  const vehicle = result?.vehicle ?? openRecord?.vehicle;
  const owner = result?.owner ?? openRecord?.owner;
  const sticker = result?.sticker ?? openRecord?.sticker;
  // Only the three known actions count (an unexpected value from the server shows nothing).
  const verdict = Object.hasOwn(VERDICT, action ?? "") ? VERDICT[action] : null;
  const busy = checking || saving;
  const plate = vehicle?.plateNumber ?? scan?.identifier?.plateNumber ?? "";

  async function saveEntry() {
    if (!areaId) {
      setError("Choose the parking area first.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const record = await recordEntry({ ...scan.identifier, parkingAreaId: areaId, ...gateBody });
      const area = record?.parkingArea?.name ?? scan.areas.find((a) => a.id === areaId)?.name ?? "";
      nextCar(`Entry recorded: ${record?.vehicle?.plateNumber ?? plate} parks at ${area}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveExit() {
    setSaving(true);
    setError("");
    try {
      const record = await recordExit({ ...scan.identifier, ...gateBody });
      nextCar(`Exit recorded: ${record?.vehicle?.plateNumber ?? plate} (parked ${formatDuration(record?.durationMinutes)}).`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function handleCameraResult(text) {
    setCameraOpen(false);
    setQrText(text);
    check(undefined, text);
  }

  const name = owner?.fullName || "Unknown owner";

  return (
    <AdminLayout pageClass="page-guard-scan">
      <header className="topbar">
        <div>
          <h1>Scan Sticker</h1>
          <p className="subtitle">Scan a campus sticker at any gate, then choose where the car parks</p>
        </div>

        <div className="profile">
          <div className="profile-text">
            <strong>{user?.fullName || "Guard"}</strong>
            <span>Gate Guard</span>
          </div>
          <div className="avatar"><UserIcon /></div>
        </div>
      </header>

      <div className="scan-layout">
        <div className="col-main">
          {/* Scan */}
          <section className="block scan-card" data-icon="scan" aria-labelledby="scan-title">
            <h2 id="scan-title">Campus Sticker</h2>

            <div className="filters" role="group" aria-label="How to identify the car">
              <button type="button" className={`filter ${mode === "qr" ? "active" : ""}`} aria-pressed={mode === "qr"} onClick={() => switchMode("qr")}>
                Scan QR Code
              </button>
              <button type="button" className={`filter ${mode === "plate" ? "active" : ""}`} aria-pressed={mode === "plate"} onClick={() => switchMode("plate")}>
                Type Plate
              </button>
            </div>

            <form className="scan-form" onSubmit={check} noValidate>
              <label className="label" htmlFor={mode === "qr" ? "scan-qr" : "scan-plate"}>
                {mode === "qr" ? "Sticker QR code" : "Plate no."}
              </label>
              <div className="search">
                <SearchIcon />
                {mode === "qr" ? (
                  <input
                    key="qr"
                    id="scan-qr"
                    ref={inputRef}
                    value={qrText}
                    onChange={(e) => setQrText(e.target.value)}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck="false"
                    enterKeyHint="go"
                    placeholder="Scan with the scanner or camera…"
                    aria-invalid={Boolean(inputError) || undefined}
                    aria-describedby="scan-hint scan-error"
                  />
                ) : (
                  <input
                    key="plate"
                    id="scan-plate"
                    ref={inputRef}
                    className="plate-input"
                    value={plateText}
                    onChange={(e) => setPlateText(e.target.value.toUpperCase())}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck="false"
                    enterKeyHint="go"
                    maxLength={15}
                    placeholder="ABC 1234"
                    aria-invalid={Boolean(inputError) || undefined}
                    aria-describedby="scan-hint scan-error"
                  />
                )}
              </div>
              <p className="hint" id="scan-hint">
                {mode === "qr"
                  ? "Stickers work at every gate. A typed sticker number is not accepted."
                  : "Read it from the real plate, e.g. when the QR code is damaged."}
              </p>
              <p className="field-error" id="scan-error">{inputError}</p>

              {gates.length > 0 && (
                <div className="gate-field">
                  <label className="label" htmlFor="scan-gate">Your gate (optional)</label>
                  <div className="category-wrap">
                    <select id="scan-gate" className="category" value={gateCode} onChange={(e) => chooseGate(e.target.value)} aria-describedby="scan-gate-hint">
                      <option value="">Not set</option>
                      {gates.map((g) => (
                        <option key={g.code} value={g.code}>{g.name}</option>
                      ))}
                    </select>
                    <svg className="icon-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </div>
                  <p className="hint" id="scan-gate-hint">Only used to suggest the nearest parking area.</p>
                </div>
              )}

              <div className="actions">
                <button type="submit" className="g-btn primary" disabled={busy} aria-controls="scan-result">
                  <SearchIcon />{checking ? "Checking…" : "Check Sticker"}
                </button>
                {mode === "qr" && showCamera && !cameraOpen && (
                  <button type="button" className="g-btn outline" onClick={() => setCameraOpen(true)} disabled={busy}>
                    <CameraIcon />Use Camera
                  </button>
                )}
              </div>
            </form>

            {mode === "qr" && cameraOpen && (
              <QrCamera onResult={handleCameraResult} onClose={() => setCameraOpen(false)} />
            )}
          </section>

          {/* Car and owner */}
          {scan && vehicle && (
            <>
              <section className="block info-card" data-icon="person" aria-labelledby="owner-title">
                <h2 id="owner-title">Owner Information</h2>
                <dl className="grid">
                  <div className="item"><dt className="label">Name</dt><dd className="value">{owner?.fullName || "—"}</dd></div>
                  <div className="item"><dt className="label">ID number</dt><dd className="value">{owner?.schoolId || "—"}</dd></div>
                  <div className="item"><dt className="label">Affiliation</dt><dd className="value">{owner?.role ? owner.role.toUpperCase() : "—"}</dd></div>
                  <div className="item">
                    <dt className="label">Sticker</dt>
                    <dd className="value">
                      {sticker ? `${sticker.stickerNumber} · valid until ${formatDate(sticker.expiresAt)}` : "—"}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="block info-card" data-icon="vehicle" aria-labelledby="vehicle-title">
                <h2 id="vehicle-title">Vehicle Information</h2>
                <dl className="grid">
                  <div className="item"><dt className="label">Vehicle type</dt><dd className="value">{VEHICLE_TYPE_LABEL[vehicle.type] ?? vehicle.type ?? "—"}</dd></div>
                  <div className="item"><dt className="label">Brand</dt><dd className="value">{[vehicle.make, vehicle.model].filter(Boolean).join(" ") || "—"}</dd></div>
                  <div className="item"><dt className="label">Plate no.</dt><dd className="value plate" translate="no">{vehicle.plateNumber}</dd></div>
                  <div className="item"><dt className="label">Color</dt><dd className="value">{vehicle.color || "—"}</dd></div>
                  {action === "exit" && openRecord && (
                    <div className="item wide">
                      <dt className="label">Parked since</dt>
                      <dd className="value">
                        {formatDateTime(openRecord.enteredAt)}
                        {openRecord.parkingArea?.name ? ` · ${openRecord.parkingArea.name}` : ""}
                      </dd>
                    </div>
                  )}
                </dl>
              </section>
            </>
          )}
        </div>

        <div className="col-side" id="scan-result">
          {error && <p className="alert" role="alert">{error}</p>}
          <div className="live" aria-live="polite">
            {success && <p className="success">{success}</p>}
          </div>

          {!scan && (
            <section className="block empty-card" aria-label="Result">
              <div className="empty">
                <span className="empty-icon"><ScanIcon /></span>
                <strong>No sticker scanned yet</strong>
                <span>Scan a campus sticker or type the plate. The car, its owner and the parking areas show up here.</span>
              </div>
            </section>
          )}

          {scan && verdict && (
            <>
              <header className="person">
                <div className="avatar-lg" aria-hidden="true">{initials(name)}</div>
                <div className="person-text">
                  <h2>{name}</h2>
                  <div className="person-meta">
                    {owner?.role && <span className={`pill ${owner.role}`}>{capitalize(owner.role)}</span>}
                    <span translate="no">{plate}</span>
                  </div>
                </div>
                <span className={`status-pill ${verdict.tone}`}>{verdict.pill}</span>
              </header>

              {action === "enter" && (
                <section className="block" data-icon="parking" aria-labelledby="areas-title">
                  <h2 id="areas-title">Parking Area</h2>
                  <p className="hint">{verdict.hint}</p>
                  {scan.areas.length === 0 ? (
                    <p className="hint">No parking area is open for this car.</p>
                  ) : (
                    <fieldset className="areas">
                      <legend className="sr-only">Where the car parks</legend>
                      {scan.areas.map((a) => {
                        const tone = areaTone(a);
                        const suggested = a.id === result.suggestedArea?.id;
                        return (
                          <label key={a.id} className={`area${tone === "full" ? " is-full" : ""}`}>
                            <input
                              type="radio"
                              name="area"
                              value={a.id}
                              checked={areaId === a.id}
                              disabled={tone === "full" || saving}
                              onChange={() => setAreaId(a.id)}
                            />
                            <span className="area-code" aria-hidden="true">{a.section?.code ?? "–"}</span>
                            <span className="area-text">
                              <strong>{a.name}</strong>
                              <span>
                                {a.section?.name ?? "Outside the sections"}
                                {a.distanceFromGateMeters != null && ` · ${Math.round(a.distanceFromGateMeters)} m from your gate`}
                              </span>
                            </span>
                            {suggested && <span className="pill suggested">Suggested</span>}
                            <span className={`pill free-${tone}`}>
                              {tone === "full" ? "Full" : `${a.available} of ${a.capacity} free`}
                            </span>
                          </label>
                        );
                      })}
                    </fieldset>
                  )}
                </section>
              )}

              <section className="block decision" aria-labelledby="decision-title">
                <h2 id="decision-title">Gate decision</h2>
                {action === "refuse" ? (
                  <p className="note warn">{result.reason || "This car may not come in."}</p>
                ) : (
                  <p className="hint">{action === "exit" ? verdict.hint : "Record the entry once the driver has chosen the area."}</p>
                )}
                <div className="decide">
                  {action === "enter" && (
                    <button type="button" className="g-btn approve" onClick={saveEntry} disabled={saving || !areaId}>
                      <CheckIcon />{saving ? "Recording…" : "Record Entry"}
                    </button>
                  )}
                  {action === "exit" && (
                    <button type="button" className="g-btn primary" onClick={saveExit} disabled={saving}>
                      <ExitIcon />{saving ? "Recording…" : "Record Exit"}
                    </button>
                  )}
                  <button type="button" className="g-btn outline" onClick={() => nextCar()} disabled={saving}>
                    Next Car
                  </button>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
