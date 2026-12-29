import { currentInstructions } from "../utils/collection";
import { formatDate } from "../utils/formatDate";
import Resource from "../components/Resource";
import ConfirmDialog from "../components/ConfirmDialog";
import ItemCard from "../components/ItemCard";
import Actions from "../components/Actions";
import { Link } from "react-router-dom";
import { act, useData } from "../services/api";
export default function MyReports() {
  const state = useData("/items/my-reports");
  const info = useData("/collection-centre");
  return (
    <>
      <h1>My reports</h1>
      <Actions />
      <Link className="accent block my-5" to="/matches">
        See possible matches →
      </Link>
      <Resource state={state}>
        {(rows) => (
          <div className="gridCards">
            {rows.map((i) => (
              <ItemCard key={i.item_id} item={i}>
                <p>
                  {i.claim_count} claims {i.locked ? "· Changes locked" : ""}
                </p>
                {i.deposited_at ? (
                  <p>Receipt confirmed · {formatDate(i.deposited_at)}</p>
                ) : (
                  ["legacy_unverified", "awaiting_deposit"].includes(
                    i.custody_status,
                  ) &&
                  i.status !== "closed" && (
                    <>
                      <p>{info.data && (info.data.is_active ? currentInstructions(info.data.deposit_instructions) : "Deposits are paused.")}</p>
                      <Link to="/collection-centre" className="accent">
                        Deposit details →
                      </Link>
                    </>
                  )
                )}
                {!i.deposited_at &&
                  !i.locked &&
                  ["active", "matched"].includes(i.status) && (
                    <div className="row">
                      <Link to={"/edit-item/" + i.item_id}>Edit</Link>
                      <ConfirmDialog
                        label="Close"
                        onConfirm={() => act("/items/" + i.item_id + "/close")}
                      />
                      <ConfirmDialog
                        label="Delete"
                        prompt="Archive this report and hide it from listings?"
                        onConfirm={() => act("/items/" + i.item_id, "delete")}
                      />
                    </div>
                  )}
              </ItemCard>
            ))}
          </div>
        )}
      </Resource>
    </>
  );
}
