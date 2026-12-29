import NoteList from "../components/NoteList";
import { act } from "../services/api";
import useNotifications from "../hooks/useNotifications";
export default function Notifications() {
  const notes = useNotifications();
  return (
    <>
      <h1>Notifications</h1>
      <button
        className="outlineBtn"
        onClick={() => act("/notifications/read-all")}
      >
        Mark all as read
      </button>
      <NoteList notes={notes} />
    </>
  );
}
