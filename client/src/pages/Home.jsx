import CentreInfo from "../components/CentreInfo";
import Resource from "../components/Resource";
import StatCard from "../components/StatCard";
import Grid from "../components/Grid";
import Actions from "../components/Actions";
import SearchBar from "../components/SearchBar";
import Steps from "../components/Steps";
import { Link } from "react-router-dom";
import {
  Search,
  GraduationCap,
  Layers,
  Package,
  CircleCheck,
} from "lucide-react";
import { useData } from "../services/api";
import hero from "../assets/images/hero-illustration.svg";
export default function Home() {
  const stats = useData("/items/stats"),
    recent = useData("/items/recent"),
    categories = useData("/categories");
  return (
    <>
      <div className="hero">
        <div>
          <div className="eyebrow">
            <GraduationCap size={18} />
            Campus Lost &amp; Found
          </div>
          <h1>
            Lost something?
            <br />
            Let's <span>FindIt.</span>
          </h1>
          <p>
            A smarter way to reconnect lost belongings with their rightful
            owners across your campus.
          </p>
          <Actions />
        </div>
        <img
          src={hero}
          alt="A magnifying glass and backpack in front of campus at sunrise"
        />
        <SearchBar />
      </div>
      <Resource state={stats}>
        {(s) => (
          <div className="stats strip">
            <StatCard icon={Layers} label="Total reports" value={s.total} />
            <StatCard
              icon={Search}
              label="Active lost reports"
              value={s.lost}
            />
            <StatCard
              icon={Package}
              label="Active found reports"
              value={s.found}
            />
            <StatCard
              icon={CircleCheck}
              label="Successfully returned"
              value={s.returned}
            />
          </div>
        )}
      </Resource>
      <section>
        <div className="row justify-between mb-6">
          <h2 className="!m-0">Recently reported</h2>
          <Link className="accent" to="/search">
            View all →
          </Link>
        </div>
        <Resource state={recent}>{(items) => <Grid items={items} />}</Resource>
      </section>
      <Steps />
      <section>
        <h2>Collection centre</h2>
        <CentreInfo />
      </section>
      <section>
        <h2>Browse by category</h2>
        <Resource state={categories}>
          {(list) => (
            <div className="row">
              {list.map((c) => (
                <Link
                  className="outlineBtn"
                  key={c.category_id}
                  to={"/search?category_id=" + c.category_id}
                >
                  {c.category_name}
                </Link>
              ))}
            </div>
          )}
        </Resource>
      </section>
    </>
  );
}
