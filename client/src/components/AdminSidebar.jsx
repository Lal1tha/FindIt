import { Link, useLocation } from "react-router-dom";

export default function AdminSidebar() {
  const { pathname, search } = useLocation();
  const current = pathname === "/admin/items" && new URLSearchParams(search).get("view") === "categories"
    ? "items?view=categories" : pathname.split("/")[2] || "";
  return (
    <aside aria-label="Administration">
      {[
        ["Overview", ""],
        ["Users", "users"],
        ["Reports", "items"],
        ["Categories", "items?view=categories"],
        ["Claim history", "claims"],
        ["Custody & returns", "custody/all"],
        ["Centre settings", "collection-centre"],
        ["Activity logs", "activity-logs"],
      ].map(([label, path]) => {
        const active = current === path.split("/")[0];
        return (
          <Link key={path} className={active ? "active font-semibold" : ""}
            aria-current={active ? "page" : undefined} to={path ? "/admin/" + path : "/admin"}>
            {label}
          </Link>
        );
      })}
    </aside>
  );
}
