import { Link } from "react-router-dom";
import StatusBadge from "./StatusBadge";
import { formatDate } from "../utils/formatDate";

export default function Review({ claim: c }) {
  const returned = c.claim_status === "approved" && c.returned_at;
  return (
    <article className="panel space-y-2">
      <div className="row justify-between">
        <Link className="accent" to={"/items/" + c.item_id}>{c.item_name} &middot; Claim #{c.claim_id}</Link>
        <StatusBadge value={returned ? "returned" : c.claim_status} />
      </div>
      <p>{c.name} &middot; Submitted {formatDate(c.created_at)}</p>
      {c.reviewed_at && <p>Reviewed {formatDate(c.reviewed_at)}</p>}
      {returned && <p>Returned {formatDate(c.returned_at)}</p>}
      {c.reference_id && <Link className="accent inline-block" to={"/admin/custody/all/" + c.item_id}>
        View custody history
      </Link>}
    </article>
  );
}
