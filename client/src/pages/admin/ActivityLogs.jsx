import Resource from "../../components/Resource";
import { useData } from "../../services/api";
import { formatDate } from "../../utils/formatDate";
export default function ActivityLogs() {
  const state = useData("/admin/activity-logs");
  return (
    <>
      <h1>Activity logs</h1>
      <Resource state={state}>
        {(rows) =>
          rows.map((a) => (
            <div key={a.activity_id} className="panel row justify-between">
              <b>{a.name || "System"}</b>
              <p>{a.description}</p>
              <small>{formatDate(a.created_at)}</small>
            </div>
          ))
        }
      </Resource>
    </>
  );
}
