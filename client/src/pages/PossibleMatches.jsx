import Resource from "../components/Resource";
import MatchCard from "../components/MatchCard";
import { useData } from "../services/api";
export default function PossibleMatches() {
  const state = useData("/matches");
  return (
    <>
      <h1>Possible matches</h1>
      <p className="mb-6">
        Rule-based similarity estimates use category, name, location and date.
        Ownership requires independent verification.
      </p>
      <Resource state={state}>
        {(rows) => (
          <div className="gridCards">
            {rows.map((i) => (
              <MatchCard key={i.original_id + "-" + i.item_id} item={i} />
            ))}
          </div>
        )}
      </Resource>
    </>
  );
}
