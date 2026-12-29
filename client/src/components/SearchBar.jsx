import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
export default function SearchBar() {
  const nav = useNavigate();
  return (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        nav("/search?q=" + encodeURIComponent(e.target.q.value));
      }}
    >
      <Search size={21} />
      <input
        name="q"
        aria-label="Search items"
        placeholder="Search by item, location or keyword…"
      />
      <button className="primary">Search</button>
    </form>
  );
}
