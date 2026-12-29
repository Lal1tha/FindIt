import LoadingSpinner from "../components/LoadingSpinner";
import EmptyState from "../components/EmptyState";
import { refresh } from "../services/api";
export default function Resource({ state, children }) {
  if (state.error)
    return (
      <div className="empty">
        {state.error}
        <button onClick={refresh}>Retry</button>
      </div>
    );
  return state.data === undefined ? (
    <LoadingSpinner />
  ) : Array.isArray(state.data) && !state.data.length ? (
    <EmptyState />
  ) : (
    children(state.data)
  );
}
