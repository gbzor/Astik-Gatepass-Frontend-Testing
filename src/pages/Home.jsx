import { useEffect, useState } from 'react'
import { getHealth } from '../api.js'

export default function Home() {
  const [status, setStatus] = useState('Checking the server…')

  useEffect(() => {
    getHealth()
      .then((h) => setStatus(`Connected to the server (database: ${h.database}).`))
      .catch((err) =>
        setStatus(
          err.status === 503
            ? 'The server is running, but its database is unreachable.'
            : 'Cannot reach the server right now.',
        ),
      )
  }, [])

  return (
    <main>
      <h1>Astik GatePass</h1>
      <p role="status">{status}</p>
    </main>
  )
}
