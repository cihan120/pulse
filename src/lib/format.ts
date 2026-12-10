/* ---------- Number and date formatting for profiles ---------- */

const grouped = new Intl.NumberFormat("en");
const compact = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** "1,204" under 10,000, then "12.4K". */
export function formatCount(count: number): string {
  return count < 10_000 ? grouped.format(count) : compact.format(count);
}

/** "1 post", "2 posts", "12.4K followers". */
export function countLabel(count: number, singular: string, plural = `${singular}s`) {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`;
}

const monthYear = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  // Fixed, so the server and the browser agree.
  timeZone: "UTC",
});

/** "March 2024", from an ISO date. */
export function formatMonthYear(iso: string): string {
  return monthYear.format(new Date(iso));
}
