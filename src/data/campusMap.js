// Campus parking map data.
//
// The live data comes from the API (hooks/useParkingMap.js):
//   GET /api/parking/map   -> map settings, sections (with boundary + live counts), gates
//   GET /api/parking/live  -> Server-Sent Events: { sections: [...counts], updatedAt }
// CAMPUS is only the outline drawn while the map loads (copied from the backend's
// src/config/constants.js: CAMPUS_MAP). LANDMARKS, STATUS and ruleLabel are used by the frame.
// Sections, gates and counts always come from the API (one source of truth).
//
// Coordinates are [longitude, latitude]. Campus outline: © OpenStreetMap contributors (ODbL).

export const CAMPUS = {
  name: 'Ateneo de Naga University',
  // The area the map shows (backend: CAMPUS_MAP.fitBounds), plus a little room around the edge.
  fitBounds: [[123.18308, 13.62913], [123.18604, 13.63277]],
  boundary: [
    [123.18604, 13.631261], [123.185113, 13.63167], [123.185366, 13.632394], [123.184223, 13.632772],
    [123.18405, 13.632237], [123.18389, 13.632281], [123.183788, 13.632004], [123.183526, 13.631636],
    [123.183479, 13.631493], [123.183476, 13.631215], [123.183086, 13.630413], [123.183078, 13.630375],
    [123.183121, 13.63011], [123.183078, 13.629782], [123.183086, 13.629744], [123.18311, 13.62972],
    [123.183379, 13.629645], [123.183906, 13.629515], [123.184327, 13.629418], [123.18458, 13.629346],
    [123.18493, 13.629192], [123.185062, 13.629134], [123.185148, 13.62929], [123.185111, 13.629315],
    [123.185203, 13.629516], [123.185176, 13.62953], [123.185283, 13.629765], [123.185305, 13.629755],
    [123.185572, 13.630315], [123.185598, 13.630304], [123.18604, 13.631261],
  ],
  attribution: '© OpenStreetMap contributors',
}

// A few landmarks so people can find their way on the frame (from OpenStreetMap).
export const LANDMARKS = [
  // Label positions nudged slightly off the real centres so they don't sit on a section or the campus edge.
  { name: 'Soccer field', location: [123.18466, 13.63228] },
  { name: 'Ignatius Park', location: [123.18438, 13.63098] },
  // The gymnasium is labelled by its building outline (data/campusBuildings.js).
]

// Labels for the backend's section status (PARKING_SECTION_STATUS).
export const STATUS = {
  available: 'Space available',
  almost_full: 'Almost full',
  full: 'Full',
  closed: 'Closed',
}

export const ruleLabel = (roles = []) => (roles.includes('faculty') ? 'Faculty only' : 'Students')
