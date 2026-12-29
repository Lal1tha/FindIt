import Resource from "../components/Resource";
import ConfirmDialog from "../components/ConfirmDialog";
import ItemCard from "../components/ItemCard";
import Grid from "../components/Grid";
import Pagination from "../components/Pagination";
import { useSearchParams, Link } from "react-router-dom";
import { Search } from "lucide-react";
import { act, useData } from "../services/api";
export default function FilterBar({ type = "", admin = false }) {
  const [params, set] = useSearchParams(),
    cats = useData("/categories");
  const page = +params.get("page") || 1;
  const filters = new URLSearchParams(params);
  if (type) filters.set("item_type", type);
  const state = useData((admin ? "/admin" : "") + "/items?" + filters);
  return (
    <>
      <form
        key={params.toString() + type}
        className="panel filters"
        onSubmit={(e) => {
          e.preventDefault();
          set(new URLSearchParams(new FormData(e.currentTarget)));
        }}
      >
        <label>
          Search
          <input
            name="q"
            placeholder="Item or keyword"
            defaultValue={params.get("q") || ""}
          />
        </label>
        <label>
          Location
          <input name="location" defaultValue={params.get("location") || ""} />
        </label>
        <label>
          Category
          <select
            name="category_id"
            key={cats.data?.length}
            defaultValue={params.get("category_id") || ""}
          >
            <option value="">All categories</option>
            {cats.data?.map((c) => (
              <option key={c.category_id} value={c.category_id}>
                {c.category_name}
              </option>
            ))}
          </select>
        </label>
        {!type && (
          <label>
            Type
            <select
              name="item_type"
              defaultValue={params.get("item_type") || ""}
            >
              <option value="">All</option>
              <option>lost</option>
              <option>found</option>
            </select>
          </label>
        )}
        <label>
          Status
          <select name="status" defaultValue={params.get("status") || ""}>
            <option value="">All</option>
            {["active", "matched", "claimed", "closed"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {["from", "to"].map((n) => (
          <label key={n}>
            {n}
            <input type="date" name={n} defaultValue={params.get(n) || ""} />
          </label>
        ))}
        <label>
          Sort
          <select name="sort" defaultValue={params.get("sort") || ""}>
            <option value="">Most recent</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name A–Z</option>
          </select>
        </label>
        <div className="row">
          <button className="primary">Search</button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.form.reset();
              set({});
            }}
          >
            Clear
          </button>
        </div>
      </form>
      <Resource state={state}>
        {({ rows, total }) => (
          <>
            <h3 className="my-6">{total} results</h3>
            {admin ? (
              <div className="gridCards">
                {rows.map((i) => (
                  <ItemCard key={i.item_id} item={i}>
                    {i.status === "claimed" ? (
                      <Link
                        className="accent"
                        to={"/admin/custody/all/" + i.item_id}
                      >
                        Review return
                      </Link>
                    ) : (
                      !i.deposited_at &&
                      ["active", "matched"].includes(i.status) && (
                        <ConfirmDialog
                          label="Close report"
                          onConfirm={() =>
                            act("/admin/items/" + i.item_id + "/close")
                          }
                        />
                      )
                    )}
                  </ItemCard>
                ))}
              </div>
            ) : (
              <Grid items={rows} />
            )}
            <Pagination
              page={page}
              total={total}
              onPage={(v) => {
                filters.set("page", v);
                set(filters);
              }}
            />
          </>
        )}
      </Resource>
    </>
  );
}
