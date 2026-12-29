import { useAuth } from "../context/AuthContext";
import { available, availabilityLabel } from "../utils/collection";
import StatusBadge from "../components/StatusBadge";
import ShareButton from "../components/ShareButton";
import FavouriteButton from "../components/FavouriteButton";
import { Link } from "react-router-dom";
import { CalendarDays, MapPin } from "lucide-react";
import { imageURL } from "../services/api";
import { formatDate } from "../utils/formatDate";
import fallback from "../assets/images/default-item.svg";
export default function ItemCard({ item, children }) {
  const { user } = useAuth();
  const publicView = !["admin", "coordinator"].includes(user?.role);
  return (
    <article className="card">
      <div className="photo">
        <img
          src={item.image ? imageURL(item.image) : fallback}
          alt={item.item_name}
        />
        <StatusBadge value={item.item_type} />
      </div>
      <div className="p-5 space-y-3">
        <div className="row justify-between">
          <small>{item.category_name}</small>
          {publicView && item.item_type === "found" ? (
            <span className={"badge " + (available(item) ? "approved" : item.returned_at ? "returned" : "pending")}>
              {availabilityLabel(item)}
            </span>
          ) : <StatusBadge value={item.status} />}
        </div>
        <h3>{item.item_name}</h3>
        <div className="row">
          <small>{item.reference_id}</small>
          {!publicView && item.custody_status && <StatusBadge value={item.custody_status} />}
        </div>
        {!publicView && ["awaiting_deposit", "legacy_unverified"].includes(item.custody_status) && item.status !== "closed" && (
          <p>Collection unavailable until physical receipt.</p>
        )}
        <p className="row">
          <MapPin size={16} />
          {item.location}
        </p>
        <p className="row">
          <CalendarDays size={16} />
          {formatDate(item.item_date)}
        </p>
        {children}
        <div className="row border-t pt-3">
          <Link className="accent mr-auto" to={"/items/" + item.item_id}>
            View Details →
          </Link>
          <FavouriteButton item={item} />
          <ShareButton item={item} />
        </div>
      </div>
    </article>
  );
}
