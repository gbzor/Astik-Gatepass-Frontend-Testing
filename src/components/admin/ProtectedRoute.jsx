import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../../context/AuthContext";
import { homeFor } from "../../utils";

// Shows the child routes only to signed-in users with one of `roles`.
// This only hides screens: the API checks the session and role on every request.
export default function ProtectedRoute({ roles, loginPath = "/login" }) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <p className="route-loading" role="status">
        Loading…
      </p>
    );
  }
  if (!user) return <Navigate to={loginPath} replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}
