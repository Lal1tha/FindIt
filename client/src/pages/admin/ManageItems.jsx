import { Link, useSearchParams } from "react-router-dom";
import { act, imageURL, useData } from "../../services/api";
import { formatDate } from "../../utils/formatDate";
import { availabilityLabel } from "../../utils/collection";
import ConfirmDialog from "../../components/ConfirmDialog";
import Resource from "../../components/Resource";
import EmptyState from "../../components/EmptyState";
import Pagination from "../../components/Pagination";
import StatusBadge from "../../components/StatusBadge";

function Categories({ state }) {
  return (
    <>
      <h1>Categories</h1>
      <p>Categories are read-only. Select a category to see its reports.</p>
      <Resource state={state}>
        {list => (
          <div className="panel">
            <table className="w-full text-left">
              <thead><tr><th>Category</th><th>Reports</th></tr></thead>
              <tbody>
                {list.map(c => (
                  <tr key={c.category_id} className="border-t">
                    <td className="py-4">{c.category_name}</td>
                    <td><Link className="accent" to={"/admin/items?category_id=" + c.category_id}>View reports</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Resource>
    </>
  );
}

function Report({ item: i }) {
  const found = i.item_type === "found";
  const canClose = !i.deposited_at && !i.returned_at && ["active", "matched"].includes(i.status);
  return (
    <article className="panel grid sm:grid-cols-[150px_1fr] gap-5">
      {i.image ? (
        <a href={imageURL(i.image)} target="_blank" rel="noreferrer">
          <img className="w-full h-40 rounded-xl bg-orange-50 object-contain" src={imageURL(i.image)} alt={i.item_name} />
        </a>
      ) : <div className="rounded-xl bg-orange-50 p-4">No photo</div>}
      <div className="space-y-2 min-w-0">
        <div className="row">
          <StatusBadge value={i.item_type} />
          <StatusBadge value={i.status} />
          {found && <span className="badge">{availabilityLabel(i)}</span>}
        </div>
        <h3>{i.item_name}</h3>
        <small>{i.reference_id} &middot; {i.category_name} &middot; {formatDate(i.item_date)}</small>
        <p>{i.location}</p>
        <details>
          <summary className="accent cursor-pointer">Report details</summary>
          <p className="whitespace-pre-wrap my-2">{i.description}</p>
          {i.deposited_at && <p>Received {formatDate(i.deposited_at)}</p>}
          {i.returned_at && <p>Returned {formatDate(i.returned_at)}</p>}
        </details>
        <div className="row">
          {found && i.custody_status && (i.status !== "closed" || i.returned_at) &&
            <Link to={"/admin/custody/all/" + i.item_id} className="accent">Custody history</Link>}
          {canClose && <ConfirmDialog label="Close report"
            prompt={"Close the report for " + i.item_name + "? Its history will be kept."}
            onConfirm={() => act("/admin/items/" + i.item_id + "/close", "patch", {}, "Report closed")} />}
        </div>
      </div>
    </article>
  );
}

export default function ManageItems() {
  const [params, set] = useSearchParams();
  const categories = useData("/categories");
  const catalogue = params.get("view") === "categories";
  const state = useData(catalogue ? null : "/admin/items?" + params);
  if (catalogue) return <Categories state={categories} />;
  return (
    <>
      <h1>Reports</h1>
      <p>Close duplicate or inappropriate reports when eligible. Stored items and reports with live claims are protected.</p>
      <form key={params.toString()} className="panel filters" onSubmit={e => {
        e.preventDefault();
        const query = new URLSearchParams();
        for (const [key, value] of new FormData(e.currentTarget))
          if (value.trim()) query.set(key, value.trim());
        set(query);
      }}>
        <label>Search
          <input type="search" name="q" placeholder="Item, location or reference" defaultValue={params.get("q") || ""} />
        </label>
        <label>Type
          <select name="item_type" defaultValue={params.get("item_type") || ""}>
            <option value="">All reports</option><option>lost</option><option>found</option>
          </select>
        </label>
        <label>Category
          <select key={categories.data?.length} name="category_id" defaultValue={params.get("category_id") || ""}>
            <option value="">All categories</option>
            {categories.data?.map(c => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
          </select>
        </label>
        <label>Status
          <select name="status" defaultValue={params.get("status") || ""}>
            <option value="">All statuses</option>
            {["active", "matched", "claimed", "closed"].map(s => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Location<input name="location" defaultValue={params.get("location") || ""} /></label>
        {["from", "to"].map(key => <label key={key}>{key}
          <input name={key} type="date" defaultValue={params.get(key) || ""} />
        </label>)}
        <label>Sort
          <select name="sort" defaultValue={params.get("sort") || ""}>
            <option value="">Most recent</option><option value="oldest">Oldest first</option>
            <option value="name">Name A to Z</option>
          </select>
        </label>
        <div className="row"><button className="primary">Search</button>
          <button type="button" onClick={() => set({})}>Clear</button>
        </div>
      </form>
      <Resource state={state}>
        {({rows, total}) => rows.length ? (
          <>
            <p>{total} reports</p>
            {rows.map(i => <Report key={i.item_id} item={i} />)}
            {total > 12 && <Pagination total={total} page={Number(params.get("page")) || 1}
              onPage={n => { params.set("page", n); set(params); }} />}
          </>
        ) : <EmptyState message="No matching reports." />}
      </Resource>
    </>
  );
}
