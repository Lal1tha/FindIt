import CentreInfo from "../components/CentreInfo";
import Resource from "../components/Resource";
import StatCard from "../components/StatCard";
import MatchCard from "../components/MatchCard";
import Grid from "../components/Grid";
import NoteList from "../components/NoteList";
import Actions from "../components/Actions";
import ClaimList from "../components/ClaimList";
import { Link } from "react-router-dom";
import { useData } from "../services/api";
import { useAuth } from "../context/AuthContext";
export default function Dashboard() {
  const { user } = useAuth(),
    stats = useData("/users/dashboard"),
    reports = useData("/items/my-reports"),
    claims = useData("/claims/my-claims"),
    matches = useData("/matches"),
    notes = useData("/notifications");
  return (
    <>
      <h1>Hello, {user.name}</h1>
      <Actions />
      <CentreInfo compact />
      <Resource state={stats}>
        {(s) => (
          <div className="stats my-6">
            {Object.entries({
              total: "My reports",
              my_lost: "My lost reports",
              my_found: "My found reports",
              awaiting: "Awaiting deposit",
              deposited: "Deposited",
              ready: "Ready for collection",
              collected: "Collected",
              lost: "Active lost",
              found: "Active found",
              pending: "Pending claims",
              approved: "Approved claims",
              suggestions: "Possible matches",
            }).map(([key, label]) => (
              <StatCard key={key} label={label} value={s[key]} />
            ))}
          </div>
        )}
      </Resource>
      {[
        ["My reports", "/my-reports", reports],
        ["Claim activity", "/my-claims", claims],
        ["Possible matches", "/matches", matches],
        ["Notifications", "/notifications", notes],
      ].map(([title, url, state]) => (
        <section key={url}>
          <h2>
            <Link to={url}>{title} →</Link>
          </h2>
          <Resource state={state}>
            {(rows) =>
              state === reports ? (
                <Grid items={rows.slice(0, 3)} />
              ) : state === claims ? (
                <ClaimList rows={rows.slice(0, 3)} />
              ) : state === notes ? (
                <NoteList notes={rows.slice(0, 4)} />
              ) : (
                <div className="gridCards">
                  {rows.slice(0, 3).map((i) => (
                    <MatchCard key={i.original_id + "-" + i.item_id} item={i} />
                  ))}
                </div>
              )
            }
          </Resource>
        </section>
      ))}
    </>
  );
}
