import { NavLink, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import sealImg from "../../assets/seal.png";
import "./AdminLayout.css";

const icon = (children) => (
  <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const DashboardIcon = () => icon(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>);
const ApplicantsIcon = () => icon(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M16 4.5a3.5 3.5 0 010 7M18.5 14.3c1.9.8 3 2.7 3 5.7" /></>);
const RecordsIcon = () => icon(<><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>);
const ParkingIcon = () => icon(<><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M10 16V8h3a2.5 2.5 0 010 5h-3" /></>);
const ScanIcon = () => icon(<><path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3" /><path d="M7 12h10" /></>);
const UsersIcon = () => icon(<><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.8 3.1-6 7-6s7 2.2 7 6" /><path d="M19 4.5l1 1 2-2" /></>);
const ShieldIcon = () => icon(<><path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6z" /><path d="M9 12l2 2 4-4" /></>);
const BellIcon = () => icon(<><path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 004 0" /></>);
const SignOutIcon = () => icon(<><path d="M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4" /><path d="M16 8l4 4-4 4M20 12H9" /></>);

const ADMIN_LINKS = [
  { to: "/admin/dashboard", label: "Dashboard", Icon: DashboardIcon },
  { to: "/admin/applicants", label: "Applicants", Icon: ApplicantsIcon },
  { to: "/admin/records", label: "Records", Icon: RecordsIcon },
  { to: "/admin/parking", label: "Campus Parking", Icon: ParkingIcon },
  { to: "/admin/guards", label: "Guards", Icon: ShieldIcon },
  { to: "/admin/users", label: "Users", Icon: UsersIcon },
  { to: "/admin/notifications", label: "Notifications", Icon: BellIcon },
];

// Gate guards use the same frame with their own two pages (see App.jsx). Only guards scan stickers.
const GUARD_LINKS = [
  { to: "/gate", label: "Scan Sticker", Icon: ScanIcon, end: true },
  { to: "/gate/parking", label: "Campus Parking", Icon: ParkingIcon },
];

// The admin (and gate guard) pages' frame: sidebar menu + the page.
// `pageClass` scopes each page's CSS. The menu only hides links: the API checks every request.
export default function AdminLayout({ pageClass = "", children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isGuard = user?.role === "guard";
  const links = isGuard ? GUARD_LINKS : ADMIN_LINKS;

  async function handleSignout() {
    try {
      await logout();
    } catch {
      // Signed out on this page even if the server could not be reached.
    }
    // Admins and guards both sign in on the admin login page.
    navigate("/admin/login", { replace: true });
  }

  return (
    <div className="layout">
      <a className="skip-link" href="#main">Skip to main content</a>
      <aside className="admin-sidebar">
        <div className="brand">
          <img src={sealImg} alt="Ateneo de Naga University seal" width="52" height="52" />
          <div className="brand-text">
            <strong>Astik GatePass</strong>
            <span>Campus access</span>
          </div>
        </div>

        <nav className="nav" aria-label={isGuard ? "Gate guard" : "Admin"}>
          {links.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="nav-btn">
              <Icon />{label}
            </NavLink>
          ))}
        </nav>

        <button type="button" className="signout" onClick={handleSignout}>
          <SignOutIcon />Sign out
        </button>
      </aside>

      <main id="main" tabIndex={-1} className={`main ${pageClass}`}>{children}</main>
    </div>
  );
}
