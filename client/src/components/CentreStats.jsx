import { useData } from "../services/api";
import Resource from "./Resource";
import StatCard from "./StatCard";
export default function CentreStats({ role }) {
  const state = useData("/" + role + "/centre-stats");
  return (
    <Resource state={state}>
      {(data) => (
        <>
          <div className="stats my-4">
            {Object.entries(data).map(([key, value]) => (
              <StatCard
                key={key}
                value={value}
                label={key.replaceAll("_", " ")}
              />
            ))}
          </div>
          <small>
            Daily counts use UTC. Physical returns exclude historical entries.
          </small>
        </>
      )}
    </Resource>
  );
}
