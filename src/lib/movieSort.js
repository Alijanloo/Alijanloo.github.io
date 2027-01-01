import { getWatchedAt } from "./movieDates.js";
import { textOrNA } from "./movieFilters.js";
import { getMovieRank } from "./movieRatings.js";

export const MOVIE_SORT_FIELDS = [
  { key: "updated", label: "Updated at", value: (movie) => Date.parse(movie.updated_at || movie.created_at) },
  { key: "watched", label: "Watched at", value: (movie) => Date.parse(getWatchedAt(movie)) },
  { key: "title", label: "Title", value: (movie) => textOrNA(movie.imdb?.Title) || movie.imdbId },
  { key: "year", label: "Release year", value: (movie) => parseInt(movie.imdb?.Year, 10) },
  { key: "imdb", label: "IMDb rating", value: (movie) => parseFloat(movie.imdb?.imdbRating) },
  { key: "rank", label: "Rank", value: getMovieRank },
];

export function sortMovies(movies, sortBy, sortOrder) {
  const field = MOVIE_SORT_FIELDS.find(({ key }) => key === sortBy) ?? MOVIE_SORT_FIELDS[0];
  const direction = sortOrder === "asc" ? 1 : -1;

  return movies
    .map((movie) => ({ movie, value: field.value(movie) }))
    .sort(({ value: a }, { value: b }) => {
      const missingA = a == null || Number.isNaN(a);
      const missingB = b == null || Number.isNaN(b);
      if (missingA || missingB) return Number(missingA) - Number(missingB);

      const difference = typeof a === "string" ? a.localeCompare(b) : a - b;
      return direction * difference;
    })
    .map(({ movie }) => movie);
}
