import { CATEGORIES } from "../lib/categories.js";

export default function CategoryTabs({ active, onChange }) {
  return (
    <nav className="tabs" aria-label="News categories">
      {CATEGORIES.map((c) => (
        <button
          key={c.id}
          type="button"
          className={`tab ${c.id === active ? "tab--active" : ""}`}
          aria-current={c.id === active ? "page" : undefined}
          onClick={() => onChange(c.id)}
        >
          {c.label}
        </button>
      ))}
    </nav>
  );
}
