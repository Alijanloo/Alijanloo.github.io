import { useId } from "react";
import { MOVIE_SORT_FIELDS } from "../lib/movieSort.js";

const STATUSES = [
  ["", "All"],
  ["watched", "Watched"],
  ["not_seen", "Not seen"],
];

const MAIN_FIELDS = [
  { key: "type", label: "Type", placeholder: "Any type" },
  { key: "year", label: "Release year", placeholder: "Any year" },
  { key: "genre", label: "Genre", placeholder: "Any genre" },
];

const PEOPLE_FIELDS = [
  { key: "director", label: "Director", placeholder: "Any director", searchable: true },
  { key: "cast", label: "Cast", placeholder: "Any cast member", searchable: true },
];

const MORE_FIELDS = [
  { key: "writer", label: "Writer", placeholder: "Any writer", searchable: true },
  { key: "country", label: "Country", placeholder: "Any country" },
  { key: "language", label: "Language", placeholder: "Any language" },
  { key: "certification", label: "Age rating", placeholder: "Any age rating" },
  { key: "rating", label: "IMDb rating", placeholder: "Any rating" },
];

const RATING_OPTIONS = ["5", "6", "7", "8", "9"];
const STATUS_FIELD = { key: "status", label: "Watch status" };
const ALL_FIELDS = [STATUS_FIELD, ...MAIN_FIELDS, ...PEOPLE_FIELDS, ...MORE_FIELDS];

export function getMovieFilterLabel(key) {
  return ALL_FIELDS.find((field) => field.key === key)?.label;
}

export function getMovieFilterOptionLabel(key, value) {
  if (key === "status") return STATUSES.find(([status]) => status === value)?.[1];
  if (key === "type") return value.charAt(0).toUpperCase() + value.slice(1);
  if (key === "rating") return `${value}+ / 10`;
  return value;
}

function FilterField({ field, options, value, onChange }) {
  const { key, label, placeholder, searchable } = field;
  const fieldId = useId();
  const listId = `${fieldId}-choices`;

  return (
    <div className="movie-filter-field">
      <label htmlFor={fieldId}>{label}</label>
      {searchable ? (
        <>
          <input
            id={fieldId}
            type="search"
            autoComplete="off"
            list={listId}
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(key, e.target.value)}
          />
          <datalist id={listId}>
            {options.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </>
      ) : (
        <select id={fieldId} value={value} onChange={(e) => onChange(key, e.target.value)}>
          <option value="">{placeholder}</option>
          {value && !options.includes(value) && (
            <option value={value}>{getMovieFilterOptionLabel(key, value)}</option>
          )}
          {options.map((option) => (
            <option key={option} value={option}>
              {getMovieFilterOptionLabel(key, option)}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export default function MovieFilters({
  filters,
  options,
  onFilterChange,
  search,
  onSearchChange,
  sortBy,
  onSortByChange,
  sortOrder,
  onSortOrderChange,
  onClear,
}) {
  const id = useId();
  const activeFields = ALL_FIELDS.filter(({ key }) => filters[key]?.trim());
  const moreCount = MORE_FIELDS.filter(({ key }) => filters[key]?.trim()).length;

  const renderField = (field) => (
    <FilterField
      key={field.key}
      field={field}
      options={field.key === "rating" ? RATING_OPTIONS : options[field.key] || []}
      value={filters[field.key] || ""}
      onChange={onFilterChange}
    />
  );

  return (
    <section className="movie-filters" aria-label="Collection filters">
      <div className="movie-filter-top">
        <div className="movie-filter-field">
          <label htmlFor={`${id}-search`}>Search collection</label>
          <span className="search-wrap">
            <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
            <input
              id={`${id}-search`}
              type="search"
              placeholder="Title, person, genre, or IMDb ID"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </span>
        </div>
        <div className="movie-sort-controls">
          <div className="movie-filter-field">
            <label htmlFor={`${id}-sort-by`}>Sort by</label>
            <select id={`${id}-sort-by`} value={sortBy} onChange={(e) => onSortByChange(e.target.value)}>
              {MOVIE_SORT_FIELDS.map(({ key, label }) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>
          <div className="movie-filter-field">
            <label htmlFor={`${id}-sort-order`}>Sort order</label>
            <select id={`${id}-sort-order`} value={sortOrder} onChange={(e) => onSortOrderChange(e.target.value)}>
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>
        </div>
      </div>

      <div className="movie-filter-main">
        <div className="movie-filter-field movie-filter-watch">
          <span id={`${id}-status`}>Watch status</span>
          <div className="movie-filter-status" role="group" aria-labelledby={`${id}-status`}>
            {STATUSES.map(([key, label]) => {
              const active = (filters.status || "") === key;
              return (
                <button
                  type="button"
                  key={key}
                  aria-pressed={active}
                  onClick={() => onFilterChange("status", key)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        {MAIN_FIELDS.map(renderField)}
      </div>

      <div className="movie-filter-people">{PEOPLE_FIELDS.map(renderField)}</div>

      <details className="movie-filter-more">
        <summary>More filters{moreCount > 0 && ` (${moreCount} active)`}</summary>
        <div className="movie-filter-extra">{MORE_FIELDS.map(renderField)}</div>
      </details>

      {(activeFields.length > 0 || search.trim()) && (
        <div className="movie-filter-applied" role="group" aria-label="Applied filters">
          {activeFields.map(({ key, label }) => {
            const value = getMovieFilterOptionLabel(key, filters[key]);
            return (
              <button
                type="button"
                className="movie-filter-pill"
                key={key}
                aria-label={`Remove ${label.toLowerCase()} filter: ${value}`}
                onClick={() => onFilterChange(key, "")}
              >
                {label} · {value} <span aria-hidden="true">×</span>
              </button>
            );
          })}
          <button type="button" className="movie-filter-clear" onClick={onClear}>
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
