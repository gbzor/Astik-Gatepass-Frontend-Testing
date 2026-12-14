import { NavLink, Outlet, useNavigate } from 'react-router'
import seal from '../../assets/seal.png'
import { useAuth } from '../../context/AuthContext.jsx'
import './StudentLayout.css'

const MEMBER_ITEMS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/vehicle-registration', label: 'Apply for Car Sticker' },
  { to: '/application-status', label: 'Application Status' },
  { to: '/my-stickers', label: 'My Stickers' },
  { to: '/campus-parking', label: 'Campus Parking' },
  { to: '/parking-history', label: 'Parking History' },
  { to: '/profile', label: 'My Profile' },
  { to: '/help', label: 'Help' },
]

const GUARD_ITEMS = [
  { to: '/gate', label: 'Gate' },
  { to: '/campus-parking', label: 'Campus Parking' },
]

const ROLE_LABELS = { student: 'Student', faculty: 'Faculty', guard: 'Gate guard' }

export default function StudentLayout() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const navItems = user.role === 'guard' ? GUARD_ITEMS : MEMBER_ITEMS

  async function handleSignOut() {
    try {
      await logout()
    } catch {
      // Already signed out on this page, even if the server could not be reached.
    }
    navigate('/login', { replace: true })
  }

  return (
    <div className="student-page">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img className="sidebar-logo" src={seal} alt="" width="56" height="56" />
          <div>
            <p className="sidebar-title">Astik GatePass</p>
            <p className="sidebar-tagline">Secure vehicle access</p>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Main">
          {navItems.map(({ to, label }) => (
            <NavLink key={to} to={to} className="sidebar-link">
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-user">
          <p className="sidebar-name">{user.fullName}</p>
          <p className="sidebar-id">
            {user.schoolId} · {ROLE_LABELS[user.role]}
          </p>
          <button type="button" className="sidebar-signout" onClick={handleSignOut}>
            Sign Out
          </button>
        </div>
      </aside>

      <main className="student-main">
        <div className="student-content">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
