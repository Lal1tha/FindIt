import { Inbox } from "lucide-react";
export default function EmptyState({ message = "Nothing here yet." }) {
  return (
    <div className="empty">
      <Inbox />
      {message}
    </div>
  );
}
