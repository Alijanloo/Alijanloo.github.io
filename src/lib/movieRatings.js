export function getPersonalRating(movie) {
  const rating = movie.personalRating;
  return Number.isInteger(rating) && rating >= 1 && rating <= 10 ? rating : null;
}

export function getRoundedImdbRating(movie) {
  const rating = Number(movie.imdb?.imdbRating);
  return rating >= 1 && rating <= 10 ? Math.round(rating) : null;
}

export function getMovieRank(movie) {
  return getPersonalRating(movie) ?? getRoundedImdbRating(movie);
}
