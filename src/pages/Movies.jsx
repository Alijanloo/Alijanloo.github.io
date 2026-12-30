import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { Navigate } from "react-router-dom";
import MovieFilters, {
  getMovieFilterLabel,
  getMovieFilterOptionLabel,
} from "../components/MovieFilters.jsx";
import SEO from "../components/SEO.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { API_BASE } from "../lib/apiBase.js";
import {
  filterMovies,
  getMovieFilterOptions,
  getMovieFilterValues,
  indexMovies,
  splitList,
  textOrNA,
} from "../lib/movieFilters.js";
import {
  getMovieRank,
  getPersonalRating,
  getRoundedImdbRating,
} from "../lib/movieRatings.js";
import "../styles/movies.css";

const PERSONAL_RATING_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function editDateValue(dateStr) {
  const date = new Date(dateStr || "");
  return isNaN(date) ? "" : date.toISOString().slice(0, 16);
}

function formatUpdatedAt(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d)) return null;
  const diffMin = Math.floor((Date.now() - d) / 60000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  if (diffDay < 365)
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function Movies() {
  const { loading: authLoading, canEdit } = useAuth();

  if (authLoading) return <div className="route-loading">Loading…</div>;
  if (!canEdit) return <Navigate to="/" replace />;

  return <MovieTracker />;
}

function MovieTracker() {
  const [movies, setMovies] = useState([]);
  const [state, setState] = useState("loading"); // loading | ok | logged_out | error
  const [filters, setFilters] = useState({});
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("updated_desc");
  const [imdbInput, setImdbInput] = useState("");
  const [formMsg, setFormMsg] = useState({ text: "", ok: false });
  const [adding, setAdding] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [editImdbId, setEditImdbId] = useState(null);
  const [editStatus, setEditStatus] = useState("not_seen");
  const [editRating, setEditRating] = useState(null);
  const [editComment, setEditComment] = useState("");
  const [editUpdatedAt, setEditUpdatedAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const resultsRef = useRef(null);

  const loadMovies = useCallback(async () => {
    setState("loading");
    let res;
    try {
      res = await fetch(`${API_BASE}/api/movies`, { credentials: "include" });
    } catch {
      setState("error");
      return;
    }
    if (!res.ok) {
      setState("logged_out");
      return;
    }
    const data = await res.json();
    const list = data.movies || [];
    setMovies(list);
    setState("ok");
  }, []);

  useEffect(() => {
    loadMovies();
  }, [loadMovies]);

  const isImdbId = (v) => /^tt\d{7,8}$/.test(v);

  useEffect(() => {
    const q = imdbInput.trim();
    if (!q || isImdbId(q)) {
      setSuggestions([]);
      setShowSuggestions(false);
      setSuggestLoading(false);
      return;
    }
    setSuggestLoading(true);
    setShowSuggestions(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API_BASE}/api/search?title=${encodeURIComponent(q)}`
        );
        const data = await res.json();
        setSuggestions(data.Search || []);
      } catch {
        setSuggestions([]);
      } finally {
        setSuggestLoading(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [imdbInput]);

  const indexedMovies = useMemo(() => indexMovies(movies), [movies]);
  const filterOptions = useMemo(
    () => getMovieFilterOptions(indexedMovies),
    [indexedMovies]
  );
  const visible = useMemo(() => {
    const sorted = filterMovies(indexedMovies, filters, search);
    switch (sort) {
      case "title_asc":
        sorted.sort((a, b) =>
          (a.imdb?.Title || "").localeCompare(b.imdb?.Title || "")
        );
        break;
      case "year_desc":
        sorted.sort(
          (a, b) =>
            (parseInt(b.imdb?.Year, 10) || 0) -
            (parseInt(a.imdb?.Year, 10) || 0)
        );
        break;
      case "year_asc":
        sorted.sort(
          (a, b) =>
            (parseInt(a.imdb?.Year, 10) || 0) -
            (parseInt(b.imdb?.Year, 10) || 0)
        );
        break;
      case "rating_desc":
        sorted.sort(
          (a, b) =>
            (parseFloat(b.imdb?.imdbRating) || 0) -
            (parseFloat(a.imdb?.imdbRating) || 0)
        );
        break;
      case "rank_desc":
        sorted.sort((a, b) => (getMovieRank(b) ?? 0) - (getMovieRank(a) ?? 0));
        break;
      case "rank_asc":
        sorted.sort((a, b) => (getMovieRank(a) ?? 11) - (getMovieRank(b) ?? 11));
        break;
      default:
        sorted.sort((a, b) => {
          const ka = a.updated_at || a.created_at || "";
          const kb = b.updated_at || b.created_at || "";
          if (!ka && !kb) return 0;
          if (!ka) return 1;
          if (!kb) return -1;
          return new Date(kb) - new Date(ka);
        });
    }
    return sorted;
  }, [indexedMovies, filters, search, sort]);

  const changeFilter = (key, value) => {
    setFilters((previous) => ({ ...previous, [key]: value }));
  };

  const clearFilters = () => {
    setFilters({});
    setSearch("");
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const imdbId = imdbInput.trim();
    setFormMsg({ text: "", ok: false });
    if (!/^tt\d{7,8}$/.test(imdbId)) {
      setFormMsg({
        text: "That doesn't look like a valid IMDb ID (expected format: tt0111161).",
        ok: false,
      });
      return;
    }
    setAdding(true);
    try {
      const res = await fetch(`${API_BASE}/api/movies`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imdbId, status: "not_seen", comment: "" }),
      });
      if (res.ok) {
        setImdbInput("");
        setFormMsg({ text: "Added to your collection.", ok: true });
        await loadMovies();
      } else if (res.status === 401 || res.status === 403) {
        setFormMsg({ text: "You need to log in with GitHub first.", ok: false });
      } else {
        setFormMsg({
          text: "Couldn't save that movie. Please try again.",
          ok: false,
        });
      }
    } catch {
      setFormMsg({
        text: "Network error — couldn't reach the server.",
        ok: false,
      });
    } finally {
      setAdding(false);
    }
  };

  const openEdit = (movie) => {
    setEditImdbId(movie.imdbId);
    setEditStatus(movie.status || "not_seen");
    setEditRating(getPersonalRating(movie));
    setEditComment(movie.comment || "");
    setEditUpdatedAt(editDateValue(movie.updated_at));
  };

  const closeEdit = useCallback(() => setEditImdbId(null), []);

  const saveEdit = async () => {
    if (!editing || saving || deleting) return;
    setSaving(true);
    const payload = { status: editStatus, comment: editComment };
    if (editRating !== getPersonalRating(editing)) {
      payload.personalRating = editRating;
    }
    if (editUpdatedAt) {
      const d = new Date(editUpdatedAt);
      if (!isNaN(d)) payload.updated_at = d.toISOString();
    } else {
      payload.updated_at = new Date().toISOString();
    }
    try {
      const res = await fetch(
        `${API_BASE}/api/edit/${encodeURIComponent(editImdbId)}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (res.ok) {
        setMovies((prev) =>
          prev.map((m) =>
            String(m.imdbId) === String(editImdbId)
              ? { ...m, ...payload }
              : m
          )
        );
        closeEdit();
      } else {
        alert("Couldn't save changes. Please try again.");
      }
    } catch {
      alert("Network error — couldn't reach the server.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editImdbId || saving || deleting) return;
    if (!window.confirm("Delete this movie from your collection?")) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/movies?imdbId=${encodeURIComponent(editImdbId)}`,
        { method: "DELETE", credentials: "include" }
      );
      if (res.ok) {
        setMovies((prev) =>
          prev.filter((m) => String(m.imdbId) !== String(editImdbId))
        );
        closeEdit();
      } else {
        alert("Couldn't delete that movie. Please try again.");
      }
    } catch {
      alert("Network error — couldn't reach the server.");
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") closeEdit();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [closeEdit]);

  const editing = movies.find((m) => String(m.imdbId) === String(editImdbId));

  const applyDetailFilter = (key, value) => {
    if (!editing || saving || deleting) return;
    const hasEdits =
      editStatus !== (editing.status || "not_seen") ||
      editRating !== getPersonalRating(editing) ||
      editComment !== (editing.comment || "") ||
      editUpdatedAt !== editDateValue(editing.updated_at);
    if (hasEdits && !window.confirm("Apply this filter and discard your unsaved changes?")) {
      return;
    }

    changeFilter(key, value);
    closeEdit();
    resultsRef.current?.focus({ preventScroll: true });
    resultsRef.current?.scrollIntoView({ block: "start" });
  };

  return (
    <section className="movies-section">
      <SEO title="Movies" description="Ali Janloo's movie tracker." />

      <div className="marquee">
        <div className="marquee-inner">
          <h1>
            Movie <span className="accent">Tracker</span>
          </h1>
        </div>
      </div>

      <form
        className="add-form"
        onSubmit={handleAdd}
        autoComplete="off"
      >
        <div className="field-wrap">
          <input
            type="text"
            placeholder="Title or IMDb ID, e.g. tt0111161"
            value={imdbInput}
            onChange={(e) => setImdbInput(e.target.value)}
            onFocus={() => {
              if (imdbInput.trim() && !isImdbId(imdbInput.trim()))
                setShowSuggestions(true);
            }}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
          />
          <div className="field-hint">
            Find the ID in any IMDb URL — imdb.com/title/<strong>tt0111161</strong>/
          </div>
          {showSuggestions && !isImdbId(imdbInput.trim()) && (
            <div className="suggest-dropdown">
              {suggestLoading && (
                <div className="suggest-empty">Searching…</div>
              )}
              {!suggestLoading && suggestions.length === 0 && (
                <div className="suggest-empty">No matches found.</div>
              )}
              {!suggestLoading &&
                suggestions.map((s) => (
                  <button
                    type="button"
                    className="suggest-item"
                    key={s.imdbID}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setImdbInput(s.imdbID);
                      setSuggestions([]);
                      setShowSuggestions(false);
                    }}
                  >
                    {s.Poster && s.Poster !== "N/A" ? (
                      <img
                        className="suggest-poster"
                        src={s.Poster}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <div className="suggest-poster suggest-poster-fallback" />
                    )}
                    <div className="suggest-info">
                      <span className="suggest-title">{s.Title}</span>
                      <span className="suggest-meta">
                        {s.Year} · {s.imdbID} · {s.Type}
                      </span>
                    </div>
                  </button>
                ))}
            </div>
          )}
        </div>
        <button type="submit" className="btn-add" disabled={adding}>
          {adding ? "Adding…" : "+ Add movie"}
        </button>
      </form>
      <p className={"form-msg" + (formMsg.ok ? " success" : "")}>
        {formMsg.text}
      </p>

      {movies.length > 0 && (
        <MovieFilters
          filters={filters}
          options={filterOptions}
          onFilterChange={changeFilter}
          search={search}
          onSearchChange={setSearch}
          sort={sort}
          onSortChange={setSort}
          onClear={clearFilters}
        />
      )}

      {state === "ok" && movies.length > 0 && (
        <p className="results-meta" role="status" tabIndex={-1} ref={resultsRef}>
          Showing <strong>{visible.length}</strong> of{" "}
          <strong>{movies.length}</strong> {movies.length === 1 ? "title" : "titles"}
        </p>
      )}

      <ul className="movie-grid">
        {state === "loading" &&
          Array.from({ length: 6 }).map((_, i) => (
            <li className="movie-card skeleton" key={i}>
              <div className="poster-wrap" />
              <div className="card-body">
                <div className="skel-line" style={{ width: "80%", height: 14 }} />
                <div className="skel-line" style={{ width: "50%" }} />
                <div className="skel-line" style={{ width: "95%" }} />
              </div>
            </li>
          ))}

        {state === "logged_out" && (
          <li className="empty-state">
            <h3>Please log in</h3>
            <p>Sign in with GitHub to see and manage your movie collection.</p>
          </li>
        )}
        {state === "error" && (
          <li className="empty-state">
            <h3>Something went wrong</h3>
            <p>Couldn't reach the server. Check your connection and try again.</p>
          </li>
        )}
        {state === "ok" && movies.length === 0 && (
          <li className="empty-state">
            <h3>Nothing here yet</h3>
            <p>Add a movie above using its IMDb ID to start building your collection.</p>
          </li>
        )}
        {state === "ok" && movies.length > 0 && visible.length === 0 && (
          <li className="empty-state">
            <h3>No matches</h3>
            <p>Try changing your search or filters.</p>
          </li>
        )}

        {state === "ok" &&
          visible.map((m) => {
            const t = m.imdb || {};
            const title = t.Title || m.imdbId;
            const runtime = textOrNA(t.Runtime);
            const rating = parseFloat(t.imdbRating);
            const rank = getMovieRank(m);
            const genres = splitList(t.Genre).slice(0, 3);
            const poster = textOrNA(t.Poster);
            const year = textOrNA(t.Year);
            const type = textOrNA(t.Type);
            return (
              <li className="movie-card" key={m.imdbId}>
                <div className="poster-wrap">
                  {poster ? (
                    <img src={poster} alt={`${title} poster`} loading="lazy" />
                  ) : (
                    <div className="poster-fallback">
                      <span>No poster</span>
                    </div>
                  )}
                  <span className="status-flag" data-status={m.status}>
                    {m.status === "watched" ? "Watched" : "Not seen"}
                  </span>
                  {rating && (
                    <span className="rating-pill">IMDb {rating.toFixed(1)}</span>
                  )}
                </div>
                <div className="card-body">
                  <h3 className="card-title">{title}</h3>
                  <div className="card-meta">
                    {year ? <span>{year}</span> : <span>{m.imdbId}</span>}
                    {type && (
                      <>
                        <span className="dot">·</span>
                        <span className="movie-card-type">{type}</span>
                      </>
                    )}
                    {runtime && (
                      <>
                        <span className="dot">·</span>
                        <span>{runtime}</span>
                      </>
                    )}
                  </div>
                  {rank !== null && <span className="card-rank">Rank {rank}/10</span>}
                  {genres.length > 0 && (
                    <div className="genre-tags">
                      {genres.map((g) => (
                        <span className="genre-tag" key={g}>
                          {g}
                        </span>
                      ))}
                    </div>
                  )}
                  {textOrNA(t.Plot) && (
                    <p className="card-plot">{t.Plot}</p>
                  )}
                  <div className="card-actions">
                    <button type="button" onClick={() => openEdit(m)}>
                      Details
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
      </ul>

      {editing && (
        <div
          className="modal-overlay is-open"
          onClick={(e) => {
            if (e.target.classList.contains("modal-overlay")) closeEdit();
          }}
        >
          <div className="movie-edit-modal">
            <button type="button" className="modal-close" onClick={closeEdit}>
              ×
            </button>
            <MovieModalBody
              movie={editing}
              ratingValue={editRating}
              onRatingChange={setEditRating}
              busy={saving || deleting}
              onFilter={applyDetailFilter}
            />
            <div className="modal-edit-section">
              <label>Status</label>
              <div className="status-options">
                {["not_seen", "watched"].map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={
                      "status-option" + (editStatus === s ? " active" : "")
                    }
                    data-status={s}
                    onClick={() => setEditStatus(s)}
                  >
                    {s === "watched" ? "Watched" : "Not seen"}
                  </button>
                ))}
              </div>
              <label>Comment</label>
              <textarea
                placeholder="Your thoughts on this one…"
                value={editComment}
                onChange={(e) => setEditComment(e.target.value)}
              />
              <label>Updated at</label>
              <input
                type="datetime-local"
                className="edit-datetime"
                value={editUpdatedAt}
                onChange={(e) => setEditUpdatedAt(e.target.value)}
              />
              {formatUpdatedAt(editing.updated_at) && (
                <p className="modal-updated">
                  Last updated{" "}
                  <strong>{formatUpdatedAt(editing.updated_at)}</strong>
                </p>
              )}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-delete"
                onClick={handleDelete}
                disabled={saving || deleting}
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
              <div className="modal-actions-right">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={closeEdit}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-save"
                  onClick={saveEdit}
                  disabled={saving || deleting}
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function MovieModalBody({ movie, ratingValue, onRatingChange, busy, onFilter }) {
  const t = movie.imdb || {};
  const runtime = textOrNA(t.Runtime);
  const poster = textOrNA(t.Poster);
  const rating = parseFloat(t.imdbRating);
  const defaultRating = getRoundedImdbRating(movie);
  const votes = textOrNA(t.imdbVotes);
  const year = textOrNA(t.Year);
  const facets = getMovieFilterValues(movie);
  const [type] = facets.type;
  const [releaseYear] = facets.year;
  const statusLabel = movie.status && getMovieFilterOptionLabel("status", movie.status);
  const released = textOrNA(t.Released);
  const awards = textOrNA(t.Awards);
  const metascore = textOrNA(t.Metascore);
  const boxOffice = textOrNA(t.BoxOffice);
  const ratings = (t.Ratings || []).filter(
    (r) => r.Value && r.Value !== "N/A"
  );

  const filterButton = (key, value, label = value, className = "") => {
    if (!value) return label;
    const name = getMovieFilterLabel(key).toLowerCase();
    const filterLabel = getMovieFilterOptionLabel(key, value);
    const hint = `Filter by ${name}: ${filterLabel}`;

    return (
      <button
        key={value}
        type="button"
        className={`modal-filter-value ${className}`}
        aria-label={hint}
        title={hint}
        disabled={busy}
        onClick={() => onFilter(key, value)}
      >
        {label}
      </button>
    );
  };

  const filterValues = (key) =>
    facets[key].length > 0 && (
      <span className="modal-filter-values">
        {[...new Set(facets[key])].map((value) => filterButton(key, value))}
      </span>
    );

  const imdbThreshold = Number.isFinite(rating) && rating >= 1 && rating <= 10
    ? String(rating)
    : null;
  const typeLabel = type && getMovieFilterOptionLabel("type", type);
  const crew = [
    ["Director", filterValues("director")],
    ["Writer", filterValues("writer")],
    ["Actors", filterValues("cast")],
  ].filter(([, value]) => value);
  const details = [
    ["Rated", filterValues("certification")],
    ["Released", released],
    ["Year", filterButton("year", releaseYear, year)],
    ["Runtime", runtime],
    ["Country", filterValues("country")],
    ["Language", filterValues("language")],
    ["Metascore", metascore],
    ["Box Office", boxOffice],
    ["Type", filterButton("type", type, typeLabel)],
  ].filter(([, value]) => value);

  return (
    <>
      <div className="modal-header">
        <div className="modal-poster">
          {poster ? (
            <img src={poster} alt={`${t.Title || ""} poster`} />
          ) : (
            <div className="modal-poster-fallback" />
          )}
        </div>
        <div className="modal-header-info">
          {(typeLabel || statusLabel) && (
            <div className="modal-header-filters">
              {filterButton("type", type, typeLabel, "modal-type-badge")}
              {statusLabel && filterButton("status", movie.status, statusLabel, "modal-status-filter")}
            </div>
          )}
          <h2>{t.Title || movie.imdbId}</h2>
          <div className="modal-meta-line">
            {year && <span>{filterButton("year", releaseYear, year)}</span>}
            {runtime && (
              <>
                <span className="dot">·</span>
                <span>{runtime}</span>
              </>
            )}
            <span className="dot">·</span>
            <span>{movie.imdbId}</span>
          </div>
          {rating && (
            <div className="modal-rating-row">
              <span className="rating-num">
                {filterButton("rating", imdbThreshold, `IMDb ${rating.toFixed(1)}`)}
              </span>
              {votes && (
                <span className="vote-count">
                  ({votes.replace(/,/g, "")} votes)
                </span>
              )}
            </div>
          )}
          <div className="modal-personal-rating">
            <label htmlFor="movie-personal-rating">Your rating</label>
            <select
              id="movie-personal-rating"
              value={ratingValue ?? ""}
              onChange={(e) =>
                onRatingChange(e.target.value ? Number(e.target.value) : null)
              }
              disabled={busy}
            >
              <option value="">
                {defaultRating === null ? "Unrated" : `IMDb default · ${defaultRating}/10`}
              </option>
              {PERSONAL_RATING_OPTIONS.map((score) => (
                <option key={score} value={score}>
                  {score}/10
                </option>
              ))}
            </select>
          </div>
          {facets.genre.length > 0 && (
            <div className="modal-genres">
              {[...new Set(facets.genre)].map((genre) =>
                filterButton("genre", genre, genre, "genre-tag")
              )}
            </div>
          )}
        </div>
      </div>

      <div className="modal-body">
        {textOrNA(t.Plot) && (
          <div>
            <p className="modal-section-label">Plot</p>
            <p className="modal-plot">{t.Plot}</p>
          </div>
        )}
        {crew.length > 0 && (
          <div>
            <p className="modal-section-label">Cast &amp; Crew</p>
            <div className="modal-details-grid">
              {crew.map(([label, value]) => (
                <div className="modal-detail-item" key={label}>
                  <span className="modal-detail-label">{label}</span>
                  <span className="modal-detail-value">{value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {ratings.length > 0 && (
          <div>
            <p className="modal-section-label">Ratings</p>
            <div className="modal-details-grid">
              {ratings.map((r) => (
                <div className="modal-detail-item" key={r.Source}>
                  <span className="modal-detail-label">{r.Source}</span>
                  <span className="modal-detail-value">
                    {r.Source === "Internet Movie Database"
                      ? filterButton("rating", imdbThreshold, r.Value)
                      : r.Value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
        {awards && (
          <div>
            <p className="modal-section-label">Awards</p>
            <p className="modal-plot">{awards}</p>
          </div>
        )}
        {details.length > 0 && (
          <div>
            <p className="modal-section-label">Details</p>
            <div className="modal-details-grid">
              {details.map(([label, value]) => (
                <div className="modal-detail-item" key={label}>
                  <span className="modal-detail-label">{label}</span>
                  <span className="modal-detail-value">{value}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
