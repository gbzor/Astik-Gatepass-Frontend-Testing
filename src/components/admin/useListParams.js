import { useSearchParams } from "react-router";

// Applicant roles the admin lists can filter by (backend MEMBER_ROLES).
export const ROLE_FILTERS = ["student", "faculty"];

// Filter, search and page of an admin list, kept in the URL (?type=faculty&q=reyes&page=2)
// so Back, Refresh and bookmarks show the same list.
export default function useListParams() {
  const [params, setParams] = useSearchParams();

  const rawType = params.get("type");
  const type = ROLE_FILTERS.includes(rawType) ? rawType : "";
  const q = (params.get("q") ?? "").slice(0, 100);
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  // update({ q: "reyes", page: 1 }): empty values and page 1 are left out of the URL.
  function update(changes, { replace = false } = {}) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(changes)) {
          if (value === "" || value == null || (key === "page" && value === 1)) next.delete(key);
          else next.set(key, String(value));
        }
        return next;
      },
      { replace },
    );
  }

  return { type, q, page, update };
}
