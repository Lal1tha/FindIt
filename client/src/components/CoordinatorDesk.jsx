import { Link, NavLink, Navigate, useSearchParams } from "react-router-dom";
import { Inbox, PackageCheck, ClipboardList, HandHeart, CircleCheck, ArrowUpRight } from "lucide-react";
import { useData } from "../services/api";
import { formatDate } from "../utils/formatDate";
import { actionablePending } from "../utils/collection";
import Resource from "./Resource";
import EmptyState from "./EmptyState";
import Pagination from "./Pagination";
import DeskRecord from "./DeskRecord";

const sections = [
  ["deposits", "Items Awaiting Deposit", Inbox],
  ["storage", "Received Items", PackageCheck],
  ["claims", "Manage Claims", ClipboardList],
  ["collections", "Approved Claims", HandHeart],
  ["history", "Returned Items", CircleCheck],
];
const root = "/coordinator/";
const ready = c => c.collection_status === "ready" &&
  c.custody_status === "ready_for_collection" && !c.returned_at;

function Overview() {
  const stats = useData(root + "centre-stats");
  const claims = useData(root + "claims");
  return (
    <>
      <h1>Collection desk</h1>
      <Resource state={stats}>
        {s => (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 my-6">
              {sections.map(([key, title, Icon]) => {
                const value = {
                  deposits: s.awaiting_deposit,
                  storage: Number(s.in_storage) + Number(s.ready_for_collection),
                  claims: s.pending_claims ?? claims.data?.filter(actionablePending).length,
                  collections: claims.data?.filter(c => c.claim_status === "approved" && ready(c)).length,
                  history: s.physical_returns,
                }[key];
                return (
                  <Link key={key} to={root + key}
                    className="rounded-2xl border border-orange-100 bg-orange-50 p-4 hover:border-orange-400">
                    <div className="row justify-between accent"><Icon /><ArrowUpRight size={17} /></div>
                    <strong className="block text-3xl my-3">{value ?? "..."}</strong>
                    <span className="font-semibold">{key === "claims" ? "Pending claims" :
                      key === "collections" ? "Awaiting pickup" : title}</span>
                  </Link>
                );
              })}
            </div>
            {claims.error && <Resource state={claims} />}
            {Number(s.legacy_unverified) > 0 && (
              <Link className="accent" to={root + "deposits?legacy=1"}>
                Older reports without a confirmed receipt ({s.legacy_unverified})
              </Link>
            )}
          </>
        )}
      </Resource>
      <div className="grid md:grid-cols-2 gap-6 mt-8">
        <div><h3>Recent deposit requests</h3><Items queue="deposits" preview /></div>
        <div><h3>Pending review</h3><ClaimRows rows={claims} preview /></div>
      </div>
    </>
  );
}

function ClaimRows({ rows, approved = false, preview = false }) {
  const [params, set] = useSearchParams();
  const term = preview ? "" : params.get("q") || "";
  const subset = rows.data?.filter(c =>
    (approved ? c.claim_status === "approved" : actionablePending(c)) &&
    (preview || [c.name, c.item_name, c.reference_id, "#" + c.claim_id]
      .some(v => v?.toLowerCase().includes(term.trim().toLowerCase()))));
  return (
    <>
      {!preview && (
        <label className="my-5">Find a claim
          <input type="search" placeholder="Name, item, reference or claim number"
            value={term} onChange={e => set({ q: e.target.value }, { replace: true })} />
        </label>
      )}
      <Resource state={{ ...rows, data: subset }}>
        {list => (preview ? list.slice(0, 4) : list).map(c => (
          <Link key={c.claim_id} className="panel block space-y-2 hover:border-orange-400"
            to={root + "claims/" + c.claim_id}>
            <div className="row justify-between">
              <strong>{c.item_name} &middot; #{c.claim_id}</strong>
              <span className={"badge " + c.claim_status}>
                {approved ? ready(c) ? "Approved" : "Approved · On hold" : "Pending"}
              </span>
            </div>
            <p>{c.name} &middot; {c.reference_id}</p>
            <small>Submitted {formatDate(c.created_at)}</small>
          </Link>
        ))}
      </Resource>
    </>
  );
}

function Claims({ approved }) {
  const state = useData(root + "claims");
  return <ClaimRows rows={state} approved={approved} />;
}

function Items({ queue, preview = false }) {
  const [params, set] = useSearchParams();
  const legacy = !preview && queue === "deposits" && params.has("legacy");
  const query = new URLSearchParams({ queue: legacy ? "all" : queue });
  if (legacy) query.set("status", "legacy_unverified");
  if (!preview) for (const key of ["q", "page"])
    if (params.get(key)) query.set(key, params.get(key));
  const state = useData(root + "custody?" + query);
  return (
    <>
      {!preview && (
        <>
          {queue === "deposits" && <Link className="accent" to={legacy ? root + queue : "?legacy=1"}>
            {legacy ? "Back to new reports" : "View older unconfirmed reports"}
          </Link>}
          <form className="row my-5" key={params.toString()} onSubmit={e => {
            e.preventDefault();
            set({ ...(legacy ? { legacy: "1" } : {}), q: e.currentTarget.elements.q.value.trim() });
          }}>
            <input className="flex-1" aria-label="Find item" type="search" name="q"
              defaultValue={params.get("q") || ""} placeholder="Item or reference" />
            <button className="primary">Search</button>
          </form>
        </>
      )}
      <Resource state={state}>
        {({ rows, total }) => !rows.length ? <EmptyState message="No items in this list." /> : (
          <>
            {(preview ? rows.slice(0, 4) : rows).map(r => (
              <Link className="panel block space-y-2 hover:border-orange-400" key={r.item_id}
                to={root + queue + "/" + r.item_id}>
                <div className="row justify-between">
                  <strong>{r.item_name}</strong>
                  <span className={"badge " + r.custody_status}>
                    {({ awaiting_deposit: "Awaiting deposit", legacy_unverified: "Receipt unconfirmed",
                      in_storage: "Received", ready_for_collection: "Approved", returned: "Returned" })[r.custody_status]}
                  </span>
                </div>
                <p>{r.reference_id} &middot; {r.category_name}</p>
                <small>{r.returned_at ? "Returned " + formatDate(r.returned_at) :
                  r.deposited_at ? "Received " + formatDate(r.deposited_at) : "Reported by " + r.reporter}</small>
              </Link>
            ))}
            {!preview && total > 12 && <Pagination total={total} page={Number(params.get("page")) || 1}
              onPage={n => { params.set("page", n); set(params); }} />}
          </>
        )}
      </Resource>
    </>
  );
}

export default function CoordinatorDesk({ queue, id }) {
  const title = sections.find(([key]) => key === queue)?.[1];
  if (queue === "dashboard") return <Overview />;
  if (!title && queue !== "all") return <Navigate to={root + "dashboard"} replace />;
  return (
    <>
      <div className="row deskLinks mb-6">
        {sections.map(([key, label]) => <NavLink key={key} to={root + key}>{label}</NavLink>)}
      </div>
      {id ? <DeskRecord key={queue + "/" + id} id={id} claimView={queue === "claims"} /> : (
        <>
          <h1>{title || "All records"}</h1>
          {["claims", "collections"].includes(queue)
            ? <Claims key={queue} approved={queue === "collections"} />
            : <Items key={queue} queue={queue} />}
        </>
      )}
    </>
  );
}
