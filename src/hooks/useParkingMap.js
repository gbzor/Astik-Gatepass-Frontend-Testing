import { useCallback, useEffect, useState } from 'react'
import { getParkingMap, parkingLiveUrl } from '../api'

// Live campus parking map (backend docs/API.md → "Campus parking map").
//
// 1. GET /api/parking/map once: map settings, section shapes with counts, gates.
// 2. GET /api/parking/live (Server-Sent Events): a `sections` event straight away and again whenever
//    a car enters or exits. Only counts are sent, so they are merged into the shapes from step 1.
//    This replaces polling (polling would hit the rate limit on the shared campus Wi-Fi).
//
// state: 'loading' | 'live' | 'reconnecting' | 'error'
export default function useParkingMap() {
  const [map, setMap] = useState(null)
  const [sections, setSections] = useState([])
  const [gates, setGates] = useState([])
  const [updatedAt, setUpdatedAt] = useState(null)
  const [state, setState] = useState('loading')
  const [attempt, setAttempt] = useState(0)

  const retry = useCallback(() => {
    setState('loading')
    setAttempt((n) => n + 1)
  }, [])

  useEffect(() => {
    let cancelled = false
    let live = null

    getParkingMap()
      .then((data) => {
        if (cancelled) return
        setMap(data.map)
        setSections(data.sections)
        setGates(data.gates)
        setUpdatedAt(data.updatedAt)
        setState('live')

        // Same origin, so the login cookie is sent with the stream request.
        live = new EventSource(parkingLiveUrl, { withCredentials: true })
        live.addEventListener('open', () => !cancelled && setState('live'))
        live.addEventListener('sections', (event) => {
          if (cancelled) return
          let payload
          try {
            payload = JSON.parse(event.data)
          } catch {
            return // ignore a malformed event; the next one will update the map
          }
          const counts = new Map((payload.sections ?? []).map((s) => [s.code, s]))
          setSections((prev) =>
            prev.map((s) => {
              const c = counts.get(s.code)
              return c
                ? { ...s, capacity: c.capacity, occupied: c.occupied, available: c.available, status: c.status, areas: c.areas ?? s.areas }
                : s
            }),
          )
          setUpdatedAt(payload.updatedAt)
          setState('live')
        })
        live.addEventListener('error', () => {
          if (cancelled) return
          // CONNECTING = the browser is retrying by itself. CLOSED = the server refused
          // (signed out → 401, too many open maps → 429): show the error with a Try Again button.
          setState(live.readyState === EventSource.CLOSED ? 'error' : 'reconnecting')
        })
      })
      .catch(() => !cancelled && setState('error'))

    return () => {
      cancelled = true
      live?.close()
    }
  }, [attempt])

  return { map, sections, gates, updatedAt, state, retry }
}
