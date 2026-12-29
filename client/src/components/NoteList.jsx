import { useAuth } from "../context/AuthContext";
import { currentInstructions } from "../utils/collection";
import EmptyState from "../components/EmptyState";
import { Link } from "react-router-dom";
import { act } from "../services/api";
import { formatDate } from "../utils/formatDate";
export default function NoteList({ notes }) {
  const { user } = useAuth();
  const display = ["student", "staff"].includes(user?.role)
    ? currentInstructions : text => text;
  return notes.length ? (
    notes.map((n) => (
      <Link
        className="block border-b py-3"
        key={n.notification_id}
        onClick={() =>
          !n.is_read &&
          act(
            "/notifications/" + n.notification_id + "/read",
            "patch",
            {},
            "Marked read",
          )
        }
        to={
          n.reference_type === "claim"
            ? "/my-claims"
            : n.reference_id
              ? "/items/" + n.reference_id
              : "/my-reports"
        }
      >
        <b className={!n.is_read ? "accent" : ""}>{display(n.title) || "Collection update"}</b>
        <p>{display(n.message) || "Check the latest details in FindIt."}</p>
        <small>{formatDate(n.created_at)}</small>
      </Link>
    ))
  ) : (
    <EmptyState message="No notifications yet." />
  );
}
