import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { base, imageURL, useData } from "../services/api";
import { formatDate } from "../utils/formatDate";
import Resource from "./Resource";
import StatusBadge from "./StatusBadge";
import Handover, { Receipt } from "./Handover";

function ClaimHistory({ events = [] }) {
  const history = events.filter(e => /^Claim (submitted|approved|rejected)$/i.test(e.action));
  if (!history.length) return null;
  return (
    <details className="panel">
      <summary className="accent cursor-pointer">Claim history ({history.length} events)</summary>
      <p className="my-3">Recorded activity for this item, including competing claims where logged.</p>
      <table className="w-full text-left text-sm">
        <thead><tr><th>Activity</th><th>Recorded by</th><th>Date</th></tr></thead>
        <tbody>{history.map((e, index) => (
          <tr className="border-t" key={index}>
            <td className="py-3 pr-2">{e.description || e.action}</td>
            <td className="pr-2">{e.name || "Unknown"}</td>
            <td>{formatDate(e.created_at)}</td>
          </tr>
        ))}</tbody>
      </table>
    </details>
  );
}

function Proof({ claim: c, row }) {
  return (
    <div className="panel space-y-4">
      <div className="row justify-between">
        <h3>Claim #{c.claim_id}</h3>
        <StatusBadge value={c.claim_status} />
      </div>
      <p><strong>{c.name}</strong> &middot; Account #{c.user_id}</p>
      <small>Submitted {formatDate(c.created_at)}</small>
      <div className="rounded-xl bg-amber-50 p-4">
        <strong>Private ownership proof</strong>
        <p className="whitespace-pre-wrap mt-2">{c.proof_description}</p>
        {!!c.evidence && (
          <a className="accent inline-block mt-3" target="_blank" rel="noreferrer"
            href={base + "/coordinator/claims/" + c.claim_id + "/evidence"}>
            Open supporting photograph
          </a>
        )}
      </div>
      {!!c.lost_item_id && (
        <Link className="accent block" to={"/items/" + c.lost_item_id} target="_blank" rel="noreferrer">
          Linked lost report &middot; {c.lost_name || "#" + c.lost_item_id}
        </Link>
      )}
      <Handover key={c.claim_id + c.claim_status} claim={c} row={row} />
    </div>
  );
}

function Record({ row: r, claim }) {
  const state = useData("/items/" + r.item_id);
  return (
    <>
      <h1>{r.item_name}</h1>
      <div className="grid gap-x-6 lg:grid-cols-2 items-start">
        <div>
          <div className="panel space-y-3">
            <div className="row justify-between">
              <strong>{r.reference_id}</strong>
              <StatusBadge value={r.custody_status} />
            </div>
            <Resource state={state}>
              {item => (
                <>
                  {item.image ? (
                    <a href={imageURL(item.image)} target="_blank" rel="noreferrer">
                      <img className="w-full max-h-80 object-contain rounded-xl bg-orange-50"
                        src={imageURL(item.image)} alt={r.item_name} />
                    </a>
                  ) : <small>No photograph provided</small>}
                  <p className="whitespace-pre-wrap">{item.description}</p>
                </>
              )}
            </Resource>
            <p>{r.category_name} &middot; {r.location} &middot; {formatDate(r.item_date)}</p>
            <p>Reported by {r.reporter}</p>
            {r.deposited_at && <p>Received {formatDate(r.deposited_at)} {r.receiver && "by " + r.receiver}</p>}
            {r.storage_location && <p>Storage: {r.storage_location}</p>}
            {r.item_condition && <p>Condition: {r.item_condition}</p>}
            {r.returned_at && <p>Returned {formatDate(r.returned_at)} {r.verified_by_name && "by " + r.verified_by_name}</p>}
          </div>
          <ClaimHistory events={r.events} />
        </div>
        <div>
          {!r.deposited_at && !r.returned_at && (
            <div className="panel">
              {state.data?.mine ? <p>Another coordinator must receive your report.</p> :
                state.data && <Receipt row={r} />}
            </div>
          )}
          {claim && !r.returned_at && !r.collected_at && claim.item_id === r.item_id &&
            !state.data?.mine && state.data && <Proof claim={claim} row={r} />}
          {!claim && !r.returned_at && r.deposited_at && (
            <div className="panel space-y-3">
              <h3>{r.claim_id ? "Approved claim" : "Item received"}</h3>
              <Link className="primary" to={r.claim_id ? "/coordinator/claims/" + r.claim_id :
                "/coordinator/claims?q=" + encodeURIComponent(r.reference_id)}>
                {r.claim_id ? "Review claim #" + r.claim_id : "View claims for this item"}
              </Link>
            </div>
          )}
          {r.returned_at && <div className="panel centreBox">
            <h3>Return complete</h3>
            {r.claimant && <p>Collected by {r.claimant} &middot; Claim #{r.claim_id}</p>}
            <Link className="accent" to="/coordinator/history">View returned items</Link>
          </div>}
        </div>
      </div>
    </>
  );
}

function CustodyRecord({ id, claim }) {
  const state = useData("/coordinator/custody/" + id);
  return <Resource state={state}>{row => <Record row={row} claim={claim} />}</Resource>;
}

export default function DeskRecord({ id, claimView }) {
  const { user } = useAuth();
  const state = useData(claimView && user?.role === "coordinator" ? "/coordinator/claims/" + id : null);
  if (user?.role !== "coordinator") return null;
  if (!claimView) return <CustodyRecord id={id} />;
  return (
    <Resource state={state}>
      {claim => claim.user_id === user.user_id || claim.returned_at ? null :
        <CustodyRecord id={claim.item_id} claim={claim} />}
    </Resource>
  );
}
