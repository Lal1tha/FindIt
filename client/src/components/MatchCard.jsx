import ItemCard from "../components/ItemCard";
export default function MatchCard({ item }) {
  return (
    <ItemCard item={item}>
      <strong className="accent">
        {item.match_score}% similar to {item.original}
      </strong>
      <p>{item.match_details}</p>
    </ItemCard>
  );
}
