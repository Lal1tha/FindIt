import FilterBar from "../components/FilterBar";
export default function FoundItems() {
  return (
    <>
      <h1>Found Items</h1>
      <p>All found reports appear here. You can claim an item once the centre receives it.</p>
      <FilterBar type="found" />
    </>
  );
}
