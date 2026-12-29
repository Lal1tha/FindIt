import CentreInfo from "../components/CentreInfo";
import EmptyState from "../components/EmptyState";
import { formatDate } from "../utils/formatDate";
function ClaimUpdate({ claim: c, status }) {
  if (status === "returned")
    return <p>Returned on {formatDate(c.returned_at)}</p>;
  if (status === "rejected")
    return (
      <div className="rounded-xl bg-rose-50 p-4">
        <strong>Reason for rejection</strong>
        <p>{c.admin_remarks?.trim() || "No reason was recorded. Contact the centre for details."}</p>
      </div>
    );
  if (status === "pending") {
    if (c.returned_at || ["returned", "ready_for_collection"].includes(c.custody_status))
      return <p>Another claim was approved. This claim is on file and cannot be used for pickup.</p>;
    if (c.custody_status !== "in_storage")
      return <p>The centre has not yet confirmed receipt. Your claim is on file.</p>;
    return (
      <>
        <p>Visit the centre with your campus ID for an in-person ownership check.</p>
        <CentreInfo compact />
      </>
    );
  }
  if (c.collection_status === "revoked")
    return <p>Pickup is on hold. Contact the centre before visiting.</p>;
  if (c.custody_status !== "ready_for_collection" || c.collection_status !== "ready")
    return <p>Your claim is approved. Wait for the centre to confirm pickup.</p>;
  return <CentreInfo purpose="pickup" />;
}

export default function ClaimList({ rows }) {
  if (!rows.length) return <EmptyState />;
  return rows.map(c => {
    const status = c.claim_status === "approved" && c.returned_at
      ? "returned" : c.claim_status;
    return (
      <article key={c.claim_id} className="panel space-y-3 break-words">
        <div className="row justify-between">
          <h3>{c.item_name}</h3>
          <span className={"badge " + status}>{status[0].toUpperCase() + status.slice(1)}</span>
        </div>
        <small>Claim #{c.claim_id} &middot; {c.reference_id} &middot; {formatDate(c.created_at)}</small>
        <ClaimUpdate claim={c} status={status} />
        <details>
          <summary className="accent cursor-pointer">Your ownership proof</summary>
          <p className="mt-2 whitespace-pre-wrap">{c.proof_description}</p>
        </details>
      </article>
    );
  });
}
