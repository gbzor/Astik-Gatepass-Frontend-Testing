import { Link, Outlet } from 'react-router'
import StudentLayout from '../../components/student/StudentLayout.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { homeFor } from '../../utils.js'

// Help is public, so people who can't sign in can read it too.
// Students and faculty keep their sidebar; everyone else gets a plain page with a way back.
export default function HelpLayout() {
  const { user, status } = useAuth()

  if (status === 'loading') {
    return (
      <p className="route-loading" role="status">
        Loading…
      </p>
    )
  }
  if (user?.role === 'student' || user?.role === 'faculty') return <StudentLayout />
  return (
    <main className="help-public">
      <div className="student-content">
        <Link className="help-back" to={user ? homeFor(user.role) : '/login'}>
          ← {user ? 'Back to Astik GatePass' : 'Back to sign in'}
        </Link>
        <Outlet />
      </div>
    </main>
  )
}
