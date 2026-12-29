import EmptyState from "../components/EmptyState";
import Resource from "../components/Resource";
import ReportForm from "../components/ReportForm";
import { useParams } from "react-router-dom";
import { useData } from "../services/api";
export default function EditItem() {
  const { id } = useParams(),
    state = useData("/items/" + id);
  return (
    <Resource state={state}>
      {(item) =>
        item.mine ? (
          <ReportForm type={item.item_type} item={item} />
        ) : (
          <EmptyState message="Only the reporter can edit this item." />
        )
      }
    </Resource>
  );
}
