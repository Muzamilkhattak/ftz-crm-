// Asia/Karachi is UTC+05:00 year-round (no DST).
const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;

export function getKarachiMonthRange(
  year: number,
  monthOneIndexed: number,
): { start: Date; end: Date } {
  const startUtcMs = Date.UTC(year, monthOneIndexed - 1, 1, 0, 0, 0, 0) - PKT_OFFSET_MS;
  const endUtcMs = Date.UTC(year, monthOneIndexed, 1, 0, 0, 0, 0) - PKT_OFFSET_MS;
  return {
    start: new Date(startUtcMs),
    end: new Date(endUtcMs),
  };
}
