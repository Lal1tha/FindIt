import { Link } from "react-router-dom";
import { formatDate } from "../utils/formatDate";
import StatusBadge from "./StatusBadge";
export default function CustodyEntry({ row: r }) {
  return (
    <div className="panel space-y-4">
      <div className="row">
        <StatusBadge value={r.custody_status} />
        <strong>{r.reference_id}</strong>
      </div>
      <h3>
        <Link className="accent" to={"/items/" + r.item_id}>
          {r.item_name} ↗
        </Link>
      </h3>
      <p>
        {r.category_name} · {r.location} · Reported by {r.reporter}
      </p>
      {r.deposited_at && (
        <>
          <p>
            Received by {r.receiver} on {formatDate(r.deposited_at)} ·{" "}
            {r.deposited_by
              ? "From " + r.reporter
              : "Reconciled on site, depositor unknown"}
          </p>
          <p>
            {r.item_condition} · {r.storage_location}
          </p>
          <p>{r.internal_notes}</p>
        </>
      )}
      {r.claim_id && (
        <p>
          Approved claim #{r.claim_id} · {r.claimant}
        </p>
      )}
      {r.returned_at && (
        <p>
          {formatDate(r.returned_at)} ·{" "}
          {r.collected_at
            ? "Campus ID checked and returned by " + r.verified_by_name
            : "Historical return · verification unavailable"}
        </p>
      )}
      <details>
        <summary>Custody and claim history ↓</summary>
        {r.events.map((e, i) => (
          <p className="mt-3" key={i}>
            {formatDate(e.created_at)} · {e.name} · {e.action} · {e.description}
          </p>
        ))}
      </details>
    </div>
  );
}
