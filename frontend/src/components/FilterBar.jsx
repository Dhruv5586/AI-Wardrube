import { Search, X } from "lucide-react";

export const CATEGORIES = [
  "top",
  "bottom",
  "dress",
  "outerwear",
  "shoes",
  "sunglasses",
  "accessory",
];

export default function FilterBar({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  colourFilter,
  onColourChange,
  onClear,
}) {
  const hasActiveFilters = Boolean(searchQuery || selectedCategory || colourFilter);

  return (
    <section className="filter-bar" aria-label="Filter wardrobe items">
      <div className="filter-top-row">
        <div className="search-input-wrap">
          <Search size={16} />
          <input
            type="text"
            className="input-control"
            placeholder="Search by name, colour, pattern, or category..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <div className="colour-filter-wrap">
          <input
            type="text"
            className="input-control"
            placeholder="Filter colour (e.g. ivory)"
            value={colourFilter}
            onChange={(e) => onColourChange(e.target.value)}
          />
        </div>

        {hasActiveFilters && (
          <button type="button" className="btn btn-secondary" onClick={onClear}>
            <X size={15} />
            Clear
          </button>
        )}
      </div>

      <div className="category-pills">
        <button
          type="button"
          className={`pill ${selectedCategory === "" ? "active" : ""}`}
          onClick={() => onCategoryChange("")}
        >
          All
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`pill ${selectedCategory === cat ? "active" : ""}`}
            onClick={() => onCategoryChange(cat)}
          >
            {cat}
          </button>
        ))}
      </div>
    </section>
  );
}
