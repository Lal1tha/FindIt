import CoordinatorDesk from "../components/CoordinatorDesk";
import {
  Link,
  NavLink,
  Navigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useData } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { formatDate } from "../utils/formatDate";
import Resource from "../components/Resource";
import EmptyState from "../components/EmptyState";
import StatusBadge from "../components/StatusBadge";
import CentreStats from "../components/CentreStats";
import CustodyEntry from "../components/CustodyEntry";
import Pagination from "../components/Pagination";
import Review from "../components/Review";
const queues = {
  deposits: "Receive found item",
  storage: "Manage storage",
  claims: "Review claims",
  collections: "Verify collection",
  history: "Return history",
  all: "All records",
};
function Entries({ rows, base }) {
  return rows.length ? (
    rows.map((r) => (
      <Link
        className="panel block space-y-2"
        key={r.item_id}
        to={base + "/all/" + r.item_id}
      >
        <div className="row justify-between">
          <b>{r.item_name}</b>
          <StatusBadge value={r.custody_status} />
        </div>
        <small>
          {r.reference_id} · {r.category_name}
          {r.claim_id ? " · Claim #" + r.claim_id : ""}
        </small>
        {r.returned_at ? (
          <p>
            Returned {formatDate(r.returned_at)} ·{" "}
            {r.collected_at ? r.verified_by_name : "Historical"}
          </p>
        ) : r.deposited_at ? (
          <p>
            {r.storage_location} · Received {formatDate(r.deposited_at)}
          </p>
        ) : (
          <p>Reported by {r.reporter}</p>
        )}
      </Link>
    ))
  ) : (
    <EmptyState message="No records in this queue." />
  );
}
function Queue({ role, base, queue }) {
  const [params, set] = useSearchParams(),
    filters = new URLSearchParams(params);
  filters.set("queue", queue);
  const state = useData("/" + role + "/custody?" + filters),
    cats = useData("/categories");
  return (
    <>
      <h1>{role === "admin" ? "Custody monitor" : queues[queue]}</h1>
      <form
        key={params.toString()}
        className="panel filters"
        onSubmit={(e) => {
          e.preventDefault();
          set(new URLSearchParams(new FormData(e.currentTarget)));
        }}
      >
        <label>
          Reference, item or claim #
          <input
            name="q"
            defaultValue={params.get("q") || ""}
            placeholder="FI-2026-000001"
          />
        </label>
        <label>
          Category
          <select
            key={cats.data?.length}
            name="category_id"
            defaultValue={params.get("category_id") || ""}
          >
            <option value="">All</option>
            {cats.data?.map((c) => (
              <option key={c.category_id} value={c.category_id}>
                {c.category_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Custody
          <select name="status" defaultValue={params.get("status") || ""}>
            <option value="">All in queue</option>
            {[
              "awaiting_deposit",
              "legacy_unverified",
              "in_storage",
              "ready_for_collection",
              "returned",
            ].map((s) => (
              <option key={s} value={s}>
                {s.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
        {["from", "to"].map((k) => (
          <label key={k}>
            {k} (UTC)
            <input name={k} type="date" defaultValue={params.get(k) || ""} />
          </label>
        ))}
        <div className="row">
          <button className="primary">Search</button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.form.reset();
              set({});
            }}
          >
            Clear
          </button>
        </div>
      </form>
      <Resource state={state}>
        {(data) => (
          <>
            <p>{data.total} records · Select an item for details and history</p>
            <Entries base={base} rows={data.rows} />
            <Pagination
              page={+params.get("page") || 1}
              total={data.total}
              onPage={(n) => {
                params.set("page", n);
                set(params);
              }}
            />
          </>
        )}
      </Resource>
    </>
  );
}
function Detail({ role, id, claims }) {
  const state = useData(
    "/" + role + "/" + (claims ? "claims" : "custody") + "/" + id,
  );
  return (
    <>
      <h1>{claims ? "Review ownership" : "Custody details"}</h1>
      <Resource state={state}>
        {(r) =>
          claims ? (
            <Review claim={r} />
          ) : (
            <CustodyEntry key={id} row={r} role={role} />
          )
        }
      </Resource>
    </>
  );
}
function Reviews() {
  const state = useData("/coordinator/claims");
  return (
    <>
      <h1>Pending claims</h1>
      <Resource state={state}>
        {(rows) => rows.map((c) => <Review key={c.claim_id} claim={c} />)}
      </Resource>
    </>
  );
}
export default function Custody({ admin = false }) {
  const { user } = useAuth(),
    { queue = "dashboard", id } = useParams(),
    base = admin ? "/admin/custody" : "/coordinator";
  if (user?.role !== (admin ? "admin" : "coordinator"))
    return <Navigate to="/dashboard" replace />;
  if (!admin) return <CoordinatorDesk key={user.user_id} queue={queue} id={id} />;
  if (queue !== "dashboard" && !Object.hasOwn(queues, queue))
    return <Navigate to="/" replace />;
  return (
    <>
      <div className="row deskLinks mb-6">
        {Object.entries(queues).map(([k, v]) => (
          <NavLink
            key={k}
            end
            to={admin && k === "claims" ? "/admin/claims" : base + "/" + k}
          >
            {admin
              ? {
                  deposits: "Deposits",
                  storage: "Storage",
                  collections: "Collections",
                }[k] || v
              : v}
          </NavLink>
        ))}
        <Link to="/collection-centre">Centre info</Link>
        <Link to="/profile">Profile</Link>
      </div>
      {queue === "dashboard" ? (
        <CentreStats role="admin" />
      ) : id ? (
        <Detail
          key={queue + id}
          role={user.role}
          id={id}
          claims={queue === "claims"}
        />
      ) : queue === "claims" ? (
        <Reviews />
      ) : (
        <Queue key={queue} role={user.role} base={base} queue={queue} />
      )}
    </>
  );
}
