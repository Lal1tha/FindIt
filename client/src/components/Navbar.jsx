import Brand from "../components/Brand";
import NotificationBell from "../components/NotificationBell";
import { useState, useEffect } from "react";
import { useLocation, Link, NavLink } from "react-router-dom";
import { ChevronDown, Menu, X } from "lucide-react";
import { imageURL } from "../services/api";
import { useAuth } from "../context/AuthContext";
import avatar from "../assets/images/default-avatar.svg";
export default function Navbar() {
  const { user, logout } = useAuth(),
    [show, set] = useState(false),
    route = useLocation();
  useEffect(() => {
    set(false);
    document
      .querySelectorAll("header details")
      .forEach((el) => (el.open = false));
    window.scrollTo(0, 0);
  }, [route]);
  return (
    <header>
      <div className="wrap topbar">
        <Brand />
        <nav className={show ? "expanded" : ""}>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/lost-items">Lost Items</NavLink>
          <NavLink to="/found-items">Found Items</NavLink>
          <NavLink to="/collection-centre">Collection Centre</NavLink>
          <NavLink to="/about">About</NavLink>
          {user && (
            <NavLink
              to={
                user.role === "coordinator"
                  ? "/coordinator/dashboard"
                  : "/dashboard"
              }
            >
              Dashboard
            </NavLink>
          )}
        </nav>
        <div className="row ml-auto">
          {user ? (
            <>
              {!user.must_change_password && <NotificationBell />}
              <details>
                <summary aria-label="Profile menu">
                  <img
                    className="avatar"
                    src={
                      user.avatar ? imageURL(user.avatar, "avatars") : avatar
                    }
                    alt="Account"
                  />
                  <ChevronDown size={15} />
                </summary>
                <div className="dropdown">
                  {user.role === "admin" && (
                    <Link to="/admin">Administration</Link>
                  )}
                  <Link to="/profile">Profile</Link>
                  <Link to="/my-reports">My Reports</Link>
                  <Link to="/my-claims">My Claims</Link>
                  <Link to="/matches">Possible Matches</Link>
                  <Link to="/favourites">Favourites</Link>
                  <button onClick={logout}>Logout</button>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link to="/login">Login</Link>
              <Link to="/register" className="primary">
                Register
              </Link>
            </>
          )}
          <button
            aria-label="Toggle navigation"
            className="menu"
            onClick={() => set(!show)}
          >
            {show ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
