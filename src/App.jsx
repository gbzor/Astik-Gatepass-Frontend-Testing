import { BrowserRouter, Routes, Route, Navigate } from "react-router";
import StudentLayout from "./components/student/StudentLayout";
import Dashboard from "./pages/student/dashboard/Dashboard";
import VehicleRegistration from "./pages/student/vehicle-registration/VehicleRegistration";
import MyStickers from "./pages/student/my-stickers/MyStickers";
import CampusParking from "./pages/student/campus-parking/CampusParking";
import ApplicationStatus from "./pages/student/application-status/ApplicationStatus";
import Profile from "./pages/student/profile/Profile";
import ParkingHistory from "./pages/student/parking-history/ParkingHistory";
import HelpLayout from "./pages/help/HelpLayout";
import Help from "./pages/help/Help";
import Home from "./pages/Home";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/admin/ProtectedRoute";
import AdminLogin from "./pages/admin/login/AdminLogin";
import AdminDashboard from "./pages/admin/dashboard/AdminDashboard";
import AdminApplicants from "./pages/admin/applicants/AdminApplicants";
import AdminApplicantDetails from "./pages/admin/applicants/AdminApplicantDetails";
import AdminRecords from "./pages/admin/records/AdminRecords";
import AdminRecordDetails from "./pages/admin/records/AdminRecordDetails";
import AdminCampusParking from "./pages/admin/campusparking/AdminCampusParking";
import AdminUsers from "./pages/admin/users/AdminUsers";
import AdminGuards from "./pages/admin/guards/AdminGuards";
import AdminNotifications from "./pages/admin/notifications/AdminNotifications";
import GuardScan from "./pages/guard/scan/GuardScan";
import GuardParking from "./pages/guard/parking/GuardParking";

// Roles (backend config/constants.js: ROLE)
const MEMBERS = ["student", "faculty"];

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register key="student" role="student" />} />
          <Route path="/register/faculty" element={<Register key="faculty" role="faculty" />} />
          <Route path="/status" element={<Home />} />
          {/* Public help (added by the users frontend developer) */}
          <Route element={<HelpLayout />}>
            <Route path="/help" element={<Help />} />
          </Route>

          {/* Students and faculty */}
          <Route element={<ProtectedRoute roles={MEMBERS} />}>
            <Route element={<StudentLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/vehicle-registration" element={<VehicleRegistration />} />
              <Route path="/application-status" element={<ApplicationStatus />} />
              <Route path="/my-stickers" element={<MyStickers />} />
              {/* User pages (added by the users frontend developer) */}
              <Route path="/profile" element={<Profile />} />
              <Route path="/parking-history" element={<ParkingHistory />} />
            </Route>
          </Route>

          {/* The live map for members (guards have their own at /gate/parking) */}
          <Route element={<ProtectedRoute roles={MEMBERS} />}>
            <Route element={<StudentLayout />}>
              <Route path="/campus-parking" element={<CampusParking />} />
            </Route>
          </Route>

          {/* Gate guards (pages/guard): the same frame and look as the admin pages.
              Only guards scan stickers; a sticker works at every gate. */}
          <Route element={<ProtectedRoute roles={["guard"]} loginPath="/admin/login" />}>
            <Route path="/gate" element={<GuardScan />} />
            <Route path="/gate/parking" element={<GuardParking />} />
          </Route>

          {/* Admin */}
          <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route element={<ProtectedRoute roles={["admin"]} loginPath="/admin/login" />}>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/applicants" element={<AdminApplicants />} />
            <Route path="/admin/applicants/:id" element={<AdminApplicantDetails />} />
            <Route path="/admin/records" element={<AdminRecords />} />
            <Route path="/admin/records/:id" element={<AdminRecordDetails />} />
            <Route path="/admin/parking" element={<AdminCampusParking />} />
            <Route path="/admin/guards" element={<AdminGuards />} />
            {/* Admin pages (added by the admin/guard frontend developer) */}
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/notifications" element={<AdminNotifications />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
