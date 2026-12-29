import LoadingSpinner from "../components/LoadingSpinner";
import { Outlet, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
export default function ProtectedRoute() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (user?.must_change_password && pathname !== "/profile")
    return <Navigate to="/profile" replace />;
  return user === undefined ? (
    <LoadingSpinner />
  ) : user ? (
    <Outlet />
  ) : (
    <Navigate to="/login" replace />
  );
}
