export default function Pagination({ page, total, onPage }) {
  return (
    <div className="row justify-center my-6">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      {page} / {Math.max(1, Math.ceil(total / 12))}
      <button disabled={page * 12 >= total} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  );
}
