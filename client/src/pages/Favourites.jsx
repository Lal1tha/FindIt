import Resource from "../components/Resource";
import Grid from "../components/Grid";
import { useData } from "../services/api";
export default function Favourites() {
  const state = useData("/favourites");
  return (
    <>
      <h1>Favourites</h1>
      <Resource state={state}>{(items) => <Grid items={items} />}</Resource>
    </>
  );
}
