import { useSearchParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import CampusMapFrame from "../../../components/map/CampusMapFrame";
import { LANDMARKS, ruleLabel } from "../../../data/campusMap";
import useParkingMap from "../../../hooks/useParkingMap";
// The guard copy of the admin Campus Parking page: same layout and styles.
import "../../admin/campusparking/AdminCampusParking.css";
import "./GuardParking.css";

const COLUMNS = ["Parking area", "Free", "Taken", "Capacity"];

// "3 of 15 free" pill colour, as on the map (80% taken = almost full).
function areaTone(area) {
  if (!(area.available > 0)) return "full";
  return area.available / area.capacity <= 0.2 ? "almost" : "free";
}

// Real-time campus parking map for gate guards (GET /api/parking/map + /api/parking/live).
// Counts only: guards see free spaces per section and area, not who is parked (admins only).
export default function GuardParking() {
  const { map, sections, gates, updatedAt, state, retry } = useParkingMap();

  // The selected section is kept in the URL (?section=A), like on the admin page.
  const [searchParams, setSearchParams] = useSearchParams();
  const selected = sections.find((s) => s.code === searchParams.get("section")?.toUpperCase());
  const selectedCode = selected?.code ?? null;
  const setSelectedCode = (code) => setSearchParams(code ? { section: code } : {});

  const ready = state === "live" || state === "reconnecting";
  const capacity = sections.reduce((sum, s) => sum + s.capacity, 0);
  const occupied = sections.reduce((sum, s) => sum + s.occupied, 0);
  const fullCount = sections.filter((s) => s.status === "full").length;
  const show = (v) => (ready ? v : "–");

  const summary = [
    { label: "Total spaces", value: show(capacity) },
    { label: "Cars parked", value: show(occupied) },
    { label: "Free spaces", value: show(Math.max(0, capacity - occupied)), tone: "free" },
    { label: "Sections full", value: show(`${fullCount} of ${sections.length}`), tone: fullCount ? "full" : undefined },
  ];

  const areas = selected?.areas ?? [];
  let tableMessage = "No section selected.";
  if (selected && areas.length === 0) tableMessage = "This section has no active parking area yet.";

  return (
    <AdminLayout pageClass="page-parking page-guard-parking">
      <header className="parking-header">
        <h1>Campus Parking</h1>
        <p>real-time parking map</p>
      </header>

      <ul className="parking-summary" aria-label="Parking summary">
        {summary.map((item) => (
          <li key={item.label} className="parking-stat">
            <span className="parking-stat-label">{item.label}</span>
            <strong className={item.tone ? `parking-stat-value is-${item.tone}` : "parking-stat-value"}>{item.value}</strong>
          </li>
        ))}
      </ul>

      <section className="parking-card" aria-labelledby="parking-map-title">
        <div className="parking-card-head">
          <h2 id="parking-map-title">Campus Parking Map</h2>
          <p>Select a section to see its parking areas and free spaces</p>
        </div>
        <CampusMapFrame
          campus={map}
          sections={sections}
          gates={gates}
          landmarks={LANDMARKS}
          selectedCode={selectedCode}
          onSelect={setSelectedCode}
          state={state}
          updatedAt={updatedAt}
          onRetry={retry}
          listLabel="Sections"
        />
      </section>

      <div className="parking-columns">
        <section className="parking-card" aria-labelledby="parking-areas-title">
          <div className="parking-card-head">
            <h2 id="parking-areas-title">
              {selected ? `Parking areas in ${selected.name}` : "Parking Areas"}
            </h2>
            <p>
              {selected
                ? `${selected.available} of ${selected.capacity} spaces free · ${ruleLabel(selected.allowedRoles)}`
                : "Select a section on the map or in the list"}
            </p>
          </div>
          <div className="parking-table-wrap">
            <table className="parking-table">
              <thead>
                <tr>{COLUMNS.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
              </thead>
              <tbody aria-live="polite">
                {areas.length > 0 ? (
                  areas.map((a) => {
                    const tone = areaTone(a);
                    return (
                      <tr key={a.id}>
                        <td>{a.name}</td>
                        <td>
                          <span className={`area-free ${tone}`}>
                            {tone === "full" ? "Full" : `${a.available} free`}
                          </span>
                        </td>
                        <td>{a.occupied}</td>
                        <td>{a.capacity}</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={COLUMNS.length} className="parking-empty">{tableMessage}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="parking-card" aria-labelledby="parking-gates-title">
          <div className="parking-card-head">
            <h2 id="parking-gates-title">Gates</h2>
            <p>Stickers work at every gate</p>
          </div>
          <ul className="parking-gates">
            {gates.map((g) => (
              <li key={g.code}>
                <span className="parking-gate-code" aria-hidden="true">{g.code}</span>
                <span>
                  <strong>{g.name}</strong>
                  <span className="parking-gate-street">{g.street}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AdminLayout>
  );
}
