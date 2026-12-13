import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import AdminLayout from "../../../components/admin/AdminLayout";
import CampusMapFrame from "../../../components/map/CampusMapFrame";
import { listCurrentParking } from "../../../api";
import { LANDMARKS, ruleLabel } from "../../../data/campusMap";
import useParkingMap from "../../../hooks/useParkingMap";
import { capitalize, formatDateTime, formatDuration } from "../../../utils";
import "./AdminCampusParking.css";

const COLUMNS = ["Plate", "Owner", "Role", "Entered", "Parked for"];
const PAGE_LIMIT = 100; // API maximum per page

// Cars parked in one section right now: GET /api/parking/current?parkingAreaId=… for each of
// the section's areas (admin only). Reloads when the live counts change (`version`).
function useParkedCars(section, version) {
  const [result, setResult] = useState({ key: null, records: [], error: "" });
  const areaIds = (section?.areas ?? []).map((a) => a.id);
  const key = section ? `${section.code}:${areaIds.join(",")}` : null;

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const ids = key.split(":")[1].split(",").filter(Boolean);
    Promise.all(ids.map((parkingAreaId) =>
      listCurrentParking({ parkingAreaId, limit: PAGE_LIMIT, sort: "enteredAt", order: "asc" }, controller.signal)))
      .then((pages) => setResult({ key, records: pages.flatMap((p) => p.records), error: "" }))
      .catch((err) => err.name !== "AbortError" && setResult({ key, records: [], error: err.message }));
    return () => controller.abort();
  }, [key, version]);

  const loading = Boolean(key) && result.key !== key;
  return { records: loading ? [] : result.records, error: loading ? "" : result.error, loading };
}

export default function AdminCampusParking() {
  const { map, sections, gates, updatedAt, state, retry } = useParkingMap();

  // The selected section is kept in the URL (?section=A), so it can be bookmarked and shared.
  const [searchParams, setSearchParams] = useSearchParams();
  const selected = sections.find((s) => s.code === searchParams.get("section")?.toUpperCase());
  const selectedCode = selected?.code ?? null;
  const setSelectedCode = (code) => setSearchParams(code ? { section: code } : {});

  // Refresh the table only when this section's count changes, not on every live event.
  const { records, error, loading } = useParkedCars(selected, selected?.occupied);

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

  let tableMessage = "No section selected.";
  if (selected && loading) tableMessage = "Loading…";
  else if (selected && error) tableMessage = error;
  else if (selected && (selected.areas ?? []).length === 0) tableMessage = "This section has no active parking area yet.";
  else if (selected && records.length === 0) tableMessage = "No cars are parked in this section right now.";

  return (
    <AdminLayout pageClass="page-parking">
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
          <p>Select a section to see the cars parked there</p>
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
        <section className="parking-card" aria-labelledby="parking-vehicles-title">
          <div className="parking-card-head">
            <h2 id="parking-vehicles-title">
              {selected ? `Cars parked in ${selected.name}` : "Cars Parked"}
            </h2>
            <p>
              {selected
                ? `${selected.occupied} of ${selected.capacity} spaces taken · ${ruleLabel(selected.allowedRoles)}`
                : "Select a section on the map or in the list"}
            </p>
          </div>
          <div className="parking-table-wrap">
            <table className="parking-table" aria-busy={loading}>
              <thead>
                <tr>{COLUMNS.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
              </thead>
              <tbody>
                {records.length > 0 ? (
                  records.map((r) => (
                    <tr key={r.id}>
                      <td>{r.vehicle?.plateNumber}</td>
                      <td>{r.owner?.fullName}</td>
                      <td>{capitalize(r.owner?.role)}</td>
                      <td>{formatDateTime(r.enteredAt)}</td>
                      <td>{formatDuration(r.durationMinutes)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={COLUMNS.length} className="parking-empty" role={error ? "alert" : undefined}>
                      {tableMessage}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="parking-card" aria-labelledby="parking-gates-title">
          <div className="parking-card-head">
            <h2 id="parking-gates-title">Gates</h2>
            <p>Guards scan stickers at every gate</p>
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
