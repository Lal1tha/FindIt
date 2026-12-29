import AdminSidebar from "../components/AdminSidebar";
import { Outlet, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
export default function AdminRoute() {
  const { user } = useAuth();
  return user?.role === "admin" ? (
    <div className="admin">
      <AdminSidebar />
      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  ) : (
    <Navigate to="/dashboard" replace />
  );
}
