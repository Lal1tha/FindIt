import { createContext, useContext, useEffect, useState } from "react";
import { request, act } from "../services/api";
import { useNavigate } from "react-router-dom";
const Context = createContext(null);
export const useAuth = () => useContext(Context);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined),
    navigate = useNavigate();
  useEffect(() => {
    request("/auth/me")
      .then(setUser)
      .catch(() => setUser(null));
    function expire() {
      setUser(null);
      navigate("/login");
    }
    window.addEventListener("expired", expire);
    return () => window.removeEventListener("expired", expire);
  }, []);
  async function logout() {
    if (await act("/auth/logout", "post", {}, "Signed out")) {
      setUser(null);
      navigate("/");
    }
  }
  return (
    <Context.Provider value={{ user, setUser, logout }}>
      {children}
    </Context.Provider>
  );
}
