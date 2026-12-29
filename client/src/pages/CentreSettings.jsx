import { useRef, useState } from "react";
import Resource from "../components/Resource";
import { act, useData } from "../services/api";

const groups = [
  ["Location", { name: "Centre name", building: "Building", floor_or_room: "Floor or room",
    location_description: "Location description" }],
  ["Visiting hours", { working_days: "Working days", opening_time: "Opening time", closing_time: "Closing time" }],
  ["Public contact", { contact_phone: "Phone (optional)", contact_email: "Email (optional)" }],
  ["Instructions", { deposit_instructions: "Deposit instructions", collection_instructions: "Collection instructions" }],
];

function SettingsForm({ centre }) {
  const dialog = useRef(null);
  const [saving, setSaving] = useState(false);
  function review(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const { opening_time, closing_time } = form.elements;
    if (closing_time.value <= opening_time.value) {
      closing_time.setCustomValidity("Choose a closing time after opening.");
      form.reportValidity();
      return;
    }
    dialog.current.showModal();
  }
  async function save(e) {
    const data = Object.fromEntries(new FormData(e.currentTarget.form));
    dialog.current.close();
    setSaving(true);
    await act("/admin/collection-centre", "patch", data, "Centre settings updated");
    setSaving(false);
  }
  return (
    <form onSubmit={review} onChange={e => e.currentTarget.elements.closing_time.setCustomValidity("")}>
      {groups.map(([title, fields]) => (
        <div key={title} className="panel space-y-4">
          <h3>{title}</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            {Object.entries(fields).map(([key, label]) => {
              const time = key.endsWith("_time");
              const long = key.endsWith("instructions") || key === "location_description";
              return (
                <label key={key} className={long ? "sm:col-span-2" : ""}>{label}
                  {long ? (
                    <textarea required name={key} defaultValue={centre[key]}
                      maxLength={key === "location_description" ? 500 : 1500} />
                  ) : (
                    <input name={key} required={!key.startsWith("contact")}
                      type={time ? "time" : key === "contact_email" ? "email" : key === "contact_phone" ? "tel" : "text"}
                      pattern={key === "contact_phone" ? "[+]?[0-9]{10,15}" : undefined}
                      maxLength={key === "contact_email" ? 254 : 100}
                      defaultValue={time ? centre[key].slice(0, 5) : centre[key] || ""} />
                  )}
                </label>
              );
            })}
          </div>
        </div>
      ))}
      <div className="panel form">
        <label>Centre status
          <select name="is_active" defaultValue={Number(centre.is_active)}>
            <option value="1">Active</option><option value="0">Inactive</option>
          </select>
        </label>
        <p>Making the centre inactive pauses receipts, approvals and pickups.</p>
        <button className="primary" disabled={saving}>{saving ? "Saving..." : "Save centre settings"}</button>
      </div>
      <dialog ref={dialog}>
        <h3>Publish these settings for the campus collection centre?</h3>
        <div className="row mt-4">
          <button type="button" onClick={() => dialog.current.close()}>Cancel</button>
          <button type="button" className="primary" onClick={save}>Confirm</button>
        </div>
      </dialog>
    </form>
  );
}

export default function CentreSettings() {
  const state = useData("/collection-centre");
  return (
    <>
      <h1>Collection centre</h1>
      <p>These details are public and apply to all campus deposits and pickups.</p>
      <Resource state={state}>{c => <SettingsForm centre={c} />}</Resource>
    </>
  );
}
