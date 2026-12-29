import Custody from "./pages/Custody";
import CentreSettings from "./pages/CentreSettings";
import CentreInfo from "./components/CentreInfo";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import FilterBar from "./components/FilterBar";
import Home from "./pages/Home";
import About from "./pages/About";
import LostItems from "./pages/LostItems";
import FoundItems from "./pages/FoundItems";
import NotFound from "./pages/NotFound";
import Notifications from "./pages/Notifications";
import Favourites from "./pages/Favourites";
import PossibleMatches from "./pages/PossibleMatches";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import ReportLost from "./pages/ReportLost";
import ReportFound from "./pages/ReportFound";
import EditItem from "./pages/EditItem";
import ItemDetails from "./pages/ItemDetails";
import MyReports from "./pages/MyReports";
import MyClaims from "./pages/MyClaims";
import Dashboard from "./pages/Dashboard";
import { lazy, Suspense } from "react";
import LoadingSpinner from "./components/LoadingSpinner";
import ManageItems from "./pages/admin/ManageItems";
import ManageUsers from "./pages/admin/ManageUsers";
import ManageClaims from "./pages/admin/ManageClaims";
import ActivityLogs from "./pages/admin/ActivityLogs";
import { Routes, Route } from "react-router-dom";
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
export default function App() {
  return (
    <>
      <Navbar />
      <main className="wrap">
        <Routes>
          <Route
            path="/collection-centre"
            element={
              <div className="narrow">
                <h1>Collection Centre</h1>
                <CentreInfo full />
              </div>
            }
          />
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/lost-items" element={<LostItems />} />
          <Route path="/found-items" element={<FoundItems />} />
          <Route path="/items/:id" element={<ItemDetails />} />
          <Route path="*" element={<NotFound />} />
          <Route
            path="/search"
            element={
              <>
                <h1>Search reports</h1>
                <FilterBar />
              </>
            }
          />
          <Route element={<ProtectedRoute />}>
            <Route path="/coordinator/:queue?/:id?" element={<Custody />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/report-lost" element={<ReportLost />} />
            <Route path="/report-found" element={<ReportFound />} />
            <Route path="/edit-item/:id" element={<EditItem />} />
            <Route path="/my-reports" element={<MyReports />} />
            <Route path="/my-claims" element={<MyClaims />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/favourites" element={<Favourites />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/matches" element={<PossibleMatches />} />
            <Route element={<AdminRoute />}>
              <Route
                path="/admin"
                element={
                  <Suspense fallback={<LoadingSpinner />}>
                    <AdminDashboard />
                  </Suspense>
                }
              />
              <Route
                path="/admin/custody/:queue?/:id?"
                element={<Custody admin />}
              />
              <Route
                path="/admin/collection-centre"
                element={<CentreSettings />}
              />
              <Route path="/admin/users" element={<ManageUsers />} />
              <Route path="/admin/items" element={<ManageItems />} />
              <Route path="/admin/claims" element={<ManageClaims />} />
              <Route path="/admin/activity-logs" element={<ActivityLogs />} />
            </Route>
          </Route>
        </Routes>
      </main>
      <Footer />
    </>
  );
}
