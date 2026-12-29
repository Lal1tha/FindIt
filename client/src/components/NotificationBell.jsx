import NoteList from "../components/NoteList";
import { Link } from "react-router-dom";
import { Bell } from "lucide-react";
import useNotifications from "../hooks/useNotifications";
export default function NotificationBell() {
  const notes = useNotifications(),
    count = notes.filter((n) => !n.is_read).length;
  return (
    <details>
      <summary aria-label="Notifications">
        <Bell size={21} />
        {count > 0 && <b className="accent">{count}</b>}
      </summary>
      <div className="dropdown notices">
        <NoteList notes={notes.slice(0, 4)} />
        <Link className="accent" to="/notifications">
          All notifications
        </Link>
      </div>
    </details>
  );
}
