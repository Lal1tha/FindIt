import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { act, refresh } from "../services/api";
import { useAuth } from "../context/AuthContext";

function Action({ label, prompt, url, method = "post", payload, destination, children }) {
  const dialog = useRef(null);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();
  if (user?.role !== "coordinator") return null;
  async function confirm(e) {
    const form = e.currentTarget.form;
    dialog.current.close();
    if (locked.current || !form.reportValidity()) return;
    locked.current = true;
    setBusy(true);
    const data = Object.fromEntries(new FormData(form));
    const ok = await act(url, method, payload(data), "Saved");
    if (ok) navigate(destination, { replace: true });
    else {
      refresh();
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <form className="form mt-4" onSubmit={e => {
      e.preventDefault();
      if (!locked.current) dialog.current.showModal();
    }}>
      {children}
      <button className="primary" disabled={busy}>{busy ? "Saving..." : label}</button>
      <dialog ref={dialog} aria-label={label}>
        <h3>{prompt}</h3>
        <div className="row mt-5">
          <button type="button" onClick={() => dialog.current.close()}>Cancel</button>
          <button type="button" className="primary" disabled={busy} onClick={confirm}>Confirm</button>
        </div>
      </dialog>
    </form>
  );
}

export function Receipt({ row }) {
  const [unknown, setUnknown] = useState(false);
  const legacy = row.custody_status === "legacy_unverified";
  if (row.deposited_at || row.returned_at || (!legacy && row.custody_status !== "awaiting_deposit"))
    return null;
  return (
    <Action label="Mark as received" prompt={"Record receipt of " + row.reference_id + " now?"}
      url={"/coordinator/items/" + row.item_id + "/receive"}
      destination={"/coordinator/storage/" + row.item_id}
      payload={fields => ({
        storage_location: fields.storage_location.trim(),
        item_condition: fields.item_condition.trim(),
        physicalMatch: true, reporterPresent: !unknown, alreadyOnSite: unknown,
      })}>
      <h3>Receive item</h3>
      <p>The centre records the date and time when you confirm receipt.</p>
      <label>Storage location (optional)
        <input name="storage_location" placeholder="Shelf A-02" minLength={2} maxLength={80} />
      </label>
      <label>Condition (optional)
        <input name="item_condition" placeholder="Visible wear or damage" minLength={2} maxLength={200} />
      </label>
      {legacy && <label className="flex items-start gap-2">
        <input type="checkbox" checked={unknown} onChange={e => setUnknown(e.target.checked)} />
        The item is already here and the original depositor is unknown.
      </label>}
      <label className="flex items-start gap-2">
        <input key={String(unknown)} type="checkbox" required />
        {unknown ? "I have the matching item at the centre." :
          "I received the matching item from " + row.reporter + " and have it at the centre."}
      </label>
    </Action>
  );
}

function InPerson() {
  return (
    <label className="flex items-start gap-2">
      <input type="checkbox" required />
      I checked the claimant's campus ID in person, compared the ownership proof and have the correct item.
    </label>
  );
}

export default function Handover({ claim: c, row: r }) {
  const { user } = useAuth();
  if (user?.role !== "coordinator" || !c || c.item_id !== r.item_id ||
      c.user_id === user.user_id || c.returned_at || r.returned_at || r.collected_at)
    return null;
  const stored = r.deposited_at && r.custody_status === "in_storage" &&
    c.custody_status === "in_storage" && !r.claim_id && ["active", "matched"].includes(r.status);
  const endpoint = "/coordinator/claims/" + c.claim_id;
  if (c.claim_status === "pending") return (
    <>
      {stored ? (
        <Action label="Approve claim" method="patch" url={endpoint + "/approve"}
          prompt={"Reserve " + r.reference_id + " for " + c.name + " only?"}
          payload={() => ({ campusId: true, proofReviewed: true })}
          destination={"/coordinator/claims/" + c.claim_id}>
          <InPerson />
        </Action>
      ) : <p>Approval requires a confirmed receipt and an available item.</p>}
      <details className="mt-5">
        <summary className="accent cursor-pointer">Reject claim</summary>
        <Action label="Reject claim" method="patch" url={endpoint + "/reject"}
          prompt={"Reject claim #" + c.claim_id + " and share the reason with " + c.name + "?"}
          payload={fields => ({ admin_remarks: fields.reason.trim() })}
          destination="/coordinator/claims">
          <label>Reason shown to the claimant
            <textarea name="reason" required minLength={3} maxLength={1000}
              onChange={e => e.target.setCustomValidity(e.target.value.trim().length < 3 ? "Enter a reason." : "")} />
          </label>
        </Action>
      </details>
    </>
  );
  if (c.claim_status !== "approved" || c.claim_id !== r.claim_id ||
      !r.deposited_at || r.status !== "claimed" ||
      [c, r].some(x => x.collection_status !== "ready" || x.custody_status !== "ready_for_collection"))
    return <p>Pickup is on hold. Check the receipt and approval before releasing this item.</p>;
  return (
    <Action label="Mark as returned"
      prompt={"Confirm " + c.name + " received " + r.reference_id + "? This closes the report."}
      url={"/coordinator/collections/" + c.claim_id + "/complete"}
      payload={() => ({ campusId: true, proofReviewed: true, handedOver: true })}
      destination={"/coordinator/history/" + r.item_id}>
      <h3>Physical handover</h3>
      <p>Match the campus ID and ownership proof to {c.name}. Check the item against the report before handing it over.</p>
      <label className="flex items-start gap-2">
        <input type="checkbox" required />
        I checked the ID, proof and item, then handed it to {c.name}.
      </label>
    </Action>
  );
}
