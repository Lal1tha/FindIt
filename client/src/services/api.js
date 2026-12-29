import axios from "axios";
import toast from "react-hot-toast";
import { useEffect, useState } from "react";
export const base = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
export const imageURL = (name, type = "items") =>
  name?.startsWith("demo-")
    ? demo["../assets/images/demo/" + name]
    : new URL("/uploads/" + type + "/" + name, base).href;
const demo = import.meta.glob("../assets/images/demo/*.svg", {
  eager: true,
  import: "default",
});
const api = axios.create({
  baseURL: base,
  withCredentials: true,
  timeout: 15000,
});
export const refresh = () => window.dispatchEvent(new Event("reloadData"));
export async function request(url, method = "get", data, silent = false) {
  try {
    const headers = {};
    if (method !== "get")
      headers["X-CSRF-Token"] = (
        await api.get("/auth/csrf-token")
      ).data.data.token;
    const response = await api({ url, method, data, headers });
    if (method !== "get") refresh();
    return response.data.data;
  } catch (e) {
    if (e.response?.status === 401 && url !== "/auth/login")
      window.dispatchEvent(new Event("expired"));
    const message =
      e.response?.data?.message ||
      "Unable to reach FindIt. Check your connection and API server.";
    if (!silent) toast.error(message, { id: message });
    throw Error(message);
  }
}
export function useData(url) {
  const [state, set] = useState({});
  useEffect(() => {
    if (!url) return;
    let count = 0;
    function load() {
      const current = ++count;
      request(url, "get", null, true)
        .then((data) => {
          if (current === count) set({ url, data });
        })
        .catch((e) => {
          if (current === count) set({ url, error: e.message });
        });
    }
    load();
    window.addEventListener("reloadData", load);
    return () => {
      count++;
      window.removeEventListener("reloadData", load);
    };
  }, [url]);
  return state.url === url ? state : {};
}
export async function act(url, method = "patch", data, message = "Saved") {
  try {
    const result = await request(url, method, data);
    toast.success(message);
    return result ?? true;
  } catch {
    return false;
  }
}
