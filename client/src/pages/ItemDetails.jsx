import { useState } from "react";
import { available } from "../utils/collection";
import CentreInfo from "../components/CentreInfo";
import Resource from "../components/Resource";
import ItemCard from "../components/ItemCard";
import ClaimForm from "../components/ClaimForm";
import { useParams, Link } from "react-router-dom";
import { useData } from "../services/api";
import { useAuth } from "../context/AuthContext";
function ClaimAction({ item, user }) {
  const [editing, setEditing] = useState(false);
  const eligible = available(item);
  const claims = useData(user && eligible ? "/claims/my-claims" : null);
  if (!eligible) {
    const closed = item.returned_at || ["claimed", "closed"].includes(item.status) ||
      ["returned", "ready_for_collection"].includes(item.custody_status);
    return (
      <div className="panel space-y-3">
        <p>{closed ? "This item is no longer open for claims."
          : "You can claim this item once the centre confirms receipt."}</p>
        <button className="primary" disabled>Claim Item</button>
      </div>
    );
  }
  if (!user) return <Link className="primary my-6" to="/login">Log in to claim</Link>;
  if (claims.data?.some(c => c.item_id === item.item_id))
    return <Link className="primary my-6" to="/my-claims">View my claim</Link>;
  return (
    <div className="my-5">
      <button className={editing ? "outlineBtn" : "primary"}
        aria-expanded={editing} onClick={() => setEditing(!editing)}>
        {editing ? "Cancel" : "Claim Item"}
      </button>
      {editing && <ClaimForm item={item} />}
    </div>
  );
}

export default function ItemDetails() {
  const { id } = useParams(),
    state = useData("/items/" + id),
    { user } = useAuth();
  return (
    <div className="narrow">
      <h1>Item details</h1>
      <Resource state={state}>
        {(i) => (
          <>
            <ItemCard item={i}>
              <p className="whitespace-pre-wrap">{i.description}</p>
            </ItemCard>
            {i.item_type === "found" && (
              <>
                {!!i.mine &&
                  i.custody_status === "awaiting_deposit" &&
                  i.status !== "closed" && (
                    <h3 className="mt-5">
                      Deposit your item with reference {i.reference_id}
                    </h3>
                  )}
                {!!i.mine && !i.deposited_at && i.status !== "closed" && <CentreInfo purpose="deposit" />}
              </>
            )}
            {i.mine ? (
              <Link className="primary my-6" to="/my-reports">
                Manage my reports
              </Link>
            ) : (
              i.item_type === "found" && <ClaimAction key={i.item_id} user={user} item={i} />
            )}
          </>
        )}
      </Resource>
    </div>
  );
}
