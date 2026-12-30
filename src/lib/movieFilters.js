const LIST_FIELDS = {
  genre: "Genre",
  director: "Director",
  cast: "Actors",
  writer: "Writer",
  country: "Country",
  language: "Language",
  certification: "Rated",
};

const PEOPLE_FILTERS = new Set(["director", "cast", "writer"]);

export function textOrNA(value) {
  if (Number.isFinite(value)) return String(value);
  const text = typeof value === "string" ? value.trim() : "";
  return text && text.toUpperCase() !== "N/A" ? text : null;
}

export function splitList(value) {
  return (textOrNA(value) || "").split(",").map(textOrNA).filter(Boolean);
}

function normalize(value) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

export function getMovieFilterValues(movie) {
  const imdb = movie.imdb || {};
  const type = textOrNA(imdb.Type)?.toLowerCase();
  const year = textOrNA(imdb.Year)?.match(/^\d{4}/)?.[0];
  const values = {
    type: type ? [type] : [],
    year: year ? [year] : [],
  };

  for (const [facet, field] of Object.entries(LIST_FIELDS)) {
    values[facet] = splitList(imdb[field]);
  }
  return values;
}

export function indexMovies(movies) {
  return movies.map((movie) => {
    const imdb = movie.imdb || {};
    const values = getMovieFilterValues(movie);

    return {
      movie,
      values,
      normalized: Object.fromEntries(
        Object.entries(values).map(([field, entries]) => [
          field,
          entries.map(normalize),
        ])
      ),
      searchText: normalize(
        [imdb.Title, movie.imdbId, ...Object.values(values).flat()].join(" ")
      ),
      rating: parseFloat(imdb.imdbRating),
    };
  });
}

export function getMovieFilterOptions(indexedMovies) {
  const options = {};

  for (const { values } of indexedMovies) {
    for (const [field, entries] of Object.entries(values)) {
      const unique = (options[field] ??= new Map());
      for (const label of entries) {
        const key = normalize(label);
        if (key && !unique.has(key)) unique.set(key, label);
      }
    }
  }

  return Object.fromEntries(
    Object.entries(options).map(([field, entries]) => [
      field,
      [...entries.values()].sort(
        field === "year"
          ? (a, b) => Number(b) - Number(a)
          : (a, b) => a.localeCompare(b)
      ),
    ])
  );
}

export function filterMovies(indexedMovies, filters, search) {
  const words = normalize(search).split(/\s+/).filter(Boolean);
  const active = Object.entries(filters)
    .map(([field, value]) => [field, normalize(value)])
    .filter(([, value]) => value);

  return indexedMovies
    .filter(({ movie, normalized, searchText, rating }) => {
      return (
        words.every((word) => searchText.includes(word)) &&
        active.every(([field, value]) => {
          if (field === "status") return movie.status === value;
          if (field === "rating") return rating >= Number(value);
          if (PEOPLE_FILTERS.has(field)) {
            return normalized[field].some((person) => person.includes(value));
          }
          return normalized[field].includes(value);
        })
      );
    })
    .map(({ movie }) => movie);
}
