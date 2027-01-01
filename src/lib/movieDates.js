export function getWatchedAt(movie) {
  return Object.hasOwn(movie, "watched_at") ? movie.watched_at : movie.updated_at;
}

export function toDateTimeInput(value) {
  const date = new Date(value || "");
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
