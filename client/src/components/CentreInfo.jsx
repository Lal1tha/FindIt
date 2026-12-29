import { currentInstructions } from "../utils/collection";
import { Link } from "react-router-dom";
import { MapPin, Clock, Building2 } from "lucide-react";
import { useData } from "../services/api";
import Resource from "./Resource";
export default function CentreInfo({ compact = false, full = false, purpose = "both" }) {
  const state = useData("/collection-centre");
  return (
    <Resource state={state}>
      {(c) => (
        <div
          className={compact ? "space-y-2 my-4" : "panel centreBox space-y-4"}
        >
          <div className="row">
            <Building2 size={20} />
            <strong>{c.name}</strong>
            <span className={"badge " + (c.is_active ? "found" : "lost")}>
              {c.is_active ? "Active" : "Temporarily inactive"}
            </span>
          </div>
          <p className="row">
            <MapPin size={17} />
            {c.building} · {c.floor_or_room}
          </p>
          <p className="row">
            <Clock size={17} />
            {c.working_days} · {c.opening_time.slice(0, 5)} –{" "}
            {c.closing_time.slice(0, 5)}
          </p>
          {!compact && (
            <>
              <p>{c.location_description}</p>
              <p>
                {[c.contact_phone, c.contact_email]
                  .filter(Boolean)
                  .join(" · ") || "Public contact to be configured"}
              </p>
              {!c.is_active ? (
                <p>Deposits and pickups are paused. Contact the centre before visiting.</p>
              ) : (
                <div className={purpose === "both" ? "grid sm:grid-cols-2 gap-5" : ""}>
                  {purpose !== "pickup" && (
                    <div>
                      <b>How to deposit an item</b>
                      <p>{currentInstructions(c.deposit_instructions) || "Bring the item and report reference to the desk."}</p>
                    </div>
                  )}
                  {purpose !== "deposit" && (
                    <div>
                      <b>How to collect your item</b>
                      <p>Bring your campus ID and ownership proof.</p>
                      <p>{currentInstructions(c.collection_instructions)}</p>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
          {!full && (
            <Link className="accent inline-block" to="/collection-centre">
              View Collection Centre →
            </Link>
          )}
        </div>
      )}
    </Resource>
  );
}
