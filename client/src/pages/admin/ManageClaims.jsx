import { useSearchParams } from "react-router-dom";
import EmptyState from "../../components/EmptyState";
import Resource from "../../components/Resource";
import Review from "../../components/Review";
import { useData } from "../../services/api";
import { actionablePending } from "../../utils/collection";

export default function ManageClaims() {
  const state = useData("/admin/claims");
  const [params, set] = useSearchParams();
  const status = params.get("status");
  return (
    <>
      <h1>Claim history</h1>
      <label>Claim status
        <select value={status || ""} onChange={e => set(e.target.value ? { status: e.target.value } : {})}>
          <option value="">All claims</option>
          {["pending", "approved", "rejected", "returned"].map(s => <option key={s}>{s}</option>)}
        </select>
      </label>
      <Resource state={state}>
        {list => {
          const rows = list.filter(c => {
            if (!status) return true;
            if (status === "pending") return actionablePending(c);
            return status === (c.claim_status === "approved" && c.returned_at ? "returned" : c.claim_status);
          });
          return rows.length ? rows.map(c => <Review key={c.claim_id} claim={c} />) : <EmptyState />;
        }}
      </Resource>
    </>
  );
}
