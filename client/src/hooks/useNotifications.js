import { useEffect, useState } from "react";
import { request } from "../services/api";
export default function useNotifications() {
  const [notes, set] = useState([]);
  useEffect(() => {
    const load = () =>
      request("/notifications", "get", null, true)
        .then(set)
        .catch(() => {});
    load();
    const timer = setInterval(load, 45000);
    window.addEventListener("reloadData", load);
    return () => {
      clearInterval(timer);
      window.removeEventListener("reloadData", load);
    };
  }, []);
  return notes;
}
