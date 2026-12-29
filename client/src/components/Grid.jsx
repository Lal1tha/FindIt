import EmptyState from "../components/EmptyState";
import ItemCard from "../components/ItemCard";
export default function Grid({ items }) {
  return items.length ? (
    <div className="gridCards">
      {items.map((i) => (
        <ItemCard item={i} key={i.item_id} />
      ))}
    </div>
  ) : (
    <EmptyState message="No matching reports. Try a broader search." />
  );
}
