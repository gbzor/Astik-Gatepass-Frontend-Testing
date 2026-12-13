import "./AdminList.css";

// "Previous · Page 2 of 5 · Next" under an admin list. Hidden when everything fits on one page.
export default function Pagination({ page, totalPages, onPage, label }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <nav className="pager" aria-label={label}>
      <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1}>
        Previous
      </button>
      <span className="pager-text">
        Page {page} of {totalPages}
      </span>
      <button type="button" onClick={() => onPage(page + 1)} disabled={page >= totalPages}>
        Next
      </button>
    </nav>
  );
}
