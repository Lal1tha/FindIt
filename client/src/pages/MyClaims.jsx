import { Link } from "react-router-dom";
import Resource from "../components/Resource";
import ClaimList from "../components/ClaimList";
import { useData } from "../services/api";
export default function MyClaims() {
  const state = useData("/claims/my-claims");
  return (
    <div className="mx-auto max-w-3xl">
      <h1>My claims</h1>
      {state.data?.length === 0 ? (
        <div className="panel space-y-4">
          <p>
            You have not submitted any ownership claims yet. Browse found items
            to locate and claim your belongings.
          </p>
          <Link className="primary" to="/found-items">
            Browse Found Items
          </Link>
        </div>
      ) : (
        <Resource state={state}>{(rows) => <ClaimList rows={rows} />}</Resource>
      )}
    </div>
  );
}
