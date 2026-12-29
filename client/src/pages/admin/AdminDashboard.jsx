import { Link } from "react-router-dom";
import { Users, Search, Package, ClipboardList, Store, CircleCheck } from "lucide-react";
import Resource from "../../components/Resource";
import StatCard from "../../components/StatCard";
import { useData } from "../../services/api";

export default function AdminDashboard() {
  const stats = useData("/admin/stats");
  const centre = useData("/admin/centre-stats");
  return (
    <>
      <h1>Campus overview</h1>
      <Resource state={stats}>
        {s => (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              ["Registered users", s.users, Users, "users"],
              ["Lost reports", s.lost, Search, "items?item_type=lost"],
              ["Found reports", s.found, Package, "items?item_type=found"],
              ["Pending claims", s.pending, ClipboardList, "claims?status=pending"],
            ].map(([label, value, icon, path]) => (
              <Link key={path} to={"/admin/" + path}>
                <StatCard label={label} value={value} icon={icon} />
              </Link>
            ))}
            <Resource state={centre}>
              {c => (
                <Link to="/admin/custody/storage?status=in_storage">
                  <StatCard label="Available at centre" value={c.in_storage} icon={Store} />
                </Link>
              )}
            </Resource>
            <Link to="/admin/custody/history">
              <StatCard label="Returned items" value={s.returned} icon={CircleCheck} />
            </Link>
          </div>
        )}
      </Resource>
      <div className="panel space-y-2">
        <h3>Collection centre</h3>
        <p>Available items are in storage and open for claims. Coordinators handle receipt, ownership checks and returns.</p>
        <Link className="accent inline-block" to="/admin/collection-centre">Edit centre information</Link>
      </div>
    </>
  );
}
